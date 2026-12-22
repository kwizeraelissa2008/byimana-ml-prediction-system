import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { ApiError, checkHealth, getApiRoot } from '../services/api';
import type { BackendStatusSnapshot } from '../types';

interface ApiStatusContextValue {
  status: BackendStatusSnapshot;
  refreshHealth: () => Promise<void>;
}

const ApiStatusContext = createContext<ApiStatusContextValue | null>(null);

const INITIAL_STATUS: BackendStatusSnapshot = {
  state: 'connecting',
  isSlowWakeup: false,
  health: null,
  rootInfo: null,
  latencyMs: null,
  lastCheckedAt: null,
  errorMessage: null,
};

export function ApiStatusProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<BackendStatusSnapshot>(INITIAL_STATUS);
  const inFlightRef = useRef(false);

  const refreshHealth = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;

    setStatus((prev) => ({
      ...prev,
      state: 'connecting',
      isSlowWakeup: false,
      errorMessage: null,
    }));

    const slowTimer = window.setTimeout(() => {
      setStatus((prev) =>
        prev.state === 'connecting' ? { ...prev, isSlowWakeup: true } : prev,
      );
    }, 3800);

    try {
      const [healthRes, rootRes] = await Promise.allSettled([
        checkHealth(),
        getApiRoot(),
      ]);

      window.clearTimeout(slowTimer);

      if (healthRes.status === 'fulfilled') {
        const healthData = healthRes.value.data;
        const allReady = healthData.model_a_loaded && healthData.model_b_loaded;
        setStatus({
          state: allReady ? 'connected' : 'unavailable',
          isSlowWakeup: false,
          health: healthData,
          rootInfo: rootRes.status === 'fulfilled' ? rootRes.value.data : null,
          latencyMs: healthRes.value.latencyMs,
          lastCheckedAt: new Date().toISOString(),
          errorMessage: allReady
            ? null
            : 'Backend reachable, but one or more ML models are not loaded.',
        });
      } else {
        const reason = healthRes.reason;
        const message =
          reason instanceof ApiError
            ? reason.message
            : 'Unable to connect to the live Byimana ML backend.';
        setStatus({
          state: 'unavailable',
          isSlowWakeup: false,
          health: null,
          rootInfo: null,
          latencyMs: null,
          lastCheckedAt: new Date().toISOString(),
          errorMessage: message,
        });
      }
    } finally {
      window.clearTimeout(slowTimer);
      inFlightRef.current = false;
    }
  }, []);

  useEffect(() => {
    void refreshHealth();
    const interval = window.setInterval(() => {
      void refreshHealth();
    }, 120000);
    return () => window.clearInterval(interval);
  }, [refreshHealth]);

  return (
    <ApiStatusContext.Provider value={{ status, refreshHealth }}>
      {children}
    </ApiStatusContext.Provider>
  );
}

export function useApiStatus() {
  const ctx = useContext(ApiStatusContext);
  if (!ctx) throw new Error('useApiStatus must be used inside ApiStatusProvider');
  return ctx;
}
