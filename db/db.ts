
import Dexie, { type Table } from 'dexie';
import type { Profile, WeightEntry, Recipe, DailyLog, Settings, CustomFood, BarcodeCacheEntry } from '../types';

export class NutriTrackDB extends Dexie {
  profile!: Table<Profile, string>;
  weights!: Table<WeightEntry, number>;
  recipes!: Table<Recipe, string>;
  dailyLogs!: Table<DailyLog, string>;
  settings!: Table<Settings, string>;
  customFoods!: Table<CustomFood, string>;
  barcodeCache!: Table<BarcodeCacheEntry, string>;

  constructor() {
    super('caltrack_v1');
  }
}

export const db = new NutriTrackDB();

db.version(1).stores({
  profile: 'id', // "singleton"
  weights: '++id, date',
  recipes: '++id, name',
  dailyLogs: 'date', // YYYY-MM-DD
});

db.version(2).stores({
  settings: 'id', // "singleton"
});

db.version(3).stores({
    customFoods: 'id, name', // New table for custom foods
    recipes: 'id, name' // Changed primary key to string for UUID
}).upgrade(tx => {
    // Dexie handles schema changes, but if we changed key type, migration might be needed for existing data.
    // For this case, we assume a fresh start or simple schema addition is fine.
});

db.version(4).stores({
    barcodeCache: 'codeEan13, fetchedAt' // New table for barcode cache
});
