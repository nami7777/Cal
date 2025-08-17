
import type { MacroMethod, Profile, ComputedMacros } from '../types';

// --- Helper Functions ---
const round = (num: number, precision = 0) => {
    const factor = Math.pow(10, precision);
    return Math.round(num * factor) / factor;
};
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (t: number): number => {
  const t_clamped = clamp(t, 0, 1);
  return t_clamped * t_clamped * (3 - 2 * t_clamped);
};


// --- AMDR Validation ---
const AMDR = {
    carbs: { min: 45, max: 65 },
    protein: { min: 10, max: 35 },
    fat: { min: 20, max: 35 },
};

const checkAmdrCompliance = (percent: { protein: number, carbs: number, fat: number }): boolean => {
    return (
        percent.carbs >= AMDR.carbs.min && percent.carbs <= AMDR.carbs.max &&
        percent.protein >= AMDR.protein.min && percent.protein <= AMDR.protein.max &&
        percent.fat >= AMDR.fat.min && percent.fat <= AMDR.fat.max
    );
};


// --- Main Calculation Engine ---
interface MacroOptions {
    amdr?: { carbs: number; protein: number; fat: number };
    gPerKg?: number;
    fatPctBw?: number;
    manualGrams?: { protein: number; carbs: number; fat: number };
}

export const computeMacroTargets = (
    method: MacroMethod,
    dailyTargetKcal: number,
    profile: Pick<Profile, 'weightKg' | 'activityDial'>,
    opts: MacroOptions
): ComputedMacros => {
    
    let grams = { protein: 0, carbs: 0, fat: 0 };
    let percent = { protein: 0, carbs: 0, fat: 0 };
    let finalTargetKcal = dailyTargetKcal;

    if (method === 'AMDR' && opts.amdr) {
        const { carbs, protein, fat } = opts.amdr;
        const proteinKcal = finalTargetKcal * (protein / 100);
        const fatKcal = finalTargetKcal * (fat / 100);
        const carbKcal = finalTargetKcal - proteinKcal - fatKcal;

        grams.protein = round(proteinKcal / 4);
        grams.fat = round(fatKcal / 9);
        grams.carbs = round(carbKcal / 4);
        
        percent = { protein, carbs, fat };

    } else if (method === 'BW_ANCHORED' && opts.gPerKg !== undefined && opts.fatPctBw !== undefined) {
        grams.protein = round(profile.weightKg * opts.gPerKg);
        const proteinKcal = grams.protein * 4;

        const fatKcal = finalTargetKcal * (opts.fatPctBw / 100);
        grams.fat = round(fatKcal / 9);

        const carbKcal = finalTargetKcal - proteinKcal - fatKcal;
        grams.carbs = carbKcal > 0 ? round(carbKcal / 4) : 0;

        percent.protein = round((proteinKcal / finalTargetKcal) * 100, 1);
        percent.fat = round((fatKcal / finalTargetKcal) * 100, 1);
        percent.carbs = round(100 - percent.protein - percent.fat, 1);
    } else if (method === 'MANUAL' && opts.manualGrams) {
        grams.protein = opts.manualGrams.protein || 0;
        grams.carbs = opts.manualGrams.carbs || 0;
        grams.fat = opts.manualGrams.fat || 0;
        
        const proteinKcal = grams.protein * 4;
        const fatKcal = grams.fat * 9;
        const carbKcal = grams.carbs * 4;
        
        finalTargetKcal = proteinKcal + fatKcal + carbKcal;

        if (finalTargetKcal > 0) {
            percent.protein = round((proteinKcal / finalTargetKcal) * 100, 1);
            percent.fat = round((fatKcal / finalTargetKcal) * 100, 1);
            percent.carbs = round(100 - percent.protein - percent.fat, 1);
        }
    }
    
    if (finalTargetKcal <= 0) {
        return {
            targetKcal: 0,
            grams: { protein: 0, carbs: 0, fat: 0, fiber: 0 },
            percent: { protein: 0, carbs: 0, fat: 0 },
            amdrCompliance: true,
        };
    }

    const amdrCompliance = checkAmdrCompliance(percent);
    const fiber = round(14 * (finalTargetKcal / 1000));

    return {
        targetKcal: round(finalTargetKcal),
        grams: { ...grams, fiber },
        percent,
        amdrCompliance,
    };
};

export const getGPerKgFromActivity = (activityDial: number): number => {
    const t = activityDial / 10;
    const s = smoothstep(t);
    const gPerKg = lerp(0.8, 2.0, s);
    return round(gPerKg, 2);
};