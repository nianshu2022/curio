export interface SiteMetadata {
  url: string;
  title: string;
  description: string;
  favicon: string;
  coverImage: string;
}

function isBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  // Private IPv4 ranges
  if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(lower)) {
    return true;
  }
  return false;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number(num);
      return Number.isFinite(code) ? String.fromCodePoint(code) : _;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function extractMetaContent(html: string, attrName: string, attrValue: string): string {
  const escaped = attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re1 = new RegExp(
    `<meta[^>]*${attrName}=["']${escaped}["'][^>]*content=["']([^"']*)["'][^>]*>`,
    'i'
  );
  const re2 = new RegExp(
    `<meta[^>]*content=["']([^"']*)["'][^>]*${attrName}=["']${escaped}["'][^>]*>`,
    'i'
  );
  const match = html.match(re1) || html.match(re2);
  return match ? decodeHtmlEntities(match[1]) : '';
}

function extractIconHref(html: string): string {
  const linkTags = html.match(/<link\b[^>]*>/gi) || [];
  for (const tag of linkTags) {
    if (/\brel=["'][^"']*icon[^"']*["']/i.test(tag)) {
      const hrefMatch = tag.match(/\bhref=["']([^"']+)["']/i);
      if (hrefMatch?.[1]) {
        return hrefMatch[1].trim();
      }
    }
  }
  return '';
}

export function normalizeUrl(raw: string): URL {
  const trimmed = raw.trim();
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  const parsed = new URL(withProtocol);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('仅支持 http 或 https 链接');
  }
  return parsed;
}

export function getFallbackFavicon(hostname: string): string {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=64`;
}

export async function fetchSiteMetadata(rawUrl: string): Promise<SiteMetadata> {
  const parsed = normalizeUrl(rawUrl);
  const fallbackFavicon = getFallbackFavicon(parsed.hostname);

  if (isBlockedHostname(parsed.hostname)) {
    return {
      url: parsed.toString(),
      title: parsed.hostname,
      description: '',
      favicon: '',
      coverImage: '',
    };
  }

  try {
    const res = await fetch(parsed.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(5000),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      },
    });

    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('text/html')) {
      return {
        url: parsed.toString(),
        title: parsed.hostname,
        description: '',
        favicon: fallbackFavicon,
        coverImage: '',
      };
    }

    // Only read first 64KB of HTML to keep Worker fast and memory-light
    const reader = res.body?.getReader();
    let html = '';
    if (reader) {
      const decoder = new TextDecoder();
      let bytes = 0;
      while (bytes < 65536) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        html += decoder.decode(value, { stream: true });
        if (html.includes('</head>')) break;
      }
      reader.cancel().catch(() => {});
    }

    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title =
      extractMetaContent(html, 'property', 'og:title') ||
      (titleMatch ? decodeHtmlEntities(titleMatch[1]) : '') ||
      parsed.hostname;

    const description =
      extractMetaContent(html, 'name', 'description') ||
      extractMetaContent(html, 'property', 'og:description') ||
      '';

    const rawIcon = extractIconHref(html);
    let favicon = fallbackFavicon;
    if (rawIcon) {
      try {
        favicon = new URL(rawIcon, parsed.toString()).toString();
      } catch {
        favicon = fallbackFavicon;
      }
    }

    const rawCover =
      extractMetaContent(html, 'property', 'og:image:secure_url') ||
      extractMetaContent(html, 'property', 'og:image') ||
      extractMetaContent(html, 'name', 'twitter:image:src') ||
      extractMetaContent(html, 'name', 'twitter:image') ||
      extractMetaContent(html, 'property', 'twitter:image');

    let coverImage = '';
    if (rawCover) {
      try {
        const resolved = new URL(rawCover, parsed.toString());
        if (resolved.protocol === 'http:' || resolved.protocol === 'https:') {
          coverImage = resolved.toString();
        }
      } catch {
        coverImage = '';
      }
    }

    return {
      url: parsed.toString(),
      title: title.slice(0, 120),
      description: description.slice(0, 300),
      favicon,
      coverImage,
    };
  } catch {
    return {
      url: parsed.toString(),
      title: parsed.hostname,
      description: '',
      favicon: fallbackFavicon,
      coverImage: '',
    };
  }
}
