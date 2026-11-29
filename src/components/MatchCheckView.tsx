import React, {useEffect, useRef, useState} from 'react';
import {AlertTriangle, CheckCircle2, OctagonAlert, Play, Square} from 'lucide-react';
import type {
  ConnectionMeta,
  MonitorSettings,
  PingSample,
  SessionRecord,
  StabilitySummary,
} from '../types/network';
import {generateDiagnosticsAdvice, summarizeStability} from '../utils/networkMetrics';
import {formatConnectionLabel, runSingleProbe} from '../utils/probeClient';
import {SignalBars} from './SignalBars';

interface MatchCheckViewProps {
  settings: MonitorSettings;
  connectionMeta: ConnectionMeta;
  onCompleteCheck: (record: SessionRecord) => void;
}

type CheckPhase = 'idle' | 'running' | 'complete';

export const MatchCheckView: React.FC<MatchCheckViewProps> = ({
  settings,
  connectionMeta,
  onCompleteCheck,
}) => {
  const [durationSec, setDurationSec] = useState<5 | 15>(15);
  const [phase, setPhase] = useState<CheckPhase>('idle');
  const [progressPct, setProgressPct] = useState(0);
  const [checkSamples, setCheckSamples] = useState<PingSample[]>([]);
  const [resultSummary, setResultSummary] = useState<StabilitySummary | null>(null);

  const cancelledRef = useRef(false);

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
    };
  }, []);

  const startMatchCheck = async () => {
    cancelledRef.current = false;
    setPhase('running');
    setProgressPct(0);
    setCheckSamples([]);
    setResultSummary(null);

    const totalProbes = durationSec === 5 ? 12 : 30;
    const collected: PingSample[] = [];

    for (let i = 1; i <= totalProbes; i += 1) {
      if (cancelledRef.current) return;
      // Mix standard echo probes with every 5th probe being a bufferbloat burst probe
      const mode = i % 5 === 0 ? 'burst' : 'echo';
      const sample = await runSingleProbe(i, mode);
      if (cancelledRef.current) return;

      collected.push(sample);
      setCheckSamples([...collected]);
      setProgressPct(Math.round((i / totalProbes) * 100));

      if (i < totalProbes) {
        await new Promise((resolve) => window.setTimeout(resolve, durationSec === 5 ? 250 : 380));
      }
    }

    if (cancelledRef.current) return;

    const finalSummary = summarizeStability(collected, settings);
    setResultSummary(finalSummary);
    setPhase('complete');

    const record: SessionRecord = {
      id: `check-${Date.now()}`,
      name: `Pre-Match ${durationSec}s Check`,
      kind: 'match-check',
      createdAt: Date.now(),
      durationSec,
      connectionLabel: formatConnectionLabel(connectionMeta),
      probeMode: 'burst',
      avgPingMs: finalSummary.avgPingMs ?? 0,
      jitterMs: finalSummary.jitterMs,
      maxPingMs: finalSummary.maxPingMs ?? 0,
      packetLossPct: finalSummary.packetLossPct,
      spikeCount: finalSummary.spikeCount,
      bars: finalSummary.bars,
      tier: finalSummary.tier,
      sampleSeries: collected.map((s) => (s.rttMs !== null ? Math.round(s.rttMs) : 250)),
    };

    onCompleteCheck(record);
  };

  const stopCheck = () => {
    cancelledRef.current = true;
    setPhase('idle');
    setProgressPct(0);
  };

  const liveSummary =
    phase === 'complete' && resultSummary
      ? resultSummary
      : summarizeStability(checkSamples, settings);

  const tips =
    phase === 'complete' && resultSummary
      ? generateDiagnosticsAdvice(resultSummary, connectionMeta.type ?? connectionMeta.effectiveType)
      : [];

  const criteria = resultSummary
    ? [
        {
          label: 'Base Ping',
          value: `${resultSummary.avgPingMs?.toFixed(1) ?? '—'} ms`,
          target: '< 55 ms ideal',
          status:
            (resultSummary.avgPingMs ?? 999) < 55
              ? 'pass'
              : (resultSummary.avgPingMs ?? 999) < 90
                ? 'warn'
                : 'fail',
        },
        {
          label: 'Jitter Stability',
          value: `${resultSummary.jitterMs.toFixed(1)} ms`,
          target: '< 12 ms ideal',
          status:
            resultSummary.jitterMs < 12
              ? 'pass'
              : resultSummary.jitterMs < 24
                ? 'warn'
                : 'fail',
        },
        {
          label: 'Packet Delivery',
          value: `${(100 - resultSummary.packetLossPct).toFixed(1)}%`,
          target: '100% required',
          status:
            resultSummary.packetLossPct === 0
              ? 'pass'
              : resultSummary.packetLossPct < 2
                ? 'warn'
                : 'fail',
        },
        {
          label: 'Spikes Above Limit',
          value: `${resultSummary.spikeCount}`,
          target: `0 above ${settings.pingThresholdMs} ms`,
          status:
            resultSummary.spikeCount === 0
              ? 'pass'
              : resultSummary.spikeCount <= 2
                ? 'warn'
                : 'fail',
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-50">
            Pre-Match eFootball Stability Check
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Run a rapid burst-stress check before entering eFootball Divisions to catch hidden jitter or bufferbloat.
          </p>
        </div>

        <div
          role="group"
          aria-label="Test duration"
          className="inline-flex items-center gap-1 rounded-lg bg-[#121821] p-1 border border-slate-800"
        >
          {([5, 15] as const).map((sec) => (
            <button
              key={sec}
              type="button"
              disabled={phase === 'running'}
              onClick={() => setDurationSec(sec)}
              aria-pressed={durationSec === sec}
              className={`min-h-[40px] rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors disabled:opacity-50 ${
                durationSec === sec
                  ? 'bg-slate-800 text-slate-50'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {sec === 5 ? 'Fast 5s Check' : 'Full 15s Check'}
            </button>
          ))}
        </div>
      </div>

      {/* Main Test Runner Panel */}
      <section className="rounded-2xl border border-slate-800 bg-[#121821] p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-400">
              Active link · {formatConnectionLabel(connectionMeta)}
            </p>
            <h2 className="font-display text-2xl font-bold tracking-wide text-slate-50">
              {phase === 'idle' && `Ready for ${durationSec}-Second Stress Test`}
              {phase === 'running' && `Probing network stability (${progressPct}%)`}
              {phase === 'complete' && resultSummary?.verdictTitle}
            </h2>
          </div>

          {phase === 'running' ? (
            <button
              type="button"
              onClick={stopCheck}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-5 py-2.5 text-sm font-semibold text-rose-300 hover:bg-rose-500/20 whitespace-nowrap"
            >
              <Square className="h-4 w-4" aria-hidden="true" />
              <span>Cancel Check</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void startMatchCheck()}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-emerald-500 px-6 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400 whitespace-nowrap"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>
                {phase === 'complete'
                  ? `Run ${durationSec}s Check Again`
                  : `Run ${durationSec}s Match Check`}
              </span>
            </button>
          )}
        </div>

        {/* Progress Bar */}
        <div className="space-y-2">
          <div
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Pre-match stability check progress"
            className="h-2.5 w-full overflow-hidden rounded-full bg-[#0B0F14] border border-slate-800"
          >
            <div
              className="h-full bg-emerald-500 transition-transform duration-150 origin-left"
              style={{transform: `scaleX(${progressPct / 100})`}}
            />
          </div>
          <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-400">
            <span>{checkSamples.length} probes completed</span>
            <span>
              Live jitter: {liveSummary.jitterMs.toFixed(1)} ms · Avg:{' '}
              {liveSummary.avgPingMs !== null ? `${liveSummary.avgPingMs.toFixed(1)} ms` : '—'}
            </span>
          </div>
        </div>

        {/* Idle Explanation */}
        {phase === 'idle' && (
          <div className="grid grid-cols-1 gap-4 border-t border-slate-800/80 pt-5 sm:grid-cols-3 text-sm text-slate-300">
            <div>
              <p className="font-semibold text-slate-100">1. Rapid Echo Probing</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Fires back-to-back RTT checks to reveal subtle millisecond swings that normal speed tests hide.
              </p>
            </div>
            <div>
              <p className="font-semibold text-slate-100">2. Bufferbloat Bursts</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Injects 3-packet micro-bursts every 5th sample to expose router queueing spikes under load.
              </p>
            </div>
            <div>
              <p className="font-semibold text-slate-100">3. Actionable Match Verdict</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Scores your line on eFootball&apos;s 1–5 bar scale and saves the result automatically to Sessions.
              </p>
            </div>
          </div>
        )}

        {/* Complete Results Breakdown */}
        {phase === 'complete' && resultSummary && (
          <div className="space-y-6 border-t border-slate-800/80 pt-6" data-testid="match-check-results">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm text-slate-300">{resultSummary.verdictDetail}</p>
                <p className="text-xs text-slate-400">
                  Saved automatically to your Sessions log.
                </p>
              </div>
              <SignalBars bars={resultSummary.bars} size="lg" />
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 border-y border-slate-800/80 py-5">
              {criteria.map((c) => {
                const Icon =
                  c.status === 'pass'
                    ? CheckCircle2
                    : c.status === 'warn'
                      ? AlertTriangle
                      : OctagonAlert;
                const tone =
                  c.status === 'pass'
                    ? 'text-emerald-400'
                    : c.status === 'warn'
                      ? 'text-amber-400'
                      : 'text-rose-400';

                return (
                  <div key={c.label} className="space-y-1">
                    <div className="flex items-center gap-1.5 text-xs text-slate-400">
                      <Icon className={`h-3.5 w-3.5 shrink-0 ${tone}`} aria-hidden="true" />
                      <span>{c.label}</span>
                    </div>
                    <p className={`font-mono text-xl font-semibold tabular-nums ${tone}`}>
                      {c.value}
                    </p>
                    <p className="text-xs text-slate-500">{c.target}</p>
                  </div>
                );
              })}
            </div>

            {/* Tailored Network Fix Recommendations */}
            <div className="space-y-3">
              <h3 className="font-display text-xl font-bold tracking-wide text-slate-100">
                Recommended Adjustments for eFootball
              </h3>
              <div className="divide-y divide-slate-800/80">
                {tips.map((tip) => (
                  <div key={tip.id} className="py-3.5 first:pt-1 last:pb-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-slate-100">{tip.title}</p>
                      <span aria-hidden="true" className="text-slate-600">
                        ·
                      </span>
                      <span
                        className={`text-xs font-medium ${
                          tip.priority === 'high'
                            ? 'text-rose-400'
                            : tip.priority === 'medium'
                              ? 'text-amber-400'
                              : 'text-emerald-400'
                        }`}
                      >
                        {tip.priority === 'high'
                          ? 'High Impact'
                          : tip.priority === 'medium'
                            ? 'Recommended'
                            : 'Optimal Check'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">{tip.reason}</p>
                    <p className="text-sm text-slate-200">{tip.action}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
