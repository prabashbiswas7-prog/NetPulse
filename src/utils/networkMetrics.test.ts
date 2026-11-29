import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SETTINGS,
  buildTwaManifest,
  calculateJitter,
  calculatePacketLoss,
  calculatePercentile,
  classifySampleAnomaly,
  evaluateEFootballBars,
  exportSessionsToCsv,
  generateDiagnosticsAdvice,
  summarizeStability,
} from './networkMetrics';
import type {PingSample, SessionRecord} from '../types/network';

test('calculateJitter measures consecutive ping ups and downs accurately', () => {
  assert.equal(calculateJitter([]), 0);
  assert.equal(calculateJitter([30]), 0);
  assert.equal(calculateJitter([30, 30, 30]), 0);
  // |60-30| = 30, |20-60| = 40 -> mean 35
  assert.equal(calculateJitter([30, 60, 20]), 35);
});

test('calculatePercentile returns accurate P95 value', () => {
  const values = [20, 22, 24, 25, 26, 28, 30, 32, 35, 190];
  assert.equal(calculatePercentile(values, 95), 190);
  assert.equal(calculatePercentile(values, 50), 26);
  assert.equal(calculatePercentile([], 95), null);
});

test('evaluateEFootballBars downgrades bars on jitter and packet loss even when avg ping is low', () => {
  // Ideal stable fiber line -> 5 bars
  assert.equal(evaluateEFootballBars(28, 3.2, 0, 0), 5);
  // Low avg ping (35ms) but terrible jitter (38ms) -> 2 bars
  assert.equal(evaluateEFootballBars(35, 38, 0, 0.05), 2);
  // Severe packet loss (10%) -> 1 bar
  assert.equal(evaluateEFootballBars(32, 4, 10, 0.1), 1);
  // Moderate ping (60ms), low jitter -> 4 bars
  assert.equal(evaluateEFootballBars(60, 6, 0, 0), 4);
});

test('classifySampleAnomaly identifies timeouts, severe spikes, jitter bursts, and threshold crossings', () => {
  const timeoutSample: PingSample = {
    seq: 1,
    timestamp: 1000,
    rttMs: null,
    ok: false,
    mode: 'echo',
  };
  const timeoutEvt = classifySampleAnomaly(timeoutSample, 35, DEFAULT_SETTINGS);
  assert.equal(timeoutEvt?.kind, 'timeout');

  const severeSample: PingSample = {
    seq: 2,
    timestamp: 2000,
    rttMs: 182,
    ok: true,
    mode: 'echo',
  };
  const severeEvt = classifySampleAnomaly(severeSample, 32, DEFAULT_SETTINGS);
  assert.equal(severeEvt?.kind, 'severe-spike');
  assert.equal(severeEvt?.deltaMs, 150);

  const cleanSample: PingSample = {
    seq: 3,
    timestamp: 3000,
    rttMs: 36,
    ok: true,
    mode: 'echo',
  };
  assert.equal(classifySampleAnomaly(cleanSample, 34, DEFAULT_SETTINGS), null);
});

test('summarizeStability computes full summary and handles 100% packet loss', () => {
  const samples: PingSample[] = [
    {seq: 1, timestamp: 1000, rttMs: 30, ok: true, mode: 'echo'},
    {seq: 2, timestamp: 2000, rttMs: 34, ok: true, mode: 'echo'},
    {seq: 3, timestamp: 3000, rttMs: 120, ok: true, mode: 'echo'},
    {seq: 4, timestamp: 4000, rttMs: null, ok: false, mode: 'echo'},
  ];

  const summary = summarizeStability(samples, DEFAULT_SETTINGS);
  assert.equal(summary.sampleCount, 4);
  assert.equal(calculatePacketLoss(samples), 25);
  assert.equal(summary.packetLossPct, 25);
  assert.equal(summary.spikeCount, 2);
  assert.equal(summary.bars, 1);
  assert.equal(summary.tier, 'avoid');

  const allDropped = summarizeStability(
    [{seq: 1, timestamp: 1000, rttMs: null, ok: false, mode: 'echo'}],
    DEFAULT_SETTINGS,
  );
  assert.equal(allDropped.packetLossPct, 100);
  assert.equal(allDropped.bars, 1);
  assert.equal(allDropped.verdictTitle, 'Connection Dropped');
});

test('generateDiagnosticsAdvice returns targeted tips for packet loss and jitter', () => {
  const unstableSummary = summarizeStability(
    [
      {seq: 1, timestamp: 1000, rttMs: 32, ok: true, mode: 'echo'},
      {seq: 2, timestamp: 2000, rttMs: 145, ok: true, mode: 'echo'},
      {seq: 3, timestamp: 3000, rttMs: 28, ok: true, mode: 'echo'},
      {seq: 4, timestamp: 4000, rttMs: null, ok: false, mode: 'echo'},
    ],
    DEFAULT_SETTINGS,
  );

  const tips = generateDiagnosticsAdvice(unstableSummary, '4g');
  const ids = tips.map((t) => t.id);
  assert.ok(ids.includes('packet-loss'));
  assert.ok(ids.includes('high-jitter'));
  assert.ok(ids.includes('mobile-handoff'));
});

test('exportSessionsToCsv escapes commas and formats rows cleanly', () => {
  const sampleSession: SessionRecord = {
    id: 's1',
    name: 'Living Room, 5GHz Wi-Fi',
    kind: 'live-session',
    createdAt: Date.UTC(2026, 10, 28, 12, 0, 0),
    durationSec: 120,
    connectionLabel: 'Wi-Fi',
    probeMode: 'echo',
    avgPingMs: 34.2,
    jitterMs: 5.1,
    maxPingMs: 54,
    packetLossPct: 0,
    spikeCount: 0,
    bars: 5,
    tier: 'ready',
    sampleSeries: [32, 35, 34],
  };

  const csv = exportSessionsToCsv([sampleSession]);
  const lines = csv.split('\n');
  assert.equal(lines.length, 2);
  assert.ok(lines[1].startsWith('"Living Room, 5GHz Wi-Fi"'));
  assert.ok(lines[1].includes('5/5'));
});

test('buildTwaManifest builds valid Bubblewrap Android APK manifest config', () => {
  const twa = buildTwaManifest('https://pitchping.example.com/');
  assert.equal(twa.host, 'pitchping.example.com');
  assert.equal(twa.launcherName, 'PitchPing');
  assert.equal(twa.display, 'standalone');
  assert.equal(twa.webManifestUrl, 'https://pitchping.example.com/manifest.webmanifest');
});
