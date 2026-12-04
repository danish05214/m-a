import type { ManagedUser, UserFields, UserStatus } from '../config/currentUser';
import { apiRequest } from './authApi';

const path = (username: string) => `/users/${encodeURIComponent(username)}`;

/** User Management API. The backend rejects every call from non-administrators. */
export const usersApi = {
  list: () => apiRequest<{ users: ManagedUser[] }>('/users').then((r) => r.users),

  create: (input: UserFields & { username: string }) =>
    apiRequest<{ user: ManagedUser; temporaryPassword: string }>('/users', { method: 'POST', body: JSON.stringify(input) }),

  update: (username: string, changes: Partial<UserFields> & { status?: UserStatus }) =>
    apiRequest<{ user: ManagedUser }>(path(username), { method: 'PATCH', body: JSON.stringify(changes) }).then((r) => r.user),

  resetPassword: (username: string) =>
    apiRequest<{ temporaryPassword: string }>(`${path(username)}/reset-password`, { method: 'POST' }).then((r) => r.temporaryPassword),
};
