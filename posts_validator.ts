export const BOUNTY_SLUG = 'boost-x-daily-20261220-2000';
export const POOL_AUTHOR = 'makefunai';
export const POOL_FLOOR_POST_ID = 2130763312912814529n;
export const MAX_POSTS = 4;

export interface ParsedPostUrl {
  raw: string;
  host: string;
  handle: string | null;
  statusId: string;
  statusBigInt: bigint;
  canonicalUrl: string;
}

export interface PostsValidationResult {
  validFormat: boolean;
  readyForSubmission: boolean;
  hasPlaceholder: boolean;
  parsed: ParsedPostUrl[];
  errors: string[];
  warnings: string[];
}

const ALLOWED_HOSTS = new Set([
  'x.com',
  'www.x.com',
  'mobile.x.com',
  'twitter.com',
  'www.twitter.com',
  'mobile.twitter.com',
]);

const HANDLE_PATTERN = /^[A-Za-z0-9_]{1,15}$/;
const DIGITS_PATTERN = /^\d+$/;

export function isPlaceholderPostUrl(raw: string): boolean {
  const trimmed = raw.trim();
  return trimmed.includes('<handle>') || trimmed.includes('<id>');
}

export function parseXPostUrl(raw: string): ParsedPostUrl | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return null;
  }

  const host = url.hostname.toLowerCase();
  if (!ALLOWED_HOSTS.has(host)) {
    return null;
  }

  const segments = url.pathname.split('/').filter((part) => part.length > 0);

  if (segments.length >= 3 && segments[0].toLowerCase() === 'i' && segments[1].toLowerCase() === 'web' && segments[2].toLowerCase() === 'status') {
    const statusId = segments[3];
    if (!statusId || !DIGITS_PATTERN.test(statusId)) {
      return null;
    }
    return {
      raw,
      host,
      handle: null,
      statusId,
      statusBigInt: BigInt(statusId),
      canonicalUrl: `https://x.com/i/web/status/${statusId}`,
    };
  }

  if (segments.length >= 3 && segments[1].toLowerCase() === 'status') {
    const handle = segments[0];
    const statusId = segments[2];
    if (!HANDLE_PATTERN.test(handle) || !DIGITS_PATTERN.test(statusId)) {
      return null;
    }
    return {
      raw,
      host,
      handle: handle.toLowerCase(),
      statusId,
      statusBigInt: BigInt(statusId),
      canonicalUrl: `https://x.com/${handle.toLowerCase()}/status/${statusId}`,
    };
  }

  return null;
}

export function validatePostsPayload(payload: unknown): PostsValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const parsed: ParsedPostUrl[] = [];
  let hasPlaceholder = false;

  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
    return {
      validFormat: false,
      readyForSubmission: false,
      hasPlaceholder: false,
      parsed,
      errors: ['POSTS.json must be a JSON object with a "posts" array.'],
      warnings,
    };
  }

  const record = payload as Record<string, unknown>;
  if ('url' in record && !('posts' in record)) {
    errors.push('POSTS.json uses {"url": ...} instead of the required {"posts": [...]} list form.');
  }

  if (!Array.isArray(record.posts)) {
    errors.push('POSTS.json must contain a "posts" array.');
    return {
      validFormat: false,
      readyForSubmission: false,
      hasPlaceholder: false,
      parsed,
      errors,
      warnings,
    };
  }

  const items = record.posts;
  if (items.length === 0) {
    errors.push('POSTS.json "posts" array must include between 1 and 4 post URLs.');
  }
  if (items.length > MAX_POSTS) {
    errors.push(`POSTS.json lists ${items.length} entries; the maximum allowed is ${MAX_POSTS}.`);
  }

  const seenIds = new Set<string>();
  const seenHandles = new Set<string>();

  for (let idx = 0; idx < items.length; idx += 1) {
    const item = items[idx];
    if (typeof item !== 'string' || item.trim().length === 0) {
      errors.push(`posts[${idx}] must be a non-empty URL string.`);
      continue;
    }

    if (isPlaceholderPostUrl(item)) {
      hasPlaceholder = true;
      warnings.push(`posts[${idx}] still contains the starter placeholder ("${item}"). Replace with published X post URLs before submission.`);
      continue;
    }

    const entry = parseXPostUrl(item);
    if (!entry) {
      errors.push(`posts[${idx}] is not a valid x.com or twitter.com status URL with numeric ID: "${item}".`);
      continue;
    }

    if (entry.handle === POOL_AUTHOR) {
      errors.push(`posts[${idx}] belongs to @${POOL_AUTHOR}; entries must only list the entrant's own posts.`);
    }

    if (entry.handle) {
      seenHandles.add(entry.handle);
    } else {
      warnings.push(`posts[${idx}] uses /i/web/status/${entry.statusId}; prefer https://x.com/<handle>/status/${entry.statusId} for handle verification.`);
    }

    if (seenIds.has(entry.statusId)) {
      warnings.push(`posts[${idx}] repeats status ID ${entry.statusId}; repeated URLs are only counted once.`);
    } else {
      seenIds.add(entry.statusId);
    }

    parsed.push(entry);
  }

  if (seenHandles.size > 1) {
    errors.push(`All posts must come from one public X account; found handles: ${[...seenHandles].sort().join(', ')}.`);
  }

  const validFormat = errors.length === 0;
  const readyForSubmission = validFormat && !hasPlaceholder && parsed.length >= 1;

  return {
    validFormat,
    readyForSubmission,
    hasPlaceholder,
    parsed,
    errors,
    warnings,
  };
}
