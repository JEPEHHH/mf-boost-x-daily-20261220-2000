import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BOUNTY_SLUG,
  POOL_FLOOR_POST_ID,
  auditPostDrafts,
  validatePostsPayload,
  type PostDraft,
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

function runHarnessCopy(): number {
  const botDir = resolveBotDirectory();
  const outputDir = resolveOutputDirectory();

  const sourcePath = join(botDir, POSTS_FILENAME);
  const { rawBytes, parsed } = readJsonFile(sourcePath);

  const check = validatePostsPayload(parsed);
  if (!check.validFormat) {
    throw new Error(`Invalid ${POSTS_FILENAME} structure: ${check.errors.join(' | ')}`);
  }

  mkdirSync(outputDir, { recursive: true });
  writeFileSync(join(outputDir, POSTS_FILENAME), rawBytes);
  return 0;
}

function runValidateCommand(): number {
  const botDir = resolveBotDirectory();
  const sourcePath = join(botDir, POSTS_FILENAME);
  const { parsed } = readJsonFile(sourcePath);
  const result = validatePostsPayload(parsed);

  const report = {
    bounty: BOUNTY_SLUG,
    poolFloorPostId: POOL_FLOOR_POST_ID.toString(),
    source: sourcePath,
    validFormat: result.validFormat,
    readyForSubmission: result.readyForSubmission,
    hasPlaceholder: result.hasPlaceholder,
    postCount: result.parsed.length,
    canonicalUrls: result.parsed.map((item) => item.canonicalUrl),
    errors: result.errors,
    warnings: result.warnings,
  };

  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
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

function main(argv: string[]): number {
  if (argv.length === 0) {
    return runHarnessCopy();
  }

  const [flag, arg] = argv;
  if (flag === '--validate') {
    return runValidateCommand();
  }
  if (flag === '--check-drafts') {
    return runDraftsCheckCommand(arg);
  }

  throw new Error(`Unsupported argument "${flag}". Expected no arguments, --validate, or --check-drafts [path].`);
}

try {
  const exitCode = main(process.argv.slice(2));
  process.exit(exitCode);
} catch (err) {
  console.error((err as Error).message);
  process.exit(1);
}
