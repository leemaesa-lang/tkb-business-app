import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ApiError, createBusinessApi, type BusinessApi } from '../api';
import type { ExtendedApi } from '../api/extendedApi';
import { createExtendedApi, createMerchantExtensionsApi } from '../api/extendedIndex';
import type { MerchantExtensionsApi } from '../api/merchantExtensionsApi';
import { tokenStore } from '../api/tokenStore';
import { IS_MOCK_MODE } from '../config';
import type { Store } from '../types';

type SessionStatus = 'loading' | 'signedOut' | 'signedIn';

interface SessionContextValue {
  api: BusinessApi;
  extApi: ExtendedApi;
  merchantApi: MerchantExtensionsApi | null;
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
  const merchantApi = useMemo(() => (IS_MOCK_MODE ? null : createMerchantExtensionsApi()), []);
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
        if (IS_MOCK_MODE) {
          try {
            await loadStores();
            if (!cancelled) setStatus('signedIn');
          } catch {
            if (!cancelled) setStatus('signedOut');
          }
        } else if (token && !cancelled) {
          // The QA contract has no store-list route; authenticated raw DTO screens are account-scoped.
          setStatus('signedIn');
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
      if (!IS_MOCK_MODE) {
        setStores([]);
        setSelectedStore(null);
        setStatus('signedIn');
        return;
      }
      try {
        await loadStores();
      } catch (error) {
        await api.logout().catch(() => undefined);
        if (error instanceof ApiError && error.status === 501) {
          throw new ApiError(501, 'UNKNOWN', '로그인은 확인됐지만 QA 서버에 매장 목록 API가 없어 앱 진입을 완료할 수 없습니다.');
        }
        throw error;
      }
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
    merchantApi,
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
