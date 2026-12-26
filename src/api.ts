import type {
  AnalyticsSummary,
  AuthState,
  Bookmark,
  BootstrapData,
  ItemType,
  SiteAnalytics,
  SortMode,
} from './types';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
    ...init,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `请求失败 (${res.status})`);
  }
  return data as T;
}

export const api = {
  getAuth: () => request<AuthState>('/api/auth/me'),

  login: (password: string) =>
    request<{ ok: boolean }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),

  logout: () =>
    request<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
    }),

  getBootstrap: (type?: ItemType) => {
    const qs = type ? `?type=${type}` : '';
    return request<BootstrapData>(`/api/bootstrap${qs}`);
  },

  getBookmarks: (params: {
    q?: string;
    categoryId?: number | null;
    tag?: string | null;
    type?: ItemType;
    pinnedOnly?: boolean;
    sort?: SortMode;
  }) => {
    const sp = new URLSearchParams();
    if (params.q) sp.set('q', params.q);
    if (params.categoryId) sp.set('categoryId', String(params.categoryId));
    if (params.tag) sp.set('tag', params.tag);
    if (params.type) sp.set('type', params.type);
    if (params.pinnedOnly) sp.set('pinnedOnly', 'true');
    if (params.sort) sp.set('sort', params.sort);
    const qs = sp.toString();
    return request<{ items: Bookmark[] }>(`/api/bookmarks${qs ? `?${qs}` : ''}`);
  },

  aiSearch: (params: {
    q: string;
    categoryId?: number | null;
    tag?: string | null;
    type?: ItemType;
  }) => {
    const sp = new URLSearchParams();
    sp.set('q', params.q);
    if (params.categoryId) sp.set('categoryId', String(params.categoryId));
    if (params.tag) sp.set('tag', params.tag);
    if (params.type) sp.set('type', params.type);
    return request<{ items: Bookmark[] }>(`/api/ai/search?${sp.toString()}`);
  },

  aiEnrich: (payload: { url: string; title?: string; description?: string }) =>
    request<{
      url: string;
      title: string;
      description: string;
      favicon: string;
      coverImage: string;
      category: string;
      categoryId: number | null;
      tags: string[];
    }>('/api/ai/enrich', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  fetchMeta: (url: string) =>
    request<{
      url: string;
      title: string;
      description: string;
      favicon: string;
      coverImage: string;
    }>('/api/meta', {
      method: 'POST',
      body: JSON.stringify({ url }),
    }),

  createBookmark: (payload: {
    url: string;
    title: string;
    description: string;
    note: string;
    favicon: string;
    cover_image: string;
    category_id: number | null;
    item_type?: ItemType;
    is_pinned: boolean;
    is_private: boolean;
    tags: string[];
  }) =>
    request<{ id: number; ok: boolean }>('/api/bookmarks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateBookmark: (
    id: number,
    payload: Partial<{
      url: string;
      title: string;
      description: string;
      note: string;
      favicon: string;
      cover_image: string;
      category_id: number | null;
      item_type: ItemType;
      is_pinned: boolean;
      is_private: boolean;
      tags: string[];
    }>
  ) =>
    request<{ ok: boolean }>(`/api/bookmarks/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteBookmark: (id: number) =>
    request<{ ok: boolean }>(`/api/bookmarks/${id}`, {
      method: 'DELETE',
    }),

  recordVisit: (id: number) =>
    request<{ ok: boolean }>(`/api/bookmarks/${id}/visit`, {
      method: 'POST',
    }),

  recordSiteHit: () =>
    request<SiteAnalytics>('/api/analytics/hit', {
      method: 'POST',
    }),

  getAnalyticsSummary: () => request<AnalyticsSummary>('/api/analytics/summary'),

  createCategory: (name: string, icon: string) =>
    request<{ id: number; name: string; icon: string }>('/api/categories', {
      method: 'POST',
      body: JSON.stringify({ name, icon }),
    }),

  deleteCategory: (id: number) =>
    request<{ ok: boolean }>(`/api/categories/${id}`, {
      method: 'DELETE',
    }),

  exportBackup: () => request<Record<string, unknown>>('/api/export'),

  importBackup: (payload: { format: 'json' | 'html'; content?: string; bookmarks?: unknown[] }) =>
    request<{ ok: boolean; imported: number; skipped: number }>('/api/import', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
