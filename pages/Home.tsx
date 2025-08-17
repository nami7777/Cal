
import React, { useState, useMemo, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import { ProgressRing } from '../components/ProgressRing';
import { MacroProgressBar } from '../components/MacroProgressBar';
import { AddFoodModal } from '../components/AddFoodModal';
import { getTodayYYYYMMDD, addDays, toYYYYMMDD } from '../utils/dateUtils';
import type { FoodEntry, MealType, EditingEntryInfo, OpenFoodFactsProduct } from '../types';

const MealSection: React.FC<{ title: MealType; entries: FoodEntry[], onRemove: (id: string) => void, onEdit: (info: EditingEntryInfo) => void }> = ({ title, entries, onRemove, onEdit }) => {
  const totalKcal = entries.reduce((sum, entry) => sum + entry.kcal, 0);

  return (
    <div className="bg-gray-800 rounded-lg p-4">
      <div className="flex justify-between items-center mb-3">
        <h3 className="text-lg font-semibold capitalize">{title}</h3>
        <span className="text-gray-400 font-mono">{totalKcal} kcal</span>
      </div>
      <ul className="space-y-3">
        {entries.map(entry => (
          <li key={entry.id} className="flex justify-between items-center text-sm group">
            <button onClick={() => onEdit({entry, meal: title})} className="text-left flex-grow">
              <p className="text-gray-200 group-hover:text-indigo-400 transition-colors">{entry.name}</p>
              <p className="text-xs text-gray-500">{entry.amount} {entry.unit}</p>
            </button>
            <div className="text-right flex items-center gap-2">
              <span className="text-gray-300 font-mono">{entry.kcal} kcal</span>
              <button onClick={() => onRemove(entry.id)} className="text-red-500 hover:text-red-400 p-1">
                <ion-icon name="trash-outline"></ion-icon>
              </button>
            </div>
          </li>
        ))}
        {entries.length === 0 && <p className="text-sm text-gray-500">No entries yet.</p>}
      </ul>
    </div>
  );
};


export const Home: React.FC = () => {
  const { profile, settings, currentLog, viewingDate, setViewingDate, removeFoodFromLog } = useAppContext();
  const [isAddFoodModalOpen, setIsAddFoodModalOpen] = useState(false);
  const [editingEntryInfo, setEditingEntryInfo] = useState<EditingEntryInfo | null>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const [scannedProduct, setScannedProduct] = useState<OpenFoodFactsProduct | null>(null);

  useEffect(() => {
    if (location.state?.scannedProduct) {
        setScannedProduct(location.state.scannedProduct);
        setIsAddFoodModalOpen(true);
        navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state, navigate]);

  const handleEditEntry = (info: EditingEntryInfo) => {
    setEditingEntryInfo(info);
    setIsAddFoodModalOpen(true);
  };
  
  const handleCloseModal = () => {
    setIsAddFoodModalOpen(false);
    setEditingEntryInfo(null);
    setScannedProduct(null);
  };

  const totals = useMemo(() => {
    if (!currentLog) return { kcal: 0, protein: 0, carbs: 0, fat: 0 };
    const allEntries = Object.values(currentLog.meals).flat();
    return allEntries.reduce(
      (acc, entry) => ({
        kcal: acc.kcal + entry.kcal,
        protein: acc.protein + entry.protein,
        carbs: acc.carbs + entry.carbs,
        fat: acc.fat + entry.fat,
      }),
      { kcal: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }, [currentLog]);

  const macroTargets = useMemo(() => {
    if (settings?.computedMacros) {
      return settings.computedMacros.grams;
    }
    return { protein: 0, carbs: 0, fat: 0, fiber: 0 };
  }, [settings]);

  const calorieTarget = settings?.computedMacros?.targetKcal || profile?.dailyTargetKcal || 0;
  
  const handleDateChange = (days: number) => {
    setViewingDate(addDays(viewingDate, days));
  };

  const isToday = viewingDate === getTodayYYYYMMDD();

  return (
    <div className="pb-20">
      <header className="p-4 bg-gray-800 shadow-md sticky top-0 z-10">
        <div className="flex justify-between items-center">
          <button onClick={() => handleDateChange(-1)} className="p-2 rounded-full hover:bg-gray-700"><ion-icon name="chevron-back-outline" className="text-xl"></ion-icon></button>
          <div className="text-center">
            <h2 className="text-xl font-bold">{new Date(viewingDate + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'long' })}</h2>
            <p className="text-sm text-gray-400">{viewingDate}</p>
          </div>
          <button onClick={() => handleDateChange(1)} className="p-2 rounded-full hover:bg-gray-700"><ion-icon name="chevron-forward-outline" className="text-xl"></ion-icon></button>
        </div>
        {!isToday && (
            <div className="text-center mt-2">
                <button onClick={() => setViewingDate(getTodayYYYYMMDD())} className="text-indigo-400 text-sm font-semibold">Jump to Today</button>
            </div>
        )}
      </header>

      <main className="p-4 space-y-6">
        <div className="bg-gray-800 p-6 rounded-lg">
            <div className="flex flex-col items-center">
                <ProgressRing value={totals.kcal} max={calorieTarget} label="Calories" />
            </div>
            <div className="w-full mt-6 space-y-4">
                <MacroProgressBar label="Protein" value={totals.protein} target={macroTargets.protein} color="bg-sky-500" />
                <MacroProgressBar label="Carbs" value={totals.carbs} target={macroTargets.carbs} color="bg-amber-500" />
                <MacroProgressBar label="Fat" value={totals.fat} target={macroTargets.fat} color="bg-rose-500" />
            </div>
            {settings?.fiberBenchmarkEnabled && (
                <div className="mt-4 text-center">
                    <span className="inline-block bg-gray-700 text-gray-300 text-xs font-medium px-2.5 py-1 rounded-full">
                        Fiber Benchmark: ~{macroTargets.fiber}g
                    </span>
                </div>
            )}
        </div>

        {currentLog && (
            <>
                {(Object.keys(currentLog.meals) as MealType[]).map(mealType => (
                    <MealSection 
                        key={mealType} 
                        title={mealType} 
                        entries={currentLog.meals[mealType]} 
                        onRemove={(entryId) => removeFoodFromLog(mealType, entryId)}
                        onEdit={handleEditEntry}
                    />
                ))}
            </>
        )}
      </main>
      
      <button 
        onClick={() => setIsAddFoodModalOpen(true)}
        className="fixed bottom-20 right-5 bg-indigo-600 text-white w-14 h-14 rounded-full flex items-center justify-center shadow-lg hover:bg-indigo-700 transition-transform transform hover:scale-110 z-20">
        <ion-icon name="add-outline" className="text-3xl"></ion-icon>
      </button>

      <AddFoodModal 
        isOpen={isAddFoodModalOpen} 
        onClose={handleCloseModal} 
        date={viewingDate} 
        entryToEditInfo={editingEntryInfo}
        initialFoodData={scannedProduct}
      />
    </div>
  );
};