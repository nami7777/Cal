
import React, { useState, useRef, useCallback, useEffect } from 'react';

interface DialProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
}

export const Dial: React.FC<DialProps> = ({ value, onChange, min = 0, max = 10, step = 1 }) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const size = 200;
  const center = size / 2;
  const strokeWidth = 20;
  const radius = center - strokeWidth;

  const angleToValue = useCallback((angle: number) => {
    const totalSteps = (max - min) / step;
    let val = Math.round((angle / 360) * totalSteps) * step + min;
    return Math.max(min, Math.min(max, val));
  }, [min, max, step]);

  const valueToAngle = useCallback((val: number) => {
    const totalSteps = (max - min) / step;
    return ((val - min) / totalSteps) * 360;
  }, [min, max, step]);
  
  const handleMouseMove = useCallback((event: MouseEvent | TouchEvent) => {
    if (!isDragging || !svgRef.current) return;
    const svg = svgRef.current;
    const rect = svg.getBoundingClientRect();
    
    let clientX, clientY;
    if ('touches' in event) {
        clientX = event.touches[0].clientX;
        clientY = event.touches[0].clientY;
    } else {
        clientX = event.clientX;
        clientY = event.clientY;
    }
    
    const x = clientX - rect.left - center;
    const y = clientY - rect.top - center;
    let angle = (Math.atan2(y, x) * 180) / Math.PI + 90;
    if (angle < 0) angle += 360;
    
    onChange(angleToValue(angle));
  }, [isDragging, center, onChange, angleToValue]);

  const handleMouseUp = useCallback(() => setIsDragging(false), []);
  
  useEffect(() => {
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('touchmove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('touchend', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('touchmove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('touchend', handleMouseUp);
    };
  }, [handleMouseMove, handleMouseUp]);
  
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
        onChange(Math.min(max, value + step));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        onChange(Math.max(min, value - step));
    }
  };

  const angle = valueToAngle(value);

  return (
    <div
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className="focus:outline-none focus:ring-2 focus:ring-indigo-500 rounded-full"
      role="slider"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
    >
      <svg
        ref={svgRef}
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="cursor-pointer"
        onMouseDown={() => setIsDragging(true)}
        onTouchStart={() => setIsDragging(true)}
      >
        <circle cx={center} cy={center} r={radius} stroke="#374151" strokeWidth={strokeWidth} fill="none" />
        <path
          d={`M ${center + radius * Math.sin(0)} ${center - radius * Math.cos(0)} A ${radius} ${radius} 0 ${angle > 180 ? 1 : 0} 1 ${center + radius * Math.sin(angle * Math.PI / 180)} ${center - radius * Math.cos(angle * Math.PI / 180)}`}
          stroke="url(#gradient)"
          strokeWidth={strokeWidth}
          fill="none"
          strokeLinecap="round"
        />
        <defs>
          <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#4f46e5" />
            <stop offset="100%" stopColor="#a78bfa" />
          </linearGradient>
        </defs>
        <circle
            cx={center + radius * Math.sin(angle * Math.PI / 180)}
            cy={center - radius * Math.cos(angle * Math.PI / 180)}
            r={strokeWidth / 2}
            fill="#fff"
        />
        <text x={center} y={center} textAnchor="middle" dy=".3em" fontSize="48" fontWeight="bold" fill="#fff">
          {value}
        </text>
      </svg>
    </div>
  );
};
