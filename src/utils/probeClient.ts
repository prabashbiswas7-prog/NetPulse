import type {ConnectionMeta, PingSample, ProbeMode} from '../types/network';

const PROBE_TIMEOUT_MS = 2500;

interface NetworkInformationLike {
  effectiveType?: string;
  type?: string;
  downlink?: number;
  rtt?: number;
  saveData?: boolean;
  addEventListener?: (event: string, cb: () => void) => void;
  removeEventListener?: (event: string, cb: () => void) => void;
}

export function getBrowserConnectionMeta(): ConnectionMeta {
  if (typeof navigator === 'undefined') {
    return {
      online: true,
      effectiveType: null,
      type: null,
      downlinkMbps: null,
      rttEstimateMs: null,
      saveData: false,
    };
  }

  const nav = navigator as Navigator & {connection?: NetworkInformationLike};
  const conn = nav.connection;

  return {
    online: navigator.onLine,
    effectiveType: conn?.effectiveType ?? null,
    type: conn?.type ?? null,
    downlinkMbps: typeof conn?.downlink === 'number' ? conn.downlink : null,
    rttEstimateMs: typeof conn?.rtt === 'number' ? conn.rtt : null,
    saveData: Boolean(conn?.saveData),
  };
}

export function formatConnectionLabel(meta: ConnectionMeta): string {
  if (!meta.online) return 'Offline';
  if (meta.type && meta.type !== 'unknown') {
    const typeLabel = meta.type === 'wifi' ? 'Wi-Fi' : meta.type === 'cellular' ? 'Cellular' : meta.type;
    return meta.effectiveType ? `${typeLabel} (${meta.effectiveType.toUpperCase()})` : typeLabel;
  }
  if (meta.effectiveType) {
    return `Link (${meta.effectiveType.toUpperCase()})`;
  }
  return 'Active Network';
}

export async function runSingleProbe(seq: number, mode: ProbeMode): Promise<PingSample> {
  const timestamp = Date.now();
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);

  const startedAt = performance.now();

  try {
    if (mode === 'echo') {
      const response = await fetch(`/api/ping?seq=${seq}&t=${timestamp}`, {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      await response.json();
    } else if (mode === 'burst') {
      // Send a compact 3-request burst to expose bufferbloat / router queueing spikes
      const responses = await Promise.all([
        fetch(`/api/ping?seq=${seq}&bytes=4096&t=${timestamp}`, {
          cache: 'no-store',
          signal: controller.signal,
        }),
        fetch(`/api/burst?idx=1&t=${timestamp}`, {
          cache: 'no-store',
          signal: controller.signal,
        }),
        fetch(`/api/burst?idx=2&t=${timestamp}`, {
          cache: 'no-store',
          signal: controller.signal,
        }),
      ]);
      if (responses.some((r) => !r.ok)) {
        throw new Error('Burst probe failed');
      }
      await Promise.all(responses.map((r) => r.text()));
    } else {
      // Edge probe: measures same-origin echo with larger response frame (12KB) to mimic match-state packet load
      const response = await fetch(`/api/ping?seq=${seq}&bytes=12288&t=${timestamp}`, {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      await response.json();
    }

    const rttMs = Math.max(1, Math.round((performance.now() - startedAt) * 10) / 10);
    return {
      seq,
      timestamp,
      rttMs,
      ok: true,
      mode,
    };
  } catch {
    return {
      seq,
      timestamp,
      rttMs: null,
      ok: false,
      mode,
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}

let sharedAudioCtx: AudioContext | null = null;

export function playSpikeTone(severity: 'warning' | 'critical' = 'warning'): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtx) return;

    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }

    const now = sharedAudioCtx.currentTime;
    const osc = sharedAudioCtx.createOscillator();
    const gain = sharedAudioCtx.createGain();

    osc.type = severity === 'critical' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(severity === 'critical' ? 880 : 620, now);
    if (severity === 'critical') {
      osc.frequency.setValueAtTime(660, now + 0.09);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    osc.connect(gain);
    gain.connect(sharedAudioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  } catch {
    // Audio playback can be blocked until user interaction
  }
}
