import React from 'react';
import {Activity, History, ShieldCheck, Smartphone} from 'lucide-react';
import type {AppTab} from '../types/network';

interface MobileBottomNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
}

const MOBILE_TABS: {
  id: AppTab;
  label: string;
  icon: React.ComponentType<{className?: string; 'aria-hidden'?: boolean}>;
}[] = [
  {id: 'monitor', label: 'Monitor', icon: Activity},
  {id: 'match-check', label: 'Check', icon: ShieldCheck},
  {id: 'sessions', label: 'Sessions', icon: History},
  {id: 'android', label: 'Android', icon: Smartphone},
];

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({activeTab, onSelectTab}) => {
  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-0 left-0 right-0 z-40 md:hidden border-t border-slate-800 bg-[#0B0F14]/95 backdrop-blur-md pb-safe"
    >
      <div className="grid h-16 grid-cols-4 items-center">
        {MOBILE_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-1 px-2 transition-colors focus-visible:outline-2 focus-visible:outline-emerald-400 ${
                isActive ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="h-5 w-5" aria-hidden={true} />
              <span className="text-[11px] font-medium tracking-tight whitespace-nowrap">
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
