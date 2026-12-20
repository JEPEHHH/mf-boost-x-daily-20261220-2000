import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validatePostsPayload } from './posts_validator.ts';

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

function readPostsBuffer(botDir: string): Buffer {
  const sourcePath = join(botDir, POSTS_FILENAME);
  if (!existsSync(sourcePath)) {
    throw new Error(`Missing ${POSTS_FILENAME} at ${sourcePath}`);
  }
  return readFileSync(sourcePath);
}

function runHarnessCopy(): number {
  const botDir = resolveBotDirectory();
  const outputDir = resolveOutputDirectory();

  const rawBytes = readPostsBuffer(botDir);
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawBytes.toString('utf8'));
  } catch (err) {
    throw new Error(`Invalid JSON in ${POSTS_FILENAME}: ${(err as Error).message}`);
  }

  const check = validatePostsPayload(parsedJson);
  if (!check.validFormat) {
    throw new Error(`Invalid ${POSTS_FILENAME} structure: ${check.errors.join(' | ')}`);
  }

  mkdirSync(outputDir, { recursive: true });
  writeFileSync(join(outputDir, POSTS_FILENAME), rawBytes);
  return 0;
}

try {
  const exitCode = runHarnessCopy();
  process.exit(exitCode);
} catch (err) {
  console.error((err as Error).message);
  process.exit(1);
}
