import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createBusinessApi, type BusinessApi } from '../api';
import type { ExtendedApi } from '../api/extendedApi';
import { createExtendedApi } from '../api/extendedIndex';
import { tokenStore } from '../api/tokenStore';
import { IS_MOCK_MODE } from '../config';
import type { Store } from '../types';

type SessionStatus = 'loading' | 'signedOut' | 'signedIn';

interface SessionContextValue {
  api: BusinessApi;
  extApi: ExtendedApi;
  status: SessionStatus;
  stores: Store[];
  selectedStore: Store | null;
  selectStore: (s: Store) => void;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  reloadStores: () => Promise<Store[]>;
  storeEpoch: number;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const api = useMemo(() => createBusinessApi(), []);
  const extApi = useMemo(() => createExtendedApi(), []);
  const [status, setStatus] = useState<SessionStatus>('loading');
  const [stores, setStores] = useState<Store[]>([]);
  const [selectedStore, setSelectedStore] = useState<Store | null>(null);
  const [storeEpoch, setStoreEpoch] = useState(0);

  const loadStores = useCallback(async () => {
    const list = await api.listStores();
    setStores(list);
    setSelectedStore((prev) => {
      if (prev && list.some((s) => s.storePublicId === prev.storePublicId)) return prev;
      return list[0] ?? null;
    });
    return list;
  }, [api]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const token = IS_MOCK_MODE ? null : await tokenStore.getAccessToken();
        if (token || IS_MOCK_MODE) {
          if (!cancelled) {
            await loadStores().catch(() => undefined);
            if (!cancelled) setStatus('signedIn');
          }
        } else if (!cancelled) {
          setStatus('signedOut');
        }
      } catch {
        if (!cancelled) setStatus('signedOut');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadStores]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      await api.login(email.trim(), password);
      await loadStores();
      setStatus('signedIn');
    },
    [api, loadStores],
  );

  const signOut = useCallback(async () => {
    await api.logout().catch(() => undefined);
    if (!IS_MOCK_MODE) await tokenStore.clear().catch(() => undefined);
    setStores([]);
    setSelectedStore(null);
    setStatus('signedOut');
  }, [api]);

  const selectStore = useCallback((s: Store) => {
    setSelectedStore(s);
    setStoreEpoch((e) => e + 1);
  }, []);

  const value: SessionContextValue = {
    api,
    extApi,
    status,
    stores,
    selectedStore,
    selectStore,
    signIn,
    signOut,
    reloadStores: loadStores,
    storeEpoch,
  };

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used within SessionProvider');
  return ctx;
}
