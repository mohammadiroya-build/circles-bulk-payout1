# Project memory

## Product intent & audience

- "Circles Bulk Payout": Vite + React + TypeScript app for bulk payouts in Circles (Gnosis Chain).
- Target: payout administrators on Circles; includes demo mode (Open demo, Load sample data, Review payments, route checks, dry run) for wallet-less users.
- Delivery: two release artifacts via `npm run release` — `release/circles-bulk-payout-source.zip` (full source, tests, README, SUBMISSION, LICENSE, configs; no node_modules, dist, or env files) and `release/circles-bulk-payout-build.zip` (dist + RUN.txt deployment guide). Deployable; GitHub publish happens outside the workspace.

## Brand personality & voice

- Copy tone: short, direct, warm, plain human voice (README.md, SUBMISSION.md). User-facing docs may be Persian per user requests.
- No emojis, marketing words, badges, banners, watermarks, or any AI/build-tool traces in code, config, docs, or metadata.

## Visual design & UX direction

- App name "Circles Bulk Payout" with existing logo; existing UI must not be redesigned.
- Dark mode toggle; responsive down to 360px.
- Per-payment CSV and PDF receipt downloads.
- UX patterns: table-based payment review, row-level validation with actionable errors, unreachable-row removal, failed-row retry without double-sending, dry-run toggle, saved recipient lists, payment history.

## Decisions, constraints & rationale

- All Circles SDK calls confined to `src/lib/circles.ts`, matching docs.aboutcircles.com Quickstart: `Sdk` with `circlesConfig[100]`, `SafeBrowserRunner.create(rpc, provider, safeAddress, gnosis)`, `avatar.balances.getTotal()`, `avatar.transfer.getMaxAmount(to)` (bigint), `transfer.advanced(to, amount, { useWrappedBalances: true })` — 18-decimal bigints.
- Wallet handling: missing wallet, rejected connect, wrong network (switch/add Gnosis); no fake real-wallet test results.
- CSV parser: header optional, semicolons, tabs, BOM, quoted notes; catches empty input, bad addresses, zero amounts, duplicates; 200-row batch limit.
- Scripts required: `dev`, `build`, `preview`, `typecheck`, `test`, `pack:source`, `pack:build`, `release`.
- Packaging excludes all hidden directories (e.g. `.bolt`) via a generic ignore pattern — no tool names in code; re-verified via full-text scan of both zips.
- `dist` and `release` removed from `.gitignore` so artifacts are publishable.
- Latest verified state: typecheck clean, 30 unit tests passing, build successful, final artifact scan clean.

## Open questions & assumptions

- Git/GitHub not connected in workspace; commit/publish via user's own controls (Bolt Publish button).
- No live link yet.
- Real-wallet flows (signing, balances, route checks, Safe owner flows, WalletConnect QR, network-switch prompts) untested by execution — verified only via code review, unit tests, and dry-run/demo logic.
- No browser console in environment; live console-error check on preview unconfirmed.