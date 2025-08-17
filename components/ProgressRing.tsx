
import React from 'react';

interface ProgressRingProps {
  value: number;
  max: number;
  label: string;
}

export const ProgressRing: React.FC<ProgressRingProps> = ({ value, max, label }) => {
  const size = 200;
  const strokeWidth = 15;
  const center = size / 2;
  const radius = center - strokeWidth / 2;
  const circumference = 2 * Math.PI * radius;
  
  const progress = max > 0 ? (value / max) : 0;
  const offset = circumference - Math.min(progress, 1) * circumference;
  
  const color = progress > 1 ? 'stroke-red-500' : 'stroke-indigo-500';

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg className="absolute" width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle
          className="stroke-gray-700"
          strokeWidth={strokeWidth}
          fill="transparent"
          r={radius}
          cx={center}
          cy={center}
        />
        <circle
          className={`transition-all duration-500 ${color}`}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          fill="transparent"
          r={radius}
          cx={center}
          cy={center}
          style={{ transform: 'rotate(-90deg)', transformOrigin: 'center' }}
        />
      </svg>
      <div className="text-center">
        <span className="text-4xl font-bold">{Math.round(value)}</span>
        <span className="text-gray-400">/{max}</span>
        <p className="text-sm text-gray-400">{label}</p>
      </div>
    </div>
  );
};
