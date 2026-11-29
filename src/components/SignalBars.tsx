import React from 'react';

interface SignalBarsProps {
  bars: 1 | 2 | 3 | 4 | 5;
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
}

export const SignalBars: React.FC<SignalBarsProps> = ({
  bars,
  size = 'md',
  showText = true,
}) => {
  const activeColor =
    bars >= 4 ? 'bg-emerald-500' : bars === 3 ? 'bg-amber-500' : 'bg-rose-500';
  const textColor =
    bars >= 4 ? 'text-emerald-400' : bars === 3 ? 'text-amber-400' : 'text-rose-400';

  const heights =
    size === 'lg'
      ? ['h-3', 'h-4.5', 'h-6', 'h-7.5', 'h-9']
      : size === 'sm'
        ? ['h-1.5', 'h-2.5', 'h-3.5', 'h-4.5', 'h-5.5']
        : ['h-2', 'h-3', 'h-4', 'h-5.5', 'h-7'];

  const barWidth = size === 'lg' ? 'w-2' : size === 'sm' ? 'w-1' : 'w-1.5';

  return (
    <div
      className="inline-flex items-end gap-2.5"
      role="img"
      aria-label={`eFootball connection rating: ${bars} out of 5 bars`}
    >
      <div className="flex items-end gap-1">
        {[1, 2, 3, 4, 5].map((level, index) => (
          <span
            key={level}
            className={`${barWidth} ${heights[index]} rounded-[2px] transition-colors ${
              level <= bars ? activeColor : 'bg-slate-800'
            }`}
          />
        ))}
      </div>
      {showText && (
        <span className={`font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${textColor}`}>
          {bars}/5 Bars
        </span>
      )}
    </div>
  );
};
