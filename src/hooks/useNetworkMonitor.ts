import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import type {MonitorSettings, PingSample, SpikeEvent} from '../types/network';
import {classifySampleAnomaly, summarizeStability} from '../utils/networkMetrics';
import {playSpikeTone, runSingleProbe} from '../utils/probeClient';

const MAX_SAMPLES = 60;
const MAX_EVENTS = 40;

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

export function useNetworkMonitor(settings: MonitorSettings) {
  const [isRunning, setIsRunning] = useState(true);
  const [samples, setSamples] = useState<PingSample[]>([]);
  const [events, setEvents] = useState<SpikeEvent[]>([]);
  const [startedAt, setStartedAt] = useState<number>(() => Date.now());
  const [wakeLockActive, setWakeLockActive] = useState(false);

  const seqRef = useRef(0);
  const lastValidRttRef = useRef<number | null>(null);
  const inFlightRef = useRef(false);
  const lastBeepRef = useRef(0);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const processSample = useCallback((sample: PingSample) => {
    const prevRtt = lastValidRttRef.current;
    if (sample.ok && sample.rttMs !== null) {
      lastValidRttRef.current = sample.rttMs;
    }

    setSamples((prev) => [...prev.slice(-(MAX_SAMPLES - 1)), sample]);

    const anomaly = classifySampleAnomaly(sample, prevRtt, settingsRef.current);
    if (anomaly) {
      setEvents((prev) => [anomaly, ...prev].slice(0, MAX_EVENTS));

      if (settingsRef.current.audioAlertEnabled) {
        const now = Date.now();
        if (now - lastBeepRef.current > 2500) {
          lastBeepRef.current = now;
          playSpikeTone(
            anomaly.kind === 'timeout' || anomaly.kind === 'severe-spike' ? 'critical' : 'warning',
          );
        }
      }
    }
  }, []);

  useEffect(() => {
    if (!isRunning) return;

    let cancelled = false;
    let timer: number | null = null;

    const tick = async () => {
      if (cancelled || inFlightRef.current) return;
      inFlightRef.current = true;
      seqRef.current += 1;
      const sample = await runSingleProbe(seqRef.current, settingsRef.current.probeMode);
      inFlightRef.current = false;
      if (!cancelled) {
        processSample(sample);
      }
    };

    const startProbing = async () => {
      // Warm up TCP/HTTP connection silently so initial page-load contention does not create false lag spikes
      try {
        await fetch(`/api/ping?warmup=1&t=${Date.now()}`, {cache: 'no-store'});
      } catch {
        // Proceed with normal timed probes even if warm-up fails (e.g. offline)
      }
      if (cancelled) return;
      await tick();
      if (cancelled) return;
      timer = window.setInterval(() => {
        void tick();
      }, settings.intervalMs);
    };

    const settleTimer = window.setTimeout(() => {
      void startProbing();
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(settleTimer);
      if (timer !== null) {
        window.clearInterval(timer);
      }
    };
  }, [isRunning, settings.intervalMs, settings.probeMode, processSample]);

  // Manage Screen Wake Lock when requested by the player
  useEffect(() => {
    let sentinel: WakeLockSentinelLike | null = null;
    let disposed = false;

    const acquire = async () => {
      const nav = navigator as Navigator & {
        wakeLock?: {request: (type: 'screen') => Promise<WakeLockSentinelLike>};
      };
      if (!settings.wakeLockEnabled || !isRunning || !nav.wakeLock) {
        setWakeLockActive(false);
        return;
      }
      try {
        const acquired = await nav.wakeLock.request('screen');
        if (disposed) {
          await acquired.release();
          return;
        }
        sentinel = acquired;
        setWakeLockActive(true);
      } catch {
        setWakeLockActive(false);
      }
    };

    void acquire();

    return () => {
      disposed = true;
      setWakeLockActive(false);
      if (sentinel) {
        void sentinel.release().catch(() => {});
      }
    };
  }, [settings.wakeLockEnabled, isRunning]);

  const toggleRunning = useCallback(() => {
    setIsRunning((prev) => !prev);
  }, []);

  const resetSession = useCallback(() => {
    seqRef.current = 0;
    lastValidRttRef.current = null;
    setSamples([]);
    setEvents([]);
    setStartedAt(Date.now());
  }, []);

  const clearEvents = useCallback(() => {
    setEvents([]);
  }, []);

  const injectSimulatedSpike = useCallback(() => {
    seqRef.current += 1;
    const spikeMs = Math.max(settingsRef.current.pingThresholdMs + 78, 168);
    const simulatedSample: PingSample = {
      seq: seqRef.current,
      timestamp: Date.now(),
      rttMs: spikeMs,
      ok: true,
      mode: settingsRef.current.probeMode,
      simulated: true,
    };
    processSample(simulatedSample);
  }, [processSample]);

  const summary = useMemo(() => summarizeStability(samples, settings), [samples, settings]);

  return {
    isRunning,
    samples,
    events,
    summary,
    startedAt,
    wakeLockActive,
    toggleRunning,
    resetSession,
    clearEvents,
    injectSimulatedSpike,
  };
}
