import type { UserProfile } from '../config/currentUser';

/** Thrown for any non-2xx API response; `message` is safe to show to the user. */
export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

/** Fired when the server rejects the session (expired, signed out elsewhere, or disabled). */
export const SESSION_EXPIRED_EVENT = 'sot-align:session-expired';

/** JSON request to the backend (same origin via the Vite proxy). Throws ApiError on failure. */
export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      credentials: 'same-origin', // send the httpOnly session cookie
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      ...init,
    });
  } catch {
    throw new ApiError('Can’t reach the server. Check that the backend is running and try again.', 0);
  }
  if (res.status === 204) return undefined as T;
  const body = (await res.json().catch(() => null)) as { error?: string } | null;
  // A 401 outside sign-in means the session is gone: let the app send the user to the sign-in page.
  if (res.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  if (!res.ok) throw new ApiError(body?.error ?? 'Something went wrong. Please try again.', res.status);
  return body as T;
}

export const authApi = {
  login: (username: string, password: string) =>
    apiRequest<{ user: UserProfile }>('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }).then((r) => r.user),
  sso: () => apiRequest<{ user: UserProfile }>('/auth/sso', { method: 'POST' }).then((r) => r.user),
  me: () => apiRequest<{ user: UserProfile }>('/auth/me').then((r) => r.user),
  logout: () => apiRequest<void>('/auth/logout', { method: 'POST' }),
};
