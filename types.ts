
export type Gender = "male" | "female";
export type MealType = "breakfast" | "lunch" | "dinner" | "snacks";

export interface Profile {
  id: "singleton";
  age: number;
  gender: Gender;
  heightCm: number;
  weightKg: number;
  activityDial: number; // 0-10
  // Derived fields
  activityFactor: number;
  bmr: number;
  tdee: number;
  dailyTargetKcal: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface WeightEntry {
  id?: number;
  date: string; // "YYYY-MM-DD"
  weightKg: number;
  note?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type FoodUnit = "g" | "kg" | "ml" | "l" | "cup" | "oz" | "serving";

export interface Ingredient {
  source: "openfoodfacts" | "manual" | "fromLog" | "custom";
  refId?: string; // e.g., Open Food Facts code
  name: string;
  amount: number;
  unit: FoodUnit;
  // Base nutrients per 100g/ml
  kcal100?: number;
  protein100?: number;
  carbs100?: number;
  fat100?: number;
}

export interface Recipe {
  id: string; // uuid
  name: string;
  notes?: string;
  ingredients: Ingredient[];
  totals: { kcal: number; protein: number; carbs: number; fat: number };
  servings: number;
  perServing: { kcal: number; protein: number; carbs: number; fat: number };
  createdAt?: string;
  updatedAt?: string;
}

export interface CustomFood {
    id: string; // uuid
    name: string;
    brand: string;
    nutrientsPer100: {
        kcal: number;
        protein: number;
        carbs: number;
        fat: number;
        sugar?: number;
        fiber?: number;
    }
}


export interface FoodEntry {
  id: string; // uuid
  type: "food" | "recipe";
  source: "openfoodfacts" | "manual" | "recipe" | "custom";
  name: string;
  refId?: string; // Open Food Facts code or recipe ID
  amount: number;
  unit: FoodUnit;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  createdAt: string;
  // Base nutrients are essential for editing entries
  baseNutrients: {
    kcal: number;
    protein: number;
    carbs: number;
    fat: number;
  };
}

export interface DailyLog {
  date: string; // "YYYY-MM-DD"
  meals: {
    breakfast: FoodEntry[];
    lunch: FoodEntry[];
    dinner: FoodEntry[];
    snacks: FoodEntry[];
  };
}

// For editing a food entry
export interface EditingEntryInfo {
  entry: FoodEntry;
  meal: MealType;
}


// --- New Macro Settings Types ---
export type MacroMethod = "AMDR" | "BW_ANCHORED" | "MANUAL";
export type MacroPreset = "BALANCED" | "HIGHER_PROTEIN" | "LOWER_FAT" | "HIGHER_CARB" | "CUSTOM";

export interface ComputedMacros {
  targetKcal: number;
  grams: { protein: number; carbs: number; fat: number; fiber: number };
  percent: { protein: number; carbs: number; fat: number };
  amdrCompliance: boolean;
}

export interface Settings {
  id: "singleton";
  macroMethod: MacroMethod;
  macroPreset: MacroPreset;
  customPct?: { carbs: number; protein: number; fat: number };
  customGrams?: { protein: number; carbs: number; fat: number };
  proteinGPerKg?: number;
  fatPctBw?: number; // Fat Pct for Bodyweight anchored method
  fiberBenchmarkEnabled: boolean;
  computedMacros: ComputedMacros | null;
}

// --- End New Types ---


export interface AppState {
  profile: Profile | null;
  settings: Settings | null;
  currentLog: DailyLog | null;
  weights: WeightEntry[];
  recipes: Recipe[];
  customFoods: CustomFood[];
  loggedFoodsHistory: FoodEntry[];
}

export interface AppContextType extends AppState {
  isInitialized: boolean;
  viewingDate: string; // "YYYY-MM-DD"
  setViewingDate: (date: string) => void;
  saveProfile: (profile: Profile) => Promise<void>;
  saveSettings: (settings: Partial<Omit<Settings, 'id' | 'computedMacros'>>) => Promise<void>;
  addWeightEntry: (entry: Omit<WeightEntry, 'date'>) => Promise<void>;
  addFoodToLog: (meal: MealType, entry: FoodEntry) => Promise<void>;
  updateFoodEntry: (meal: MealType, entryId: string, updatedEntry: FoodEntry) => Promise<void>;
  removeFoodFromLog: (meal: MealType, entryId: string) => Promise<void>;
  saveRecipe: (recipe: Recipe) => Promise<void>;
  deleteRecipe: (recipeId: string) => Promise<void>;
  saveCustomFood: (food: CustomFood) => Promise<void>;
  exportData: () => Promise<void>;
  importData: (json: string) => Promise<void>;
}

export interface OpenFoodFactsProduct {
    code: string;
    product_name: string;
    brands: string;
    serving_size?: string;
    image_front_small_url?: string;
    nutriments: {
        "energy-kcal_100g"?: number;
        "energy_100g"?: number; // kJ
        "proteins_100g"?: number;
        "carbohydrates_100g"?: number;
        "fat_100g"?: number;
        "sugars_100g"?: number;
        "fiber_100g"?: number;
    };
    category_tags?: string[];
}

export interface BarcodeCacheEntry {
  codeRaw: string;
  codeEan13: string;
  format: string;
  product: OpenFoodFactsProduct;
  fetchedAt: number; // epoch ms
}