import type { AppEntry, Category, Doc, Favorite, MediaItem, SiteSettings, Space } from './types';

export function getApiBase(): string {
  if (typeof window === 'undefined') {
    // Côté serveur (SSR / Server Functions exécutées dans dc-app-frontend)
    return (
      process.env['INTERNAL_API_URL'] ?? process.env['BACKEND_URL'] ?? process.env['API_URL'] ?? (process.env['NODE_ENV'] === 'production' ? 'http://backend:8080/api' : 'http://localhost:8080/api')
    );
  }

  // Côté client (navigateur)
  const envUrl = import.meta.env['VITE_API_URL'] as string | undefined;
  if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
    return envUrl || 'http://localhost:8080/api';
  }
  if (envUrl && !envUrl.includes('localhost') && !envUrl.includes('127.0.0.1')) {
    return envUrl;
  }
  return '/api';
}

let _getToken: (() => string | null) | null = null;

export function setTokenProvider(fn: () => string | null) {
  _getToken = fn;
}

/** Jeton navigateur, sinon Authorization de la requête server function en cours. */
async function resolveToken(): Promise<string | null> {
  const fromProvider = _getToken?.();
  if (fromProvider) return fromProvider;
  if (typeof window !== 'undefined') return null;
  try {
    const { getRequest } = await import('@tanstack/react-start/server');
    const header = getRequest().headers.get('authorization') ?? '';
    if (header.toLowerCase().startsWith('bearer ')) return header.slice(7).trim();
  } catch {
    // Hors contexte requête (build, scripts…)
  }
  return null;
}

function messageFromHttpError(status: number, statusText: string, body: unknown): string {
  const obj = body != null && typeof body === 'object' ? (body as { message?: string; error?: string; detail?: string }) : null;
  const raw = (obj?.message || obj?.detail || obj?.error || statusText || '').trim();
  if (raw) return raw;
  if (status === 401) return 'Non authentifié (jeton manquant ou expiré)';
  if (status === 403) return 'Accès refusé';
  return `Erreur HTTP ${status}`;
}

async function throwHttpError(response: Response): Promise<never> {
  const err = await response.json().catch(() => null);
  throw new Error(messageFromHttpError(response.status, response.statusText, err));
}

async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const token = await resolveToken();
  const response = await fetch(`${getApiBase()}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options?.headers,
    },
  });
  if (!response.ok) await throwHttpError(response);
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

/* -------------------------------------------------------------------------------------- */
/* Spaces                                                                                 */
/* -------------------------------------------------------------------------------------- */

export const spacesApi = {
  list: () => api<Space[]>('/spaces'),
  create: (space: Space) => api<Space>('/spaces', { method: 'POST', body: JSON.stringify(space) }),
  update: (slug: string, space: Space) => api<Space>(`/spaces/${slug}`, { method: 'PUT', body: JSON.stringify(space) }),
  delete: (slug: string) => api<void>(`/spaces/${slug}`, { method: 'DELETE' }),
  getDeletionImpact: (id: string) => api<{ spaceName: string; spaceType: string; docsCount: number; publishedDocsCount: number }>(`/spaces/by-id/${id}/deletion-impact`),
};

/* -------------------------------------------------------------------------------------- */
/* Docs                                                                                   */
/* -------------------------------------------------------------------------------------- */

export const docsApi = {
  listBySpace: (spaceSlug: string) => api<Doc[]>(`/docs/space/${spaceSlug}`),
  create: (doc: Doc) => api<Doc>('/docs', { method: 'POST', body: JSON.stringify(doc) }),
  update: (id: string, doc: Doc) => api<Doc>(`/docs/${id}`, { method: 'PUT', body: JSON.stringify(doc) }),
  delete: (id: string) => api<void>(`/docs/${id}`, { method: 'DELETE' }),
};

/* -------------------------------------------------------------------------------------- */
/* Apps                                                                                   */
/* -------------------------------------------------------------------------------------- */

export const appsApi = {
  list: () => api<AppEntry[]>('/apps'),
  create: (app: AppEntry) => api<AppEntry>('/apps', { method: 'POST', body: JSON.stringify(app) }),
  update: (id: string, app: AppEntry) => api<AppEntry>(`/apps/${id}`, { method: 'PUT', body: JSON.stringify(app) }),
  delete: (id: string) => api<void>(`/apps/${id}`, { method: 'DELETE' }),
};

/* -------------------------------------------------------------------------------------- */
/* Categories                                                                             */
/* -------------------------------------------------------------------------------------- */

export const categoriesApi = {
  list: () => api<Category[]>('/categories'),
  create: (name: string) => api<Category>('/categories', { method: 'POST', body: JSON.stringify({ name }) }),
  update: (id: string, name: string, position?: number) => api<Category>(`/categories/${id}`, { method: 'PUT', body: JSON.stringify({ name, position }) }),
  delete: (id: string) => api<void>(`/categories/${id}`, { method: 'DELETE' }),
};

/* -------------------------------------------------------------------------------------- */
/* Favorites                                                                              */
/* -------------------------------------------------------------------------------------- */

export const favoritesApi = {
  listPublic: () => api<Favorite[]>('/favorites/public'),
  savePublic: (favorites: Favorite[]) => api<Favorite[]>('/favorites/public', { method: 'PUT', body: JSON.stringify(favorites) }),
};

/* -------------------------------------------------------------------------------------- */
/* Media                                                                                  */
/* -------------------------------------------------------------------------------------- */

export const mediaApi = {
  list: () => api<MediaItem[]>('/media'),
  upload: async (file: File, name: string, width: number, height: number) => {
    const token = await resolveToken();
    const form = new FormData();
    form.append('file', file);
    form.append('name', name);
    form.append('width', String(width));
    form.append('height', String(height));
    const response = await fetch(`${getApiBase()}/media/upload`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: form,
    });
    if (!response.ok) await throwHttpError(response);
    return response.json() as Promise<MediaItem>;
  },
  delete: (id: string) => api<void>(`/media/${id}`, { method: 'DELETE' }),
};

/* -------------------------------------------------------------------------------------- */
/* Settings                                                                               */
/* -------------------------------------------------------------------------------------- */

export const settingsApi = {
  get: () => api<SiteSettings>('/settings'),
  save: (settings: SiteSettings) => api<SiteSettings>('/settings', { method: 'PUT', body: JSON.stringify(settings) }),
};

/* -------------------------------------------------------------------------------------- */
/* Search                                                                                 */
/* -------------------------------------------------------------------------------------- */

export const searchApi = {
  search: (q: string) => api<{ results: { kind: string; title: string; href: string; context: string; snippet: string; score: number }[] }>(`/search?q=${encodeURIComponent(q)}`),
};
