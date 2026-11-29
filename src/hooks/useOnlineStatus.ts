import {useEffect, useState} from 'react';
import type {ConnectionMeta} from '../types/network';
import {getBrowserConnectionMeta} from '../utils/probeClient';

interface NetworkInfoTarget {
  addEventListener?: (event: string, listener: () => void) => void;
  removeEventListener?: (event: string, listener: () => void) => void;
}

export function useOnlineStatus(): ConnectionMeta {
  const [meta, setMeta] = useState<ConnectionMeta>(() => getBrowserConnectionMeta());

  useEffect(() => {
    const sync = () => setMeta(getBrowserConnectionMeta());
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);

    const nav = navigator as Navigator & {connection?: NetworkInfoTarget};
    nav.connection?.addEventListener?.('change', sync);

    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
      nav.connection?.removeEventListener?.('change', sync);
    };
  }, []);

  return meta;
}
