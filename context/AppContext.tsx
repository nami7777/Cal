
import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { db } from '../db/db';
import { getTodayYYYYMMDD, toYYYYMMDD } from '../utils/dateUtils';
import { recalculateProfileMetrics } from '../utils/calculations';
import { computeMacroTargets, getGPerKgFromActivity } from '../utils/macros';
import type { AppContextType, AppState, DailyLog, FoodEntry, MealType, Profile, WeightEntry, Settings, Recipe, CustomFood } from '../types';

const AppContext = createContext<AppContextType | undefined>(undefined);

const defaultState: AppState = {
  profile: null,
  settings: null,
  currentLog: null,
  weights: [],
  recipes: [],
  customFoods: [],
  loggedFoodsHistory: [],
};

const defaultSettings: Omit<Settings, 'id' | 'computedMacros'> = {
    macroMethod: 'AMDR',
    macroPreset: 'BALANCED',
    customPct: { carbs: 50, protein: 20, fat: 30 },
    customGrams: { protein: 150, carbs: 200, fat: 60 },
    proteinGPerKg: 1.2,
    fatPctBw: 30,
    fiberBenchmarkEnabled: true,
};

const PRESET_VALUES = {
    BALANCED: { carbs: 50, protein: 20, fat: 30 },
    HIGHER_PROTEIN: { carbs: 45, protein: 25, fat: 30 },
    LOWER_FAT: { carbs: 55, protein: 20, fat: 25 },
    HIGHER_CARB: { carbs: 60, protein: 15, fat: 25 },
};

export const AppProvider = ({ children }: { children: ReactNode }) => {
  const [state, setState] = useState<AppState>(defaultState);
  const [isInitialized, setIsInitialized] = useState(false);
  const [viewingDate, setViewingDate] = useState<string>(getTodayYYYYMMDD());

  const runMacroCalculation = useCallback((profile: Profile, settings: Omit<Settings, 'id' | 'computedMacros'>): Settings => {
      let computedMacros = null;
      if (profile) {
        let opts: any;
        switch(settings.macroMethod) {
            case 'AMDR':
                opts = { amdr: settings.macroPreset === 'CUSTOM' ? settings.customPct : PRESET_VALUES[settings.macroPreset] };
                break;
            case 'BW_ANCHORED':
                opts = { gPerKg: settings.proteinGPerKg, fatPctBw: settings.fatPctBw };
                break;
            case 'MANUAL':
                opts = { manualGrams: settings.customGrams };
                break;
            default:
                opts = { amdr: PRESET_VALUES.BALANCED };
        }
        
        computedMacros = computeMacroTargets(settings.macroMethod, profile.dailyTargetKcal, profile, opts as any);
      }
      return { ...settings, id: 'singleton', computedMacros };
  }, []);

  const saveSettings = useCallback(async (newSettings: Partial<Omit<Settings, 'id' | 'computedMacros'>>) => {
      if (!state.profile) return;
      
      const currentSettings = state.settings || defaultSettings;
      let updatedSettingsData = { ...currentSettings, ...newSettings };

      if (newSettings.macroPreset && newSettings.macroPreset !== 'CUSTOM') {
          updatedSettingsData.customPct = PRESET_VALUES[newSettings.macroPreset];
      }
      
      const fullSettings = runMacroCalculation(state.profile, updatedSettingsData);
      
      await db.settings.put(fullSettings);
      setState(prevState => ({...prevState, settings: fullSettings }));
  }, [state.profile, state.settings, runMacroCalculation]);

  const loadDataForDate = useCallback(async (date: string) => {
    const log = await db.dailyLogs.get(date);
    if (log) {
      setState(prevState => ({ ...prevState, currentLog: log }));
    } else {
      const newLog: DailyLog = { date, meals: { breakfast: [], lunch: [], dinner: [], snacks: [] } };
      await db.dailyLogs.put(newLog);
      setState(prevState => ({ ...prevState, currentLog: newLog }));
    }
  }, []);
  
  useEffect(() => {
    const init = async () => {
      try {
        let profile = await db.profile.get("singleton");
        const weights = await db.weights.orderBy('date').toArray();
        const recipes = await db.recipes.toArray();
        const customFoods = await db.customFoods.toArray();
        let settings = await db.settings.get("singleton");

        // Populate logged foods history
        const allLogs = await db.dailyLogs.toArray();
        const allFoodEntries = allLogs.flatMap(log => Object.values(log.meals).flat());
        const uniqueEntriesMap = new Map<string, FoodEntry>();
        allFoodEntries.forEach(entry => {
            const key = entry.refId || entry.name;
            if (!uniqueEntriesMap.has(key)) {
                uniqueEntriesMap.set(key, entry);
            }
        });
        const loggedFoodsHistory = Array.from(uniqueEntriesMap.values());


        if (profile) {
            // Always recalculate profile metrics to ensure TDEE and calorie targets are up-to-date.
            const recalculatedProfile = { ...recalculateProfileMetrics(profile), id: "singleton" as const };
            if (JSON.stringify(profile) !== JSON.stringify(recalculatedProfile)) {
                // If derived values changed, persist them.
                await db.profile.put(recalculatedProfile);
            }
            profile = recalculatedProfile; // Use the fresh profile for all subsequent logic.

            const baseSettings = settings || {
                ...defaultSettings,
                proteinGPerKg: getGPerKgFromActivity(profile.activityDial),
            };

            const fullSettings = runMacroCalculation(profile, baseSettings);
            
            // Only write to DB if it's a new settings object or if the computed values changed.
            if (!settings || JSON.stringify(settings.computedMacros) !== JSON.stringify(fullSettings.computedMacros)) {
                await db.settings.put(fullSettings);
            }
            settings = fullSettings;
        }

        setState(prevState => ({ ...prevState, profile, weights, settings, recipes, customFoods, loggedFoodsHistory }));
        await loadDataForDate(viewingDate);
      } catch (error) {
        console.error("Failed to initialize app state:", error);
      } finally {
        setIsInitialized(true);
      }
    };
    init();
  }, [loadDataForDate, viewingDate, runMacroCalculation]);

  const saveProfile = useCallback(async (profileData: Profile) => {
    const fullProfile = {
        ...recalculateProfileMetrics(profileData),
        id: "singleton" as const,
        updatedAt: new Date().toISOString()
    };
    if (!profileData.createdAt) {
        fullProfile.createdAt = new Date().toISOString();
    }
    await db.profile.put(fullProfile);

    // BUG FIX & ENHANCEMENT: Ensure settings are created/updated after profile save.
    const currentSettings = state.settings || defaultSettings;
    const settingsWithNewDefaults = { ...currentSettings, proteinGPerKg: getGPerKgFromActivity(fullProfile.activityDial) };
    const updatedSettings = runMacroCalculation(fullProfile, settingsWithNewDefaults);
    await db.settings.put(updatedSettings);
    
    setState(prevState => ({ ...prevState, profile: fullProfile, settings: updatedSettings }));

  }, [state.settings, runMacroCalculation]);

  const addWeightEntry = useCallback(async (entry: Omit<WeightEntry, 'date'>) => {
    const newEntry = { ...entry, date: getTodayYYYYMMDD(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    await db.weights.put(newEntry);
    const weights = await db.weights.orderBy('date').toArray();
    setState(prevState => ({...prevState, weights}));

    if(state.profile && newEntry.weightKg !== state.profile.weightKg) {
      const updatedProfile = {...state.profile, weightKg: newEntry.weightKg};
      await saveProfile(updatedProfile);
    }
  }, [state.profile, saveProfile]);

  const addFoodToLog = useCallback(async (meal: MealType, entry: FoodEntry) => {
    await db.dailyLogs.where({ date: viewingDate }).modify(log => {
        log.meals[meal].push(entry);
    });
    
    // Update history optimistically
    setState(prevState => {
        const key = entry.refId || entry.name;
        const exists = prevState.loggedFoodsHistory.some(e => (e.refId || e.name) === key);
        if (!exists) {
            return {
                ...prevState,
                loggedFoodsHistory: [...prevState.loggedFoodsHistory, entry]
            };
        }
        return prevState;
    });

    await loadDataForDate(viewingDate);
  }, [viewingDate, loadDataForDate]);

  const updateFoodEntry = useCallback(async (meal: MealType, entryId: string, updatedEntry: FoodEntry) => {
    await db.dailyLogs.where({ date: viewingDate }).modify(log => {
      const mealEntries = log.meals[meal];
      const entryIndex = mealEntries.findIndex(e => e.id === entryId);
      if (entryIndex !== -1) {
        mealEntries[entryIndex] = updatedEntry;
      }
    });
    await loadDataForDate(viewingDate);
  }, [viewingDate, loadDataForDate]);
  
  const removeFoodFromLog = useCallback(async (meal: MealType, entryId: string) => {
    await db.dailyLogs.where({ date: viewingDate }).modify(log => {
        log.meals[meal] = log.meals[meal].filter(e => e.id !== entryId);
    });
    await loadDataForDate(viewingDate);
  }, [viewingDate, loadDataForDate]);

  const saveRecipe = useCallback(async (recipe: Recipe) => {
      await db.recipes.put(recipe);
      const recipes = await db.recipes.toArray();
      setState(prevState => ({ ...prevState, recipes }));
  }, []);

  const deleteRecipe = useCallback(async (recipeId: string) => {
      await db.recipes.delete(recipeId);
      const recipes = await db.recipes.toArray();
      setState(prevState => ({ ...prevState, recipes }));
  }, []);

  const saveCustomFood = useCallback(async (food: CustomFood) => {
      await db.customFoods.put(food);
      const customFoods = await db.customFoods.toArray();
      setState(prevState => ({ ...prevState, customFoods }));
  }, []);


  const exportData = useCallback(async () => {
    const exportObj = {
      version: 3,
      createdAt: new Date().toISOString(),
      profile: await db.profile.get('singleton'),
      weights: await db.weights.toArray(),
      recipes: await db.recipes.toArray(),
      dailyLogs: await db.dailyLogs.toArray(),
      settings: await db.settings.get('singleton'),
      customFoods: await db.customFoods.toArray(),
    };
    const blob = new Blob([JSON.stringify(exportObj, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nutritrack-backup-${toYYYYMMDD(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  const importData = useCallback(async (json: string) => {
    try {
      const data = JSON.parse(json);
      if (!data.profile || !data.weights || !data.dailyLogs) {
        throw new Error("Invalid backup file format.");
      }

      await db.transaction('rw', [db.profile, db.weights, db.recipes, db.dailyLogs, db.settings, db.customFoods], async () => {
        await db.profile.clear();
        await db.weights.clear();
        await db.recipes.clear();
        await db.dailyLogs.clear();
        await db.settings.clear();
        await db.customFoods.clear();

        await db.profile.put(data.profile);
        await db.weights.bulkPut(data.weights);
        await db.recipes.bulkPut(data.recipes || []);
        await db.dailyLogs.bulkPut(data.dailyLogs);
        if (data.settings) await db.settings.put(data.settings);
        if (data.customFoods) await db.customFoods.bulkPut(data.customFoods);
      });

      // Reload state from DB
      const profile = await db.profile.get("singleton");
      const weights = await db.weights.orderBy('date').toArray();
      const settings = await db.settings.get("singleton");
      const recipes = await db.recipes.toArray();
      const customFoods = await db.customFoods.toArray();
      setState({ ...defaultState, profile, weights, settings, recipes, customFoods });
      await loadDataForDate(getTodayYYYYMMDD());
      setViewingDate(getTodayYYYYMMDD());
      alert("Import successful!");
    } catch (error) {
      console.error("Import failed:", error);
      alert(`Import failed: ${error instanceof Error ? error.message : "Unknown error"}`);
    }
  }, [loadDataForDate]);

  const value: AppContextType = {
    ...state,
    isInitialized,
    viewingDate,
    setViewingDate,
    saveProfile,
    saveSettings,
    addWeightEntry,
    addFoodToLog,
    updateFoodEntry,
    removeFoodFromLog,
    saveRecipe,
    deleteRecipe,
    saveCustomFood,
    exportData,
    importData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useAppContext = () => {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useAppContext must be used within an AppProvider');
  }
  return context;
};