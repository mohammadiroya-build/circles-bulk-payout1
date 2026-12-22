# Circles Bulk Payout

Pay a whole list of people in CRC from one screen. Upload a CSV, review every route, send the payments, and keep a receipt.

Built for the Circles MiniApps Builder Program on Gnosis Chain (chain ID 100). It uses the current `@aboutcircles` SDK and needs no backend, database or paid service.

## What it does

- Connects a browser wallet (any wallet that announces itself through EIP-6963, plus a `window.ethereum` fallback) or a phone wallet through WalletConnect.
- Accepts recipients from a CSV file, pasted spreadsheet rows or manual entry. Commas, semicolons and tabs all work.
- Checks addresses, amounts, duplicates, self-payments and your balance as you type.
- Finds a payment route for each person before anything is signed, and flags people who can't be reached.
- Has a dry run mode that checks every route and sends nothing: each row shows "Route found", "No route", "Too much" or "Check failed", and nothing is signed or sent until you turn it off.
- Sends payments one by one with pause, stop and retry. A row that was paid is never sent twice.
- Gives you a CSV and PDF receipt with transaction links, and keeps past batches on your device.
- Saves recipient lists on your device for payouts you repeat.
- Includes a demo mode with sample data so anyone can try the whole flow without a wallet.

## How it uses Circles

- `Sdk` and `circlesConfig[100]` for the Gnosis mainnet setup.
- `SafeBrowserRunner.create(...)` when the Circles account is a Safe that your wallet owns, or a small browser runner when you pay from your own wallet address.
- `avatar.balances.getTotal()` for your balance.
- `avatar.transfer.getMaxAmount(recipient)` for route checks.
- `avatar.transfer.advanced(recipient, amount, { useWrappedBalances: true })` to send.

Amounts are handled as `bigint` values with 18 decimals everywhere. All SDK calls are in `src/lib/circles.ts`, so if the SDK changes, that is the only file to touch. The `@aboutcircles` packages are pinned to exact versions (currently 0.1.57).

## Run it

You need Node.js 18 or newer.

```bash
npm install
npm run dev
```

Open the address it prints. Other commands:

```bash
npm run typecheck   # TypeScript check
npm test            # unit tests
npm run build       # production build in dist/
npm run preview     # serve the build locally
npm run release     # checks, build, and zips in release/
```

## Wallet setup

Browser wallets work out of the box. For phone wallets over WalletConnect:

1. Create a free project in the Reown dashboard and copy its Project ID.
2. Copy `.env.example` to `.env` and set `VITE_REOWN_PROJECT_ID`.
3. Restart the dev server.

Without a Project ID the WalletConnect button stays off and everything else still works. The Project ID is meant for public front-end code, so it is safe to ship, but keep it out of the repository if you prefer.

## Network

The app runs on Gnosis Chain mainnet only. The Circles SDK ships its production setup for chain 100, and no official test-network setup was available when this was written, so none is included. To test safely:

1. Open the demo for a no-risk walkthrough.
2. Use the dry run to check real routes without sending anything.
3. Send a first batch with two or three addresses you control and tiny amounts.

You need a little xDAI in the paying wallet for network fees.

## For reviewers

1. Click **Open demo**, then **Load sample data**. One row has no route and one fails on its first send on purpose, so you can see how problems are handled.
2. For a real check, connect a wallet, enter your Circles address, add a few recipients and leave the dry run on.
3. Turn the dry run off, tick the confirmation and send.

## Hosting for free

Build it with `npm run build` and upload the `dist` folder to any static host.

- **Netlify:** drag the `dist` folder onto the Netlify dashboard.
- **Vercel:** import the repository. Build command `npm run build`, output folder `dist`.
- **GitHub Pages:** set `VITE_BASE_PATH` to `/your-repo-name/` when building, then publish `dist`.

Wallets need `http://localhost` or an `https://` address. They don't work when `index.html` is opened straight from disk.

## Project layout

```
src/
  components/   shared UI and the error boundary
  hooks/        theme hook
  lib/          Circles gateway, wallet helpers, CSV, validation, batching, exports
  steps/        Connect, Recipients, Review, Send screens
public/         logo, manifest, service worker
scripts/        zip packaging
```

## License

MIT
