const EMBEDDING_MODEL = '@cf/baai/bge-m3' as const;
const CHAT_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast' as const;
const FALLBACK_CHAT_MODEL = '@cf/meta/llama-3.1-8b-instruct-fp8' as const;

export function buildBookmarkText(input: {
  title: string;
  description: string;
  url: string;
  categoryName?: string | null;
  tags?: string[];
}): string {
  const parts = [
    input.title,
    input.description,
    input.categoryName || '',
    (input.tags || []).join(' '),
    input.url,
  ].filter(Boolean);
  return parts.join(' | ').slice(0, 1200);
}

export async function generateEmbeddings(ai: Ai, texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  const res = (await ai.run(EMBEDDING_MODEL, { text: texts })) as { data?: number[][] };
  return Array.isArray(res?.data) ? res.data : [];
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    const va = a[i];
    const vb = b[i];
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

export interface EnrichResult {
  title: string;
  description: string;
  category: string;
  tags: string[];
}

function parseJsonFromLlm(raw: unknown): Partial<EnrichResult> {
  if (raw && typeof raw === 'object') {
    return raw as Partial<EnrichResult>;
  }
  const text = typeof raw === 'string' ? raw : '';
  const cleaned = text
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/```json\s*/gi, '')
    .replace(/```/g, '')
    .trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) return {};
  try {
    return JSON.parse(match[0]) as Partial<EnrichResult>;
  } catch {
    return {};
  }
}

export async function enrichBookmarkWithAi(
  ai: Ai,
  input: {
    url: string;
    title: string;
    description: string;
    categories: string[];
  }
): Promise<EnrichResult> {
  const systemPrompt =
    '你是一个网站收藏整理助手。请根据提供的网址、原标题和原简介，输出一个严格的 JSON 对象，不要包含任何多余解释或 Markdown 代码块。' +
    '字段要求：' +
    '1. "title": 简洁的网站名称（保留知名英文原名或常用中文名，去掉冗长后缀）；' +
    '2. "description": 一句通俗流畅的中文功能简介（20~55字）；' +
    '3. "category": 必须从给定的分类列表中选择最匹配的一个；' +
    '4. "tags": 2到4个简短标签数组（如 ["React", "组件库", "动效", "开源"]）。';

  const userPrompt = JSON.stringify({
    url: input.url,
    rawTitle: input.title,
    rawDescription: input.description,
    availableCategories: input.categories,
  });

  let parsed: Partial<EnrichResult> = {};
  const models = [CHAT_MODEL, FALLBACK_CHAT_MODEL] as const;

  for (const model of models) {
    try {
      const res = (await ai.run(model, {
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        max_tokens: 400,
        temperature: 0.2,
      })) as { response?: unknown; choices?: Array<{ message?: { content?: unknown } }> };
      const rawOutput = res?.response ?? res?.choices?.[0]?.message?.content ?? '';
      const candidate = parseJsonFromLlm(rawOutput);
      if (candidate.title || candidate.description || (candidate.tags && candidate.tags.length > 0)) {
        parsed = candidate;
        break;
      }
    } catch {
      // Try fallback model
    }
  }
  const category =
    typeof parsed.category === 'string' && input.categories.includes(parsed.category)
      ? parsed.category
      : input.categories[0] || '';

  const tags = Array.isArray(parsed.tags)
    ? parsed.tags
        .map((t) => String(t).trim().replace(/^#/, ''))
        .filter((t) => t.length > 0 && t.length <= 20)
        .slice(0, 4)
    : [];

  return {
    title: (typeof parsed.title === 'string' && parsed.title.trim()) || input.title,
    description:
      (typeof parsed.description === 'string' && parsed.description.trim()) || input.description,
    category,
    tags,
  };
}
