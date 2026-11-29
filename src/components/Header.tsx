import React from 'react';
import {Pause, Play} from 'lucide-react';
import type {AppTab} from '../types/network';

interface HeaderProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  isRunning: boolean;
  onToggleRunning: () => void;
}

const NAV_ITEMS: {id: AppTab; label: string}[] = [
  {id: 'monitor', label: 'Monitor'},
  {id: 'match-check', label: 'Match Check'},
  {id: 'sessions', label: 'Sessions'},
  {id: 'android', label: 'Android App'},
];

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSelectTab,
  isRunning,
  onToggleRunning,
}) => {
  return (
    <header className="sticky top-0 z-30 h-[52px] md:h-16 border-b border-slate-800/90 bg-[#0B0F14]/92 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line brand wordmark */}
        <a
          href="#monitor"
          onClick={(e) => {
            e.preventDefault();
            onSelectTab('monitor');
          }}
          className="font-display text-2xl font-bold tracking-wide text-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-400"
        >
          PitchPing
        </a>

        {/* Zone 2: Clean single-line text navigation (Desktop) */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-2 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-400 ${
                  isActive
                    ? 'text-slate-50 after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-emerald-500'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action button */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onToggleRunning}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 ${
              isRunning
                ? 'bg-slate-800 text-slate-100 hover:bg-slate-700 border border-slate-700'
                : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
            }`}
          >
            {isRunning ? (
              <>
                <Pause className="h-4 w-4" aria-hidden="true" />
                <span>Pause Monitor</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>Resume Monitor</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
