import type {
  ApiError,
  CreateRelease,
  CreateTokenSet,
  Release,
  SaveTokenSet,
  TokenSet,
  TokenSetSummary,
  User,
  Version,
  VersionDiff,
  VersionSummary,
} from '@gabiliz/forge-shared';
import { queryOptions } from '@tanstack/react-query';

export class RequestError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: string[];

  constructor(status: number, body: ApiError) {
    super(body.message);
    this.status = status;
    this.code = body.error;
    this.details = body.details ?? [];
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    ...(body !== undefined && {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
  }).catch(() => {
    throw new RequestError(0, { error: 'offline', message: 'Could not reach the server.' });
  });
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => ({
    error: 'bad_response',
    message: 'The server did not respond as expected. Try again.',
  }));
  if (!response.ok) throw new RequestError(response.status, data);
  return data;
}

export const api = {
  logout: () => request<void>('POST', '/auth/logout'),
  createSet: (body: CreateTokenSet) => request<TokenSet>('POST', '/token-sets', body),
  saveSet: (id: string, body: SaveTokenSet) => request<Version>('PUT', `/token-sets/${id}`, body),
  release: (body: CreateRelease) => request<Release>('POST', '/releases', body),
};

export const queries = {
  /** Null when signed out. */
  me: queryOptions({
    queryKey: ['me'],
    queryFn: () =>
      request<User>('GET', '/me').catch((error: unknown) => {
        if (error instanceof RequestError && error.status === 401) return null;
        throw error;
      }),
  }),
  sets: queryOptions({
    queryKey: ['sets'],
    queryFn: () => request<TokenSetSummary[]>('GET', '/token-sets'),
  }),
  set: (id: string) =>
    queryOptions({
      queryKey: ['sets', id],
      queryFn: () => request<TokenSet>('GET', `/token-sets/${id}`),
    }),
  versions: (id: string) =>
    queryOptions({
      queryKey: ['sets', id, 'versions'],
      queryFn: () => request<VersionSummary[]>('GET', `/token-sets/${id}/versions`),
    }),
  diff: (from: string, to: string) =>
    queryOptions({
      queryKey: ['diff', from, to],
      queryFn: () => request<VersionDiff>('GET', `/versions/${from}/diff/${to}`),
      // Versions never change.
      staleTime: Number.POSITIVE_INFINITY,
    }),
};
