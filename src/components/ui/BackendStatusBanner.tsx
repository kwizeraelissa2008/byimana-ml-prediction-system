import { RefreshCw, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { useApiStatus } from '../../context/ApiStatusContext';

interface BackendStatusBannerProps {
  compact?: boolean;
}

export function BackendStatusBanner({ compact = false }: BackendStatusBannerProps) {
  const { status, refreshHealth } = useApiStatus();

  if (compact) {
    return (
      <button
        type="button"
        onClick={() => void refreshHealth()}
        title="Click to re-check live ML backend /health"
        className="flex items-center gap-2 text-xs text-[#64748B] dark:text-slate-400 hover:text-[#080B0A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
      >
        {status.state === 'connected' && (
          <>
            <span className="h-2 w-2 rounded-full bg-emerald-600 dark:bg-emerald-400 shrink-0" />
            <span className="font-medium text-[#064E3B] dark:text-emerald-300">ML API Connected</span>
          </>
        )}
        {status.state === 'connecting' && (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#B8962E] dark:text-[#D4AF37] shrink-0" />
            <span>{status.isSlowWakeup ? 'Waking backend...' : 'Connecting...'}</span>
          </>
        )}
        {status.state === 'unavailable' && (
          <>
            <span className="h-2 w-2 rounded-full bg-red-600 dark:bg-red-400 shrink-0" />
            <span className="font-medium text-red-700 dark:text-red-400">ML API Unavailable</span>
          </>
        )}
      </button>
    );
  }

  return (
    <div className="rounded-xl border border-[#E2E7E4] dark:border-[#222B27] bg-white dark:bg-[#101513] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3 min-w-0">
        {status.state === 'connected' && (
          <CheckCircle2 className="h-5 w-5 text-[#064E3B] dark:text-emerald-400 shrink-0 mt-0.5" />
        )}
        {status.state === 'connecting' && (
          <Loader2 className="h-5 w-5 animate-spin text-[#B8962E] dark:text-[#D4AF37] shrink-0 mt-0.5" />
        )}
        {status.state === 'unavailable' && (
          <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-semibold text-[#080B0A] dark:text-[#F1F5F3]">
            <span>
              {status.state === 'connected' && 'Live ML Backend Connected'}
              {status.state === 'connecting' && 'Checking Live ML Backend'}
              {status.state === 'unavailable' && 'ML Backend Currently Unavailable'}
            </span>
            {status.latencyMs !== null && status.state === 'connected' && (
              <span className="font-mono text-xs font-normal text-[#64748B] dark:text-slate-400 tabular-nums">
                · {status.latencyMs} ms
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400 leading-relaxed">
            {status.state === 'connected' && status.health && (
              <>
                Model A: {status.health.model_a_loaded ? 'Loaded' : 'Not loaded'} · Model B:{' '}
                {status.health.model_b_loaded ? 'Loaded' : 'Not loaded'} · Live FastAPI service on
                Render
              </>
            )}
            {status.state === 'connecting' &&
              (status.isSlowWakeup
                ? 'Render free-tier instance is waking from sleep. This can take 20–45 seconds; no fake predictions will be used.'
                : 'Verifying /health endpoint and confirming Model A and Model B are loaded.')}
            {status.state === 'unavailable' &&
              (status.errorMessage ||
                'Predictions are paused until the live backend responds. Retry to check connection.')}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => void refreshHealth()}
        disabled={status.state === 'connecting'}
        className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#E2E7E4] dark:border-[#222B27] text-[#080B0A] dark:text-[#F1F5F3] hover:bg-[#F5F7F6] dark:hover:bg-[#161D1A] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
      >
        <RefreshCw className={`h-3.5 w-3.5 ${status.state === 'connecting' ? 'animate-spin' : ''}`} />
        Check Health
      </button>
    </div>
  );
}
