let authToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token && token.trim().length > 0 ? token.trim() : null;
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export async function apiRequest<T>(
  url: string,
  options?: {
    method?: string;
    body?: unknown;
  },
): Promise<T> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'SmartAttend',
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  if (options?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, {
    method: options?.method ?? 'GET',
    credentials: 'include',
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  let data: Record<string, unknown> = {};
  try {
    data = (await response.json()) as Record<string, unknown>;
  } catch {
    // Non-JSON response fallback
  }

  if (!response.ok) {
    if (response.status === 401 && url !== '/api/auth/login' && url !== '/api/auth/me') {
      authToken = null;
      unauthorizedHandler?.();
    }
    const message =
      typeof data.error === 'string' && data.error.trim().length > 0
        ? data.error
        : `Request failed (${response.status}).`;
    const err = new Error(message) as Error & { status?: number; payload?: Record<string, unknown> };
    err.status = response.status;
    err.payload = data;
    throw err;
  }

  return data as T;
}
