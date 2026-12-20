# Agent Runbook: boost-x-daily-20261220-2000

Concise execution checklist for completing and submitting this make.fun X boost entry.

## Core Constraints
- Runtime: Node.js 22.18+, standard library only, offline, deterministic (`main.ts` runs twice and must emit identical bytes with exit code `0`).
- Entry window: `2026-12-20T20:00:00Z` through `2026-12-21T20:00:00Z`.
- Pool floor: `@makefunai` post `2130763312912814529` (`https://x.com/makefunai/status/2130763312912814529`) and all newer original posts, quotes, or self-threads by `@makefunai`.
- Account play code (n=0): `makefun-kitten-chimney-flannel`.

## Human Action Needed for X Publishing
Because X posting and liking require a public X account controlled by the entrant (never share passwords or tokens with an agent):
1. Pick up to 4 distinct `@makefunai` pool posts at or after `2130763312912814529`.
2. Adapt and publish the 4 drafts in `DRAFTS.json` (each as a Quote or direct Reply on its target pool post) from one public X account after the opening timestamp.
3. Like each answered `@makefunai` post from that same X account and keep the likes and posts live until results are published.
4. Update `POSTS.json` with the 1–4 live `https://x.com/<handle>/status/<id>` URLs.

## Local Verification Before Submit
1. `node --test posts_validator.test.ts`
2. `node main.ts --validate --strict`
3. `node main.ts --check-drafts DRAFTS.json`
4. `MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts` (run twice and confirm matching `sha256sum`)
5. Run `node cli/makefun.mjs check --kit . --repo <repo> --transcripts transcripts.tar.gz` from the unpacked kit directory.
