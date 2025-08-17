
import type { OpenFoodFactsProduct } from '../types';

const API_URL = 'https://world.openfoodfacts.org/cgi/search.pl';

const fallbackFoods: OpenFoodFactsProduct[] = [
    { code: 'manual_apple', product_name: 'Apple (Manual)', brands: 'Generic', nutriments: { 'energy-kcal_100g': 52, 'proteins_100g': 0.3, 'carbohydrates_100g': 14, 'fat_100g': 0.2 }},
    { code: 'manual_chicken_breast', product_name: 'Chicken Breast (Manual)', brands: 'Generic', nutriments: { 'energy-kcal_100g': 165, 'proteins_100g': 31, 'carbohydrates_100g': 0, 'fat_100g': 3.6 }},
    { code: 'manual_rice', product_name: 'Rice, white, cooked (Manual)', brands: 'Generic', nutriments: { 'energy-kcal_100g': 130, 'proteins_100g': 2.7, 'carbohydrates_100g': 28, 'fat_100g': 0.3 }},
    { code: 'manual_olive_oil', product_name: 'Olive Oil (Manual)', brands: 'Generic', nutriments: { 'energy-kcal_100g': 884, 'proteins_100g': 0, 'carbohydrates_100g': 0, 'fat_100g': 100 }},
];

const parseNutrient = (value: any): number => {
  if (value === null || value === undefined || value === '') return 0;
  const num = parseFloat(String(value));
  return isNaN(num) ? 0 : num;
};


export const searchFood = async (query: string): Promise<OpenFoodFactsProduct[]> => {
  if (!navigator.onLine) {
    return Promise.resolve(fallbackFoods);
  }
  
  const fields = 'product_name,brands,serving_size,nutriments,image_front_small_url,code,category_tags';
  const url = `${API_URL}?search_terms=${encodeURIComponent(query)}&search_simple=1&action=process&json=1&page_size=20&fields=${fields}`;

  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error('Network response was not ok');
    }
    const data = await response.json();
    
    return (data.products || []).map((p: any) => {
      const nut = p.nutriments || {};
      const kcalFromKj = parseNutrient(nut.energy_100g) / 4.184;

      return {
        ...p,
        nutriments: {
          'energy-kcal_100g': parseNutrient(nut['energy-kcal_100g']) || kcalFromKj,
          'proteins_100g': parseNutrient(nut.proteins_100g),
          'carbohydrates_100g': parseNutrient(nut.carbohydrates_100g),
          'fat_100g': parseNutrient(nut.fat_100g),
          'sugars_100g': parseNutrient(nut.sugars_100g),
          'fiber_100g': parseNutrient(nut.fiber_100g),
        }
      };
    }).filter((p: OpenFoodFactsProduct) => p.nutriments['energy-kcal_100g'] && p.product_name);

  } catch (error) {
    console.error("Failed to fetch food data, returning fallback list.", error);
    return fallbackFoods;
  }
};

export const getProductByBarcode = async (ean13: string, signal?: AbortSignal): Promise<OpenFoodFactsProduct | null> => {
    if (!navigator.onLine) {
        return null;
    }
    const url = `https://world.openfoodfacts.org/api/v2/product/${ean13}.json`;
    try {
        const response = await fetch(url, {
            headers: { 'User-Agent': 'NutriTrack/1.0 (nutritrack-pwa-user@example.com)' },
            signal,
        });
        if (!response.ok) {
            console.error(`OFF request failed with status: ${response.status}`);
            return null;
        }
        const data = await response.json();
        if (data.status !== 1 || !data.product) {
            console.log(`Product with barcode ${ean13} not found on OFF.`);
            return null;
        }
        
        const p = data.product;
        const nut = p.nutriments || {};
        const kcalFromKj = parseNutrient(nut.energy_100g) / 4.184;

        return {
            code: data.code,
            product_name: p.product_name || 'Unknown Product',
            brands: p.brands || '',
            serving_size: p.serving_size,
            image_front_small_url: p.image_front_small_url,
            category_tags: p.category_tags,
            nutriments: {
                'energy-kcal_100g': parseNutrient(nut['energy-kcal_100g']) || kcalFromKj,
                'proteins_100g': parseNutrient(nut.proteins_100g),
                'carbohydrates_100g': parseNutrient(nut.carbohydrates_100g),
                'fat_100g': parseNutrient(nut.fat_100g),
                'sugars_100g': parseNutrient(nut.sugars_100g),
                'fiber_100g': parseNutrient(nut.fiber_100g),
            }
        };
    } catch (error) {
        if (error instanceof DOMException && error.name !== 'AbortError') {
            console.error("Failed to fetch product by barcode:", error);
        }
        return null;
    }
};
