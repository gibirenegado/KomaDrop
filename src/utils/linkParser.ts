import { MediaType } from '../types';

export function pickPlausibleMax(
  candidates: number[],
  currentNumber: number
): number | null {
  const valid = candidates.filter(
    (n) => Number.isFinite(n) && n > 0 && n <= 5000
  );
  if (valid.length === 0) return null;

  const nonYear = valid.filter(
    (n) => n < 1990 || n > 2035 || n === currentNumber + 1
  );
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

export function extractNumbersFromText(text: string, type: MediaType): number[] {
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

export function parseWebtoonsRss(xml: string, currentNumber: number): number | null {
  const nums = extractNumbersFromText(xml, 'Manhwa');
  const parenNums: number[] = [];
  const parenRegex = /<title>[^<]*?\((\d{1,4})\)<\/title>/gi;
  let m: RegExpExecArray | null;
  while ((m = parenRegex.exec(xml)) !== null) {
    parenNums.push(Number.parseInt(m[1], 10));
  }
  return pickPlausibleMax([...nums, ...parenNums], currentNumber);
}

export function parseMangaDexFeed(
  payload: unknown,
  currentNumber: number
): number | null {
  const data = (payload as { data?: Array<{ attributes?: { chapter?: string | null } }> })
    ?.data;
  if (!Array.isArray(data)) return null;

  const chapters = data
    .map((d) => Number.parseFloat(d.attributes?.chapter || ''))
    .filter((n) => Number.isFinite(n))
    .map((n) => Math.floor(n));

  return pickPlausibleMax(chapters, currentNumber);
}

export function parseAniListMedia(
  payload: unknown,
  type: MediaType,
  mediaKind: string,
  currentNumber: number
): number | null {
  const media = (
    payload as {
      data?: {
        Media?: {
          chapters?: number | null;
          episodes?: number | null;
          nextAiringEpisode?: { episode?: number } | null;
        };
      };
    }
  )?.data?.Media;

  if (!media) return null;

  if (type === 'Anime' || mediaKind.toLowerCase() === 'anime') {
    if (media.nextAiringEpisode?.episode && media.nextAiringEpisode.episode > 1) {
      return media.nextAiringEpisode.episode - 1;
    }
    if (media.episodes) {
      return media.episodes;
    }
    return currentNumber;
  }

  return media.chapters ?? currentNumber;
}

export function parseMangaPlusPayload(
  rawText: string,
  currentNumber: number
): number | null {
  const hashMatches: number[] = [];
  const hashRegex = /#(\d{1,4})/g;
  let m: RegExpExecArray | null;
  while ((m = hashRegex.exec(rawText)) !== null) {
    hashMatches.push(Number.parseInt(m[1], 10));
  }
  const textNums = extractNumbersFromText(rawText, 'Manga');
  return pickPlausibleMax([...hashMatches, ...textNums], currentNumber);
}
