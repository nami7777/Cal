
import React, { useState, useEffect, useRef } from 'react';
import { useAppContext } from '../context/AppContext';
import { Dial } from '../components/Dial';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { WeightChart } from '../components/WeightChart';
import { RecipeEditorModal } from '../components/RecipeEditorModal';
import { usePWA } from '../hooks/usePWA';
import type { Profile, Settings, MacroMethod, MacroPreset, Recipe, ComputedMacros } from '../types';
import { getGPerKgFromActivity, computeMacroTargets } from '../utils/macros';


const AmdrComplianceChip = ({ isCompliant }: { isCompliant: boolean }) => {
    const bgColor = isCompliant ? 'bg-green-500/20' : 'bg-yellow-500/20';
    const textColor = isCompliant ? 'text-green-400' : 'text-yellow-400';
    return (
        <span className={`px-2 py-1 text-xs font-semibold rounded-full ${bgColor} ${textColor}`}>
            {isCompliant ? 'Inside AMDR' : 'Outside AMDR'}
        </span>
    );
};

const PRESET_VALUES = {
    BALANCED: { carbs: 50, protein: 20, fat: 30 },
    HIGHER_PROTEIN: { carbs: 45, protein: 25, fat: 30 },
    LOWER_FAT: { carbs: 55, protein: 20, fat: 25 },
    HIGHER_CARB: { carbs: 60, protein: 15, fat: 25 },
};


const MacroSettings: React.FC = () => {
    const { profile, settings, saveSettings } = useAppContext();
    const [localSettings, setLocalSettings] = useState<Partial<Omit<Settings, 'id' | 'computedMacros'>>>({});
    const [localComputed, setLocalComputed] = useState<ComputedMacros | null>(null);

    useEffect(() => {
        if(settings) {
            setLocalSettings(settings);
            setLocalComputed(settings.computedMacros);
        }
    }, [settings]);

    useEffect(() => {
        if (profile && localSettings.macroMethod) {
            let opts: any;
            switch(localSettings.macroMethod) {
                case 'AMDR':
                    opts = { amdr: localSettings.macroPreset === 'CUSTOM' ? localSettings.customPct : PRESET_VALUES[localSettings.macroPreset as keyof typeof PRESET_VALUES] };
                    break;
                case 'BW_ANCHORED':
                    opts = { gPerKg: localSettings.proteinGPerKg, fatPctBw: localSettings.fatPctBw };
                    break;
                case 'MANUAL':
                    opts = { manualGrams: localSettings.customGrams };
                    break;
            }
            if (opts) {
                const newComputed = computeMacroTargets(localSettings.macroMethod, profile.dailyTargetKcal, profile, opts);
                setLocalComputed(newComputed);
            }
        }
    }, [localSettings, profile]);


    const handleMethodChange = (method: MacroMethod) => {
        setLocalSettings(prev => ({ ...prev, macroMethod: method }));
    };

    const handlePresetChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        setLocalSettings(prev => ({...prev, macroPreset: e.target.value as MacroPreset}));
    }
    
    const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const {name, value} = e.target;
        setLocalSettings(prev => ({
            ...prev,
            macroPreset: 'CUSTOM',
            customPct: {
                ...prev.customPct!,
                [name]: parseInt(value)
            }
        }));
    };

    const handleBwAnchoredChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const {name, value} = e.target;
        setLocalSettings(prev => ({...prev, [name]: parseFloat(value)}));
    };

    const handleManualGramsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setLocalSettings(prev => ({
            ...prev,
            customGrams: {
                ...prev.customGrams!,
                [name]: parseInt(value) || 0
            }
        }));
    };

    const handleSave = () => {
        saveSettings(localSettings);
    };
    
    if (!settings || !profile) return null;
    const computed = localComputed;

    return (
        <div className="bg-gray-800 p-6 rounded-lg space-y-4">
            <h2 className="text-xl font-semibold">Macronutrient Targets</h2>

            {/* Method Toggle */}
            <div className="flex bg-gray-700 rounded-lg p-1">
                <button onClick={() => handleMethodChange('AMDR')} className={`w-1/3 py-2 rounded-md text-sm font-semibold transition-colors ${localSettings.macroMethod === 'AMDR' ? 'bg-indigo-600' : ''}`}>
                    Presets
                </button>
                <button onClick={() => handleMethodChange('BW_ANCHORED')} className={`w-1/3 py-2 rounded-md text-sm font-semibold transition-colors ${localSettings.macroMethod === 'BW_ANCHORED' ? 'bg-indigo-600' : ''}`}>
                    Body-weight
                </button>
                <button onClick={() => handleMethodChange('MANUAL')} className={`w-1/3 py-2 rounded-md text-sm font-semibold transition-colors ${localSettings.macroMethod === 'MANUAL' ? 'bg-indigo-600' : ''}`}>
                    Manual
                </button>
            </div>

            {/* Settings for selected method */}
            {localSettings.macroMethod === 'AMDR' && (
                <div className="space-y-4 pt-2">
                    <div>
                        <label className="block text-sm font-medium text-gray-400 mb-1">Preset</label>
                        <select value={localSettings.macroPreset} onChange={handlePresetChange} className="w-full bg-gray-700 border border-gray-600 rounded-md px-3 py-2 text-white">
                            <option value="BALANCED">Balanced (50/20/30)</option>
                            <option value="HIGHER_PROTEIN">Higher-Protein (45/25/30)</option>
                            <option value="LOWER_FAT">Lower-Fat (55/20/25)</option>
                            <option value="HIGHER_CARB">Higher-Carb (60/15/25)</option>
                            <option value="CUSTOM">Custom</option>
                        </select>
                    </div>
                    {localSettings.macroPreset === 'CUSTOM' && localSettings.customPct && (
                         <div className="space-y-2">
                            <div>
                               <label className="text-sm">Carbs: {localSettings.customPct.carbs}%</label>
                               <input type="range" name="carbs" min="45" max="65" value={localSettings.customPct.carbs} onChange={handleSliderChange} className="w-full h-2 bg-gray-600 rounded-lg appearance-none cursor-pointer" />
                            </div>
                            <div>
                               <label className="text-sm">Protein: {localSettings.customPct.protein}%</label>
                               <input type="range" name="protein" min="10" max="35" value={localSettings.customPct.protein} onChange={handleSliderChange} className="w-full h-2 bg-gray-600 rounded-lg appearance-none cursor-pointer" />
                            </div>
                            <div>
                               <label className="text-sm">Fat: {localSettings.customPct.fat}%</label>
                               <input type="range" name="fat" min="20" max="35" value={localSettings.customPct.fat} onChange={handleSliderChange} className="w-full h-2 bg-gray-600 rounded-lg appearance-none cursor-pointer" />
                            </div>
                         </div>
                    )}
                </div>
            )}
            
            {localSettings.macroMethod === 'BW_ANCHORED' && (
                <div className="space-y-4 pt-2">
                    <Input label={`Protein (g per kg bodyweight)`} name="proteinGPerKg" type="number" step="0.1" min="0.8" max="2.2" value={localSettings.proteinGPerKg} onChange={handleBwAnchoredChange} />
                    <p className="text-xs text-gray-400 -mt-2">Recommended for your activity: {getGPerKgFromActivity(profile.activityDial)} g/kg</p>
                    <div>
                       <label className="text-sm">Fat: {localSettings.fatPctBw}%</label>
                       <input type="range" name="fatPctBw" min="20" max="35" value={localSettings.fatPctBw} onChange={handleBwAnchoredChange} className="w-full h-2 bg-gray-600 rounded-lg appearance-none cursor-pointer" />
                    </div>
                </div>
            )}

            {localSettings.macroMethod === 'MANUAL' && (
                <div className="space-y-4 pt-2">
                    <p className="text-xs text-gray-400">Enter your desired daily macro targets in grams. Your calorie goal will be updated automatically.</p>
                    <div className="grid grid-cols-3 gap-2">
                        <Input label="Protein (g)" name="protein" type="number" value={localSettings.customGrams?.protein ?? ''} onChange={handleManualGramsChange} />
                        <Input label="Carbs (g)" name="carbs" type="number" value={localSettings.customGrams?.carbs ?? ''} onChange={handleManualGramsChange} />
                        <Input label="Fat (g)" name="fat" type="number" value={localSettings.customGrams?.fat ?? ''} onChange={handleManualGramsChange} />
                    </div>
                </div>
            )}
            
            {computed && (
                <div className="bg-gray-900/50 p-4 rounded-lg space-y-2">
                    <div className="flex justify-between items-center">
                        <h4 className="font-semibold">Daily Targets ({computed.targetKcal} kcal)</h4>
                        <AmdrComplianceChip isCompliant={computed.amdrCompliance}/>
                    </div>
                    <div className="grid grid-cols-3 text-center text-sm">
                        <div>
                            <p className="font-bold text-sky-400">{computed.grams.protein}g</p>
                            <p className="text-xs text-gray-400">Protein ({computed.percent.protein.toFixed(1)}%)</p>
                        </div>
                        <div>
                            <p className="font-bold text-amber-400">{computed.grams.carbs}g</p>
                            <p className="text-xs text-gray-400">Carbs ({computed.percent.carbs.toFixed(1)}%)</p>
                        </div>
                        <div>
                            <p className="font-bold text-rose-400">{computed.grams.fat}g</p>
                            <p className="text-xs text-gray-400">Fat ({computed.percent.fat.toFixed(1)}%)</p>
                        </div>
                    </div>
                     {!computed.amdrCompliance && <p className="text-xs text-yellow-500 text-center pt-2">Values are outside standard AMDR. Consult a professional if needed.</p>}
                </div>
            )}

            <Button onClick={handleSave} className="w-full">Save Macro Settings</Button>
        </div>
    )
}

const RecipeManager: React.FC = () => {
    const { recipes, deleteRecipe } = useAppContext();
    const [isEditorOpen, setIsEditorOpen] = useState(false);
    const [recipeToEdit, setRecipeToEdit] = useState<Recipe | null>(null);

    const handleEdit = (recipe: Recipe) => {
        setRecipeToEdit(recipe);
        setIsEditorOpen(true);
    }
    
    const handleCreate = () => {
        setRecipeToEdit(null);
        setIsEditorOpen(true);
    }

    return (
        <div className="bg-gray-800 p-6 rounded-lg space-y-4">
            <div className="flex justify-between items-center">
                <h2 className="text-xl font-semibold">My Recipes</h2>
                <Button onClick={handleCreate}>Create New</Button>
            </div>
            <ul className="space-y-2">
                {recipes.length > 0 ? recipes.map(recipe => (
                    <li key={recipe.id} className="flex justify-between items-center bg-gray-700/50 p-3 rounded-md">
                        <div>
                            <p className="font-semibold">{recipe.name}</p>
                            <p className="text-xs text-gray-400">{recipe.perServing.kcal.toFixed(0)} kcal / serving</p>
                        </div>
                        <div className="flex gap-2">
                            <Button variant="ghost" onClick={() => handleEdit(recipe)}>Edit</Button>
                            <Button variant="danger" onClick={() => window.confirm('Are you sure?') && deleteRecipe(recipe.id)}>Delete</Button>
                        </div>
                    </li>
                )) : <p className="text-sm text-gray-500 text-center">You haven't created any recipes yet.</p>}
            </ul>
            <RecipeEditorModal 
                isOpen={isEditorOpen}
                onClose={() => setIsEditorOpen(false)}
                recipeToEdit={recipeToEdit}
            />
        </div>
    )
}


export const ProfilePage: React.FC = () => {
  const { profile, weights, saveProfile, addWeightEntry, exportData, importData } = useAppContext();
  const { canInstall, triggerInstallPrompt } = usePWA();
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState<Omit<Profile, 'id'>>({
    age: 0, gender: 'female', heightCm: 0, weightKg: 0, activityDial: 5,
    activityFactor: 0, bmr: 0, tdee: 0, dailyTargetKcal: 0,
  });
  const [newWeight, setNewWeight] = useState<string>("");
  const importFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (profile) {
      setFormData(profile);
      setNewWeight(profile.weightKg.toString());
    }
  }, [profile]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    setFormData(prev => ({ ...prev, [name]: type === 'number' ? parseFloat(value) : value }));
  };

  const handleDialChange = (value: number) => {
    setFormData(prev => ({ ...prev, activityDial: value }));
  };

  const handleSave = () => {
    if (profile) {
      saveProfile({ ...profile, ...formData });
      setIsEditing(false);
    }
  };
  
  const handleAddWeight = () => {
      const weightKg = parseFloat(newWeight);
      if(!isNaN(weightKg) && weightKg > 0) {
          addWeightEntry({ weightKg });
      }
  };

  const handleImportClick = () => {
      importFileRef.current?.click();
  };

  const handleFileImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
        const text = e.target?.result;
        if (typeof text === 'string') {
            if (window.confirm("This will override all existing data. Are you sure?")) {
                await importData(text);
            }
        }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  if (!profile) return null;

  return (
    <div className="p-4 pb-24 space-y-6">
      <h1 className="text-3xl font-bold text-center">Profile & Settings</h1>
      
      <div className="bg-gray-800 p-6 rounded-lg space-y-4">
        <div className="flex justify-between items-center">
            <h2 className="text-xl font-semibold">Your Details</h2>
            <Button variant="secondary" onClick={() => setIsEditing(!isEditing)}>{isEditing ? 'Cancel' : 'Edit'}</Button>
        </div>
        
        {isEditing ? (
          <div className="space-y-4">
            <Input label="Age" name="age" type="number" value={formData.age} onChange={handleChange} />
            <div>
                <label className="block text-sm font-medium text-gray-400 mb-1">Gender</label>
                <select name="gender" value={formData.gender} onChange={handleChange} className="w-full bg-gray-700 border border-gray-600 rounded-md px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500">
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                </select>
              </div>
            <Input label="Height (cm)" name="heightCm" type="number" value={formData.heightCm} onChange={handleChange} />
            <Input label="Weight (kg)" name="weightKg" type="number" step="0.1" value={formData.weightKg} onChange={handleChange} />
            <Button onClick={handleSave} className="w-full">Save Changes</Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div><span className="text-gray-400">Age:</span> {profile.age}</div>
            <div><span className="text-gray-400">Gender:</span> <span className="capitalize">{profile.gender}</span></div>
            <div><span className="text-gray-400">Height:</span> {profile.heightCm} cm</div>
            <div><span className="text-gray-400">Weight:</span> {profile.weightKg} kg</div>
          </div>
        )}
      </div>

      <div className="bg-gray-800 p-6 rounded-lg space-y-4">
        <h2 className="text-xl font-semibold">Activity Level</h2>
        <div className="flex flex-col items-center">
            <Dial value={formData.activityDial} onChange={handleDialChange} />
            {isEditing && <Button onClick={handleSave} className="mt-4">Save Activity</Button>}
        </div>
      </div>
      
      <div className="bg-gray-800 p-6 rounded-lg space-y-4">
        <h2 className="text-xl font-semibold">Health Metrics</h2>
        <div className="grid grid-cols-2 gap-4 text-sm">
            <div><span className="text-gray-400">BMR:</span> {Math.round(profile.bmr)} kcal</div>
            <div><span className="text-gray-400">Activity Factor:</span> {profile.activityFactor}</div>
            <div><span className="text-gray-400">TDEE:</span> {Math.round(profile.tdee)} kcal</div>
            <div className="font-bold text-indigo-400"><span className="text-gray-400">Daily Target:</span> {profile.dailyTargetKcal} kcal</div>
        </div>
      </div>

      <MacroSettings />
      <RecipeManager />
      
      <div className="bg-gray-800 p-6 rounded-lg space-y-4">
        <h2 className="text-xl font-semibold">Weight Tracker</h2>
        <WeightChart data={weights} />
        <div className="flex gap-2">
            <Input label="Current Weight (kg)" type="number" step="0.1" value={newWeight} onChange={e => setNewWeight(e.target.value)} />
            <Button onClick={handleAddWeight} className="self-end">Add</Button>
        </div>
      </div>

      <div className="bg-gray-800 p-6 rounded-lg space-y-4">
        <h2 className="text-xl font-semibold">Data Management</h2>
        <div className="flex flex-col sm:flex-row gap-4">
            <Button onClick={exportData} className="w-full">Export Data</Button>
            <Button onClick={handleImportClick} variant="secondary" className="w-full">Import Data</Button>
            <input type="file" ref={importFileRef} onChange={handleFileImport} accept=".json" className="hidden" />
        </div>
      </div>
      
      {canInstall && (
        <div className="bg-gray-800 p-6 rounded-lg">
          <Button onClick={triggerInstallPrompt} className="w-full">Install App</Button>
        </div>
      )}

      <div className="text-center text-xs text-gray-500 pt-4">
        <p>Disclaimer: This application is for informational purposes only and is not medical advice.</p>
      </div>

    </div>
  );
};