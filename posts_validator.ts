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

export interface PostDraft {
  targetPoolPostId: string;
  tieKind: 'quote' | 'reply';
  text: string;
  likedTargetPoolPost?: boolean;
}

export interface DraftAuditItem {
  index: number;
  targetPoolPostId: string;
  tieKind: 'quote' | 'reply';
  charCount: number;
  hasMakeFunOrTag: boolean;
  playCodes: string[];
  normalizedWords: string;
  errors: string[];
  warnings: string[];
}

export interface DraftBatchAudit {
  ok: boolean;
  items: DraftAuditItem[];
  errors: string[];
}

export interface PostEngagement {
  postId: string;
  public: boolean;
  likes: number;
  reposts: number;
  quotes: number;
  replies: number;
  views: number;
  authorFollowers?: number;
}

export interface EngagementScoreSummary {
  valid: boolean;
  publicCount: number;
  score: number;
  totalViews: number;
  disqualificationRisks: string[];
}

const URL_REGEX = /\bhttps?:\/\/[^\s<>()]+/gi;
const MAKEFUN_HOST_REGEX = /^([a-z0-9-]+\.)*make\.fun$/i;
const MAKEFUN_WORD_REGEX = /(^|[^a-z0-9.-])make\.fun(?=$|[^a-z0-9.-]|\.(?![a-z0-9]))/i;
const MAKEFUN_WORD_STRIP_REGEX = /(^|[^a-z0-9.-])make\.fun(?=$|[^a-z0-9.-]|\.(?![a-z0-9]))/gi;
const MAKEFUN_TAG_REGEX = /(^|[^a-z0-9_])@makefunai($|[^a-z0-9_])/i;
const PLAY_CODE_REGEX = /\bmakefun-[a-z]+-[a-z]+-[a-z]+\b/gi;
const MENTION_REGEX = /(^|[^a-z0-9_])@[a-z0-9_]+/gi;

export function isPoolPostIdEligible(statusId: string): boolean {
  if (!DIGITS_PATTERN.test(statusId.trim())) {
    return false;
  }
  return BigInt(statusId.trim()) >= POOL_FLOOR_POST_ID;
}

export function extractPlayCodes(text: string): string[] {
  const matches = text.match(PLAY_CODE_REGEX);
  if (!matches) {
    return [];
  }
  return matches.map((code) => code.toLowerCase());
}

export function hasRequiredBrandReference(text: string): boolean {
  if (MAKEFUN_TAG_REGEX.test(text)) {
    return true;
  }
  if (MAKEFUN_WORD_REGEX.test(text)) {
    return true;
  }

  const urls = text.match(URL_REGEX) ?? [];
  for (const rawUrl of urls) {
    const cleaned = rawUrl.replace(/[),.;!?]+$/, '');
    try {
      const parsed = new URL(cleaned);
      if (MAKEFUN_HOST_REGEX.test(parsed.hostname)) {
        return true;
      }
    } catch {
      continue;
    }
  }
  return false;
}

export function normalizeOwnWords(text: string): string {
  const withoutUrls = text.replace(URL_REGEX, ' ');
  const withoutCodes = withoutUrls.replace(PLAY_CODE_REGEX, ' ');
  const withoutMentions = withoutCodes.replace(MENTION_REGEX, '$1 ');
  const withoutBrand = withoutMentions.replace(MAKEFUN_WORD_STRIP_REGEX, '$1 ');
  const lettersAndDigits = withoutBrand
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
  return lettersAndDigits.replace(/\s+/g, ' ');
}

export function auditPostDrafts(drafts: PostDraft[], expectedPlayCodes?: string[]): DraftBatchAudit {
  const batchErrors: string[] = [];
  const items: DraftAuditItem[] = [];

  if (drafts.length === 0) {
    batchErrors.push('At least 1 post draft is required.');
  }
  if (drafts.length > MAX_POSTS) {
    batchErrors.push(`Draft list has ${drafts.length} posts; maximum allowed is ${MAX_POSTS}.`);
  }

  const expectedSet = expectedPlayCodes ? new Set(expectedPlayCodes.map((c) => c.toLowerCase())) : null;
  const seenTargets = new Set<string>();
  const seenWordFingerprints = new Map<string, number>();

  for (let index = 0; index < drafts.length; index += 1) {
    const draft = drafts[index];
    const errors: string[] = [];
    const warnings: string[] = [];

    const targetId = draft.targetPoolPostId.trim();
    if (!isPoolPostIdEligible(targetId)) {
      errors.push(
        `Target pool post ID "${targetId}" must be numeric and >= floor post ${POOL_FLOOR_POST_ID.toString()}.`,
      );
    } else if (seenTargets.has(targetId)) {
      errors.push(`Target pool post ID ${targetId} is duplicated; each post must tie to a different @${POOL_AUTHOR} post.`);
    } else {
      seenTargets.add(targetId);
    }

    if (draft.tieKind !== 'quote' && draft.tieKind !== 'reply') {
      errors.push(`tieKind must be "quote" or "reply".`);
    }

    const hasBrand = hasRequiredBrandReference(draft.text);
    if (!hasBrand) {
      errors.push(`Post text must contain make.fun (word or make.fun URL) or @${POOL_AUTHOR}.`);
    }

    const playCodes = extractPlayCodes(draft.text);
    if (playCodes.length === 0) {
      errors.push('Post text must contain a make.fun play code (makefun-<word>-<word>-<word>).');
    } else if (expectedSet && !playCodes.some((code) => expectedSet.has(code))) {
      errors.push(`Play code(s) [${playCodes.join(', ')}] do not match expected account codes.`);
    }

    const normalizedWords = normalizeOwnWords(draft.text);
    if (normalizedWords.length === 0) {
      errors.push('Post has no own words left after stripping links, mentions, make.fun, play code, and punctuation.');
    } else {
      const priorIdx = seenWordFingerprints.get(normalizedWords);
      if (priorIdx !== undefined) {
        errors.push(`Post own words duplicate draft #${priorIdx + 1}.`);
      } else {
        seenWordFingerprints.set(normalizedWords, index);
      }
    }

    if (draft.text.length > 280) {
      warnings.push(`Post length is ${draft.text.length} chars (exceeds standard 280-char X limit).`);
    }

    if (draft.likedTargetPoolPost === false) {
      warnings.push(`Remember to like @${POOL_AUTHOR} post ${targetId} from the same X account before submitting.`);
    }

    items.push({
      index,
      targetPoolPostId: targetId,
      tieKind: draft.tieKind,
      charCount: draft.text.length,
      hasMakeFunOrTag: hasBrand,
      playCodes,
      normalizedWords,
      errors,
      warnings,
    });
  }

  const ok = batchErrors.length === 0 && items.every((item) => item.errors.length === 0);
  return { ok, items, errors: batchErrors };
}

export function scorePostMetrics(entries: PostEngagement[]): EngagementScoreSummary {
  let publicCount = 0;
  let score = 0;
  let totalViews = 0;
  const disqualificationRisks: string[] = [];

  for (const row of entries) {
    if (!row.public) {
      continue;
    }
    publicCount += 1;
    const likes = Math.max(0, Math.trunc(row.likes));
    const reposts = Math.max(0, Math.trunc(row.reposts));
    const quotes = Math.max(0, Math.trunc(row.quotes));
    const replies = Math.max(0, Math.trunc(row.replies));
    const views = Math.max(0, Math.trunc(row.views));

    score += 2 * reposts + 2 * quotes + likes;
    totalViews += views;

    if (quotes >= 5 && quotes * 4 >= likes) {
      disqualificationRisks.push(
        `Post ${row.postId}: quotes (${quotes}) are >= 25% of likes (${likes}), which triggers coordinated-engagement review.`,
      );
    }

    if (
      likes >= 50 &&
      row.authorFollowers !== undefined &&
      row.authorFollowers >= 0 &&
      likes >= 10 * row.authorFollowers &&
      (replies + reposts) * 100 <= likes * 6
    ) {
      disqualificationRisks.push(
        `Post ${row.postId}: likes (${likes}) >= 10x followers (${row.authorFollowers}) with replies+reposts <= 6% of likes.`,
      );
    }
  }

  return {
    valid: publicCount > 0,
    publicCount,
    score,
    totalViews,
    disqualificationRisks,
  };
}
