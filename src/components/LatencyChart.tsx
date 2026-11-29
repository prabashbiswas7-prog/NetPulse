import React, {useMemo, useState} from 'react';
import type {PingSample} from '../types/network';

interface LatencyChartProps {
  samples: PingSample[];
  thresholdMs: number;
  avgPingMs: number | null;
  minPingMs: number | null;
  p95PingMs: number | null;
}

const VIEW_W = 1000;
const VIEW_H = 300;
const TOP_PAD = 16;
const BOT_PAD = 12;
const PLOT_H = VIEW_H - TOP_PAD - BOT_PAD;

export const LatencyChart: React.FC<LatencyChartProps> = ({
  samples,
  thresholdMs,
  avgPingMs,
  minPingMs,
  p95PingMs,
}) => {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const {yMax, gridTicks, points, linePath, areaPath, thresholdPct} = useMemo(() => {
    const validRtts = samples
      .map((s) => s.rttMs)
      .filter((v): v is number => v !== null);
    const maxSample = validRtts.length > 0 ? Math.max(...validRtts) : 60;
    const rawTop = Math.max(maxSample * 1.2, thresholdMs * 1.22, 100);
    const roundedMax = Math.ceil(rawTop / 25) * 25;

    const ticks = [roundedMax, Math.round(roundedMax * 0.66), Math.round(roundedMax * 0.33), 0];

    const slotCount = Math.max(samples.length - 1, 1);
    const computedPoints = samples.map((sample, idx) => {
      const xPct = samples.length <= 1 ? 100 : (idx / slotCount) * 100;
      const x = (xPct / 100) * VIEW_W;
      const clampedRtt = sample.rttMs !== null ? Math.min(sample.rttMs, roundedMax) : roundedMax;
      const ratioFromBottom = clampedRtt / roundedMax;
      const y = TOP_PAD + PLOT_H * (1 - ratioFromBottom);
      const yPct = (y / VIEW_H) * 100;
      return {
        x,
        y,
        xPct,
        yPct,
        sample,
        idx,
      };
    });

    let line = '';
    let area = '';
    let segmentStart: {x: number; y: number} | null = null;
    let prevValid: {x: number; y: number} | null = null;
    const baselineY = TOP_PAD + PLOT_H;

    for (const pt of computedPoints) {
      if (!pt.sample.ok || pt.sample.rttMs === null) {
        if (segmentStart && prevValid) {
          area += ` L ${prevValid.x.toFixed(1)} ${baselineY.toFixed(1)} L ${segmentStart.x.toFixed(1)} ${baselineY.toFixed(1)} Z`;
        }
        segmentStart = null;
        prevValid = null;
        continue;
      }

      if (!segmentStart) {
        line += ` M ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
        area += ` M ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
        segmentStart = {x: pt.x, y: pt.y};
      } else {
        line += ` L ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
        area += ` L ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
      }
      prevValid = {x: pt.x, y: pt.y};
    }

    if (segmentStart && prevValid) {
      area += ` L ${prevValid.x.toFixed(1)} ${baselineY.toFixed(1)} L ${segmentStart.x.toFixed(1)} ${baselineY.toFixed(1)} Z`;
    }

    const tY = TOP_PAD + PLOT_H * (1 - Math.min(thresholdMs, roundedMax) / roundedMax);
    const tPct = (tY / VIEW_H) * 100;

    return {
      yMax: roundedMax,
      gridTicks: ticks,
      points: computedPoints,
      linePath: line,
      areaPath: area,
      thresholdPct: tPct,
    };
  }, [samples, thresholdMs]);

  const inspected =
    selectedIndex !== null && samples[selectedIndex]
      ? samples[selectedIndex]
      : samples.length > 0
        ? samples[samples.length - 1]
        : null;

  return (
    <div className="space-y-3" data-testid="latency-chart">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <div className="flex items-center gap-2.5">
          <span>Rolling 60-probe telemetry</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-amber-400">
            Alert line {thresholdMs} ms
          </span>
        </div>
        {inspected && (
          <div className="font-mono tabular-nums text-slate-200">
            Probe #{inspected.seq}
            <span className="mx-1.5 text-slate-600">/</span>
            {inspected.ok && inspected.rttMs !== null ? (
              <span
                className={
                  inspected.rttMs >= thresholdMs
                    ? 'text-rose-400 font-semibold'
                    : 'text-emerald-400 font-semibold'
                }
              >
                {inspected.rttMs.toFixed(1)} ms
              </span>
            ) : (
              <span className="text-rose-400 font-semibold">Timeout</span>
            )}
            <span className="mx-1.5 text-slate-600">/</span>
            <span className="text-slate-400">
              {new Date(inspected.timestamp).toLocaleTimeString([], {
                hour12: false,
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}
            </span>
          </div>
        )}
      </div>

      {/* Crisp HTML-axis + full-bleed responsive SVG plot */}
      <div className="rounded-xl border border-slate-800 bg-[#0D131B] p-3 sm:p-4">
        {samples.length === 0 ? (
          <div className="flex h-[196px] sm:h-[236px] items-center justify-center text-sm text-slate-400">
            Sending initial ping probes to measure connection stability...
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-stretch gap-2.5">
              {/* Crisp native HTML Y-axis labels */}
              <div
                aria-hidden="true"
                className="flex w-8 shrink-0 flex-col justify-between py-2 text-right font-mono text-[11px] tabular-nums text-slate-500 select-none"
              >
                {gridTicks.map((tick) => (
                  <span key={tick}>{tick}</span>
                ))}
              </div>

              {/* Plot Area */}
              <div
                className="relative h-[184px] sm:h-[224px] flex-1"
                onMouseLeave={() => setSelectedIndex(null)}
              >
                {/* Horizontal gridlines */}
                {gridTicks.map((tick) => {
                  const pct =
                    ((TOP_PAD + PLOT_H * (1 - tick / yMax)) / VIEW_H) * 100;
                  return (
                    <div
                      key={tick}
                      aria-hidden="true"
                      className="pointer-events-none absolute left-0 right-0 border-t border-slate-800/90"
                      style={{top: `${pct}%`}}
                    />
                  );
                })}

                {/* Spike threshold dashed line */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-0 right-0 border-t border-dashed border-amber-500/80"
                  style={{top: `${thresholdPct}%`}}
                >
                  <span className="absolute right-1 -top-4 font-mono text-[10px] tabular-nums text-amber-400">
                    {thresholdMs} ms limit
                  </span>
                </div>

                {/* Stretched crisp SVG waveform */}
                <svg
                  viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
                  preserveAspectRatio="none"
                  className="absolute inset-0 h-full w-full overflow-visible select-none"
                  role="img"
                  aria-label={`Live latency chart showing ${samples.length} probes up to ${yMax} milliseconds`}
                >
                  <defs>
                    <linearGradient id="pitchPingArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10B981" stopOpacity="0.25" />
                      <stop offset="100%" stopColor="#10B981" stopOpacity="0.01" />
                    </linearGradient>
                  </defs>
                  {areaPath && <path d={areaPath} fill="url(#pitchPingArea)" />}
                  {linePath && (
                    <path
                      d={linePath}
                      fill="none"
                      stroke="#10B981"
                      strokeWidth="2.5"
                      vectorEffect="non-scaling-stroke"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                  )}
                </svg>

                {/* Non-distorted HTML point markers + interactive inspection overlay */}
                {points.map((pt) => {
                  const isTimeout = !pt.sample.ok || pt.sample.rttMs === null;
                  const isSpike = !isTimeout && (pt.sample.rttMs ?? 0) >= thresholdMs;
                  const isHovered = selectedIndex === pt.idx;
                  const isLast = pt.idx === points.length - 1;
                  const showDot = isSpike || isTimeout || isHovered || isLast;

                  return (
                    <div
                      key={pt.sample.seq}
                      onMouseEnter={() => setSelectedIndex(pt.idx)}
                      onClick={() => setSelectedIndex(pt.idx)}
                      className="absolute inset-y-0 cursor-pointer"
                      style={{
                        left: `${pt.xPct}%`,
                        width: `${Math.max(100 / Math.max(samples.length, 12), 2.5)}%`,
                        transform: 'translateX(-50%)',
                      }}
                    >
                      {isTimeout && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-y-2 left-1/2 w-0 -translate-x-1/2 border-l-2 border-dashed border-rose-500"
                        />
                      )}
                      {showDot && (
                        <span
                          aria-hidden="true"
                          className={`absolute left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#0D131B] ${
                            isHovered ? 'h-3 w-3' : 'h-2.5 w-2.5'
                          } ${isTimeout || isSpike ? 'bg-rose-500' : 'bg-emerald-400'}`}
                          style={{top: `${pt.yPct}%`}}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Crisp X-axis footer */}
            <div className="flex items-center justify-between pl-10 font-mono text-[11px] text-slate-500">
              <span>Oldest</span>
              <span>Live</span>
            </div>
          </div>
        )}
      </div>

      {/* Baseline statistical footer strip */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-400 font-mono tabular-nums">
        <span>
          Min <strong className="text-slate-200">{minPingMs !== null ? `${minPingMs} ms` : '—'}</strong>
        </span>
        <span>
          Avg <strong className="text-slate-200">{avgPingMs !== null ? `${avgPingMs} ms` : '—'}</strong>
        </span>
        <span>
          P95 <strong className="text-slate-200">{p95PingMs !== null ? `${p95PingMs} ms` : '—'}</strong>
        </span>
        <span>
          Samples <strong className="text-slate-200">{samples.length}</strong>
        </span>
      </div>
    </div>
  );
};
