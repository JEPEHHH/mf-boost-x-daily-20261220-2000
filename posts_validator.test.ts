import assert from 'node:assert/strict';
import test from 'node:test';
import {
  POOL_FLOOR_POST_ID,
  auditPostDrafts,
  extractPlayCodes,
  hasRequiredBrandReference,
  isPoolPostIdEligible,
  normalizeOwnWords,
  parseXPostUrl,
  scorePostMetrics,
  validatePostsPayload,
} from './posts_validator.ts';

test('parseXPostUrl accepts standard x.com, twitter.com, mobile, and i/web URLs', () => {
  const std = parseXPostUrl('https://x.com/BuilderOne/status/2130763312912814599?s=20#top');
  assert.ok(std);
  assert.equal(std.handle, 'builderone');
  assert.equal(std.statusId, '2130763312912814599');
  assert.equal(std.canonicalUrl, 'https://x.com/builderone/status/2130763312912814599');

  const mobile = parseXPostUrl('https://mobile.twitter.com/dev_two/status/2130763312912814600');
  assert.ok(mobile);
  assert.equal(mobile.handle, 'dev_two');
  assert.equal(mobile.statusBigInt, 2130763312912814600n);

  const web = parseXPostUrl('https://x.com/i/web/status/2130763312912814601');
  assert.ok(web);
  assert.equal(web.handle, null);
  assert.equal(web.canonicalUrl, 'https://x.com/i/web/status/2130763312912814601');

  assert.equal(parseXPostUrl('https://example.com/user/status/12345'), null);
  assert.equal(parseXPostUrl('https://x.com/user/status/123abc'), null);
});

test('validatePostsPayload enforces list shape, max count, single handle, and non-@makefunai', () => {
  const placeholder = validatePostsPayload({ posts: ['https://x.com/<handle>/status/<id>'] });
  assert.equal(placeholder.validFormat, true);
  assert.equal(placeholder.hasPlaceholder, true);
  assert.equal(placeholder.readyForSubmission, false);

  const wrongKey = validatePostsPayload({ url: 'https://x.com/alice/status/2130763312912814602' });
  assert.equal(wrongKey.validFormat, false);

  const selfAuthor = validatePostsPayload({ posts: ['https://x.com/makefunai/status/2130763312912814602'] });
  assert.equal(selfAuthor.validFormat, false);

  const mixedHandles = validatePostsPayload({
    posts: [
      'https://x.com/alice/status/2130763312912814602',
      'https://x.com/bob/status/2130763312912814603',
    ],
  });
  assert.equal(mixedHandles.validFormat, false);

  const valid = validatePostsPayload({
    posts: [
      'https://x.com/alice/status/2130763312912814602',
      'https://twitter.com/Alice/status/2130763312912814603',
    ],
  });
  assert.equal(valid.validFormat, true);
  assert.equal(valid.readyForSubmission, true);
  assert.equal(valid.parsed.length, 2);
});

test('brand reference and own-words normalization match competition rules', () => {
  assert.equal(hasRequiredBrandReference('Check make.fun today'), true);
  assert.equal(hasRequiredBrandReference('Built on make.fun. Come watch!'), true);
  assert.equal(hasRequiredBrandReference('Shoutout to @MAKEFUNAI!'), true);
  assert.equal(hasRequiredBrandReference('Details at https://make.fun/bounty/boost-x-daily-20261220-2000'), true);
  assert.equal(hasRequiredBrandReference('Visit notmake.fun or make.fun.evil.com or @makefunai2'), false);

  const a = normalizeOwnWords('Great agent bounty on make.fun. @makefunai makefun-kitten-chimney-flannel https://make.fun');
  const b = normalizeOwnWords('GREAT AGENT BOUNTY ON??? makefun-oak-river-lantern');
  assert.equal(a, 'great agent bounty on');
  assert.equal(a, b);
  assert.deepEqual(extractPlayCodes('Code makefun-kitten-chimney-flannel ready'), ['makefun-kitten-chimney-flannel']);
});

test('auditPostDrafts detects floor violation, duplicate targets, and duplicate normalized wording', () => {
  assert.equal(isPoolPostIdEligible(POOL_FLOOR_POST_ID.toString()), true);
  assert.equal(isPoolPostIdEligible((POOL_FLOOR_POST_ID - 1n).toString()), false);

  const badAudit = auditPostDrafts(
    [
      {
        targetPoolPostId: '2130763312912814528',
        tieKind: 'quote',
        text: 'Fresh words here on make.fun makefun-kitten-chimney-flannel',
      },
      {
        targetPoolPostId: '2130763312912814529',
        tieKind: 'reply',
        text: 'FRESH WORDS HERE ON @makefunai!!! makefun-kitten-chimney-flannel',
      },
    ],
    ['makefun-kitten-chimney-flannel'],
  );
  assert.equal(badAudit.ok, false);
  assert.ok(badAudit.items[0].errors.some((e) => e.includes('floor post')));
  assert.ok(badAudit.items[1].errors.some((e) => e.includes('duplicate draft #1')));
});

test('scorePostMetrics computes weighted score, views tie-breaker, and flags anomalies', () => {
  const summary = scorePostMetrics([
    { postId: '1', public: true, likes: 10, reposts: 3, quotes: 2, replies: 4, views: 1200, authorFollowers: 200 },
    { postId: '2', public: false, likes: 99, reposts: 50, quotes: 10, replies: 5, views: 5000 },
    { postId: '3', public: true, likes: 12, reposts: 1, quotes: 5, replies: 0, views: 800, authorFollowers: 50 },
  ]);

  // Post 1: 2*3 + 2*2 + 10 = 20; Post 2 ignored; Post 3: 2*1 + 2*5 + 12 = 24
  assert.equal(summary.valid, true);
  assert.equal(summary.publicCount, 2);
  assert.equal(summary.score, 44);
  assert.equal(summary.totalViews, 2000);
  assert.equal(summary.disqualificationRisks.length, 1);
  assert.ok(summary.disqualificationRisks[0].includes('Post 3'));
});
