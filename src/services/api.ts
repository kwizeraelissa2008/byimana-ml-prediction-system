import { API_BASE_URL } from '../config/constants';
import { authFetch } from '../lib/firebase';
import type {
  ApiHealthResponse,
  ApiRootResponse,
  ModelAFeatures,
  ModelAResponse,
  ModelBFeatures,
  ModelBResponse,
} from '../types';

export class ApiError extends Error {
  status?: number;
  details?: string[];
  isTimeout: boolean;
  isNetworkError: boolean;

  constructor(
    message: string,
    options?: {
      status?: number;
      details?: string[];
      isTimeout?: boolean;
      isNetworkError?: boolean;
    },
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = options?.status;
    this.details = options?.details;
    this.isTimeout = options?.isTimeout ?? false;
    this.isNetworkError = options?.isNetworkError ?? false;
  }
}

const DEFAULT_TIMEOUT_MS = 30000;

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  timeoutMs = DEFAULT_TIMEOUT_MS,
  authenticated = false,
): Promise<{ data: T; latencyMs: number }> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);
  const start = performance.now();

  try {
    const fetchFn = authenticated ? authFetch : fetch;
    const response = await fetchFn(path, {
      ...options,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers ?? {}),
      },
    });

    const latencyMs = Math.round(performance.now() - start);
    const rawText = await response.text();
    let parsed: unknown = null;

    if (rawText) {
      try {
        parsed = JSON.parse(rawText);
      } catch {
        throw new ApiError(
          `The ML backend returned an unexpected non-JSON response (HTTP ${response.status}).`,
          { status: response.status },
        );
      }
    }

    if (!response.ok) {
      const errorBody = parsed as {
        error?: string;
        detail?:
          | string
          | { message?: string; features?: string[] }
          | Array<{ loc?: Array<string | number>; msg?: string }>;
      } | null;

      let message = errorBody?.error || `Backend request failed with HTTP ${response.status}.`;
      let details: string[] | undefined;

      if (errorBody?.detail) {
        if (typeof errorBody.detail === 'string') {
          message = errorBody.detail;
        } else if (Array.isArray(errorBody.detail)) {
          details = errorBody.detail.map((item) => {
            const field = item.loc ? item.loc.join('.') : 'input';
            return `${field}: ${item.msg ?? 'Invalid value'}`;
          });
          message = 'Validation failed for one or more submitted features.';
        } else if (typeof errorBody.detail === 'object') {
          message = errorBody.detail.message ?? message;
          if (Array.isArray(errorBody.detail.features)) {
            details = errorBody.detail.features.map((f) => `Missing required feature: ${f}`);
          }
        }
      }

      throw new ApiError(message, { status: response.status, details });
    }

    return { data: parsed as T, latencyMs };
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError(
        'The ML backend took too long to respond. Render free-tier services may take up to 30–60 seconds to wake from sleep. Please try again.',
        { isTimeout: true },
      );
    }
    throw new ApiError(
      'Unable to reach the Byimana ML backend. Check your internet connection or verify the Render service availability.',
      { isNetworkError: true },
    );
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export async function getApiRoot(): Promise<{ data: ApiRootResponse; latencyMs: number }> {
  const result = await requestJson<ApiRootResponse>('/api/ml/root', { method: 'GET' }, 20000);
  if (!result.data || typeof result.data.system !== 'string') {
    throw new ApiError('Unexpected response structure from GET /.');
  }
  return result;
}

export async function checkHealth(): Promise<{ data: ApiHealthResponse; latencyMs: number }> {
  const result = await requestJson<ApiHealthResponse>('/api/ml/health', { method: 'GET' }, 35000);
  if (
    !result.data ||
    typeof result.data.model_a_loaded !== 'boolean' ||
    typeof result.data.model_b_loaded !== 'boolean'
  ) {
    throw new ApiError('Unexpected response structure from GET /health.');
  }
  return result;
}

export async function predictCombination(
  features: ModelAFeatures,
): Promise<{ data: ModelAResponse; latencyMs: number }> {
  const result = await requestJson<ModelAResponse>(
    '/api/ml/predict/combination',
    {
      method: 'POST',
      body: JSON.stringify({ features }),
    },
    45000,
    true,
  );

  const data = result.data;
  if (
    !data ||
    typeof data.top_recommendation !== 'string' ||
    !Array.isArray(data.recommendations) ||
    data.recommendations.length === 0
  ) {
    throw new ApiError(
      'Model A returned an invalid response payload. No prediction has been recorded.',
    );
  }

  return result;
}

export async function predictSuccess(
  features: ModelBFeatures,
): Promise<{ data: ModelBResponse; latencyMs: number }> {
  const result = await requestJson<ModelBResponse>(
    '/api/ml/predict/success',
    {
      method: 'POST',
      body: JSON.stringify({ features }),
    },
    45000,
    true,
  );

  const data = result.data;
  if (
    !data ||
    typeof data.success_probability !== 'number' ||
    typeof data.risk_probability !== 'number' ||
    typeof data.predicted_outcome !== 'string' ||
    typeof data.risk_flag !== 'boolean'
  ) {
    throw new ApiError(
      'Model B returned an invalid response payload. No prediction has been recorded.',
    );
  }

  return result;
}

export function getBackendDocsUrl(): string {
  return `${API_BASE_URL}/docs`;
}
