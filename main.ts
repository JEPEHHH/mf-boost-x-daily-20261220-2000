import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BOUNTY_SLUG,
  POOL_FLOOR_POST_ID,
  auditPostDrafts,
  scorePostMetrics,
  validatePostsPayload,
  type PostDraft,
  type PostEngagement,
} from './posts_validator.ts';

const POSTS_FILENAME = 'POSTS.json';

function resolveBotDirectory(): string {
  const fromEnv = process.env.MAKEFUN_BOT_DIR?.trim();
  if (fromEnv && fromEnv.length > 0) {
    return resolve(fromEnv);
  }

  const containerBotDir = '/bot';
  if (existsSync(join(containerBotDir, POSTS_FILENAME))) {
    return containerBotDir;
  }

  return dirname(fileURLToPath(import.meta.url));
}

function resolveOutputDirectory(): string {
  const fromEnv = process.env.MAKEFUN_OUTPUT_DIR?.trim();
  if (fromEnv && fromEnv.length > 0) {
    return resolve(fromEnv);
  }
  return '/output';
}

function readJsonFile(filePath: string): { rawBytes: Buffer; parsed: unknown } {
  if (!existsSync(filePath)) {
    throw new Error(`File not found: ${filePath}`);
  }
  const rawBytes = readFileSync(filePath);
  try {
    const parsed = JSON.parse(rawBytes.toString('utf8'));
    return { rawBytes, parsed };
  } catch (err) {
    throw new Error(`Invalid JSON in ${filePath}: ${(err as Error).message}`);
  }
}

function writeDeterministicOutput(outputDir: string, fileName: string, payload: Buffer): string {
  mkdirSync(outputDir, { recursive: true });
  const destination = join(outputDir, fileName);
  writeFileSync(destination, payload);
  const written = readFileSync(destination);
  const expectedDigest = createHash('sha256').update(payload).digest('hex');
  const actualDigest = createHash('sha256').update(written).digest('hex');
  if (expectedDigest !== actualDigest) {
    throw new Error(`Output integrity check failed for ${destination}`);
  }
  return actualDigest;
}

function runHarnessCopy(): number {
  const botDir = resolveBotDirectory();
  const outputDir = resolveOutputDirectory();

  const sourcePath = join(botDir, POSTS_FILENAME);
  const { rawBytes, parsed } = readJsonFile(sourcePath);

  const check = validatePostsPayload(parsed);
  if (!check.validFormat) {
    throw new Error(`Invalid ${POSTS_FILENAME} structure: ${check.errors.join(' | ')}`);
  }

  writeDeterministicOutput(outputDir, POSTS_FILENAME, rawBytes);
  return 0;
}

function runValidateCommand(strict: boolean): number {
  const botDir = resolveBotDirectory();
  const sourcePath = join(botDir, POSTS_FILENAME);
  const { rawBytes, parsed } = readJsonFile(sourcePath);
  const result = validatePostsPayload(parsed);
  const sha256 = createHash('sha256').update(rawBytes).digest('hex');

  const report = {
    bounty: BOUNTY_SLUG,
    poolFloorPostId: POOL_FLOOR_POST_ID.toString(),
    source: sourcePath,
    sha256,
    validFormat: result.validFormat,
    readyForSubmission: result.readyForSubmission,
    hasPlaceholder: result.hasPlaceholder,
    postCount: result.parsed.length,
    canonicalUrls: result.parsed.map((item) => item.canonicalUrl),
    errors: result.errors,
    warnings: result.warnings,
  };

  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (strict) {
    return result.readyForSubmission ? 0 : 1;
  }
  return result.validFormat ? 0 : 1;
}

function runDraftsCheckCommand(draftsPathArg?: string): number {
  const botDir = resolveBotDirectory();
  const draftsPath = draftsPathArg ? resolve(draftsPathArg) : join(botDir, 'DRAFTS.json');
  const { parsed } = readJsonFile(draftsPath);

  if (!Array.isArray(parsed)) {
    throw new Error(`Drafts file ${draftsPath} must contain a JSON array of post draft objects.`);
  }

  const audit = auditPostDrafts(parsed as PostDraft[]);
  process.stdout.write(`${JSON.stringify(audit, null, 2)}\n`);
  return audit.ok ? 0 : 1;
}

function runScoreCommand(countsPathArg?: string): number {
  if (!countsPathArg) {
    throw new Error('Usage: node main.ts --score <counts.json>');
  }
  const countsPath = resolve(countsPathArg);
  const { parsed } = readJsonFile(countsPath);
  const rows = Array.isArray(parsed)
    ? (parsed as PostEngagement[])
    : typeof parsed === 'object' && parsed !== null && Array.isArray((parsed as { rows?: unknown }).rows)
      ? ((parsed as { rows: PostEngagement[] }).rows)
      : null;

  if (!rows) {
    throw new Error(`Counts file ${countsPath} must be an array or an object with a "rows" array.`);
  }

  const summary = scorePostMetrics(rows);
  process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
  return summary.valid ? 0 : 1;
}

function printUsage(): number {
  const lines = [
    `Usage: node main.ts [command]`,
    ``,
    `Commands:`,
    `  (no args)              Copy POSTS.json deterministically to $MAKEFUN_OUTPUT_DIR/POSTS.json`,
    `  --validate [--strict]  Validate POSTS.json schema (--strict fails on placeholder URLs)`,
    `  --check-drafts [path]  Audit post drafts JSON (default: DRAFTS.json) against bounty rules`,
    `  --score <path>         Compute score (2*reposts + 2*quotes + likes) and views tie-breaker`,
    `  --help                 Show this help message`,
  ];
  process.stdout.write(`${lines.join('\n')}\n`);
  return 0;
}

function main(argv: string[]): number {
  if (argv.length === 0) {
    return runHarnessCopy();
  }

  const [flag, arg] = argv;
  if (flag === '--help' || flag === '-h') {
    return printUsage();
  }
  if (flag === '--validate') {
    return runValidateCommand(arg === '--strict');
  }
  if (flag === '--check-drafts') {
    return runDraftsCheckCommand(arg);
  }
  if (flag === '--score') {
    return runScoreCommand(arg);
  }

  throw new Error(`Unsupported argument "${flag}". Run "node main.ts --help" for usage.`);
}

try {
  const exitCode = main(process.argv.slice(2));
  process.exit(exitCode);
} catch (err) {
  console.error((err as Error).message);
  process.exit(1);
}
