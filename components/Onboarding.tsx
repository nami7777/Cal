
import React, { useState } from 'react';
import { useAppContext } from '../context/AppContext';
import { Dial } from './Dial';
import { Button } from './common/Button';
import { Input } from './common/Input';
import type { Gender, Profile } from '../types';
import { activityFactor } from '../utils/calculations';

export const Onboarding: React.FC = () => {
  const { saveProfile } = useAppContext();
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    age: 25,
    gender: 'female' as Gender,
    heightCm: 170,
    weightKg: 65,
    activityDial: 5,
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    setFormData(prev => ({ ...prev, [name]: type === 'number' ? parseFloat(value) : value }));
  };
  
  const handleDialChange = (value: number) => {
    setFormData(prev => ({ ...prev, activityDial: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) {
        setStep(2);
    } else {
        const profileData: Omit<Profile, 'id'> = {
            ...formData,
            bmr: 0, tdee: 0, dailyTargetKcal: 0, activityFactor: 0 // Will be calculated in saveProfile
        };
        saveProfile(profileData as Profile);
    }
  };

  return (
    <div className="fixed inset-0 bg-gray-900 z-50 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-gray-800 p-8 rounded-lg shadow-lg">
        <h1 className="text-3xl font-bold text-center mb-2 text-indigo-400">Welcome to NutriTrack</h1>
        <p className="text-center text-gray-400 mb-6">Let's set up your profile to get started.</p>
        
        <form onSubmit={handleSubmit} className="space-y-6">
          {step === 1 && (
            <>
              <Input label="Age (years)" id="age" name="age" type="number" value={formData.age} onChange={handleChange} min="13" max="120" required />
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1">Gender</label>
                <select name="gender" value={formData.gender} onChange={handleChange} className="w-full bg-gray-800 border border-gray-600 rounded-md px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500">
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                </select>
              </div>
              <Input label="Height (cm)" id="heightCm" name="heightCm" type="number" value={formData.heightCm} onChange={handleChange} required />
              <Input label="Weight (kg)" id="weightKg" name="weightKg" type="number" step="0.1" value={formData.weightKg} onChange={handleChange} required />
              <Button type="submit" className="w-full">Next</Button>
            </>
          )}

          {step === 2 && (
            <div className="flex flex-col items-center">
              <label className="text-lg text-center font-medium text-gray-300 mb-4">How regularly do you exercise per week?</label>
              <Dial value={formData.activityDial} onChange={handleDialChange} />
              <div className="mt-4 text-center">
                <p className="text-gray-400">0 = Sedentary, 10 = Very Active</p>
                <p className="text-lg font-semibold text-indigo-400 mt-2">Activity Factor: {activityFactor(formData.activityDial)}</p>
              </div>
              <div className="flex w-full gap-4 mt-8">
                <Button type="button" variant="secondary" onClick={() => setStep(1)} className="w-full">Back</Button>
                <Button type="submit" className="w-full">Finish Setup</Button>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
