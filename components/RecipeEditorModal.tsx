
import React, { useState, useEffect, useMemo } from 'react';
import { Modal } from './common/Modal';
import { Button } from './common/Button';
import { Input } from './common/Input';
import { useAppContext } from '../context/AppContext';
import { useDebounce } from '../hooks/useDebounce';
import { searchFood } from '../services/openFoodFactsService';
import type { Recipe, Ingredient, FoodUnit, FoodEntry } from '../types';

interface RecipeEditorModalProps {
    isOpen: boolean;
    onClose: () => void;
    recipeToEdit: Recipe | null;
}

interface MappedSearchResult {
    type: 'api' | 'custom' | 'history';
    code: string;
    product_name: string;
    brands: string;
    nutriments: {
        "energy-kcal_100g"?: number;
        "proteins_100g"?: number;
        "carbohydrates_100g"?: number;
        "fat_100g"?: number;
    };
    isPerServing?: boolean;
}

const calculateNutrients = (baseNutrients: {kcal?: number, protein?: number, carbs?: number, fat?: number}, amount: number, unit: FoodUnit) => {
    let multiplier = 0;
    switch(unit) {
        case 'g': multiplier = amount / 100; break;
        case 'kg': multiplier = (amount * 1000) / 100; break;
        case 'ml': multiplier = amount / 100; break;
        case 'l': multiplier = (amount * 1000) / 100; break;
        case 'cup': multiplier = 240 / 100; break;
        case 'oz': multiplier = (amount * 28.35) / 100; break;
        case 'serving': multiplier = amount; break; // Correctly handle amount of servings
    }
    return {
      kcal: (baseNutrients.kcal || 0) * multiplier,
      protein: (baseNutrients.protein || 0) * multiplier,
      carbs: (baseNutrients.carbs || 0) * multiplier,
      fat: (baseNutrients.fat || 0) * multiplier,
    }
}


export const RecipeEditorModal: React.FC<RecipeEditorModalProps> = ({ isOpen, onClose, recipeToEdit }) => {
    const { saveRecipe, customFoods, loggedFoodsHistory } = useAppContext();
    const [name, setName] = useState('');
    const [servings, setServings] = useState(1);
    const [ingredients, setIngredients] = useState<Ingredient[]>([]);
    
    const [isAddingIngredient, setIsAddingIngredient] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [searchResults, setSearchResults] = useState<MappedSearchResult[]>([]);
    const debouncedSearchTerm = useDebounce(searchTerm, 300);

    useEffect(() => {
        if (recipeToEdit) {
            setName(recipeToEdit.name);
            setServings(recipeToEdit.servings);
            setIngredients(recipeToEdit.ingredients);
        } else {
            setName('');
            setServings(1);
            setIngredients([]);
        }
    }, [recipeToEdit, isOpen]);
    
    useEffect(() => {
        if (debouncedSearchTerm) {
            searchFood(debouncedSearchTerm).then(apiResults => {
                const lowerCaseSearch = debouncedSearchTerm.toLowerCase();
                
                const customResults = customFoods.filter(cf => cf.name.toLowerCase().includes(lowerCaseSearch));
                const historyResults = (loggedFoodsHistory || []).filter(hf => hf.name.toLowerCase().includes(lowerCaseSearch));
                
                const mappedApiResults: MappedSearchResult[] = apiResults.map(r => ({
                    ...r,
                    type: 'api',
                }));

                const mappedCustomResults: MappedSearchResult[] = customResults.map(c => ({
                    type: 'custom',
                    code: c.id,
                    product_name: c.name,
                    brands: c.brand,
                    nutriments: {
                        'energy-kcal_100g': c.nutrientsPer100.kcal,
                        'proteins_100g': c.nutrientsPer100.protein,
                        'carbohydrates_100g': c.nutrientsPer100.carbs,
                        'fat_100g': c.nutrientsPer100.fat,
                    }
                }));

                const mappedHistoryResults: MappedSearchResult[] = historyResults.map((h: FoodEntry) => ({
                    type: 'history',
                    code: h.refId || h.id,
                    product_name: h.name,
                    brands: `Logged (${h.source})`,
                    nutriments: {
                        'energy-kcal_100g': h.baseNutrients.kcal,
                        'proteins_100g': h.baseNutrients.protein,
                        'carbohydrates_100g': h.baseNutrients.carbs,
                        'fat_100g': h.baseNutrients.fat,
                    },
                    isPerServing: h.type === 'recipe',
                }));

                const combined: MappedSearchResult[] = [...mappedApiResults, ...mappedCustomResults, ...mappedHistoryResults];
                
                const uniqueResultsMap = new Map<string, MappedSearchResult>();
                combined.forEach(item => {
                    const key = item.code;
                    // Prioritize local data (history, custom) over API
                    if (!uniqueResultsMap.has(key) || item.type === 'history' || item.type === 'custom') {
                        uniqueResultsMap.set(key, item);
                    }
                });

                setSearchResults(Array.from(uniqueResultsMap.values()));
            });
        } else {
            setSearchResults([]);
        }
    }, [debouncedSearchTerm, customFoods, loggedFoodsHistory]);


    const handleAddIngredient = (item: MappedSearchResult, amount: number, unit: FoodUnit) => {
        const newIngredient: Ingredient = {
            source: item.type === 'api' ? 'openfoodfacts' : (item.type === 'custom' ? 'custom' : 'fromLog'),
            refId: item.code,
            name: item.product_name,
            amount: amount,
            unit: unit,
            kcal100: item.nutriments['energy-kcal_100g'],
            protein100: item.nutriments.proteins_100g,
            carbs100: item.nutriments.carbohydrates_100g,
            fat100: item.nutriments.fat_100g,
        };
        setIngredients(prev => [...prev, newIngredient]);
        setIsAddingIngredient(false);
        setSearchTerm('');
    };

    const handleRemoveIngredient = (index: number) => {
        setIngredients(prev => prev.filter((_, i) => i !== index));
    };

    const totals = useMemo(() => {
        return ingredients.reduce((acc, ing) => {
            const nutrients = calculateNutrients({kcal: ing.kcal100, protein: ing.protein100, carbs: ing.carbs100, fat: ing.fat100}, ing.amount, ing.unit);
            acc.kcal += nutrients.kcal;
            acc.protein += nutrients.protein;
            acc.carbs += nutrients.carbs;
            acc.fat += nutrients.fat;
            return acc;
        }, { kcal: 0, protein: 0, carbs: 0, fat: 0 });
    }, [ingredients]);
    
    const perServing = useMemo(() => {
        const s = Math.max(1, servings);
        return {
            kcal: totals.kcal / s,
            protein: totals.protein / s,
            carbs: totals.carbs / s,
            fat: totals.fat / s,
        }
    }, [totals, servings]);

    const handleSave = () => {
        const newRecipe: Recipe = {
            id: recipeToEdit?.id || crypto.randomUUID(),
            name,
            servings,
            ingredients,
            totals,
            perServing,
            createdAt: recipeToEdit?.createdAt || new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        saveRecipe(newRecipe);
        onClose();
    };
    
    const sourceDisplay: Record<MappedSearchResult['type'], string> = {
        api: '(Online)',
        custom: '(My Food)',
        history: '(History)',
    };

    const AddIngredientView: React.FC = () => {
        const [amount, setAmount] = useState(100);
        const [unit, setUnit] = useState<FoodUnit>('g');
        const [selected, setSelected] = useState<MappedSearchResult | null>(null);
        
        useEffect(() => {
            if (selected) {
                if (selected.isPerServing) {
                    setAmount(1);
                    setUnit('serving');
                } else {
                    setAmount(100);
                    setUnit('g');
                }
            }
        }, [selected]);

        const availableUnits = selected?.isPerServing ? ['serving'] : ['g', 'kg', 'oz', 'ml', 'l', 'cup'];

        if(selected) {
            return <div className="space-y-4">
                <p className="font-semibold">{selected.product_name}</p>
                 <div className="grid grid-cols-2 gap-4">
                    <Input label="Amount" type="number" value={amount} onChange={e => setAmount(parseFloat(e.target.value))} />
                    <div>
                      <label className="block text-sm font-medium text-gray-400 mb-1">Unit</label>
                      <select value={unit} onChange={e => setUnit(e.target.value as FoodUnit)} className="w-full bg-gray-700 border border-gray-600 rounded-md px-3 py-2 text-white">
                        {availableUnits.map(u => <option key={u} value={u}>{u}</option>)}
                      </select>
                    </div>
                </div>
                <Button className="w-full" onClick={() => handleAddIngredient(selected, amount, unit)}>Add to Recipe</Button>
                <Button variant="secondary" className="w-full" onClick={() => setSelected(null)}>Back to search</Button>
            </div>
        }

        return <div className="space-y-4">
            <Input label="Search ingredients..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
            <ul className="space-y-2 max-h-48 overflow-y-auto">
                {searchResults.map(item => (
                    <li key={item.code} onClick={() => setSelected(item)} className="p-2 bg-gray-600 rounded-md cursor-pointer hover:bg-gray-500">
                        {item.product_name} <span className="text-xs text-gray-400">{sourceDisplay[item.type]}</span>
                    </li>
                ))}
            </ul>
        </div>
    }


    return (
        <Modal isOpen={isOpen} onClose={onClose} title={recipeToEdit ? 'Edit Recipe' : 'Create Recipe'}>
            <div className="space-y-4">
                <Input label="Recipe Name" value={name} onChange={e => setName(e.target.value)} />
                <Input label="Servings" type="number" min="1" value={servings} onChange={e => setServings(parseInt(e.target.value))} />
                
                <div>
                    <h3 className="text-lg font-semibold mb-2">Ingredients</h3>
                    <ul className="space-y-2">
                        {ingredients.map((ing, i) => (
                            <li key={i} className="flex justify-between items-center text-sm p-2 bg-gray-700/50 rounded-md">
                                <span>{ing.amount}{ing.unit} {ing.name}</span>
                                <button onClick={() => handleRemoveIngredient(i)} className="text-red-500 hover:text-red-400">
                                    <ion-icon name="close-circle"></ion-icon>
                                </button>
                            </li>
                        ))}
                    </ul>
                     <Button variant="secondary" className="w-full mt-2" onClick={() => setIsAddingIngredient(!isAddingIngredient)}>
                        {isAddingIngredient ? 'Cancel' : 'Add Ingredient'}
                    </Button>
                    {isAddingIngredient && <div className="mt-4 p-4 bg-gray-900/50 rounded-lg"><AddIngredientView/></div>}
                </div>
                
                <div>
                    <h3 className="text-lg font-semibold mb-2">Nutrition per Serving</h3>
                    <div className="grid grid-cols-4 text-center text-xs bg-gray-900/50 p-2 rounded-md">
                        <div><p className="font-bold">{perServing.kcal.toFixed(0)}</p><p>kcal</p></div>
                        <div><p className="font-bold">{perServing.protein.toFixed(1)}g</p><p>Protein</p></div>
                        <div><p className="font-bold">{perServing.carbs.toFixed(1)}g</p><p>Carbs</p></div>
                        <div><p className="font-bold">{perServing.fat.toFixed(1)}g</p><p>Fat</p></div>
                    </div>
                </div>

                <Button className="w-full" onClick={handleSave} disabled={!name || ingredients.length === 0}>
                    Save Recipe
                </Button>
            </div>
        </Modal>
    )
}
