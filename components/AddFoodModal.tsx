
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { searchFood } from '../services/openFoodFactsService';
import { useDebounce } from '../hooks/useDebounce';
import { useAppContext } from '../context/AppContext';
import { Modal } from './common/Modal';
import { Button } from './common/Button';
import { Input } from './common/Input';
import type { OpenFoodFactsProduct, MealType, FoodUnit, FoodEntry, EditingEntryInfo, Recipe, CustomFood } from '../types';

interface AddFoodModalProps {
  isOpen: boolean;
  onClose: () => void;
  date: string;
  entryToEditInfo?: EditingEntryInfo | null;
  initialFoodData?: OpenFoodFactsProduct | null;
}

type ActiveTab = 'search' | 'recipes' | 'custom';

const calculateNutrients = (baseNutrients: {kcal: number, protein: number, carbs: number, fat: number}, amount: number, unit: FoodUnit) => {
    let multiplier = 0;
    switch(unit) {
        case 'g': multiplier = amount / 100; break;
        case 'kg': multiplier = (amount * 1000) / 100; break;
        case 'ml': multiplier = amount / 100; break; // Assuming 1g/ml density
        case 'l': multiplier = (amount * 1000) / 100; break;
        case 'cup': multiplier = 240 / 100; break;
        case 'oz': multiplier = (amount * 28.35) / 100; break;
        case 'serving': multiplier = 1; break; // Assumes baseNutrients are per serving
    }

    return {
      kcal: Math.round(baseNutrients.kcal * multiplier),
      protein: parseFloat((baseNutrients.protein * multiplier).toFixed(1)),
      carbs: parseFloat((baseNutrients.carbs * multiplier).toFixed(1)),
      fat: parseFloat((baseNutrients.fat * multiplier).toFixed(1)),
    }
}

export const AddFoodModal: React.FC<AddFoodModalProps> = ({ isOpen, onClose, date, entryToEditInfo, initialFoodData }) => {
  const { addFoodToLog, updateFoodEntry, recipes, customFoods, saveCustomFood } = useAppContext();
  const [activeTab, setActiveTab] = useState<ActiveTab>('search');
  const [searchTerm, setSearchTerm] = useState('');
  const [results, setResults] = useState<OpenFoodFactsProduct[]>([]);
  const [selectedFood, setSelectedFood] = useState<OpenFoodFactsProduct | null>(null);
  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);
  const [selectedCustomFood, setSelectedCustomFood] = useState<CustomFood | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isManual, setIsManual] = useState(false);
  
  const debouncedSearchTerm = useDebounce(searchTerm, 300);

  const [entry, setEntry] = useState({
    amount: 100,
    unit: 'g' as FoodUnit,
    meal: 'breakfast' as MealType,
    name: '',
    // Base nutrients per 100g/ml or per serving
    baseKcal: 0,
    baseProtein: 0,
    baseCarbs: 0,
    baseFat: 0,
  });

  const [manual, setManual] = useState({ name: '', brand: '', kcal: 0, protein: 0, carbs: 0, fat: 0, save: false});

  // Effect to handle edit mode
  useEffect(() => {
    if (entryToEditInfo) {
      const { entry: editEntry } = entryToEditInfo;
      setActiveTab('search'); // Stay on search tab for editing
      setSelectedFood(null); // Clear other selections
      setIsManual(false);
      setEntry({
          amount: editEntry.amount,
          unit: editEntry.unit,
          meal: entryToEditInfo.meal,
          name: editEntry.name,
          baseKcal: editEntry.baseNutrients.kcal,
          baseProtein: editEntry.baseNutrients.protein,
          baseCarbs: editEntry.baseNutrients.carbs,
          baseFat: editEntry.baseNutrients.fat,
      });
    }
  }, [entryToEditInfo]);

  useEffect(() => {
    if (debouncedSearchTerm && activeTab === 'search') {
      setIsLoading(true);
      searchFood(debouncedSearchTerm).then(data => {
        setResults(data);
        setIsLoading(false);
      });
    } else {
      setResults([]);
    }
  }, [debouncedSearchTerm, activeTab]);

  const handleSelectFood = (food: OpenFoodFactsProduct) => {
    setSelectedFood(food);
    setEntry({
      ...entry,
      name: food.product_name,
      amount: parseFloat(food.serving_size || '100') || 100,
      unit: food.category_tags?.some(t => t.includes('beverages')) ? 'ml' : 'g',
      baseKcal: food.nutriments['energy-kcal_100g'] || 0,
      baseProtein: food.nutriments['proteins_100g'] || 0,
      baseCarbs: food.nutriments['carbohydrates_100g'] || 0,
      baseFat: food.nutriments['fat_100g'] || 0,
    });
  };
  
    useEffect(() => {
        if (isOpen && initialFoodData) {
            handleSelectFood(initialFoodData);
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen, initialFoodData]);


  const handleSelectRecipe = (recipe: Recipe) => {
      setSelectedRecipe(recipe);
      setEntry({
          ...entry,
          name: recipe.name,
          amount: 1,
          unit: 'serving',
          baseKcal: recipe.perServing.kcal,
          baseProtein: recipe.perServing.protein,
          baseCarbs: recipe.perServing.carbs,
          baseFat: recipe.perServing.fat,
      });
  }
  
  const handleSelectCustomFood = (food: CustomFood) => {
      setSelectedCustomFood(food);
      setEntry({
          ...entry,
          name: food.name,
          amount: 100,
          unit: 'g',
          baseKcal: food.nutrientsPer100.kcal,
          baseProtein: food.nutrientsPer100.protein,
          baseCarbs: food.nutrientsPer100.carbs,
          baseFat: food.nutrientsPer100.fat,
      });
  }

  const handleLogItem = async () => {
    const baseNutrients = { kcal: entry.baseKcal, protein: entry.baseProtein, carbs: entry.baseCarbs, fat: entry.baseFat };
    const finalNutrients = calculateNutrients(baseNutrients, entry.amount, entry.unit);

    let source: FoodEntry['source'] = 'openfoodfacts';
    if(isManual) source = 'manual';
    if(selectedRecipe) source = 'recipe';
    if(selectedCustomFood) source = 'custom';
    
    if (isManual && manual.save) {
        const newCustomFood: CustomFood = {
            id: crypto.randomUUID(),
            name: manual.name,
            brand: manual.brand || 'Custom',
            nutrientsPer100: {
                kcal: manual.kcal,
                protein: manual.protein,
                carbs: manual.carbs,
                fat: manual.fat
            }
        };
        await saveCustomFood(newCustomFood);
        source = 'custom'; // Log it as custom now
    }
    
    const finalEntry: FoodEntry = {
      id: entryToEditInfo ? entryToEditInfo.entry.id : crypto.randomUUID(),
      type: selectedRecipe ? 'recipe' : 'food',
      source,
      refId: selectedFood?.code || selectedRecipe?.id || selectedCustomFood?.id,
      name: entry.name,
      amount: entry.amount,
      unit: entry.unit,
      ...finalNutrients,
      createdAt: entryToEditInfo ? entryToEditInfo.entry.createdAt : new Date().toISOString(),
      baseNutrients,
    };
    
    if (entryToEditInfo) {
      updateFoodEntry(entryToEditInfo.meal, finalEntry.id, finalEntry);
    } else {
      addFoodToLog(entry.meal, finalEntry);
    }
    resetState();
  };
  
  const resetState = () => {
    setSearchTerm(''); setResults([]); setSelectedFood(null); setSelectedRecipe(null); setSelectedCustomFood(null);
    setIsLoading(false); setIsManual(false);
    setEntry({ amount: 100, unit: 'g', meal: 'breakfast', name: '', baseKcal: 0, baseProtein: 0, baseCarbs: 0, baseFat: 0 });
    setManual({ name: '', brand: '', kcal: 0, protein: 0, carbs: 0, fat: 0, save: false });
    onClose();
  };
  
  const availableUnits = useMemo((): FoodUnit[] => {
    if (selectedRecipe) return ['serving'];
    if (isManual || selectedCustomFood || entryToEditInfo) return ['g', 'kg', 'oz', 'ml', 'l', 'cup'];

    if (!selectedFood) return ['g'];
    const isLiquid = selectedFood.category_tags?.some(t => t.includes('beverages') || t.includes('juices'));
    const isMeat = selectedFood.category_tags?.some(t => t.includes('meats'));
    let units: FoodUnit[] = ['g', 'kg', 'oz'];
    if (isLiquid) units.push('ml', 'l', 'cup');
    if (!isMeat && !isLiquid) units.push('cup');
    return units;
  }, [selectedFood, selectedRecipe, isManual, selectedCustomFood, entryToEditInfo]);

  const NutrientDetail: React.FC<{label: string, value?: number, unit: string, emoji: string, color: string}> = ({label, value, unit, emoji, color}) => (
      value !== undefined ? (
        <div className={`bg-gray-700/50 p-3 rounded-lg text-center ${color}`}>
            <p className="text-2xl">{emoji}</p>
            <p className="font-bold">{value.toFixed(1)}{unit}</p>
            <p className="text-xs text-gray-300">{label}</p>
        </div>
      ) : null
  );

  const renderContent = () => {
    const isItemSelected = selectedFood || selectedRecipe || selectedCustomFood || entryToEditInfo;
    
    if (isManual) {
      return (
        <div className="space-y-4">
          <Input label="Food Name" value={manual.name} onChange={e => setManual({...manual, name: e.target.value})} />
          <Input label="Brand (optional)" value={manual.brand} onChange={e => setManual({...manual, brand: e.target.value})} />
          <p className="text-sm text-gray-400">Enter nutrient values per 100g</p>
          <div className="grid grid-cols-2 gap-4">
              <Input label="Calories (kcal)" type="number" value={manual.kcal || ''} onChange={e => {
                  const val = parseFloat(e.target.value) || 0;
                  setManual({...manual, kcal: val});
                  setEntry({...entry, baseKcal: val, name: manual.name });
              }} />
              <Input label="Protein (g)" type="number" value={manual.protein || ''} onChange={e => {
                  const val = parseFloat(e.target.value) || 0;
                  setManual({...manual, protein: val});
                  setEntry({...entry, baseProtein: val, name: manual.name });
              }} />
              <Input label="Carbs (g)" type="number" value={manual.carbs || ''} onChange={e => {
                  const val = parseFloat(e.target.value) || 0;
                  setManual({...manual, carbs: val});
                  setEntry({...entry, baseCarbs: val, name: manual.name });
              }} />
              <Input label="Fat (g)" type="number" value={manual.fat || ''} onChange={e => {
                  const val = parseFloat(e.target.value) || 0;
                  setManual({...manual, fat: val});
                  setEntry({...entry, baseFat: val, name: manual.name });
              }} />
          </div>
          <div className="flex items-center">
            <input type="checkbox" id="saveCustom" checked={manual.save} onChange={e => setManual({...manual, save: e.target.checked})} className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"/>
            <label htmlFor="saveCustom" className="ml-2 block text-sm text-gray-300">Save as Custom Food</label>
          </div>
        </div>
      );
    }
    
    if (isItemSelected) {
        let name = '', brand = '', imgUrl = '';
        let baseNutrients: any = {};

        if (selectedFood) {
            name = selectedFood.product_name; brand = selectedFood.brands; imgUrl = selectedFood.image_front_small_url || '';
            baseNutrients = selectedFood.nutriments;
        } else if (selectedRecipe) {
            name = selectedRecipe.name; brand = "Homemade Recipe";
            baseNutrients = { 'energy-kcal_serving': selectedRecipe.perServing.kcal, 'proteins_serving': selectedRecipe.perServing.protein, 'carbohydrates_serving': selectedRecipe.perServing.carbs, 'fat_serving': selectedRecipe.perServing.fat };
        } else if (selectedCustomFood) {
            name = selectedCustomFood.name; brand = selectedCustomFood.brand;
            baseNutrients = { 'energy-kcal_100g': selectedCustomFood.nutrientsPer100.kcal, ...selectedCustomFood.nutrientsPer100 };
        } else if (entryToEditInfo) {
            name = entryToEditInfo.entry.name; brand = `Logged on ${entryToEditInfo.meal}`;
            baseNutrients = { 'energy-kcal_100g': entry.baseKcal, 'proteins_100g': entry.baseProtein, 'carbohydrates_100g': entry.baseCarbs, 'fat_100g': entry.baseFat };
        }
        
      return (
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            {imgUrl && <img src={imgUrl} alt={name} className="w-20 h-20 rounded-lg object-cover shadow-lg" />}
            <div className="flex-grow">
              <h3 className="font-bold text-lg leading-tight">{name}</h3>
              <p className="text-sm text-gray-400">{brand}</p>
            </div>
          </div>
          <p className="text-sm text-gray-300 font-semibold">Nutrients per {selectedRecipe ? 'serving' : '100g'}</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            <NutrientDetail label="Calories" value={baseNutrients['energy-kcal_100g'] || baseNutrients['energy-kcal_serving']} unit="kcal" emoji="🔥" color="text-orange-400" />
            <NutrientDetail label="Protein" value={baseNutrients['proteins_100g'] || baseNutrients['proteins_serving']} unit="g" emoji="💪" color="text-sky-400" />
            <NutrientDetail label="Carbs" value={baseNutrients['carbohydrates_100g'] || baseNutrients['carbohydrates_serving']} unit="g" emoji="🍞" color="text-amber-400" />
            <NutrientDetail label="Fat" value={baseNutrients['fat_100g'] || baseNutrients['fat_serving']} unit="g" emoji="🥑" color="text-rose-400" />
            <NutrientDetail label="Sugar" value={baseNutrients['sugars_100g']} unit="g" emoji="🍬" color="text-pink-400" />
            <NutrientDetail label="Fiber" value={baseNutrients['fiber_100g']} unit="g" emoji="🌾" color="text-green-400" />
          </div>
        </div>
      );
    }
    
    return (
      <>
        <div className="flex border-b border-gray-700 mb-4">
            {(['search', 'recipes', 'custom'] as ActiveTab[]).map(tab => (
                <button key={tab} onClick={() => setActiveTab(tab)} className={`capitalize py-2 px-4 text-sm font-medium transition-colors ${activeTab === tab ? 'border-b-2 border-indigo-500 text-white' : 'text-gray-400 hover:text-gray-200'}`}>
                    {tab === 'custom' ? 'My Foods' : tab}
                </button>
            ))}
        </div>

        {activeTab === 'search' && (
            <>
            <div className="flex justify-end mb-4"> <Button variant="secondary" onClick={() => { setIsManual(true); }}>Enter Manually</Button> </div>
            <div className="relative"> <Input label="Search for a food..." type="text" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} /> {isLoading && <div className="p-4 text-center text-gray-400">Searching...</div>} </div>
            <ul className="mt-4 space-y-2 max-h-64 overflow-y-auto"> {results.map(food => ( <li key={food.code} onClick={() => handleSelectFood(food)} className="p-3 bg-gray-700 rounded-md hover:bg-gray-600 cursor-pointer flex items-center gap-3"> {food.image_front_small_url && <img src={food.image_front_small_url} alt={food.product_name} className="w-10 h-10 rounded-md object-cover flex-shrink-0" />} <div className="flex-grow"> <p className="font-semibold">{food.product_name}</p> <p className="text-xs text-gray-400">{food.brands}</p> </div> <span className="text-sm text-indigo-400 font-mono">{Math.round(food.nutriments['energy-kcal_100g'] || 0)} kcal</span> </li> ))} </ul>
            </>
        )}
        {activeTab === 'recipes' && (
             <ul className="space-y-2 max-h-72 overflow-y-auto"> {recipes.map(r => ( <li key={r.id} onClick={() => handleSelectRecipe(r)} className="p-3 bg-gray-700 rounded-md hover:bg-gray-600 cursor-pointer"> <p className="font-semibold">{r.name}</p> <p className="text-xs text-gray-400">{r.perServing.kcal.toFixed(0)} kcal per serving</p> </li> ))} </ul>
        )}
        {activeTab === 'custom' && (
             <ul className="space-y-2 max-h-72 overflow-y-auto"> {customFoods.map(f => ( <li key={f.id} onClick={() => handleSelectCustomFood(f)} className="p-3 bg-gray-700 rounded-md hover:bg-gray-600 cursor-pointer"> <p className="font-semibold">{f.name}</p> <p className="text-xs text-gray-400">{f.brand}</p> </li> ))} </ul>
        )}
      </>
    );
  };

  const isItemSelected = selectedFood || selectedRecipe || selectedCustomFood || isManual || entryToEditInfo;
  
  return (
    <Modal isOpen={isOpen} onClose={resetState} title={entryToEditInfo ? "Edit Food Entry" : (isManual ? 'Manual Entry' : (isItemSelected ? "Log Food" : "Add Food"))}>
        {renderContent()}
        {isItemSelected && (
            <div className="mt-6 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <Input label="Amount" type="number" value={entry.amount} onChange={e => setEntry({...entry, amount: parseFloat(e.target.value) || 0})} />
                  <div>
                    <label className="block text-sm font-medium text-gray-400 mb-1">Unit</label>
                    <select value={entry.unit} onChange={e => setEntry({...entry, unit: e.target.value as FoodUnit})} className="w-full bg-gray-700 border border-gray-600 rounded-md px-3 py-2 text-white">
                      {availableUnits.map(u => <option key={u} value={u}>{u}</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1">Add to</label>
                  <select value={entry.meal} onChange={e => setEntry({...entry, meal: e.target.value as MealType})} className="w-full bg-gray-700 border border-gray-600 rounded-md px-3 py-2 text-white">
                    <option value="breakfast">Breakfast</option>
                    <option value="lunch">Lunch</option>
                    <option value="dinner">Dinner</option>
                    <option value="snacks">Snacks</option>
                  </select>
                </div>
                <div className="flex gap-4 pt-2">
                    <Button variant="secondary" onClick={() => { setSelectedFood(null); setSelectedRecipe(null); setSelectedCustomFood(null); setIsManual(false); if (entryToEditInfo) resetState(); }}>Back</Button>
                    <Button className="flex-grow" onClick={handleLogItem} disabled={isManual && !manual.name}>{entryToEditInfo ? 'Update' : 'Add'}</Button>
                </div>
            </div>
        )}
    </Modal>
  );
};
