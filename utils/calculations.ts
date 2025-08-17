
import { Profile, Gender } from '../types';

interface BmrArgs {
  gender: Gender;
  weightKg: number;
  heightCm: number;
  age: number;
}

export const computeBmr = ({ gender, weightKg, heightCm, age }: BmrArgs): number => {
  if (gender === 'male') {
    return 66.47 + (13.75 * weightKg) + (5 * heightCm) - (6.75 * age);
  } else {
    return 655.1 + (9.56 * weightKg) + (1.85 * heightCm) - (4.68 * age);
  }
};

const smoothstep = (t: number): number => {
  const t_clamped = Math.max(0, Math.min(1, t));
  return t_clamped * t_clamped * (3 - 2 * t_clamped);
};

export const activityFactor = (dialValue: number): number => {
  const t = dialValue / 10;
  const s = smoothstep(t);
  const factor = 1.20 + (1.725 - 1.20) * s;
  return Number(factor.toFixed(4));
};

export const computeTdee = (bmr: number, factor: number): number => {
  return bmr * factor;
};

export const computeDailyTarget = (tdee: number): number => {
  const target = Math.round(tdee - 500);
  return Math.max(0, target);
};

export const recalculateProfileMetrics = (profile: Omit<Profile, 'id'>): Omit<Profile, 'id'> => {
  const bmr = computeBmr(profile);
  const factor = activityFactor(profile.activityDial);
  const tdee = computeTdee(bmr, factor);
  const dailyTargetKcal = computeDailyTarget(tdee);
  
  return {
    ...profile,
    bmr,
    activityFactor: factor,
    tdee,
    dailyTargetKcal,
  };
};
