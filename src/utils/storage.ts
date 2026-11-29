import type {MonitorSettings, SessionRecord} from '../types/network';
import {DEFAULT_SETTINGS} from './networkMetrics';

const SETTINGS_KEY = 'pitchping_settings_v1';
const SESSIONS_KEY = 'pitchping_sessions_v1';

const SEED_SESSIONS: SessionRecord[] = [
  {
    id: 'seed-wifi-5ghz',
    name: 'Home 5 GHz Wi-Fi (Pre-Division Check)',
    kind: 'match-check',
    createdAt: Date.now() - 1000 * 60 * 52,
    durationSec: 15,
    connectionLabel: '5 GHz Wi-Fi',
    probeMode: 'echo',
    avgPingMs: 31.4,
    jitterMs: 4.2,
    maxPingMs: 44,
    packetLossPct: 0,
    spikeCount: 0,
    bars: 5,
    tier: 'ready',
    sampleSeries: [30, 32, 29, 31, 35, 33, 28, 30, 34, 31, 44, 32, 29, 30, 31],
  },
  {
    id: 'seed-mobile-4g',
    name: 'Mobile 4G Peak Hour Test',
    kind: 'live-session',
    createdAt: Date.now() - 1000 * 60 * 195,
    durationSec: 180,
    connectionLabel: 'Cellular 4G',
    probeMode: 'burst',
    avgPingMs: 74.8,
    jitterMs: 29.6,
    maxPingMs: 184,
    packetLossPct: 3.8,
    spikeCount: 7,
    bars: 2,
    tier: 'avoid',
    sampleSeries: [52, 58, 142, 64, 59, 184, 71, 63, 128, 55, 62, 165, 68, 72, 61],
  },
];

export function loadSettings(): MonitorSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<MonitorSettings>;
    return {
      pingThresholdMs:
        typeof parsed.pingThresholdMs === 'number' && parsed.pingThresholdMs >= 30 && parsed.pingThresholdMs <= 300
          ? parsed.pingThresholdMs
          : DEFAULT_SETTINGS.pingThresholdMs,
      jitterThresholdMs:
        typeof parsed.jitterThresholdMs === 'number' && parsed.jitterThresholdMs >= 5 && parsed.jitterThresholdMs <= 100
          ? parsed.jitterThresholdMs
          : DEFAULT_SETTINGS.jitterThresholdMs,
      intervalMs:
        parsed.intervalMs === 500 || parsed.intervalMs === 1000 || parsed.intervalMs === 2000
          ? parsed.intervalMs
          : DEFAULT_SETTINGS.intervalMs,
      audioAlertEnabled: Boolean(parsed.audioAlertEnabled),
      wakeLockEnabled: Boolean(parsed.wakeLockEnabled),
      probeMode:
        parsed.probeMode === 'echo' || parsed.probeMode === 'burst' || parsed.probeMode === 'edge'
          ? parsed.probeMode
          : DEFAULT_SETTINGS.probeMode,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: MonitorSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore quota/storage errors in restricted contexts
  }
}

export function loadSessions(): SessionRecord[] {
  try {
    const raw = window.localStorage.getItem(SESSIONS_KEY);
    if (!raw) {
      window.localStorage.setItem(SESSIONS_KEY, JSON.stringify(SEED_SESSIONS));
      return SEED_SESSIONS;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return SEED_SESSIONS;
    return parsed as SessionRecord[];
  } catch {
    return SEED_SESSIONS;
  }
}

export function saveSessions(sessions: SessionRecord[]): void {
  try {
    window.localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions.slice(0, 50)));
  } catch {
    // Ignore storage failures
  }
}
