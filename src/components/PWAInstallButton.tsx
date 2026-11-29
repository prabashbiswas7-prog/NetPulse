import React, {useState} from 'react';
import {CheckCircle2, Download, Smartphone} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'primary' | 'compact';
  onOpenAndroidTab?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'primary',
  onOpenAndroidTab,
}) => {
  const {isInstallable, isInstalled, isIOS, isAndroid, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'compact') return null;
    return (
      <div className="inline-flex items-center gap-2 text-sm font-medium text-emerald-400">
        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Installed as standalone app</span>
      </div>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={
          variant === 'compact'
            ? 'inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 whitespace-nowrap shrink-0'
            : 'inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-semibold text-slate-950 hover:bg-emerald-400 whitespace-nowrap shrink-0'
        }
      >
        <Download className="h-4 w-4" aria-hidden="true" />
        <span>{isAndroid ? 'Install Android App' : 'Install App'}</span>
      </button>
    );
  }

  if (variant === 'compact') {
    if (!onOpenAndroidTab) return null;
    return (
      <button
        type="button"
        onClick={onOpenAndroidTab}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-600 hover:text-white whitespace-nowrap shrink-0"
      >
        <Smartphone className="h-4 w-4 text-emerald-400" aria-hidden="true" />
        <span>Android Install</span>
      </button>
    );
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => setShowGuide((prev) => !prev)}
        aria-expanded={showGuide}
        className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-semibold text-slate-950 hover:bg-emerald-400 whitespace-nowrap shrink-0"
      >
        <Download className="h-4 w-4" aria-hidden="true" />
        <span>{isIOS ? 'How to Install on iPhone / iPad' : 'How to Install on Android Chrome'}</span>
      </button>

      {showGuide && (
        <div className="rounded-xl border border-slate-800 bg-[#0D131B] p-4 text-sm text-slate-300 space-y-2">
          {isIOS ? (
            <>
              <p className="font-semibold text-slate-100">Add PitchPing to iPhone / iPad</p>
              <ol className="list-decimal pl-5 space-y-1 text-slate-300">
                <li>Tap the Share icon in the Safari toolbar.</li>
                <li>Scroll down and tap Add to Home Screen.</li>
                <li>Tap Add to launch PitchPing full-screen like a native app.</li>
              </ol>
            </>
          ) : (
            <>
              <p className="font-semibold text-slate-100">Install on Android (Full-Screen App)</p>
              <ol className="list-decimal pl-5 space-y-1 text-slate-300">
                <li>Open this page in Chrome on your Android phone.</li>
                <li>Tap the 3-dot menu in the top-right corner of Chrome.</li>
                <li>Tap Install app (or Add to Home screen) to install PitchPing as a standalone Android WebAPK.</li>
              </ol>
            </>
          )}
        </div>
      )}
    </div>
  );
};
