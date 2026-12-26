import { Hono } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import {
  createSessionToken,
  getCookieName,
  getSessionMaxAge,
  timingSafeEqualString,
  verifySessionToken,
} from './auth';
import { fetchSiteMetadata, getFallbackFavicon, normalizeUrl } from './meta';
import {
  buildBookmarkText,
  cosineSimilarity,
  enrichBookmarkWithAi,
  generateEmbeddings,
} from './ai';

export interface WorkerEnv {
  DB: D1Database;
  AI: Ai;
  ASSETS: Fetcher;
  ADMIN_PASSWORD?: string;
  AUTH_SECRET?: string;
  PUBLIC_READ?: string;
}

interface BookmarkRow {
  id: number;
  url: string;
  title: string;
  description: string;
  note: string;
  favicon: string;
  cover_image: string;
  embedding?: string;
  category_id: number | null;
  category_name: string | null;
  item_type: string;
  is_pinned: number;
  is_private: number;
  visit_count: number;
  created_at: string;
  updated_at: string;
}

const app = new Hono<{ Bindings: WorkerEnv; Variables: { isAdmin: boolean } }>();

function getAuthSecret(env: WorkerEnv): string {
  return env.AUTH_SECRET || env.ADMIN_PASSWORD || '';
}

function isPublicRead(env: WorkerEnv): boolean {
  return (env.PUBLIC_READ ?? 'true').toLowerCase() !== 'false';
}

function getBeijingDate(): string {
  return new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
}

function parseUserAgent(ua: string): { device: string; browser: string } {
  const lower = ua.toLowerCase();
  let device = '桌面端';
  if (/iphone/.test(lower)) device = 'iPhone';
  else if (/ipad/.test(lower)) device = 'iPad';
  else if (/android/.test(lower)) device = 'Android';
  else if (/macintosh|mac os x/.test(lower)) device = 'Mac';
  else if (/windows/.test(lower)) device = 'Windows';
  else if (/linux/.test(lower)) device = 'Linux';

  let browser = '其他';
  if (/micromessenger/.test(lower)) browser = '微信';
  else if (/edg\//.test(lower)) browser = 'Edge';
  else if (/chrome|crios/.test(lower)) browser = 'Chrome';
  else if (/firefox|fxios/.test(lower)) browser = 'Firefox';
  else if (/safari/.test(lower)) browser = 'Safari';

  return { device, browser };
}

async function computeVisitorHash(ip: string, ua: string): Promise<string> {
  const raw = new TextEncoder().encode(`${ip}|${ua}`);
  const digest = await crypto.subtle.digest('SHA-256', raw);
  return Array.from(new Uint8Array(digest).slice(0, 8))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function getPublicAnalytics(db: D1Database, isAdmin: boolean) {
  const today = getBeijingDate();
  const clicksFilter = isAdmin ? '' : 'WHERE is_private = 0';
  const [pvRes, uvRes, todayRes, clicksRes] = await Promise.all([
    db.prepare('SELECT COUNT(*) AS count FROM site_visits').first<{ count: number }>(),
    db.prepare('SELECT COUNT(DISTINCT visitor_hash) AS count FROM site_visits').first<{
      count: number;
    }>(),
    db
      .prepare('SELECT COUNT(*) AS count FROM site_visits WHERE visit_date = ?')
      .bind(today)
      .first<{ count: number }>(),
    db.prepare(`SELECT COALESCE(SUM(visit_count), 0) AS count FROM bookmarks ${clicksFilter}`).first<{
      count: number;
    }>(),
  ]);

  return {
    totalPv: pvRes?.count ?? 0,
    totalUv: uvRes?.count ?? 0,
    todayPv: todayRes?.count ?? 0,
    totalClicks: clicksRes?.count ?? 0,
  };
}

// Attach authentication status on /api/*
app.use('/api/*', async (c, next) => {
  const token = getCookie(c, getCookieName());
  const isAdmin = await verifySessionToken(token, getAuthSecret(c.env));
  c.set('isAdmin', isAdmin);
  await next();
});

function requireAdmin(c: { get: (k: 'isAdmin') => boolean; json: (d: unknown, s?: number) => Response }) {
  if (!c.get('isAdmin')) {
    return c.json({ error: '请先登录后再执行此操作' }, 401);
  }
  return null;
}

function requireReadAccess(c: {
  env: WorkerEnv;
  get: (k: 'isAdmin') => boolean;
  json: (d: unknown, s?: number) => Response;
}) {
  if (!isPublicRead(c.env) && !c.get('isAdmin')) {
    return c.json({ error: '当前站点为私密模式，请先登录' }, 401);
  }
  return null;
}

async function syncBookmarkTags(db: D1Database, bookmarkId: number, rawTags: string[]) {
  const cleanTags = Array.from(
    new Set(
      rawTags
        .map((t) => t.trim().replace(/^#/, ''))
        .filter((t) => t.length > 0 && t.length <= 32)
    )
  ).slice(0, 12);

  await db.prepare('DELETE FROM bookmark_tags WHERE bookmark_id = ?').bind(bookmarkId).run();

  for (const tagName of cleanTags) {
    await db.prepare('INSERT OR IGNORE INTO tags (name) VALUES (?)').bind(tagName).run();
    const tagRow = await db
      .prepare('SELECT id FROM tags WHERE name = ?')
      .bind(tagName)
      .first<{ id: number }>();
    if (tagRow) {
      await db
        .prepare('INSERT OR IGNORE INTO bookmark_tags (bookmark_id, tag_id) VALUES (?, ?)')
        .bind(bookmarkId, tagRow.id)
        .run();
    }
  }

  // Clean up orphan tags
  await db
    .prepare('DELETE FROM tags WHERE id NOT IN (SELECT DISTINCT tag_id FROM bookmark_tags)')
    .run();
}

async function refreshBookmarkEmbedding(env: WorkerEnv, bookmarkId: number) {
  if (!env.AI) return;
  try {
    const row = await env.DB.prepare(
      `SELECT b.id, b.url, b.title, b.description, c.name AS category_name
       FROM bookmarks b
       LEFT JOIN categories c ON c.id = b.category_id
       WHERE b.id = ?`
    )
      .bind(bookmarkId)
      .first<{
        id: number;
        url: string;
        title: string;
        description: string;
        category_name: string | null;
      }>();
    if (!row) return;

    const tagRows = await env.DB.prepare(
      `SELECT t.name FROM bookmark_tags bt JOIN tags t ON t.id = bt.tag_id WHERE bt.bookmark_id = ?`
    )
      .bind(bookmarkId)
      .all<{ name: string }>();

    const text = buildBookmarkText({
      title: row.title,
      description: row.description,
      url: row.url,
      categoryName: row.category_name,
      tags: tagRows.results.map((r) => r.name),
    });

    const [vec] = await generateEmbeddings(env.AI, [text]);
    if (vec && vec.length > 0) {
      await env.DB.prepare('UPDATE bookmarks SET embedding = ? WHERE id = ?')
        .bind(JSON.stringify(vec), bookmarkId)
        .run();
    }
  } catch {
    // Non-fatal: bookmark remains saved even if AI binding is temporarily unavailable
  }
}

async function readJson<T extends object>(c: { req: { json: <U>() => Promise<U> } }): Promise<Partial<T>> {
  try {
    return (await c.req.json<Partial<T>>()) ?? {};
  } catch {
    return {};
  }
}

function getEdgeCacheKey(reqUrl: string): Request {
  const u = new URL(reqUrl);
  return new Request(`https://curio-edge-cache.internal${u.pathname}${u.search}`);
}

function getEdgeCache(): Cache | null {
  try {
    return (caches as unknown as { default?: Cache }).default ?? null;
  } catch {
    return null;
  }
}

function parseItemType(raw: string | undefined | null): 'site' | 'software' | null {
  if (raw === 'site' || raw === 'software') return raw;
  return null;
}

function normalizeItemType(raw: string | undefined | null): 'site' | 'software' {
  return raw === 'software' ? 'software' : 'site';
}

function purgePublicEdgeCache(execCtx: { waitUntil: (promise: Promise<unknown>) => void }) {
  const cache = getEdgeCache();
  if (!cache) return;
  const keys = [
    new Request('https://curio-edge-cache.internal/api/bootstrap'),
    new Request('https://curio-edge-cache.internal/api/bootstrap?type=site'),
    new Request('https://curio-edge-cache.internal/api/bootstrap?type=software'),
    new Request('https://curio-edge-cache.internal/api/bookmarks'),
    new Request('https://curio-edge-cache.internal/api/bookmarks?sort=newest'),
    new Request('https://curio-edge-cache.internal/api/bookmarks?sort=popular'),
    new Request('https://curio-edge-cache.internal/api/bookmarks?sort=title'),
    new Request('https://curio-edge-cache.internal/api/bookmarks?type=site&sort=newest'),
    new Request('https://curio-edge-cache.internal/api/bookmarks?type=site&sort=popular'),
    new Request('https://curio-edge-cache.internal/api/bookmarks?type=site&sort=title'),
    new Request('https://curio-edge-cache.internal/api/bookmarks?type=software&sort=newest'),
    new Request('https://curio-edge-cache.internal/api/bookmarks?type=software&sort=popular'),
    new Request('https://curio-edge-cache.internal/api/bookmarks?type=software&sort=title'),
  ];
  execCtx.waitUntil(Promise.all(keys.map((k) => cache.delete(k).catch(() => false))));
}

// Auth routes
app.get('/api/auth/me', (c) => {
  return c.json({
    authenticated: c.get('isAdmin'),
    publicRead: isPublicRead(c.env),
    passwordConfigured: Boolean(c.env.ADMIN_PASSWORD),
  });
});

app.post('/api/auth/login', async (c) => {
  const body = await readJson<{ password: string }>(c);
  const configuredPassword = c.env.ADMIN_PASSWORD;
  if (!configuredPassword) {
    return c.json({ error: '服务器未配置管理员密码' }, 503);
  }
  if (!body.password) {
    return c.json({ error: '请输入管理员密码' }, 400);
  }
  const ok = await timingSafeEqualString(body.password, configuredPassword);
  if (!ok) {
    return c.json({ error: '密码不正确' }, 401);
  }
  const token = await createSessionToken(getAuthSecret(c.env));
  const isSecure = new URL(c.req.url).protocol === 'https:';
  setCookie(c, getCookieName(), token, {
    httpOnly: true,
    secure: isSecure,
    sameSite: 'Lax',
    path: '/',
    maxAge: getSessionMaxAge(),
  });
  return c.json({ ok: true });
});

app.post('/api/auth/logout', (c) => {
  deleteCookie(c, getCookieName(), { path: '/' });
  return c.json({ ok: true });
});

// Bootstrap: categories + tags + counts
app.get('/api/bootstrap', async (c) => {
  const blocked = requireReadAccess(c);
  if (blocked) return blocked;

  const isAdmin = c.get('isAdmin');
  const canCache = !isAdmin && isPublicRead(c.env);
  const edgeCache = canCache ? getEdgeCache() : null;
  const cacheKey = edgeCache ? getEdgeCacheKey(c.req.url) : null;

  if (edgeCache && cacheKey) {
    const cached = await edgeCache.match(cacheKey);
    if (cached) {
      const hitRes = new Response(cached.body, cached);
      hitRes.headers.set('X-Curio-Cache', 'HIT');
      return hitRes;
    }
  }

  const itemType = parseItemType(c.req.query('type'));
  const typeJoinFilter = itemType ? `AND b.item_type = '${itemType}'` : '';
  const publicJoinFilter = `${isAdmin ? '' : 'AND b.is_private = 0'} ${typeJoinFilter}`.trim();

  const whereParts: string[] = [];
  if (!isAdmin) whereParts.push('is_private = 0');
  if (itemType) whereParts.push(`item_type = '${itemType}'`);
  const publicWhereFilter = whereParts.length > 0 ? `WHERE ${whereParts.join(' AND ')}` : '';
  const publicPinnedFilter =
    whereParts.length > 0
      ? `WHERE is_pinned = 1 AND ${whereParts.join(' AND ')}`
      : 'WHERE is_pinned = 1';
  const countPrivateFilter = isAdmin ? '' : 'AND is_private = 0';

  const [catRes, tagRes, totalRes, pinnedRes, siteCountRes, softwareCountRes, analytics] =
    await Promise.all([
      c.env.DB.prepare(
        `SELECT c.id, c.name, c.icon, c.sort_order, COUNT(b.id) AS count
         FROM categories c
         LEFT JOIN bookmarks b ON b.category_id = c.id ${publicJoinFilter}
         GROUP BY c.id
         ORDER BY c.sort_order ASC, c.id ASC`
      ).all(),
      c.env.DB.prepare(
        `SELECT t.id, t.name, COUNT(bt.bookmark_id) AS count
         FROM tags t
         JOIN bookmark_tags bt ON bt.tag_id = t.id
         JOIN bookmarks b ON b.id = bt.bookmark_id ${publicJoinFilter}
         GROUP BY t.id
         ORDER BY count DESC, t.name ASC`
      ).all(),
      c.env.DB.prepare(`SELECT COUNT(*) AS count FROM bookmarks ${publicWhereFilter}`).first<{
        count: number;
      }>(),
      c.env.DB.prepare(`SELECT COUNT(*) AS count FROM bookmarks ${publicPinnedFilter}`).first<{
        count: number;
      }>(),
      c.env.DB.prepare(
        `SELECT COUNT(*) AS count FROM bookmarks WHERE item_type = 'site' ${countPrivateFilter}`
      ).first<{ count: number }>(),
      c.env.DB.prepare(
        `SELECT COUNT(*) AS count FROM bookmarks WHERE item_type = 'software' ${countPrivateFilter}`
      ).first<{ count: number }>(),
      getPublicAnalytics(c.env.DB, isAdmin),
    ]);

  const payload = {
    categories: catRes.results,
    tags: tagRes.results,
    stats: {
      total: totalRes?.count ?? 0,
      pinned: pinnedRes?.count ?? 0,
    },
    typeCounts: {
      site: siteCountRes?.count ?? 0,
      software: softwareCountRes?.count ?? 0,
    },
    analytics,
  };

  if (edgeCache && cacheKey) {
    const res = new Response(JSON.stringify(payload), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=45, stale-while-revalidate=120',
        'X-Curio-Cache': 'MISS',
      },
    });
    c.executionCtx.waitUntil(edgeCache.put(cacheKey, res.clone()));
    return res;
  }

  return c.json(payload, 200, {
    'Cache-Control': 'no-store',
    'X-Curio-Cache': 'BYPASS',
  });
});

// Record site visit (uses Cloudflare edge cf geo headers + privacy-safe visitor hash)
app.post('/api/analytics/hit', async (c) => {
  const ua = c.req.header('user-agent') || '';
  const isBot = /googlebot|bingbot|baiduspider|yandexbot|duckduckbot|slurp/i.test(ua);
  const isAdmin = c.get('isAdmin');

  if (!isBot) {
    const cf = (c.req.raw as Request & { cf?: { country?: string; city?: string } }).cf;
    const country = cf?.country || '';
    const city = cf?.city || '';
    const ip = c.req.header('cf-connecting-ip') || c.req.header('x-forwarded-for') || 'local';
    const referer = (c.req.header('referer') || '').slice(0, 200);
    const { device, browser } = parseUserAgent(ua);
    const visitorHash = await computeVisitorHash(ip, ua);
    const visitDate = getBeijingDate();

    await c.env.DB.prepare(
      `INSERT INTO site_visits (visitor_hash, visit_date, country, city, device, browser, referer)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(visitorHash, visitDate, country, city, device, browser, referer)
      .run();
  }

  const analytics = await getPublicAnalytics(c.env.DB, isAdmin);
  return c.json(analytics);
});

// Detailed visitor & bookmark analytics (admin only)
app.get('/api/analytics/summary', async (c) => {
  const denied = requireAdmin(c);
  if (denied) return denied;

  const today = getBeijingDate();
  const [overview, todayUvRes, countriesRes, devicesRes, topBookmarksRes, recentRes] =
    await Promise.all([
      getPublicAnalytics(c.env.DB, true),
      c.env.DB.prepare(
        'SELECT COUNT(DISTINCT visitor_hash) AS count FROM site_visits WHERE visit_date = ?'
      )
        .bind(today)
        .first<{ count: number }>(),
      c.env.DB.prepare(
        `SELECT COALESCE(NULLIF(country, ''), '未知') AS name, COUNT(*) AS count
         FROM site_visits
         GROUP BY name
         ORDER BY count DESC
         LIMIT 8`
      ).all(),
      c.env.DB.prepare(
        `SELECT COALESCE(NULLIF(device, ''), '其他') AS name, COUNT(*) AS count
         FROM site_visits
         GROUP BY name
         ORDER BY count DESC
         LIMIT 8`
      ).all(),
      c.env.DB.prepare(
        `SELECT id, title, url, visit_count
         FROM bookmarks
         WHERE visit_count > 0
         ORDER BY visit_count DESC, id DESC
         LIMIT 10`
      ).all(),
      c.env.DB.prepare(
        `SELECT id, country, city, device, browser, created_at
         FROM site_visits
         ORDER BY id DESC
         LIMIT 20`
      ).all(),
    ]);

  return c.json({
    overview: {
      ...overview,
      todayUv: todayUvRes?.count ?? 0,
    },
    countries: countriesRes.results,
    devices: devicesRes.results,
    topBookmarks: topBookmarksRes.results,
    recentVisits: recentRes.results,
  });
});

// List bookmarks
app.get('/api/bookmarks', async (c) => {
  const blocked = requireReadAccess(c);
  if (blocked) return blocked;

  const isAdmin = c.get('isAdmin');
  const canCache = !isAdmin && isPublicRead(c.env);
  const edgeCache = canCache ? getEdgeCache() : null;
  const cacheKey = edgeCache ? getEdgeCacheKey(c.req.url) : null;

  if (edgeCache && cacheKey) {
    const cached = await edgeCache.match(cacheKey);
    if (cached) {
      const hitRes = new Response(cached.body, cached);
      hitRes.headers.set('X-Curio-Cache', 'HIT');
      return hitRes;
    }
  }

  const q = (c.req.query('q') || '').trim();
  const categoryId = c.req.query('categoryId');
  const tag = (c.req.query('tag') || '').trim();
  const itemType = parseItemType(c.req.query('type'));
  const pinnedOnly = c.req.query('pinnedOnly') === 'true';
  const sort = c.req.query('sort') || 'newest';

  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (!c.get('isAdmin')) {
    conditions.push('b.is_private = 0');
  }

  if (itemType) {
    conditions.push('b.item_type = ?');
    params.push(itemType);
  }

  if (categoryId && /^\d+$/.test(categoryId)) {
    conditions.push('b.category_id = ?');
    params.push(Number(categoryId));
  }

  if (pinnedOnly) {
    conditions.push('b.is_pinned = 1');
  }

  if (tag) {
    conditions.push(
      `EXISTS (
        SELECT 1 FROM bookmark_tags bt
        JOIN tags t ON t.id = bt.tag_id
        WHERE bt.bookmark_id = b.id AND t.name = ?
      )`
    );
    params.push(tag);
  }

  if (q) {
    const pattern = `%${q}%`;
    conditions.push(
      `(b.title LIKE ? OR b.url LIKE ? OR b.description LIKE ? OR b.note LIKE ? OR EXISTS (
        SELECT 1 FROM bookmark_tags bt
        JOIN tags t ON t.id = bt.tag_id
        WHERE bt.bookmark_id = b.id AND t.name LIKE ?
      ))`
    );
    params.push(pattern, pattern, pattern, pattern, pattern);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  let orderBy = 'b.created_at DESC, b.id DESC';
  if (sort === 'popular') {
    orderBy = 'b.visit_count DESC, b.created_at DESC';
  } else if (sort === 'title') {
    orderBy = 'b.title COLLATE NOCASE ASC';
  }

  const sql = `
    SELECT b.id, b.url, b.title, b.description, b.note, b.favicon, b.cover_image,
           b.category_id, b.item_type, b.is_pinned, b.is_private, b.visit_count, b.created_at, b.updated_at,
           c.name AS category_name
    FROM bookmarks b
    LEFT JOIN categories c ON c.id = b.category_id
    ${whereClause}
    ORDER BY ${orderBy}
    LIMIT 500
  `;

  const rows = (await c.env.DB.prepare(sql).bind(...params).all<BookmarkRow>()).results;

  // Fetch tags for all returned bookmarks
  const tagMap = new Map<number, string[]>();
  if (rows.length > 0) {
    const tagRows = await c.env.DB.prepare(
      `SELECT bt.bookmark_id, t.name
       FROM bookmark_tags bt
       JOIN tags t ON t.id = bt.tag_id
       ORDER BY t.name ASC`
    ).all<{ bookmark_id: number; name: string }>();

    for (const tr of tagRows.results) {
      const list = tagMap.get(tr.bookmark_id) || [];
      list.push(tr.name);
      tagMap.set(tr.bookmark_id, list);
    }
  }

  const items = rows.map((row) => ({
    ...row,
    item_type: normalizeItemType(row.item_type),
    is_pinned: Boolean(row.is_pinned),
    is_private: Boolean(row.is_private),
    tags: tagMap.get(row.id) || [],
  }));

  if (edgeCache && cacheKey) {
    const res = new Response(JSON.stringify({ items }), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=45, stale-while-revalidate=120',
        'X-Curio-Cache': 'MISS',
      },
    });
    c.executionCtx.waitUntil(edgeCache.put(cacheKey, res.clone()));
    return res;
  }

  return c.json({ items }, 200, {
    'Cache-Control': 'no-store',
    'X-Curio-Cache': 'BYPASS',
  });
});

// AI Semantic Search across bookmarks using @cf/baai/bge-m3
app.get('/api/ai/search', async (c) => {
  const blocked = requireReadAccess(c);
  if (blocked) return blocked;

  const q = (c.req.query('q') || '').trim();
  const categoryId = c.req.query('categoryId');
  const tag = (c.req.query('tag') || '').trim();
  const itemType = parseItemType(c.req.query('type'));
  if (!q) {
    return c.json({ items: [] });
  }

  const conditions: string[] = [];
  const params: (string | number)[] = [];
  if (!c.get('isAdmin')) {
    conditions.push('b.is_private = 0');
  }
  if (itemType) {
    conditions.push('b.item_type = ?');
    params.push(itemType);
  }
  if (categoryId && /^\d+$/.test(categoryId)) {
    conditions.push('b.category_id = ?');
    params.push(Number(categoryId));
  }
  if (tag) {
    conditions.push(
      `EXISTS (
        SELECT 1 FROM bookmark_tags bt
        JOIN tags t ON t.id = bt.tag_id
        WHERE bt.bookmark_id = b.id AND t.name = ?
      )`
    );
    params.push(tag);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = (
    await c.env.DB.prepare(
      `SELECT b.id, b.url, b.title, b.description, b.note, b.favicon, b.cover_image, b.embedding,
              b.category_id, b.item_type, b.is_pinned, b.is_private, b.visit_count, b.created_at, b.updated_at,
              c.name AS category_name
       FROM bookmarks b
       LEFT JOIN categories c ON c.id = b.category_id
       ${whereClause}
       LIMIT 300`
    )
      .bind(...params)
      .all<BookmarkRow>()
  ).results;

  if (rows.length === 0) {
    return c.json({ items: [] });
  }

  const tagMap = new Map<number, string[]>();
  const tagRows = await c.env.DB.prepare(
    `SELECT bt.bookmark_id, t.name
     FROM bookmark_tags bt
     JOIN tags t ON t.id = bt.tag_id
     ORDER BY t.name ASC`
  ).all<{ bookmark_id: number; name: string }>();

  for (const tr of tagRows.results) {
    const list = tagMap.get(tr.bookmark_id) || [];
    list.push(tr.name);
    tagMap.set(tr.bookmark_id, list);
  }

  // Lazily embed any bookmarks missing vectors (up to 30 per call)
  const missing = rows.filter((r) => !r.embedding).slice(0, 30);
  if (missing.length > 0) {
    const texts = missing.map((r) =>
      buildBookmarkText({
        title: r.title,
        description: r.description,
        url: r.url,
        categoryName: r.category_name,
        tags: tagMap.get(r.id) || [],
      })
    );
    const vecs = await generateEmbeddings(c.env.AI, texts);
    for (let i = 0; i < missing.length; i++) {
      const vec = vecs[i];
      if (vec && vec.length > 0) {
        const serialized = JSON.stringify(vec);
        missing[i].embedding = serialized;
        await c.env.DB.prepare('UPDATE bookmarks SET embedding = ? WHERE id = ?')
          .bind(serialized, missing[i].id)
          .run();
      }
    }
  }

  const [queryVec] = await generateEmbeddings(c.env.AI, [q]);
  if (!queryVec || queryVec.length === 0) {
    return c.json({ error: 'AI 向量生成失败，请稍后重试' }, 500);
  }

  const qLower = q.toLowerCase();
  const scored = rows
    .map((row) => {
      let sim = 0;
      if (row.embedding) {
        try {
          const vec = JSON.parse(row.embedding) as number[];
          sim = cosineSimilarity(queryVec, vec);
        } catch {
          sim = 0;
        }
      }
      const tags = tagMap.get(row.id) || [];
      const haystack = `${row.title} ${row.description} ${tags.join(' ')} ${row.category_name || ''}`.toLowerCase();
      const keywordBoost = haystack.includes(qLower) ? 0.12 : 0;
      const totalScore = sim + keywordBoost;
      return { row, tags, score: totalScore };
    })
    .filter((x) => x.score >= 0.36)
    .sort((a, b) => b.score - a.score)
    .slice(0, 16);

  const items = scored.map(({ row, tags, score }) => ({
    id: row.id,
    url: row.url,
    title: row.title,
    description: row.description,
    note: row.note,
    favicon: row.favicon,
    cover_image: row.cover_image,
    category_id: row.category_id,
    category_name: row.category_name,
    item_type: normalizeItemType(row.item_type),
    is_pinned: Boolean(row.is_pinned),
    is_private: Boolean(row.is_private),
    visit_count: row.visit_count,
    created_at: row.created_at,
    updated_at: row.updated_at,
    tags,
    ai_score: Math.min(99, Math.round(score * 100)),
  }));

  return c.json({ items });
});

// AI Auto-Summarize & Auto-Tag for admin bookmark creation
app.post('/api/ai/enrich', async (c) => {
  const denied = requireAdmin(c);
  if (denied) return denied;

  const body = await readJson<{ url: string; title: string; description: string }>(c);
  if (!body.url?.trim()) {
    return c.json({ error: '请输入网址' }, 400);
  }

  let meta;
  try {
    meta = await fetchSiteMetadata(body.url);
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : '无效的网址格式' }, 400);
  }

  const catRows = await c.env.DB.prepare(
    'SELECT id, name FROM categories ORDER BY sort_order ASC, id ASC'
  ).all<{ id: number; name: string }>();

  const aiResult = await enrichBookmarkWithAi(c.env.AI, {
    url: meta.url,
    title: (body.title || '').trim() || meta.title,
    description: (body.description || '').trim() || meta.description,
    categories: catRows.results.map((r) => r.name),
  });

  const matchedCat = catRows.results.find((r) => r.name === aiResult.category);

  return c.json({
    url: meta.url,
    title: aiResult.title,
    description: aiResult.description,
    favicon: meta.favicon,
    coverImage: meta.coverImage,
    category: aiResult.category,
    categoryId: matchedCat?.id ?? null,
    tags: aiResult.tags,
  });
});

// Backfill AI embeddings for bookmarks without vectors (admin only)
app.post('/api/ai/backfill', async (c) => {
  const denied = requireAdmin(c);
  if (denied) return denied;

  const rows = (
    await c.env.DB.prepare(
      `SELECT b.id, b.url, b.title, b.description, c.name AS category_name
       FROM bookmarks b
       LEFT JOIN categories c ON c.id = b.category_id
       WHERE b.embedding = ''
       LIMIT 30`
    ).all<{
      id: number;
      url: string;
      title: string;
      description: string;
      category_name: string | null;
    }>()
  ).results;

  if (rows.length === 0) {
    return c.json({ ok: true, indexed: 0, remaining: 0 });
  }

  const tagRows = await c.env.DB.prepare(
    `SELECT bt.bookmark_id, t.name FROM bookmark_tags bt JOIN tags t ON t.id = bt.tag_id`
  ).all<{ bookmark_id: number; name: string }>();
  const tagMap = new Map<number, string[]>();
  for (const tr of tagRows.results) {
    const list = tagMap.get(tr.bookmark_id) || [];
    list.push(tr.name);
    tagMap.set(tr.bookmark_id, list);
  }

  const texts = rows.map((r) =>
    buildBookmarkText({
      title: r.title,
      description: r.description,
      url: r.url,
      categoryName: r.category_name,
      tags: tagMap.get(r.id) || [],
    })
  );

  const vecs = await generateEmbeddings(c.env.AI, texts);
  let indexed = 0;
  for (let i = 0; i < rows.length; i++) {
    const vec = vecs[i];
    if (vec && vec.length > 0) {
      await c.env.DB.prepare('UPDATE bookmarks SET embedding = ? WHERE id = ?')
        .bind(JSON.stringify(vec), rows[i].id)
        .run();
      indexed++;
    }
  }

  const rem = await c.env.DB.prepare(
    "SELECT COUNT(*) AS count FROM bookmarks WHERE embedding = ''"
  ).first<{ count: number }>();

  return c.json({ ok: true, indexed, remaining: rem?.count ?? 0 });
});

// Fetch URL metadata
app.post('/api/meta', async (c) => {
  const denied = requireAdmin(c);
  if (denied) return denied;

  const body = await readJson<{ url: string }>(c);
  if (!body.url?.trim()) {
    return c.json({ error: '请输入网址' }, 400);
  }
  try {
    const meta = await fetchSiteMetadata(body.url);
    return c.json(meta);
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : '无效的网址格式' }, 400);
  }
});

// Quick-add endpoint for iOS Shortcuts / external one-tap bookmarking
app.post('/api/quick-add', async (c) => {
  const body = await readJson<{
    url: string;
    password: string;
    category: string;
    item_type: string;
    tags: string[];
  }>(c);

  const authHeader = c.req.header('Authorization') || '';
  const bearerToken = authHeader.replace(/^Bearer\s+/i, '').trim();
  const suppliedPassword = bearerToken || body.password || '';
  const configuredPassword = c.env.ADMIN_PASSWORD;

  if (!configuredPassword) {
    return c.json({ error: '服务器未配置管理员密码' }, 503);
  }

  if (!suppliedPassword || !(await timingSafeEqualString(suppliedPassword, configuredPassword))) {
    return c.json({ error: '密码验证失败，请检查快捷指令中的密码配置' }, 401);
  }

  if (!body.url?.trim()) {
    return c.json({ error: '未收到有效网址' }, 400);
  }

  let normalized: URL;
  try {
    normalized = normalizeUrl(body.url);
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : '无效的网址' }, 400);
  }

  const urlStr = normalized.toString();
  const existing = await c.env.DB.prepare('SELECT id, title FROM bookmarks WHERE url = ?')
    .bind(urlStr)
    .first<{ id: number; title: string }>();

  if (existing) {
    return c.json({
      ok: true,
      duplicate: true,
      id: existing.id,
      title: existing.title,
      message: `已在奇物志中：${existing.title}`,
    });
  }

  const meta = await fetchSiteMetadata(urlStr);

  let categoryId: number | null = null;
  if (body.category?.trim()) {
    const cat = await c.env.DB.prepare('SELECT id FROM categories WHERE name = ?')
      .bind(body.category.trim())
      .first<{ id: number }>();
    if (cat) categoryId = cat.id;
  }

  const itemType = normalizeItemType(body.item_type);
  const result = await c.env.DB.prepare(
    `INSERT INTO bookmarks (url, title, description, note, favicon, cover_image, category_id, item_type, is_pinned, is_private)
     VALUES (?, ?, ?, '', ?, ?, ?, ?, 0, 0)`
  )
    .bind(meta.url, meta.title, meta.description, meta.favicon, meta.coverImage, categoryId, itemType)
    .run();

  const newId = Number(result.meta.last_row_id);
  if (Array.isArray(body.tags) && body.tags.length > 0) {
    await syncBookmarkTags(c.env.DB, newId, body.tags);
  }
  await refreshBookmarkEmbedding(c.env, newId);
  purgePublicEdgeCache(c.executionCtx);

  return c.json(
    {
      ok: true,
      duplicate: false,
      id: newId,
      title: meta.title,
      message: `已收藏到奇物志：${meta.title}`,
    },
    201
  );
});

// Create bookmark
app.post('/api/bookmarks', async (c) => {
  const denied = requireAdmin(c);
  if (denied) return denied;

  const body = await readJson<{
    url: string;
    title: string;
    description: string;
    note: string;
    favicon: string;
    cover_image: string;
    category_id: number | null;
    item_type: string;
    is_pinned: boolean;
    is_private: boolean;
    tags: string[];
  }>(c);

  if (!body.url?.trim()) {
    return c.json({ error: '网址不能为空' }, 400);
  }

  let normalized: URL;
  try {
    normalized = normalizeUrl(body.url);
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : '无效的网址' }, 400);
  }

  const title = (body.title || '').trim() || normalized.hostname;
  const description = (body.description || '').trim();
  const note = (body.note || '').trim();
  const favicon = (body.favicon || '').trim() || getFallbackFavicon(normalized.hostname);
  const coverImage = (body.cover_image || '').trim();
  const categoryId = body.category_id ?? null;
  const itemType = normalizeItemType(body.item_type);
  const isPinned = body.is_pinned ? 1 : 0;
  const isPrivate = body.is_private ? 1 : 0;

  const result = await c.env.DB.prepare(
    `INSERT INTO bookmarks (url, title, description, note, favicon, cover_image, category_id, item_type, is_pinned, is_private)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      normalized.toString(),
      title,
      description,
      note,
      favicon,
      coverImage,
      categoryId,
      itemType,
      isPinned,
      isPrivate
    )
    .run();

  const id = Number(result.meta.last_row_id);
  if (Array.isArray(body.tags) && body.tags.length > 0) {
    await syncBookmarkTags(c.env.DB, id, body.tags);
  }
  await refreshBookmarkEmbedding(c.env, id);
  purgePublicEdgeCache(c.executionCtx);

  return c.json({ id, ok: true }, 201);
});

// Update bookmark
app.put('/api/bookmarks/:id', async (c) => {
  const denied = requireAdmin(c);
  if (denied) return denied;

  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: '无效的书签 ID' }, 400);
  }

  const existing = await c.env.DB.prepare('SELECT * FROM bookmarks WHERE id = ?')
    .bind(id)
    .first<BookmarkRow>();
  if (!existing) {
    return c.json({ error: '书签不存在' }, 404);
  }

  const body = await readJson<{
    url: string;
    title: string;
    description: string;
    note: string;
    favicon: string;
    cover_image: string;
    category_id: number | null;
    item_type: string;
    is_pinned: boolean;
    is_private: boolean;
    tags: string[];
  }>(c);

  let urlStr = existing.url;
  if (body.url !== undefined) {
    try {
      urlStr = normalizeUrl(body.url).toString();
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : '无效的网址' }, 400);
    }
  }

  const title = body.title !== undefined ? body.title.trim() || existing.title : existing.title;
  const description = body.description !== undefined ? body.description.trim() : existing.description;
  const note = body.note !== undefined ? body.note.trim() : existing.note;
  const favicon = body.favicon !== undefined ? body.favicon.trim() : existing.favicon;
  const coverImage = body.cover_image !== undefined ? body.cover_image.trim() : existing.cover_image;
  const categoryId = body.category_id !== undefined ? body.category_id : existing.category_id;
  const itemType =
    body.item_type !== undefined
      ? normalizeItemType(body.item_type)
      : normalizeItemType(existing.item_type);
  const isPinned = body.is_pinned !== undefined ? (body.is_pinned ? 1 : 0) : existing.is_pinned;
  const isPrivate = body.is_private !== undefined ? (body.is_private ? 1 : 0) : existing.is_private;

  await c.env.DB.prepare(
    `UPDATE bookmarks
     SET url = ?, title = ?, description = ?, note = ?, favicon = ?, cover_image = ?, category_id = ?, item_type = ?, is_pinned = ?, is_private = ?, updated_at = datetime('now')
     WHERE id = ?`
  )
    .bind(urlStr, title, description, note, favicon, coverImage, categoryId, itemType, isPinned, isPrivate, id)
    .run();

  if (Array.isArray(body.tags)) {
    await syncBookmarkTags(c.env.DB, id, body.tags);
  }
  await refreshBookmarkEmbedding(c.env, id);
  purgePublicEdgeCache(c.executionCtx);

  return c.json({ ok: true });
});

// Delete bookmark
app.delete('/api/bookmarks/:id', async (c) => {
  const denied = requireAdmin(c);
  if (denied) return denied;

  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: '无效的书签 ID' }, 400);
  }

  await c.env.DB.prepare('DELETE FROM bookmarks WHERE id = ?').bind(id).run();
  await c.env.DB.prepare(
    'DELETE FROM tags WHERE id NOT IN (SELECT DISTINCT tag_id FROM bookmark_tags)'
  ).run();
  purgePublicEdgeCache(c.executionCtx);
  return c.json({ ok: true });
});

// Track visit
app.post('/api/bookmarks/:id/visit', async (c) => {
  const blocked = requireReadAccess(c);
  if (blocked) return blocked;

  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: '无效的书签 ID' }, 400);
  }
  await c.env.DB.prepare('UPDATE bookmarks SET visit_count = visit_count + 1 WHERE id = ?')
    .bind(id)
    .run();
  return c.json({ ok: true });
});

// Category management
app.post('/api/categories', async (c) => {
  const denied = requireAdmin(c);
  if (denied) return denied;

  const body = await readJson<{ name: string; icon: string }>(c);
  const name = (body.name || '').trim();
  if (!name || name.length > 24) {
    return c.json({ error: '分类名称不能为空且不超过 24 字' }, 400);
  }
  const icon = (body.icon || 'folder').trim();

  try {
    const res = await c.env.DB.prepare(
      `INSERT INTO categories (name, icon, sort_order)
       VALUES (?, ?, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM categories WHERE sort_order < 99))`
    )
      .bind(name, icon)
      .run();
    purgePublicEdgeCache(c.executionCtx);
    return c.json({ id: Number(res.meta.last_row_id), name, icon }, 201);
  } catch {
    return c.json({ error: '该分类名称已存在' }, 409);
  }
});

app.delete('/api/categories/:id', async (c) => {
  const denied = requireAdmin(c);
  if (denied) return denied;

  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: '无效的分类 ID' }, 400);
  }
  await c.env.DB.prepare('DELETE FROM categories WHERE id = ?').bind(id).run();
  purgePublicEdgeCache(c.executionCtx);
  return c.json({ ok: true });
});

// Export backup JSON
app.get('/api/export', async (c) => {
  const denied = requireAdmin(c);
  if (denied) return denied;

  const [categories, bookmarks, tagRows] = await Promise.all([
    c.env.DB.prepare('SELECT name, icon, sort_order FROM categories ORDER BY sort_order ASC').all(),
    c.env.DB.prepare(
      `SELECT b.*, c.name AS category_name
       FROM bookmarks b
       LEFT JOIN categories c ON c.id = b.category_id
       ORDER BY b.created_at DESC`
    ).all<BookmarkRow>(),
    c.env.DB.prepare(
      `SELECT bt.bookmark_id, t.name
       FROM bookmark_tags bt
       JOIN tags t ON t.id = bt.tag_id`
    ).all<{ bookmark_id: number; name: string }>(),
  ]);

  const tagMap = new Map<number, string[]>();
  for (const tr of tagRows.results) {
    const list = tagMap.get(tr.bookmark_id) || [];
    list.push(tr.name);
    tagMap.set(tr.bookmark_id, list);
  }

  return c.json({
    version: 1,
    exportedAt: new Date().toISOString(),
    categories: categories.results,
    bookmarks: bookmarks.results.map((b) => ({
      url: b.url,
      title: b.title,
      description: b.description,
      note: b.note,
      favicon: b.favicon,
      cover_image: b.cover_image,
      category: b.category_name,
      item_type: normalizeItemType(b.item_type),
      is_pinned: Boolean(b.is_pinned),
      is_private: Boolean(b.is_private),
      visit_count: b.visit_count,
      tags: tagMap.get(b.id) || [],
    })),
  });
});

// Import bookmarks (JSON backup or Chrome/Edge HTML bookmarks)
app.post('/api/import', async (c) => {
  const denied = requireAdmin(c);
  if (denied) return denied;

  const body = await readJson<{
    format: 'json' | 'html';
    content: string;
    bookmarks: Array<{
      url: string;
      title?: string;
      description?: string;
      note?: string;
      favicon?: string;
      cover_image?: string;
      category?: string | null;
      item_type?: string;
      is_pinned?: boolean;
      is_private?: boolean;
      tags?: string[];
    }>;
  }>(c);

  let toImport: Array<{
    url: string;
    title?: string;
    description?: string;
    note?: string;
    favicon?: string;
    cover_image?: string;
    category?: string | null;
    item_type?: string;
    is_pinned?: boolean;
    is_private?: boolean;
    tags?: string[];
  }> = [];

  if (body.format === 'html' && typeof body.content === 'string') {
    const anchorRegex = /<a\b[^>]*href=["'](https?:\/\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let match: RegExpExecArray | null;
    while ((match = anchorRegex.exec(body.content)) !== null) {
      toImport.push({
        url: match[1],
        title: match[2].replace(/<[^>]+>/g, '').trim(),
      });
    }
  } else if (Array.isArray(body.bookmarks)) {
    toImport = body.bookmarks;
  } else {
    return c.json({ error: '请提供有效的导入数据' }, 400);
  }

  // Load existing categories and URLs to avoid duplicates
  const [catRows, existingUrlRows] = await Promise.all([
    c.env.DB.prepare('SELECT id, name FROM categories').all<{ id: number; name: string }>(),
    c.env.DB.prepare('SELECT url FROM bookmarks').all<{ url: string }>(),
  ]);

  const catMap = new Map<string, number>();
  for (const row of catRows.results) catMap.set(row.name, row.id);
  const existingUrls = new Set(existingUrlRows.results.map((r) => r.url));

  let imported = 0;
  let skipped = 0;

  for (const item of toImport.slice(0, 500)) {
    let normalized: URL;
    try {
      normalized = normalizeUrl(item.url);
    } catch {
      skipped++;
      continue;
    }

    const urlStr = normalized.toString();
    if (existingUrls.has(urlStr)) {
      skipped++;
      continue;
    }

    let categoryId: number | null = null;
    if (item.category?.trim()) {
      const catName = item.category.trim();
      if (catMap.has(catName)) {
        categoryId = catMap.get(catName)!;
      } else {
        const res = await c.env.DB.prepare(
          'INSERT OR IGNORE INTO categories (name, icon, sort_order) VALUES (?, ?, 50)'
        )
          .bind(catName, 'folder')
          .run();
        const insertedId = Number(res.meta.last_row_id);
        if (insertedId > 0) {
          catMap.set(catName, insertedId);
          categoryId = insertedId;
        }
      }
    }

    const res = await c.env.DB.prepare(
      `INSERT INTO bookmarks (url, title, description, note, favicon, cover_image, category_id, item_type, is_pinned, is_private)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        urlStr,
        (item.title || '').trim() || normalized.hostname,
        (item.description || '').trim(),
        (item.note || '').trim(),
        (item.favicon || '').trim() || getFallbackFavicon(normalized.hostname),
        (item.cover_image || '').trim(),
        categoryId,
        normalizeItemType(item.item_type),
        item.is_pinned ? 1 : 0,
        item.is_private ? 1 : 0
      )
      .run();

    const newId = Number(res.meta.last_row_id);
    if (Array.isArray(item.tags) && item.tags.length > 0) {
      await syncBookmarkTags(c.env.DB, newId, item.tags);
    }

    existingUrls.add(urlStr);
    imported++;
  }

  purgePublicEdgeCache(c.executionCtx);
  return c.json({ ok: true, imported, skipped });
});

// Fallback to static SPA assets for all non-API routes
app.all('*', (c) => {
  return c.env.ASSETS.fetch(c.req.raw);
});

export default app;
