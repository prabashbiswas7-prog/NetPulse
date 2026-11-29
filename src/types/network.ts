export type AppTab = 'monitor' | 'match-check' | 'sessions' | 'android';

export type ProbeMode = 'echo' | 'burst' | 'edge';

export type ReadinessTier = 'ready' | 'caution' | 'avoid';

export type AnomalyKind = 'timeout' | 'severe-spike' | 'jitter-burst' | 'elevated-ping';

export interface PingSample {
  seq: number;
  timestamp: number;
  rttMs: number | null;
  ok: boolean;
  mode: ProbeMode;
  simulated?: boolean;
}

export interface SpikeEvent {
  id: string;
  timestamp: number;
  kind: AnomalyKind;
  rttMs: number | null;
  deltaMs: number;
  label: string;
  detail: string;
  simulated?: boolean;
}

export interface MonitorSettings {
  pingThresholdMs: number;
  jitterThresholdMs: number;
  intervalMs: 500 | 1000 | 2000;
  audioAlertEnabled: boolean;
  wakeLockEnabled: boolean;
  probeMode: ProbeMode;
}

export interface StabilitySummary {
  sampleCount: number;
  currentPingMs: number | null;
  avgPingMs: number | null;
  minPingMs: number | null;
  maxPingMs: number | null;
  p95PingMs: number | null;
  jitterMs: number;
  packetLossPct: number;
  spikeCount: number;
  bars: 1 | 2 | 3 | 4 | 5;
  tier: ReadinessTier;
  verdictTitle: string;
  verdictDetail: string;
}

export interface DiagnosticTip {
  id: string;
  title: string;
  reason: string;
  action: string;
  priority: 'high' | 'medium' | 'low';
}

export interface SessionRecord {
  id: string;
  name: string;
  kind: 'live-session' | 'match-check';
  createdAt: number;
  durationSec: number;
  connectionLabel: string;
  probeMode: ProbeMode;
  avgPingMs: number;
  jitterMs: number;
  maxPingMs: number;
  packetLossPct: number;
  spikeCount: number;
  bars: 1 | 2 | 3 | 4 | 5;
  tier: ReadinessTier;
  sampleSeries: number[];
}

export interface ConnectionMeta {
  online: boolean;
  effectiveType: string | null;
  type: string | null;
  downlinkMbps: number | null;
  rttEstimateMs: number | null;
  saveData: boolean;
}
