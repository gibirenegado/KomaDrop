import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { Request, Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type MediaType = 'Manhwa' | 'Manga' | 'Anime';

interface CheckLinkInput {
  id: string;
  title: string;
  type: MediaType;
  sourceUrl: string;
  currentNumber: number;
}

interface CheckLinkResult {
  id: string;
  ok: boolean;
  latestNumber: number | null;
  sourceUsed: string;
  note?: string;
}

const USER_AGENT =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map((p) => Number.parseInt(p, 10));
    if (parts.length !== 4 || parts.some(Number.isNaN)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (
      lower === '::1' ||
      lower === '::' ||
      lower.startsWith('fc') ||
      lower.startsWith('fd') ||
      lower.startsWith('fe80') ||
      lower.startsWith('::ffff:127.') ||
      lower.startsWith('::ffff:10.') ||
      lower.startsWith('::ffff:192.168.')
    ) {
      return true;
    }
    return false;
  }
  return true;
}

async function validatePublicHttpUrl(rawUrl: string): Promise<URL | null> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }
  const hostname = parsed.hostname.toLowerCase();
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    return null;
  }

  if (net.isIP(hostname) !== 0) {
    return isPrivateIp(hostname) ? null : parsed;
  }

  try {
    const records = await dns.lookup(hostname, { all: true });
    if (!records.length || records.some((r) => isPrivateIp(r.address))) {
      return null;
    }
  } catch {
    return null;
  }

  return parsed;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 6500
): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/json,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        ...(init.headers || {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

function pickPlausibleMax(
  candidates: number[],
  currentNumber: number
): number | null {
  const valid = candidates.filter(
    (n) => Number.isFinite(n) && n > 0 && n <= 5000
  );
  if (valid.length === 0) return null;

  // Prefer values >= currentNumber that aren't obviously unrelated years (e.g. 2024-2026)
  const nonYear = valid.filter((n) => n < 1990 || n > 2035 || n === currentNumber + 1);
  const pool = nonYear.length > 0 ? nonYear : valid;

  if (currentNumber > 0) {
    const aboveOrEqual = pool.filter(
      (n) => n >= currentNumber && n <= currentNumber + 250
    );
    if (aboveOrEqual.length > 0) {
      return Math.max(...aboveOrEqual);
    }
  }

  return Math.max(...pool);
}

function extractNumbersFromText(text: string, type: MediaType): number[] {
  const results: number[] = [];
  const cleaned = text
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ');

  const primaryRegex =
    type === 'Anime'
      ? /(?:Episode|Ep\.?|E)\s*#?\s*(\d{1,4}(?:\.\d)?)/gi
      : /(?:Chapter|Ch\.?|Episode|Ep\.?|No\.?)\s*#?\s*(\d{1,4}(?:\.\d)?)/gi;

  let match: RegExpExecArray | null;
  while ((match = primaryRegex.exec(cleaned)) !== null) {
    const val = Number.parseFloat(match[1]);
    if (Number.isFinite(val)) {
      results.push(Math.floor(val));
    }
  }

  const attrRegex =
    /(?:data-episode-no|data-chapter|episodeNumber|chapterNumber)["'=:\s]+(\d{1,4})/gi;
  while ((match = attrRegex.exec(cleaned)) !== null) {
    const val = Number.parseInt(match[1], 10);
    if (Number.isFinite(val)) {
      results.push(val);
    }
  }

  return results;
}

async function checkMangaDex(
  url: URL,
  currentNumber: number
): Promise<CheckLinkResult | null> {
  const match = url.pathname.match(/\/title\/([a-f0-9-]{36})/i);
  if (!match) return null;

  const mangaId = match[1];
  const apiUrl = `https://api.mangadex.org/manga/${mangaId}/feed?translatedLanguage[]=en&order[chapter]=desc&limit=10`;
  const res = await fetchWithTimeout(apiUrl, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) return null;

  const json = (await res.json()) as {
    data?: Array<{ attributes?: { chapter?: string | null } }>;
  };

  let chapters = (json.data || [])
    .map((d) => Number.parseFloat(d.attributes?.chapter || ''))
    .filter((n) => Number.isFinite(n));

  if (chapters.length === 0) {
    const fallbackRes = await fetchWithTimeout(
      `https://api.mangadex.org/manga/${mangaId}/feed?order[chapter]=desc&limit=10`,
      { headers: { Accept: 'application/json' } }
    );
    if (fallbackRes.ok) {
      const fbJson = (await fallbackRes.json()) as {
        data?: Array<{ attributes?: { chapter?: string | null } }>;
      };
      chapters = (fbJson.data || [])
        .map((d) => Number.parseFloat(d.attributes?.chapter || ''))
        .filter((n) => Number.isFinite(n));
    }
  }

  const latest = pickPlausibleMax(
    chapters.map((n) => Math.floor(n)),
    currentNumber
  );

  return {
    id: '',
    ok: latest !== null,
    latestNumber: latest,
    sourceUsed: 'MangaDex API',
    note: latest !== null ? undefined : 'No numbered chapters returned',
  };
}

async function checkWebtoons(
  url: URL,
  currentNumber: number
): Promise<CheckLinkResult | null> {
  const titleNo = url.searchParams.get('title_no');
  if (!titleNo) return null;

  // Webtoons provides a reliable XML RSS feed by replacing /list with /rss
  const rssPath = url.pathname.replace(/\/list\/?$/, '/rss');
  const rssUrl = `${url.origin}${rssPath}?title_no=${encodeURIComponent(titleNo)}`;

  try {
    const rssRes = await fetchWithTimeout(rssUrl);
    if (rssRes.ok) {
      const xml = await rssRes.text();
      const nums = extractNumbersFromText(xml, 'Manhwa');
      const parenNums: number[] = [];
      const parenRegex = /<title>[^<]*?\((\d{1,4})\)<\/title>/gi;
      let m: RegExpExecArray | null;
      while ((m = parenRegex.exec(xml)) !== null) {
        parenNums.push(Number.parseInt(m[1], 10));
      }
      const latest = pickPlausibleMax([...nums, ...parenNums], currentNumber);
      if (latest !== null) {
        return {
          id: '',
          ok: true,
          latestNumber: latest,
          sourceUsed: 'Webtoons RSS',
        };
      }
    }
  } catch {
    // Fall through to HTML check
  }

  return null;
}

async function checkAniList(
  url: URL,
  type: MediaType,
  currentNumber: number
): Promise<CheckLinkResult | null> {
  const match = url.pathname.match(/\/(anime|manga)\/(\d+)/i);
  if (!match) return null;

  const mediaId = Number.parseInt(match[2], 10);
  const query = `
    query ($id: Int) {
      Media(id: $id) {
        chapters
        episodes
        nextAiringEpisode {
          episode
        }
      }
    }
  `;

  const res = await fetchWithTimeout('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query, variables: { id: mediaId } }),
  });

  if (!res.ok) return null;
  const payload = (await res.json()) as {
    data?: {
      Media?: {
        chapters?: number | null;
        episodes?: number | null;
        nextAiringEpisode?: { episode?: number } | null;
      };
    };
  };

  const media = payload.data?.Media;
  if (!media) return null;

  let latest: number | null = null;
  if (type === 'Anime' || match[1].toLowerCase() === 'anime') {
    if (media.nextAiringEpisode?.episode && media.nextAiringEpisode.episode > 1) {
      latest = media.nextAiringEpisode.episode - 1;
    } else if (media.episodes) {
      latest = media.episodes;
    }
  } else if (media.chapters) {
    latest = media.chapters;
  }

  return {
    id: '',
    ok: latest !== null,
    latestNumber: latest ?? currentNumber,
    sourceUsed: 'AniList GraphQL',
  };
}

async function checkMangaPlus(
  url: URL,
  currentNumber: number
): Promise<CheckLinkResult | null> {
  const match = url.pathname.match(/\/titles\/(\d+)/i);
  if (!match) return null;

  const titleId = match[1];
  const apiUrl = `https://jumpg-webapi.tokyo-cdn.com/api/title_detailV3?title_id=${titleId}`;
  const res = await fetchWithTimeout(apiUrl);
  if (!res.ok) return null;

  const rawText = await res.text();
  const hashMatches: number[] = [];
  const hashRegex = /#(\d{1,4})/g;
  let m: RegExpExecArray | null;
  while ((m = hashRegex.exec(rawText)) !== null) {
    hashMatches.push(Number.parseInt(m[1], 10));
  }
  const textNums = extractNumbersFromText(rawText, 'Manga');
  const latest = pickPlausibleMax([...hashMatches, ...textNums], currentNumber);

  if (latest === null) return null;
  return {
    id: '',
    ok: true,
    latestNumber: latest,
    sourceUsed: 'MANGA Plus',
  };
}

async function checkSingleSeries(item: CheckLinkInput): Promise<CheckLinkResult> {
  const parsed = await validatePublicHttpUrl(item.sourceUrl);
  if (!parsed) {
    return {
      id: item.id,
      ok: false,
      latestNumber: null,
      sourceUsed: 'Invalid URL',
      note: 'URL must be a public http/https link',
    };
  }

  const host = parsed.hostname.toLowerCase();

  try {
    if (host.endsWith('mangadex.org')) {
      const md = await checkMangaDex(parsed, item.currentNumber);
      if (md) return { ...md, id: item.id };
    }

    if (host.endsWith('webtoons.com')) {
      const wt = await checkWebtoons(parsed, item.currentNumber);
      if (wt) return { ...wt, id: item.id };
    }

    if (host.endsWith('anilist.co')) {
      const al = await checkAniList(parsed, item.type, item.currentNumber);
      if (al) return { ...al, id: item.id };
    }

    if (host.endsWith('mangaplus.shueisha.co.jp')) {
      const mp = await checkMangaPlus(parsed, item.currentNumber);
      if (mp) return { ...mp, id: item.id };
    }

    // Generic HTML / RSS fallback for Tapas, Crunchyroll, custom reader sites, etc.
    const res = await fetchWithTimeout(parsed.toString());
    if (!res.ok) {
      return {
        id: item.id,
        ok: false,
        latestNumber: null,
        sourceUsed: host,
        note:
          res.status === 403 || res.status === 429
            ? 'Site blocked automated check'
            : `HTTP ${res.status}`,
      };
    }

    const html = await res.text();
    const candidates = extractNumbersFromText(html, item.type);
    const latest = pickPlausibleMax(candidates, item.currentNumber);

    if (latest === null) {
      return {
        id: item.id,
        ok: false,
        latestNumber: null,
        sourceUsed: host,
        note: 'No chapter/episode number detected in page HTML',
      };
    }

    return {
      id: item.id,
      ok: true,
      latestNumber: latest,
      sourceUsed: host,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Request failed';
    return {
      id: item.id,
      ok: false,
      latestNumber: null,
      sourceUsed: host,
      note: message.includes('abort') ? 'Timed out' : 'Could not reach link',
    };
  }
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.post('/api/check-latest', async (req: Request, res: Response) => {
    const body = req.body as { items?: unknown };
    if (!body || !Array.isArray(body.items)) {
      res.status(400).json({ error: 'Expected items array' });
      return;
    }

    const sanitizedInputs: CheckLinkInput[] = body.items
      .slice(0, 30)
      .filter(
        (raw): raw is CheckLinkInput =>
          Boolean(raw) &&
          typeof raw === 'object' &&
          typeof (raw as CheckLinkInput).id === 'string' &&
          typeof (raw as CheckLinkInput).sourceUrl === 'string'
      )
      .map((raw) => ({
        id: raw.id,
        title: typeof raw.title === 'string' ? raw.title : '',
        type:
          raw.type === 'Manga' || raw.type === 'Anime' ? raw.type : 'Manhwa',
        sourceUrl: raw.sourceUrl,
        currentNumber: Number(raw.currentNumber) || 0,
      }));

    const results = await Promise.all(
      sanitizedInputs.map((item) => checkSingleSeries(item))
    );

    res.json({
      checkedAt: new Date().toISOString(),
      results,
    });
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number.parseInt(process.env.PORT || '3000', 10) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`KomaDrop server running on http://0.0.0.0:${port}`);
  });
}

void createServer();
