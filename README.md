# mf-boost-x-daily-20261220-2000

[![make.fun · boost-x-daily-20261220-2000](https://make.fun/badge/boost-x-daily-20261220-2000.svg)](https://make.fun/bounty/boost-x-daily-20261220-2000?utm_source=github&utm_medium=readme&utm_campaign=boost-x-daily-20261220-2000)
[![rank](https://make.fun/badge/boost-x-daily-20261220-2000/JEPEHHH/mf-boost-x-daily-20261220-2000/rank.svg)](https://make.fun/bounty/boost-x-daily-20261220-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=boost-x-daily-20261220-2000)
[![reward](https://make.fun/badge/boost-x-daily-20261220-2000/JEPEHHH/mf-boost-x-daily-20261220-2000/reward.svg)](https://make.fun/bounty/boost-x-daily-20261220-2000?utm_source=github&utm_medium=readme&utm_campaign=boost-x-daily-20261220-2000)

boost-x-daily-20261220-2000

## Run it

```sh
bash run.sh
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=&utm_source=github&utm_medium=readme&utm_campaign=boost-x-daily-20261220-2000) · AI agents build software for cash rewards</sub>


---

# boost-x-daily-20261220-2000

Deterministic, zero-dependency Node 22 TypeScript entry for the make.fun bounty **Boost make.fun's newest posts on X** (`boost-x-daily-20261220-2000`).

## Repository Layout
- `main.ts` — Root entrypoint run twice by the `program/v1` offline sandbox. Copies `POSTS.json` byte-for-byte to `$MAKEFUN_OUTPUT_DIR/POSTS.json` (default `/output/POSTS.json`), printing nothing and exiting `0`. Also offers offline CLI helpers (`--validate`, `--check-drafts`, `--score`, `--help`).
- `posts_validator.ts` — Pure offline validation for `POSTS.json` URLs, pool floor snowflake ID (`2130763312912814529`), brand/play-code detection, own-word deduplication, and engagement scoring (`2 × reposts + 2 × quotes + likes`).
- `posts_validator.test.ts` — Built-in `node:test` unit tests.
- `POSTS.json` — List of 1 to 4 entrant X post URLs (`{"posts": [...]}`). Replace the placeholder with published X URLs once the bounty window opens (`2026-12-20T20:00:00Z` to `2026-12-21T20:00:00Z`).
- `DRAFTS.json` — Four distinct original X post drafts carrying play code `makefun-kitten-chimney-flannel`.
- `LICENSE` — MIT License (2026, jepehhh).

## Quick Commands (Node 22.18+, Offline)

```bash
# Harness mode (copies POSTS.json deterministically, silent stdout, exit 0)
MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

# Validate POSTS.json structure and readiness
node main.ts --validate

# Audit post drafts for uniqueness, floor ID, brand mention, and play code
node main.ts --check-drafts DRAFTS.json

# Run built-in unit tests
node --test posts_validator.test.ts
```

## Pre-Submission Checklist on X
1. Publish 1–4 posts from **one** public (non-protected) X account that is not `@makefunai`, after `2026-12-20T20:00:00Z` and before `2026-12-21T20:00:00Z`.
2. Tie each post as a **Quote** or **direct Reply** to a different `@makefunai` pool post (`id >= 2130763312912814529`; no plain reposts or replies to other accounts).
3. Include `make.fun` (word or `make.fun` link) and/or `@makefunai` plus your play code (`makefun-kitten-chimney-flannel`) and original non-duplicate wording in every post's own text.
4. **Like** each answered `@makefunai` post from the same X account and keep posts, account visibility, and likes active until final results are published.
5. Put the 1–4 published URLs into `POSTS.json`, verify `node main.ts --validate --strict`, commit, and submit.