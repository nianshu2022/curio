export interface Category {
  id: number;
  name: string;
  icon: string;
  sort_order: number;
  count: number;
}

export interface TagItem {
  id: number;
  name: string;
  count: number;
}

export type ItemType = 'site' | 'software';

export interface Bookmark {
  id: number;
  url: string;
  title: string;
  description: string;
  note: string;
  favicon: string;
  cover_image: string;
  category_id: number | null;
  category_name: string | null;
  item_type: ItemType;
  is_pinned: boolean;
  is_private: boolean;
  visit_count: number;
  created_at: string;
  updated_at: string;
  tags: string[];
  ai_score?: number;
}

export interface AuthState {
  authenticated: boolean;
  publicRead: boolean;
  passwordConfigured: boolean;
}

export interface SiteAnalytics {
  totalPv: number;
  totalUv: number;
  todayPv: number;
  totalClicks: number;
}

export interface AnalyticsSummary {
  overview: SiteAnalytics & { todayUv: number };
  countries: Array<{ name: string; count: number }>;
  devices: Array<{ name: string; count: number }>;
  topBookmarks: Array<{ id: number; title: string; url: string; visit_count: number }>;
  recentVisits: Array<{
    id: number;
    country: string;
    city: string;
    device: string;
    browser: string;
    created_at: string;
  }>;
}

export interface BootstrapData {
  categories: Category[];
  tags: TagItem[];
  stats: {
    total: number;
    pinned: number;
  };
  typeCounts?: {
    site: number;
    software: number;
  };
  analytics: SiteAnalytics;
}

export type SortMode = 'newest' | 'popular' | 'title';
export type ViewMode = 'grid' | 'list';
