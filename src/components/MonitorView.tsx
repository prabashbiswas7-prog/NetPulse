import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  CheckCircle2,
  OctagonAlert,
  RotateCcw,
  ShieldCheck,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type {
  ConnectionMeta,
  MonitorSettings,
  PingSample,
  ProbeMode,
  SpikeEvent,
  StabilitySummary,
} from '../types/network';
import {formatConnectionLabel} from '../utils/probeClient';
import {LatencyChart} from './LatencyChart';
import {PWAInstallButton} from './PWAInstallButton';
import {SignalBars} from './SignalBars';

interface MonitorViewProps {
  isRunning: boolean;
  samples: PingSample[];
  events: SpikeEvent[];
  summary: StabilitySummary;
  settings: MonitorSettings;
  connectionMeta: ConnectionMeta;
  wakeLockActive: boolean;
  onUpdateSettings: (partial: Partial<MonitorSettings>) => void;
  onResetSession: () => void;
  onClearEvents: () => void;
  onSimulateSpike: () => void;
  onSaveSession: (name: string) => void;
  onNavigateMatchCheck: () => void;
  onNavigateAndroid: () => void;
}

type EventFilter = 'all' | 'spikes' | 'timeouts';

const PROBE_MODES: {id: ProbeMode; label: string; hint: string}[] = [
  {id: 'echo', label: 'Standard Ping', hint: 'Low-overhead RTT'},
  {id: 'burst', label: 'Bufferbloat Burst', hint: '3-packet micro-burst'},
  {id: 'edge', label: 'Match Load (12 KB)', hint: 'Heavier frame echo'},
];

const INTERVAL_OPTIONS: (500 | 1000 | 2000)[] = [500, 1000, 2000];

export const MonitorView: React.FC<MonitorViewProps> = ({
  isRunning,
  samples,
  events,
  summary,
  settings,
  connectionMeta,
  wakeLockActive,
  onUpdateSettings,
  onResetSession,
  onClearEvents,
  onSimulateSpike,
  onSaveSession,
  onNavigateMatchCheck,
  onNavigateAndroid,
}) => {
  const [eventFilter, setEventFilter] = useState<EventFilter>('all');
  const [sessionName, setSessionName] = useState('');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const filteredEvents = useMemo(() => {
    if (eventFilter === 'timeouts') {
      return events.filter((e) => e.kind === 'timeout');
    }
    if (eventFilter === 'spikes') {
      return events.filter((e) => e.kind !== 'timeout');
    }
    return events;
  }, [events, eventFilter]);

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = sessionName.trim();
    if (!trimmed) {
      setSaveError('Enter a network label (for example, Home 5 GHz Wi-Fi or 5G Data) before saving.');
      return;
    }
    if (samples.length < 2) {
      setSaveError('Wait for at least 2 live ping probes before saving a session.');
      return;
    }
    setSaveError(null);
    onSaveSession(trimmed);
    setSessionName('');
    setSavedNotice(`Saved "${trimmed}" to Sessions.`);
    window.setTimeout(() => setSavedNotice(null), 4000);
  };

  const verdictAccent =
    summary.tier === 'ready'
      ? 'text-emerald-400'
      : summary.tier === 'caution'
        ? 'text-amber-400'
        : 'text-rose-400';

  const VerdictIcon =
    summary.tier === 'ready'
      ? CheckCircle2
      : summary.tier === 'caution'
        ? AlertTriangle
        : OctagonAlert;

  return (
    <div className="space-y-6">
      {/* Compact Workspace Utility Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-50">
            eFootball Live Network Stability
          </h1>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-slate-400">
            <span>{formatConnectionLabel(connectionMeta)}</span>
            {connectionMeta.downlinkMbps !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{connectionMeta.downlinkMbps} Mbps est.</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>{isRunning ? `Live probing every ${settings.intervalMs} ms` : 'Monitoring paused'}</span>
            {wakeLockActive && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-400">Screen awake active</span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onNavigateMatchCheck}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs sm:text-sm font-semibold text-slate-950 hover:bg-emerald-400 whitespace-nowrap shrink-0"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>Pre-Match 15s Check</span>
          </button>
          <PWAInstallButton variant="compact" onOpenAndroidTab={onNavigateAndroid} />
        </div>
      </div>

      {/* Primary 12-Column Telemetry Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        {/* Focal Anchor (Left 8 cols): Live Oscilloscope & Probe Controls */}
        <section
          aria-labelledby="oscilloscope-heading"
          className="lg:col-span-8 flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#121821] p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2
                id="oscilloscope-heading"
                className="font-display text-2xl font-bold tracking-wide text-slate-50"
              >
                Live Latency & Jitter Stream
              </h2>
              <p className="text-xs sm:text-sm text-slate-400">
                Real-time round-trip response to catch ups, downs, and lag spikes before kickoff.
              </p>
            </div>
            <SignalBars bars={summary.bars} size="lg" />
          </div>

          <LatencyChart
            samples={samples}
            thresholdMs={settings.pingThresholdMs}
            avgPingMs={summary.avgPingMs}
            minPingMs={summary.minPingMs}
            p95PingMs={summary.p95PingMs}
          />

          {/* Probe Mode & Cadence Controls */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-800/80 pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-400 mr-1">Probe mode:</span>
              <div
                role="group"
                aria-label="Probe mode"
                className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-[#0B0F14] p-1 border border-slate-800"
              >
                {PROBE_MODES.map((mode) => {
                  const active = settings.probeMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => onUpdateSettings({probeMode: mode.id})}
                      aria-pressed={active}
                      className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                        active
                          ? 'bg-slate-800 text-slate-50'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {mode.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-400">Interval:</span>
              <div
                role="group"
                aria-label="Probe interval"
                className="inline-flex items-center gap-1 rounded-lg bg-[#0B0F14] p-1 border border-slate-800"
              >
                {INTERVAL_OPTIONS.map((ms) => {
                  const active = settings.intervalMs === ms;
                  return (
                    <button
                      key={ms}
                      type="button"
                      onClick={() => onUpdateSettings({intervalMs: ms})}
                      aria-pressed={active}
                      className={`min-h-[36px] rounded-md px-2.5 py-1 text-xs font-mono tabular-nums whitespace-nowrap shrink-0 transition-colors ${
                        active
                          ? 'bg-slate-800 text-slate-50'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {ms === 500 ? '0.5s' : `${ms / 1000}s`}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Right 4 cols: Match Readiness Verdict, KPIs, Quick Actions */}
        <aside className="lg:col-span-4 flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#121821] p-5 sm:p-6 space-y-5">
          {/* Readiness Verdict */}
          <div className="space-y-2" data-testid="readiness-verdict">
            <div className="flex items-center gap-2">
              <VerdictIcon className={`h-5 w-5 shrink-0 ${verdictAccent}`} aria-hidden="true" />
              <h2 className={`font-display text-2xl font-bold tracking-wide ${verdictAccent}`}>
                {summary.verdictTitle}
              </h2>
            </div>
            <p className="text-sm leading-relaxed text-slate-300">{summary.verdictDetail}</p>
          </div>

          {/* 4-Metric Tabular Grid (flat dividers, no nested cards) */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-5 border-y border-slate-800/80 py-5">
            <div>
              <p className="text-xs text-slate-400">Current Ping</p>
              <p
                className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-50"
                data-testid="metric-ping"
              >
                {summary.currentPingMs !== null ? `${summary.currentPingMs.toFixed(0)} ms` : '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Jitter (Ups/Downs)</p>
              <p
                className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
                  summary.jitterMs >= settings.jitterThresholdMs
                    ? 'text-amber-400'
                    : 'text-slate-50'
                }`}
                data-testid="metric-jitter"
              >
                {summary.jitterMs.toFixed(1)} ms
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Packet Loss</p>
              <p
                className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
                  summary.packetLossPct > 0 ? 'text-rose-400' : 'text-slate-50'
                }`}
                data-testid="metric-loss"
              >
                {summary.packetLossPct.toFixed(1)}%
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Peak Spike</p>
              <p
                className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
                  (summary.maxPingMs ?? 0) >= settings.pingThresholdMs
                    ? 'text-rose-400'
                    : 'text-slate-50'
                }`}
                data-testid="metric-peak"
              >
                {summary.maxPingMs !== null ? `${summary.maxPingMs.toFixed(0)} ms` : '—'}
              </p>
            </div>
          </div>

          {/* Quick Utility Controls */}
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({audioAlertEnabled: !settings.audioAlertEnabled})
                }
                aria-pressed={settings.audioAlertEnabled}
                className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                  settings.audioAlertEnabled
                    ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300'
                    : 'border-slate-700 bg-[#0B0F14] text-slate-300 hover:border-slate-600'
                }`}
              >
                {settings.audioAlertEnabled ? (
                  <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>{settings.audioAlertEnabled ? 'Beep Alert On' : 'Beep Alert Off'}</span>
              </button>

              <button
                type="button"
                onClick={onResetSession}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-slate-700 bg-[#0B0F14] px-3 py-2 text-xs font-medium text-slate-300 hover:border-slate-600 hover:text-slate-100 whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Reset Stream</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onSimulateSpike}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 px-4 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 whitespace-nowrap"
            >
              <Zap className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Simulate Lag Spike</span>
            </button>
          </div>
        </aside>
      </div>

      {/* Bottom Split: Save Session Form + Live Spike Event Log */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Save Current Session */}
        <section
          aria-labelledby="save-session-heading"
          className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#121821] p-5 sm:p-6 space-y-4"
        >
          <div>
            <h2
              id="save-session-heading"
              className="font-display text-xl font-bold tracking-wide text-slate-50"
            >
              Log Current Network Profile
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-slate-400">
              Save this reading to compare 5 GHz Wi-Fi vs mobile 4G/5G stability across match hours.
            </p>
          </div>

          <form onSubmit={handleSaveSubmit} noValidate className="space-y-3">
            <div>
              <label
                htmlFor="session-label-input"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Network profile label
              </label>
              <input
                id="session-label-input"
                type="text"
                value={sessionName}
                onChange={(e) => {
                  setSessionName(e.target.value);
                  if (saveError) setSaveError(null);
                }}
                placeholder="e.g. Bedroom 5 GHz Wi-Fi"
                className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-[#0B0F14] px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {saveError && (
              <p role="alert" className="text-xs font-medium text-rose-400">
                {saveError}
              </p>
            )}

            {savedNotice && (
              <p role="status" className="text-xs font-medium text-emerald-400">
                {savedNotice}
              </p>
            )}

            <button
              type="submit"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-white whitespace-nowrap"
            >
              <BookmarkPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Save Session Snapshot</span>
            </button>
          </form>
        </section>

        {/* Recent Lag Spikes & Anomalies Table */}
        <section
          aria-labelledby="spike-log-heading"
          className="lg:col-span-8 rounded-2xl border border-slate-800 bg-[#121821] p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2
                id="spike-log-heading"
                className="font-display text-xl font-bold tracking-wide text-slate-50"
              >
                Recent Lag Spikes & Drops
              </h2>
              <p className="text-xs text-slate-400">
                {events.length === 0
                  ? 'No threshold crossings recorded in the current stream.'
                  : `${events.length} anomaly event${events.length === 1 ? '' : 's'} detected`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Filter spike events"
                className="inline-flex items-center gap-1 rounded-lg bg-[#0B0F14] p-1 border border-slate-800"
              >
                {(['all', 'spikes', 'timeouts'] as EventFilter[]).map((filterId) => (
                  <button
                    key={filterId}
                    type="button"
                    onClick={() => setEventFilter(filterId)}
                    aria-pressed={eventFilter === filterId}
                    className={`min-h-[34px] rounded-md px-2.5 py-1 text-xs font-medium capitalize whitespace-nowrap transition-colors ${
                      eventFilter === filterId
                        ? 'bg-slate-800 text-slate-100'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {filterId}
                  </button>
                ))}
              </div>
              {events.length > 0 && (
                <button
                  type="button"
                  onClick={onClearEvents}
                  className="min-h-[36px] rounded-lg border border-slate-700 px-3 py-1 text-xs font-medium text-slate-300 hover:text-white whitespace-nowrap"
                >
                  Clear Log
                </button>
              )}
            </div>
          </div>

          {filteredEvents.length === 0 ? (
            <div className="rounded-xl border border-slate-800/80 bg-[#0D131B] px-4 py-8 text-center">
              <p className="text-sm font-medium text-slate-200">
                {events.length === 0
                  ? 'Clean stream — zero spikes above your threshold'
                  : 'No events match this filter'}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Spikes above {settings.pingThresholdMs} ms, jitter bursts, and packet timeouts are logged automatically here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-800 text-xs font-medium text-slate-400">
                    <th className="pb-2.5 pr-4">Time</th>
                    <th className="pb-2.5 pr-4">Event</th>
                    <th className="pb-2.5 pr-4 text-right">Measured</th>
                    <th className="pb-2.5">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filteredEvents.slice(0, 8).map((evt) => (
                    <tr key={evt.id} className="hover:bg-slate-800/25">
                      <td className="py-3 pr-4 font-mono tabular-nums text-slate-400 whitespace-nowrap">
                        {new Date(evt.timestamp).toLocaleTimeString([], {
                          hour12: false,
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </td>
                      <td className="py-3 pr-4 font-medium whitespace-nowrap">
                        <span
                          className={
                            evt.kind === 'timeout' || evt.kind === 'severe-spike'
                              ? 'text-rose-400'
                              : 'text-amber-400'
                          }
                        >
                          {evt.label}
                        </span>
                        {evt.simulated && (
                          <span className="ml-2 text-xs text-slate-500">· Test</span>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums text-slate-100 whitespace-nowrap">
                        {evt.rttMs !== null ? `${evt.rttMs.toFixed(0)} ms` : 'Dropped'}
                      </td>
                      <td className="py-3 text-slate-300">{evt.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
