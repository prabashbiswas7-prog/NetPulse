import {useCallback, useState} from 'react';
import {WifiOff} from 'lucide-react';
import {AndroidAppView} from './components/AndroidAppView';
import {Header} from './components/Header';
import {MatchCheckView} from './components/MatchCheckView';
import {MobileBottomNav} from './components/MobileBottomNav';
import {MonitorView} from './components/MonitorView';
import {SessionsView} from './components/SessionsView';
import {useNetworkMonitor} from './hooks/useNetworkMonitor';
import {useOnlineStatus} from './hooks/useOnlineStatus';
import type {AppTab, MonitorSettings, SessionRecord} from './types/network';
import {formatConnectionLabel} from './utils/probeClient';
import {loadSessions, loadSettings, saveSessions, saveSettings} from './utils/storage';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('monitor');
  const [settings, setSettings] = useState<MonitorSettings>(() => loadSettings());
  const [sessions, setSessions] = useState<SessionRecord[]>(() => loadSessions());

  const connectionMeta = useOnlineStatus();
  const monitor = useNetworkMonitor(settings);

  const handleUpdateSettings = useCallback((partial: Partial<MonitorSettings>) => {
    setSettings((prev) => {
      const next = {...prev, ...partial};
      saveSettings(next);
      return next;
    });
  }, []);

  const handleAddSession = useCallback((record: SessionRecord) => {
    setSessions((prev) => {
      const next = [record, ...prev];
      saveSessions(next);
      return next;
    });
  }, []);

  const handleSaveCurrentSession = useCallback(
    (name: string) => {
      const durationSec = Math.max(1, Math.round((Date.now() - monitor.startedAt) / 1000));
      const record: SessionRecord = {
        id: `session-${Date.now()}`,
        name,
        kind: 'live-session',
        createdAt: Date.now(),
        durationSec,
        connectionLabel: formatConnectionLabel(connectionMeta),
        probeMode: settings.probeMode,
        avgPingMs: monitor.summary.avgPingMs ?? 0,
        jitterMs: monitor.summary.jitterMs,
        maxPingMs: monitor.summary.maxPingMs ?? 0,
        packetLossPct: monitor.summary.packetLossPct,
        spikeCount: monitor.summary.spikeCount,
        bars: monitor.summary.bars,
        tier: monitor.summary.tier,
        sampleSeries: monitor.samples
          .slice(-20)
          .map((s) => (s.rttMs !== null ? Math.round(s.rttMs) : 250)),
      };
      handleAddSession(record);
    },
    [monitor.startedAt, monitor.summary, monitor.samples, connectionMeta, settings.probeMode, handleAddSession],
  );

  const handleDeleteSession = useCallback((id: string) => {
    setSessions((prev) => {
      const next = prev.filter((s) => s.id !== id);
      saveSessions(next);
      return next;
    });
  }, []);

  return (
    <div className="min-h-screen bg-[#0B0F14] text-slate-100 flex flex-col">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        isRunning={monitor.isRunning}
        onToggleRunning={monitor.toggleRunning}
      />

      {!connectionMeta.online && (
        <div
          role="alert"
          className="border-b border-rose-500/40 bg-rose-950/60 px-4 py-2.5 text-center text-xs sm:text-sm font-medium text-rose-200"
        >
          <span className="inline-flex items-center gap-2">
            <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            Offline detected — live ping probes cannot reach the server until connectivity returns.
          </span>
        </div>
      )}

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-24 sm:px-6 md:pb-12 lg:px-8">
        {activeTab === 'monitor' && (
          <MonitorView
            isRunning={monitor.isRunning}
            samples={monitor.samples}
            events={monitor.events}
            summary={monitor.summary}
            settings={settings}
            connectionMeta={connectionMeta}
            wakeLockActive={monitor.wakeLockActive}
            onUpdateSettings={handleUpdateSettings}
            onResetSession={monitor.resetSession}
            onClearEvents={monitor.clearEvents}
            onSimulateSpike={monitor.injectSimulatedSpike}
            onSaveSession={handleSaveCurrentSession}
            onNavigateMatchCheck={() => setActiveTab('match-check')}
            onNavigateAndroid={() => setActiveTab('android')}
          />
        )}

        {activeTab === 'match-check' && (
          <MatchCheckView
            settings={settings}
            connectionMeta={connectionMeta}
            onCompleteCheck={handleAddSession}
          />
        )}

        {activeTab === 'sessions' && (
          <SessionsView
            sessions={sessions}
            onDeleteSession={handleDeleteSession}
            onGoToMonitor={() => setActiveTab('monitor')}
          />
        )}

        {activeTab === 'android' && (
          <AndroidAppView settings={settings} onUpdateSettings={handleUpdateSettings} />
        )}
      </main>

      <MobileBottomNav activeTab={activeTab} onSelectTab={setActiveTab} />
    </div>
  );
}
