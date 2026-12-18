# Project memory

## Product intent & audience

- "Circles Bulk Payout": Vite + React + TypeScript app for sending bulk payouts in Circles (Gnosis Chain), for users distributing tokens to many recipients at once.
- Target audience: payout administrators on the Circles ecosystem; includes demo mode (Open demo, Load sample data, Review payments, route checks, dry run) for users without a wallet.
- Delivery requirements: full source and runnable build (zips via `npm run release`), deployable, with GitHub publish expected outside the workspace (git/GitHub not connected here).

## Brand personality & voice

- Copy tone: short, direct, warm — plain human voice in docs (README.md, SUBMISSION.md).
- No emojis, marketing words, badges, banners, or watermarks of the building tool.

## Visual design & UX direction

- App name "Circles Bulk Payout" with existing logo; existing UI must not be redesigned.
- Must support dark mode toggle and mobile layout down to 360px width.
- CSV receipt and PDF receipt downloads available per payment row.
- UX patterns: table-based payment review, row-level validation with actionable errors, unreachable-row removal, failed-row retry without double-sending, dry-run toggle, saved recipient lists, payment history.

## Decisions, constraints & rationale

- All Circles SDK calls confined to `src/lib/circles.ts`, kept matching official docs (docs.aboutcircles.com Quickstart): `Sdk` with `circlesConfig[100]`, `SafeBrowserRunner.create(rpc, provider, safeAddress, gnosis)`, `avatar.balances.getTotal()`, `avatar.transfer.getMaxAmount(to)` returning `bigint`, `transfer.advanced(to: string, amount: bigint, { useWrappedBalances: true })` — amounts are bigint with 18 decimals.
- Wallet code must handle missing wallet, rejected connect request, and wrong network gracefully (switch/add to Gnosis); no fake real-wallet test results.
- CSV parser supports: header or no header, semicolons, tabs, BOM, quoted notes. Validation catches empty input, bad addresses, zero amounts, duplicate addresses; batch limit is 200 rows (201 blocked with clear message).
- Scripts that must work: `dev`, `build`, `preview`, `typecheck`, `test`, `pack:source`, `pack:build`, `release`.
- Project hygiene: no tool/brand mentions (build platforms or AI assistants) anywhere in code, config, docs, or metadata; no debug logs, dead code, or tutorial comments; only short comments where logic isn't obvious.
- `dist` and `release` are intentionally removed from `.gitignore` so built artifacts and `release/circles-bulk-payout-source.zip` / `release/circles-bulk-payout-build.zip` are publishable.
- Test suite: 24 unit tests, all passing; typecheck and build clean with no changes needed.

## Open questions & assumptions

- GitHub repo not connected and git operations blocked in the workspace; commit/publish must happen via the user's own controls.
- No live link yet; depends on user publishing.
- Real-wallet flows (signing, balances, route checks, Safe owner flows, WalletConnect QR, network-switch prompts) remain untested by execution — verified only via code review, unit tests, and dry-run/demo logic.
- No browser console available in the environment; live console-error check on preview still unconfirmed.