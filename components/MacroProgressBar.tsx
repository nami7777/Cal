
import React from 'react';

interface MacroProgressBarProps {
  label: string;
  value: number;
  target: number;
  color: string;
}

export const MacroProgressBar: React.FC<MacroProgressBarProps> = ({ label, value, target, color }) => {
  const numericValue = Number(value) || 0;
  const numericTarget = Number(target) || 0;
  const percentage = numericTarget > 0 ? Math.min((numericValue / numericTarget) * 100, 100) : 0;

  return (
    <div>
      <div className="flex justify-between mb-1 text-sm font-medium">
        <span className="text-gray-300">{label}</span>
        <span className="text-gray-400">{numericValue.toFixed(1)}g / {numericTarget.toFixed(1)}g</span>
      </div>
      <div className="w-full bg-gray-700 rounded-full h-2.5">
        <div 
          className={`${color} h-2.5 rounded-full transition-all duration-500`} 
          style={{ width: `${percentage}%` }}
        ></div>
      </div>
    </div>
  );
};
