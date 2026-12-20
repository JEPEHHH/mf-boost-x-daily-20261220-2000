# Implementation Plan: boost-x-daily-20261220-2000

## Objective
Build a deterministic, zero-dependency Node 22 TypeScript entry for the make.fun daily X boost bounty (`boost-x-daily-20261220-2000`, pool floor `@makefunai` status `2130763312912814529`).

## Architecture
- `main.ts`: Root entrypoint executed twice by the program/v1 harness with no network access. Copies `POSTS.json` deterministically to `$MAKEFUN_OUTPUT_DIR/POSTS.json` (default `/output/POSTS.json`) with exit code 0 and silent stdout in default mode, plus offline preflight validation and draft-checking flags.
- `posts_validator.ts`: Offline validation module verifying `POSTS.json` shape (1..4 URLs, single handle, non-`@makefunai`, numeric snowflake IDs, duplicate detection), post draft rules (`make.fun`/`@makefunai`, play code, unique normalized own words), and engagement score / safety-ratio checks.
- `posts_validator.test.ts`: Native `node:test` test suite covering parser edge cases, normalization rules, and scoring tie-breaks.
- `POSTS.json`: Structured list of 1..4 entrant X post URLs (placeholder until the 2026-12-20T20:00:00Z opening window).
- `POST_DRAFTS.md`: Four distinct original X post drafts carrying the account play code (`makefun-kitten-chimney-flannel`) ready for publishing and liking after opening.
- `README.md`, `AGENT.md`, `LICENSE`: Concise repository documentation and MIT license (2026, jepehhh).

## Milestones
1. Core harness entrypoint (`main.ts` v1), base URL/schema validator (`posts_validator.ts`), `LICENSE`, `.gitignore`, and `POSTS.json`.
2. Draft-text compliance checker, engagement scorer, and CLI validation subcommands (`main.ts` v2).
3. Unit test suite, original post drafts, concise docs, and final entrypoint refinement (`main.ts` v3).
4. Full determinism verification, test execution, `makefun check`, and authored line-count audit.
