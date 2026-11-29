import React, {useState} from 'react';
import {Bell, Check, Copy, Download, ExternalLink, FolderArchive, Smartphone, Volume2} from 'lucide-react';
import type {MonitorSettings} from '../types/network';
import {buildTwaManifest} from '../utils/networkMetrics';
import {playSpikeTone} from '../utils/probeClient';
import {PWAInstallButton} from './PWAInstallButton';

interface AndroidAppViewProps {
  settings: MonitorSettings;
  onUpdateSettings: (partial: Partial<MonitorSettings>) => void;
}

export const AndroidAppView: React.FC<AndroidAppViewProps> = ({
  settings,
  onUpdateSettings,
}) => {
  const [downloadConfirm, setDownloadConfirm] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const liveOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://pitchping.app';

  const handleDownloadTwa = () => {
    const config = buildTwaManifest(liveOrigin);
    const blob = new Blob([JSON.stringify(config, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'twa-manifest.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setDownloadConfirm('Downloaded twa-manifest.json.');
    window.setTimeout(() => setDownloadConfirm(null), 4000);
  };

  const handleDownloadApkKit = () => {
    const downloadUrl = `/api/apk-kit.zip?url=${encodeURIComponent(liveOrigin)}`;
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = 'PitchPing-Android-APK-Kit.zip';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setDownloadConfirm('Downloading PitchPing-Android-APK-Kit.zip (Kotlin + Gradle + GitHub Actions).');
    window.setTimeout(() => setDownloadConfirm(null), 5000);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(liveOrigin);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 3000);
    } catch {
      setCopiedUrl(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-800/80 pb-4">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-50">
          Android App & APK Builder Kit
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Install PitchPing directly to your Android phone as a standalone WebAPK, generate a signed APK online via PWABuilder, or download the complete Kotlin + Gradle Android project.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: 3 Practical Paths to Get PitchPing on Android */}
        <section
          aria-labelledby="android-install-heading"
          className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#121821] p-6 space-y-6"
        >
          {/* Option 1: Instant Android WebAPK */}
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <Smartphone className="mt-0.5 h-6 w-6 text-emerald-400 shrink-0" aria-hidden="true" />
              <div className="space-y-1">
                <h2
                  id="android-install-heading"
                  className="font-display text-2xl font-bold tracking-wide text-slate-50"
                >
                  01. Instant Android Install (WebAPK)
                </h2>
                <p className="text-sm leading-relaxed text-slate-300">
                  Open this link in Chrome on your Android phone and tap Install. Android wraps the PWA manifest into a full-screen WebAPK with its own app drawer icon and zero browser bar.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <PWAInstallButton variant="primary" />
            </div>
          </div>

          {/* Option 2: Free Online Signed APK via PWABuilder */}
          <div className="border-t border-slate-800/80 pt-5 space-y-3">
            <h3 className="font-display text-xl font-bold tracking-wide text-slate-100">
              02. Generate a Signed .apk Online (No PC Needed)
            </h3>
            <p className="text-sm leading-relaxed text-slate-400">
              Because this web workspace has no Android SDK compiler on-server, the fastest way to get a downloadable{' '}
              <code className="font-mono text-xs text-slate-200">.apk</code> file is pasting your live PitchPing URL into PWABuilder and clicking Package for Android.
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-700 bg-[#0B0F14] px-4 py-2 text-xs sm:text-sm font-medium text-slate-100 hover:border-slate-600 whitespace-nowrap"
              >
                {copiedUrl ? (
                  <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                )}
                <span>{copiedUrl ? 'Copied App URL' : 'Copy Live App URL'}</span>
              </button>

              <a
                href={`https://www.pwabuilder.com/reportcard?site=${encodeURIComponent(liveOrigin)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs sm:text-sm font-semibold text-emerald-300 hover:bg-emerald-500/20 whitespace-nowrap"
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                <span>Open in PWABuilder</span>
              </a>
            </div>
          </div>

          {/* Option 3: Complete Kotlin/Gradle Android Studio & GitHub Actions Kit */}
          <div className="border-t border-slate-800/80 pt-5 space-y-3">
            <h3 className="font-display text-xl font-bold tracking-wide text-slate-100">
              03. Download Complete Android APK Source Kit (.zip)
            </h3>
            <p className="text-sm leading-relaxed text-slate-400">
              Includes a ready-to-compile Kotlin <code className="font-mono text-xs text-slate-200">MainActivity.kt</code> (screen wake lock, dark status bar, offline retry),{' '}
              <code className="font-mono text-xs text-slate-200">AndroidManifest.xml</code>, Gradle build files,{' '}
              <code className="font-mono text-xs text-slate-200">twa-manifest.json</code>, and a GitHub Actions workflow (<code className="font-mono text-xs text-slate-200">build-apk.yml</code>) that compiles your <code className="font-mono text-xs text-slate-200">.apk</code> in the cloud.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleDownloadApkKit}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-slate-100 px-4 py-2 text-xs sm:text-sm font-semibold text-slate-950 hover:bg-white whitespace-nowrap"
              >
                <FolderArchive className="h-4 w-4" aria-hidden="true" />
                <span>Download Android APK Kit (.zip)</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadTwa}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-700 bg-[#0B0F14] px-4 py-2 text-xs sm:text-sm font-medium text-slate-200 hover:border-slate-600 whitespace-nowrap"
              >
                <Download className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>twa-manifest.json</span>
              </button>
            </div>

            {downloadConfirm && (
              <p role="status" className="text-xs font-medium text-emerald-400">
                {downloadConfirm}
              </p>
            )}
          </div>
        </section>

        {/* Right: Alert & Threshold Configuration */}
        <section
          aria-labelledby="threshold-settings-heading"
          className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#121821] p-6 space-y-5"
        >
          <div className="flex items-start gap-3">
            <Bell className="mt-0.5 h-5 w-5 text-emerald-400 shrink-0" aria-hidden="true" />
            <div>
              <h2
                id="threshold-settings-heading"
                className="font-display text-2xl font-bold tracking-wide text-slate-50"
              >
                Spike Alert Settings
              </h2>
              <p className="text-xs text-slate-400">
                Changes save automatically to your device.
              </p>
            </div>
          </div>

          <div className="space-y-5">
            {/* Ping Threshold */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="ping-threshold-input" className="font-medium text-slate-200">
                  Ping Spike Alert Threshold
                </label>
                <span className="font-mono tabular-nums font-semibold text-amber-400">
                  {settings.pingThresholdMs} ms
                </span>
              </div>
              <input
                id="ping-threshold-input"
                type="range"
                min={40}
                max={200}
                step={5}
                value={settings.pingThresholdMs}
                onChange={(e) =>
                  onUpdateSettings({pingThresholdMs: Number.parseInt(e.target.value, 10)})
                }
                className="w-full accent-emerald-500 cursor-pointer"
              />
              <div className="flex justify-between font-mono text-[11px] text-slate-500">
                <span>40 ms (Strict)</span>
                <span>85 ms (Recommended)</span>
                <span>200 ms</span>
              </div>
            </div>

            {/* Jitter Threshold */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="jitter-threshold-input" className="font-medium text-slate-200">
                  Jitter Warning Limit
                </label>
                <span className="font-mono tabular-nums font-semibold text-amber-400">
                  {settings.jitterThresholdMs} ms
                </span>
              </div>
              <input
                id="jitter-threshold-input"
                type="range"
                min={5}
                max={60}
                step={1}
                value={settings.jitterThresholdMs}
                onChange={(e) =>
                  onUpdateSettings({jitterThresholdMs: Number.parseInt(e.target.value, 10)})
                }
                className="w-full accent-emerald-500 cursor-pointer"
              />
              <div className="flex justify-between font-mono text-[11px] text-slate-500">
                <span>5 ms (Esports)</span>
                <span>20 ms (Balanced)</span>
                <span>60 ms</span>
              </div>
            </div>

            {/* Dark-Theme Toggle Switches */}
            <div className="space-y-3 border-t border-slate-800/80 pt-4">
              <div className="flex min-h-[44px] items-center justify-between gap-4">
                <div>
                  <span id="audio-alert-label" className="block text-sm font-medium text-slate-200">
                    Audio Spike Chime
                  </span>
                  <span className="block text-xs text-slate-400">
                    Plays a subtle tone when lag spikes hit while gaming.
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.audioAlertEnabled}
                  aria-labelledby="audio-alert-label"
                  onClick={() => onUpdateSettings({audioAlertEnabled: !settings.audioAlertEnabled})}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 ${
                    settings.audioAlertEnabled
                      ? 'border-emerald-400 bg-emerald-500'
                      : 'border-slate-700 bg-[#0B0F14]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`inline-block h-5 w-5 rounded-full bg-slate-100 transition-transform ${
                      settings.audioAlertEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <div className="flex min-h-[44px] items-center justify-between gap-4">
                <div>
                  <span id="wake-lock-label" className="block text-sm font-medium text-slate-200">
                    Keep Screen Awake
                  </span>
                  <span className="block text-xs text-slate-400">
                    Uses Screen Wake Lock so your phone stays lit during matches.
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.wakeLockEnabled}
                  aria-labelledby="wake-lock-label"
                  onClick={() => onUpdateSettings({wakeLockEnabled: !settings.wakeLockEnabled})}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 ${
                    settings.wakeLockEnabled
                      ? 'border-emerald-400 bg-emerald-500'
                      : 'border-slate-700 bg-[#0B0F14]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`inline-block h-5 w-5 rounded-full bg-slate-100 transition-transform ${
                      settings.wakeLockEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <button
                type="button"
                onClick={() => playSpikeTone('critical')}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-[#0B0F14] px-4 py-2 text-xs font-medium text-slate-200 hover:border-slate-600"
              >
                <Volume2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>Test Spike Alert Sound</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
