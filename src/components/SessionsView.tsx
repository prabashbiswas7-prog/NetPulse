import React, {useMemo, useState} from 'react';
import {Download, Search, Trash2} from 'lucide-react';
import type {SessionRecord} from '../types/network';
import {exportSessionsToCsv} from '../utils/networkMetrics';
import {SignalBars} from './SignalBars';

interface SessionsViewProps {
  sessions: SessionRecord[];
  onDeleteSession: (id: string) => void;
  onGoToMonitor: () => void;
}

type StabilityFilter = 'all' | 'stable' | 'unstable';

export const SessionsView: React.FC<SessionsViewProps> = ({
  sessions,
  onDeleteSession,
  onGoToMonitor,
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<StabilityFilter>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sessions.filter((s) => {
      if (filter === 'stable' && s.bars < 4) return false;
      if (filter === 'unstable' && s.bars >= 4) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.connectionLabel.toLowerCase().includes(q) ||
        s.probeMode.toLowerCase().includes(q)
      );
    });
  }, [sessions, query, filter]);

  const handleExportCsv = () => {
    const csv = exportSessionsToCsv(filtered.length > 0 ? filtered : sessions);
    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pitchping-sessions-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-50">
            Recorded Network Sessions
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Compare Wi-Fi bands, mobile carriers, and match hours to see which network stays steady in eFootball.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={sessions.length === 0}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-700 bg-[#121821] px-4 py-2 text-xs sm:text-sm font-medium text-slate-100 hover:border-slate-600 disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <label htmlFor="session-search" className="sr-only">
            Search saved sessions
          </label>
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <input
            id="session-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by Wi-Fi, 5G, or session label..."
            className="w-full min-h-[44px] rounded-lg border border-slate-800 bg-[#121821] pl-10 pr-4 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div
          role="group"
          aria-label="Filter sessions by stability"
          className="inline-flex items-center gap-1 rounded-lg bg-[#121821] p-1 border border-slate-800"
        >
          {(
            [
              {id: 'all', label: `All (${sessions.length})`},
              {id: 'stable', label: '4–5 Bars'},
              {id: 'unstable', label: '1–3 Bars'},
            ] as {id: StabilityFilter; label: string}[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              aria-pressed={filter === tab.id}
              className={`min-h-[38px] rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                filter === tab.id
                  ? 'bg-slate-800 text-slate-50'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Session List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-[#121821] px-6 py-12 text-center space-y-3">
          <p className="text-base font-semibold text-slate-100">
            {sessions.length === 0 ? 'No saved sessions yet' : 'No sessions match your filter'}
          </p>
          <p className="text-sm text-slate-400">
            {sessions.length === 0
              ? 'Save a live stream snapshot or finish a 15-second Match Check to build your network comparison log.'
              : 'Try clearing your search term or switching back to All.'}
          </p>
          {sessions.length === 0 && (
            <button
              type="button"
              onClick={onGoToMonitor}
              className="mt-2 inline-flex min-h-[44px] items-center justify-center rounded-lg bg-emerald-500 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
            >
              Go to Live Monitor
            </button>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-800 bg-[#121821] divide-y divide-slate-800/80 overflow-hidden">
          {filtered.map((session) => (
            <article
              key={session.id}
              className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between hover:bg-slate-800/20 transition-colors"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <h2 className="text-base font-semibold text-slate-100 truncate">
                    {session.name}
                  </h2>
                  <SignalBars bars={session.bars} size="sm" />
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
                  <span>{session.connectionLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {session.kind === 'match-check' ? 'Pre-Match Check' : 'Live Monitor'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{session.durationSec}s</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {new Date(session.createdAt).toLocaleString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-5 sm:justify-end">
                {session.sampleSeries.length >= 2 && (
                  <svg
                    viewBox="0 0 80 24"
                    className="hidden sm:block h-6 w-20 shrink-0 overflow-visible"
                    aria-hidden="true"
                  >
                    <polyline
                      fill="none"
                      stroke={session.bars >= 4 ? '#10B981' : session.bars === 3 ? '#F59E0B' : '#EF4444'}
                      strokeWidth="1.75"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      points={session.sampleSeries
                        .map((val, idx, arr) => {
                          const x = (idx / Math.max(arr.length - 1, 1)) * 80;
                          const maxVal = Math.max(...arr, 100);
                          const y = 22 - (Math.min(val, maxVal) / maxVal) * 20;
                          return `${x.toFixed(1)},${y.toFixed(1)}`;
                        })
                        .join(' ')}
                    />
                  </svg>
                )}

                <div className="grid grid-cols-4 gap-4 font-mono text-xs tabular-nums">
                  <div>
                    <span className="block text-[11px] font-sans text-slate-500">Avg</span>
                    <span className="font-semibold text-slate-100">
                      {session.avgPingMs.toFixed(0)} ms
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] font-sans text-slate-500">Jitter</span>
                    <span
                      className={`font-semibold ${
                        session.jitterMs >= 18 ? 'text-amber-400' : 'text-slate-100'
                      }`}
                    >
                      {session.jitterMs.toFixed(1)} ms
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] font-sans text-slate-500">Peak</span>
                    <span
                      className={`font-semibold ${
                        session.maxPingMs >= 100 ? 'text-rose-400' : 'text-slate-100'
                      }`}
                    >
                      {session.maxPingMs.toFixed(0)} ms
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] font-sans text-slate-500">Loss</span>
                    <span
                      className={`font-semibold ${
                        session.packetLossPct > 0 ? 'text-rose-400' : 'text-emerald-400'
                      }`}
                    >
                      {session.packetLossPct.toFixed(1)}%
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onDeleteSession(session.id)}
                  aria-label={`Delete session '${session.name}'`}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-slate-800 text-slate-400 hover:border-rose-500/40 hover:text-rose-400 transition-colors shrink-0"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
