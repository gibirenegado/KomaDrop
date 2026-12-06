import { CapacitorHttp } from '@capacitor/core';
import { SeriesEntry } from '../types';
import {
  extractNumbersFromText,
  parseAniListMedia,
  parseMangaDexFeed,
  parseMangaPlusPayload,
  parseWebtoonsRss,
  pickPlausibleMax,
} from '../utils/linkParser';
import type { LinkCheckResult } from './capacitorBridge';

const ANDROID_USER_AGENT =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';

function isAllowedPublicUrl(rawUrl: string): URL | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }
  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === '0.0.0.0' ||
    host.startsWith('127.') ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    host.startsWith('169.254.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    host === '::1'
  ) {
    return null;
  }
  return parsed;
}

function asText(data: unknown): string {
  if (typeof data === 'string') return data;
  if (data === null || data === undefined) return '';
  try {
    return JSON.stringify(data);
  } catch {
    return String(data);
  }
}

function asJson(data: unknown): unknown {
  if (typeof data === 'string') {
    try {
      return JSON.parse(data);
    } catch {
      return null;
    }
  }
  return data;
}

async function nativeGet(url: string, accept = '*/*') {
  return CapacitorHttp.get({
    url,
    connectTimeout: 6500,
    readTimeout: 6500,
    responseType: 'text',
    headers: {
      'User-Agent': ANDROID_USER_AGENT,
      Accept: accept,
      'Accept-Language': 'en-US,en;q=0.9',
    },
  });
}

async function checkSingleNative(entry: SeriesEntry): Promise<LinkCheckResult> {
  const parsed = isAllowedPublicUrl(entry.sourceUrl);
  if (!parsed) {
    return {
      id: entry.id,
      ok: false,
      latestNumber: null,
      sourceUsed: 'Invalid URL',
      note: 'URL must be a public http/https link',
    };
  }

  const host = parsed.hostname.toLowerCase();

  try {
    if (host.endsWith('mangadex.org')) {
      const mdMatch = parsed.pathname.match(/\/title\/([a-f0-9-]{36})/i);
      if (mdMatch) {
        const mangaId = mdMatch[1];
        const res = await nativeGet(
          `https://api.mangadex.org/manga/${mangaId}/feed?translatedLanguage[]=en&order[chapter]=desc&limit=10`,
          'application/json'
        );
        if (res.status >= 200 && res.status < 300) {
          let latest = parseMangaDexFeed(asJson(res.data), entry.currentNumber);
          if (latest === null) {
            const fbRes = await nativeGet(
              `https://api.mangadex.org/manga/${mangaId}/feed?order[chapter]=desc&limit=10`,
              'application/json'
            );
            if (fbRes.status >= 200 && fbRes.status < 300) {
              latest = parseMangaDexFeed(asJson(fbRes.data), entry.currentNumber);
            }
          }
          return {
            id: entry.id,
            ok: latest !== null,
            latestNumber: latest,
            sourceUsed: 'MangaDex API',
          };
        }
      }
    }

    if (host.endsWith('webtoons.com')) {
      const titleNo = parsed.searchParams.get('title_no');
      if (titleNo) {
        const rssPath = parsed.pathname.replace(/\/list\/?$/, '/rss');
        const rssUrl = `${parsed.origin}${rssPath}?title_no=${encodeURIComponent(
          titleNo
        )}`;
        const rssRes = await nativeGet(rssUrl, 'application/xml,text/xml,*/*');
        if (rssRes.status >= 200 && rssRes.status < 300) {
          const latest = parseWebtoonsRss(asText(rssRes.data), entry.currentNumber);
          if (latest !== null) {
            return {
              id: entry.id,
              ok: true,
              latestNumber: latest,
              sourceUsed: 'Webtoons RSS',
            };
          }
        }
      }
    }

    if (host.endsWith('anilist.co')) {
      const alMatch = parsed.pathname.match(/\/(anime|manga)\/(\d+)/i);
      if (alMatch) {
        const mediaId = Number.parseInt(alMatch[2], 10);
        const res = await CapacitorHttp.post({
          url: 'https://graphql.anilist.co',
          connectTimeout: 6500,
          readTimeout: 6500,
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          data: {
            query: `query ($id: Int) { Media(id: $id) { chapters episodes nextAiringEpisode { episode } } }`,
            variables: { id: mediaId },
          },
        });
        if (res.status >= 200 && res.status < 300) {
          const latest = parseAniListMedia(
            asJson(res.data),
            entry.type,
            alMatch[1],
            entry.currentNumber
          );
          return {
            id: entry.id,
            ok: latest !== null,
            latestNumber: latest,
            sourceUsed: 'AniList GraphQL',
          };
        }
      }
    }

    if (host.endsWith('mangaplus.shueisha.co.jp')) {
      const mpMatch = parsed.pathname.match(/\/titles\/(\d+)/i);
      if (mpMatch) {
        const res = await nativeGet(
          `https://jumpg-webapi.tokyo-cdn.com/api/title_detailV3?title_id=${mpMatch[1]}`
        );
        if (res.status >= 200 && res.status < 300) {
          const latest = parseMangaPlusPayload(
            asText(res.data),
            entry.currentNumber
          );
          if (latest !== null) {
            return {
              id: entry.id,
              ok: true,
              latestNumber: latest,
              sourceUsed: 'MANGA Plus',
            };
          }
        }
      }
    }

    // Generic HTML / RSS check directly from Android
    const res = await nativeGet(
      parsed.toString(),
      'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
    );

    if (res.status < 200 || res.status >= 300) {
      return {
        id: entry.id,
        ok: false,
        latestNumber: null,
        sourceUsed: host,
        note:
          res.status === 403 || res.status === 429
            ? 'Site blocked automated check'
            : `HTTP ${res.status}`,
      };
    }

    const latest = pickPlausibleMax(
      extractNumbersFromText(asText(res.data), entry.type),
      entry.currentNumber
    );

    if (latest === null) {
      return {
        id: entry.id,
        ok: false,
        latestNumber: null,
        sourceUsed: host,
        note: 'No chapter/episode number detected in page HTML',
      };
    }

    return {
      id: entry.id,
      ok: true,
      latestNumber: latest,
      sourceUsed: host,
    };
  } catch {
    return {
      id: entry.id,
      ok: false,
      latestNumber: null,
      sourceUsed: host,
      note: 'Could not reach link',
    };
  }
}

export async function checkLatestNative(
  entries: SeriesEntry[]
): Promise<LinkCheckResult[]> {
  return Promise.all(entries.slice(0, 30).map((entry) => checkSingleNative(entry)));
}
