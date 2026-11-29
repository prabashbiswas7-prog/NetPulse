import type {
  DiagnosticTip,
  MonitorSettings,
  PingSample,
  ReadinessTier,
  SessionRecord,
  SpikeEvent,
  StabilitySummary,
} from '../types/network';

export const DEFAULT_SETTINGS: MonitorSettings = {
  pingThresholdMs: 85,
  jitterThresholdMs: 20,
  intervalMs: 1000,
  audioAlertEnabled: false,
  wakeLockEnabled: false,
  probeMode: 'echo',
};

/**
 * Mean consecutive absolute difference (RFC 3550-style instantaneous jitter),
 * which directly reflects the ping "ups and downs" felt during eFootball matches.
 */
export function calculateJitter(rtts: number[]): number {
  if (rtts.length < 2) return 0;
  let totalDiff = 0;
  for (let i = 1; i < rtts.length; i += 1) {
    totalDiff += Math.abs(rtts[i] - rtts[i - 1]);
  }
  return Math.round((totalDiff / (rtts.length - 1)) * 10) / 10;
}

export function calculatePercentile(values: number[], percentile: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const clamped = Math.min(Math.max(percentile, 0), 100);
  const index = Math.ceil((clamped / 100) * sorted.length) - 1;
  return Math.round(sorted[Math.max(0, index)] * 10) / 10;
}

export function calculatePacketLoss(samples: PingSample[]): number {
  if (samples.length === 0) return 0;
  const dropped = samples.filter((s) => !s.ok || s.rttMs === null).length;
  return Math.round((dropped / samples.length) * 1000) / 10;
}

/**
 * Maps latency, jitter, packet loss, and spike ratio onto eFootball's 1-to-5 bar scale.
 * Jitter and packet loss penalize bars aggressively because inconsistent timing ruins
 * player switching, passing, and defensive input responsiveness.
 */
export function evaluateEFootballBars(
  avgPingMs: number,
  jitterMs: number,
  packetLossPct: number,
  spikeRatio: number,
): 1 | 2 | 3 | 4 | 5 {
  if (packetLossPct >= 8 || avgPingMs >= 165 || jitterMs >= 55 || spikeRatio >= 0.35) {
    return 1;
  }
  if (packetLossPct >= 3.5 || avgPingMs >= 115 || jitterMs >= 32 || spikeRatio >= 0.2) {
    return 2;
  }
  if (packetLossPct >= 1.2 || avgPingMs >= 78 || jitterMs >= 18 || spikeRatio >= 0.1) {
    return 3;
  }
  if (packetLossPct > 0 || avgPingMs >= 48 || jitterMs >= 9 || spikeRatio >= 0.04) {
    return 4;
  }
  return 5;
}

export function barsToReadinessTier(bars: 1 | 2 | 3 | 4 | 5): ReadinessTier {
  if (bars >= 4) return 'ready';
  if (bars === 3) return 'caution';
  return 'avoid';
}

export function classifySampleAnomaly(
  sample: PingSample,
  previousRttMs: number | null,
  settings: MonitorSettings,
): SpikeEvent | null {
  if (!sample.ok || sample.rttMs === null) {
    return {
      id: `evt-${sample.seq}-${sample.timestamp}`,
      timestamp: sample.timestamp,
      kind: 'timeout',
      rttMs: null,
      deltaMs: 0,
      label: 'Packet Timeout',
      detail: 'Probe did not return within 2.5s — causes input freeze in eFootball.',
      simulated: sample.simulated,
    };
  }

  const deltaMs = previousRttMs !== null ? Math.round((sample.rttMs - previousRttMs) * 10) / 10 : 0;
  const absDelta = Math.abs(deltaMs);

  if (sample.rttMs >= settings.pingThresholdMs * 1.5 || sample.rttMs >= 150) {
    return {
      id: `evt-${sample.seq}-${sample.timestamp}`,
      timestamp: sample.timestamp,
      kind: 'severe-spike',
      rttMs: sample.rttMs,
      deltaMs,
      label: 'Severe Lag Spike',
      detail: `Ping jumped to ${Math.round(sample.rttMs)} ms (${deltaMs >= 0 ? '+' : ''}${Math.round(deltaMs)} ms swing).`,
      simulated: sample.simulated,
    };
  }

  if (absDelta >= settings.jitterThresholdMs * 1.5 && sample.rttMs >= settings.pingThresholdMs * 0.75) {
    return {
      id: `evt-${sample.seq}-${sample.timestamp}`,
      timestamp: sample.timestamp,
      kind: 'jitter-burst',
      rttMs: sample.rttMs,
      deltaMs,
      label: 'Jitter Swing',
      detail: `Rapid ${Math.round(absDelta)} ms ping swing detected between consecutive probes.`,
      simulated: sample.simulated,
    };
  }

  if (sample.rttMs >= settings.pingThresholdMs) {
    return {
      id: `evt-${sample.seq}-${sample.timestamp}`,
      timestamp: sample.timestamp,
      kind: 'elevated-ping',
      rttMs: sample.rttMs,
      deltaMs,
      label: 'Threshold Exceeded',
      detail: `Ping reached ${Math.round(sample.rttMs)} ms (above your ${settings.pingThresholdMs} ms alert limit).`,
      simulated: sample.simulated,
    };
  }

  return null;
}

export function summarizeStability(
  samples: PingSample[],
  settings: MonitorSettings,
): StabilitySummary {
  if (samples.length === 0) {
    return {
      sampleCount: 0,
      currentPingMs: null,
      avgPingMs: null,
      minPingMs: null,
      maxPingMs: null,
      p95PingMs: null,
      jitterMs: 0,
      packetLossPct: 0,
      spikeCount: 0,
      bars: 5,
      tier: 'ready',
      verdictTitle: 'Waiting for first probe',
      verdictDetail: 'Sampling live round-trip latency and jitter.',
    };
  }

  const validRtts = samples
    .filter((s): s is PingSample & {rttMs: number} => s.ok && s.rttMs !== null)
    .map((s) => s.rttMs);

  const packetLossPct = calculatePacketLoss(samples);
  const latest = samples[samples.length - 1];
  const currentPingMs = latest.ok && latest.rttMs !== null ? Math.round(latest.rttMs * 10) / 10 : null;

  if (validRtts.length === 0) {
    return {
      sampleCount: samples.length,
      currentPingMs: null,
      avgPingMs: null,
      minPingMs: null,
      maxPingMs: null,
      p95PingMs: null,
      jitterMs: 0,
      packetLossPct: 100,
      spikeCount: samples.length,
      bars: 1,
      tier: 'avoid',
      verdictTitle: 'Connection Dropped',
      verdictDetail: 'All recent probes timed out. Do not start an online match.',
    };
  }

  const sum = validRtts.reduce((acc, v) => acc + v, 0);
  const avgPingMs = Math.round((sum / validRtts.length) * 10) / 10;
  const minPingMs = Math.round(Math.min(...validRtts) * 10) / 10;
  const maxPingMs = Math.round(Math.max(...validRtts) * 10) / 10;
  const p95PingMs = calculatePercentile(validRtts, 95);
  const jitterMs = calculateJitter(validRtts);

  const spikeCount = samples.filter(
    (s) => !s.ok || s.rttMs === null || s.rttMs >= settings.pingThresholdMs,
  ).length;
  const spikeRatio = spikeCount / samples.length;

  const bars = evaluateEFootballBars(avgPingMs, jitterMs, packetLossPct, spikeRatio);
  const tier = barsToReadinessTier(bars);

  let verdictTitle = 'Division Ready';
  let verdictDetail = 'Stable low-jitter line. Safe to queue for eFootball PvP Divisions.';

  if (bars === 4) {
    verdictTitle = 'Playable Connection';
    verdictDetail = 'Solid overall stability with minor ping fluctuation.';
  } else if (bars === 3) {
    verdictTitle = 'Unstable Jitter';
    verdictDetail =
      jitterMs >= settings.jitterThresholdMs
        ? 'Noticeable ping ups and downs may cause heavy touches and delayed passes.'
        : 'Elevated latency detected. Expect slight input delay in ranked matches.';
  } else if (bars === 2) {
    verdictTitle = 'High Lag Risk';
    verdictDetail = 'Frequent ping spikes or packet loss detected. Fix network before ranked play.';
  } else if (bars === 1) {
    verdictTitle = 'Avoid Ranked Play';
    verdictDetail = 'Severe instability or packet drops will cause match freezes and disconnects.';
  }

  return {
    sampleCount: samples.length,
    currentPingMs,
    avgPingMs,
    minPingMs,
    maxPingMs,
    p95PingMs,
    jitterMs,
    packetLossPct,
    spikeCount,
    bars,
    tier,
    verdictTitle,
    verdictDetail,
  };
}

export function generateDiagnosticsAdvice(
  summary: StabilitySummary,
  connectionType?: string | null,
): DiagnosticTip[] {
  const tips: DiagnosticTip[] = [];

  if (summary.packetLossPct > 0.5) {
    tips.push({
      id: 'packet-loss',
      title: 'Eliminate Packet Drops',
      reason: `${summary.packetLossPct}% of probes failed to return, which causes complete freeze-frames in eFootball.`,
      action:
        'Move closer to your 5 GHz router, turn off battery saver / data saver on Android, or switch between Wi-Fi and 5G mobile data.',
      priority: 'high',
    });
  }

  if (summary.jitterMs >= 18) {
    tips.push({
      id: 'high-jitter',
      title: 'Stop Ping Ups & Downs (Jitter)',
      reason: `Measured jitter is ${summary.jitterMs} ms. eFootball input delay worsens sharply above 15 ms jitter.`,
      action:
        'Pause background cloud backups, YouTube/TikTok uploads, or downloads on other devices sharing the router (bufferbloat).',
      priority: 'high',
    });
  }

  if ((summary.avgPingMs ?? 0) >= 80) {
    tips.push({
      id: 'high-ping',
      title: 'Lower Base Routing Latency',
      reason: `Average ping is ${summary.avgPingMs} ms, above the ideal <50 ms competitive target.`,
      action:
        'Disable VPNs or Private DNS relays while gaming, and set eFootball matchmaking to "Gradually increase search area" off or "Search nearby area only".',
      priority: 'medium',
    });
  }

  if (connectionType === 'cellular' || connectionType === '4g' || connectionType === '3g') {
    tips.push({
      id: 'mobile-handoff',
      title: 'Prevent Mobile Tower Switching',
      reason: 'Cellular connections spike when Android hops between 4G LTE and 5G bands mid-match.',
      action:
        'Lock your phone to either 4G LTE only or 5G only in Mobile Network settings while playing eFootball so it does not switch bands.',
      priority: 'medium',
    });
  } else {
    tips.push({
      id: 'wifi-5ghz',
      title: 'Prefer 5 GHz Wi-Fi Channel',
      reason: '2.4 GHz Wi-Fi suffers heavy interference from Bluetooth controllers and nearby routers.',
      action:
        'Connect specifically to your 5 GHz SSID and keep Bluetooth scanning disabled if you play on touch controls.',
      priority: 'low',
    });
  }

  if (tips.length === 1 && summary.tier === 'ready') {
    tips.unshift({
      id: 'ready-confirm',
      title: 'Line Looks Clean for Kickoff',
      reason: `Ping averaged ${summary.avgPingMs ?? 0} ms with ${summary.jitterMs} ms jitter and ${summary.packetLossPct}% loss.`,
      action:
        'Keep other apps closed in the background and accept 4-bar or 5-bar opponents in eFootball matchmaking.',
      priority: 'low',
    });
  }

  return tips;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportSessionsToCsv(sessions: SessionRecord[]): string {
  const headers = [
    'Session Name',
    'Type',
    'Date ISO',
    'Duration (s)',
    'Network',
    'Probe Mode',
    'Avg Ping (ms)',
    'Jitter (ms)',
    'Peak Ping (ms)',
    'Packet Loss (%)',
    'Spikes',
    'eFootball Bars',
    'Verdict',
  ];

  const rows = sessions.map((s) =>
    [
      s.name,
      s.kind,
      new Date(s.createdAt).toISOString(),
      s.durationSec,
      s.connectionLabel,
      s.probeMode,
      s.avgPingMs,
      s.jitterMs,
      s.maxPingMs,
      s.packetLossPct,
      s.spikeCount,
      `${s.bars}/5`,
      s.tier,
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  return [headers.join(','), ...rows].join('\n');
}

export function buildTwaManifest(origin: string): Record<string, unknown> {
  const cleanOrigin = origin.replace(/\/+$/, '');
  let host = 'pitchping.app';
  try {
    host = new URL(cleanOrigin).host;
  } catch {
    host = 'pitchping.app';
  }

  return {
    packageId: 'com.pitchping.efootball.monitor',
    host,
    name: 'PitchPing — eFootball Network Monitor',
    launcherName: 'PitchPing',
    display: 'standalone',
    themeColor: '#0B0F14',
    themeColorDark: '#0B0F14',
    navigationColor: '#0B0F14',
    navigationColorDark: '#0B0F14',
    backgroundColor: '#0B0F14',
    enableNotifications: false,
    startUrl: '/',
    iconUrl: `${cleanOrigin}/pwa-512x512.png`,
    maskableIconUrl: `${cleanOrigin}/pwa-maskable-512x512.png`,
    splashScreenFadeOutDuration: 250,
    signingKey: {
      path: './android.keystore',
      alias: 'pitchping',
    },
    appVersionName: '1.0.0',
    appVersionCode: 1,
    orientation: 'portrait',
    webManifestUrl: `${cleanOrigin}/manifest.webmanifest`,
  };
}
