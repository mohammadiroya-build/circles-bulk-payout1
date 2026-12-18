# Submission: Circles Bulk Payout

**Live app:** (paste your link here)
**Source code:** (paste your GitHub repository link here)
**License:** MIT

## Description

Circles Bulk Payout lets an organizer, group admin or small merchant pay many people in CRC in one sitting. Upload a CSV or paste rows from a spreadsheet, review every payment, and send. Before anything is signed, the app looks up a payment route for each person and tells you who can't be reached, so a batch doesn't fail halfway. A dry run mode checks all of that without sending a thing, and a demo mode lets anyone try the full flow without a wallet.

## How it uses Circles

- Circles SDK on Gnosis mainnet (`circlesConfig[100]`).
- Route checks with `avatar.transfer.getMaxAmount`.
- Payments with `avatar.transfer.advanced` using wrapped balances.
- Works with a Safe-based Circles account through `SafeBrowserRunner`, or with a plain wallet address.

## Safety

- It never asks for a seed phrase or a private key.
- Every amount and recipient is shown on a review screen before the wallet is asked to sign.
- Paid rows are never sent twice, and failures are shown plainly with a retry.
- Nothing is collected on a server. Lists and history stay in the browser.

## How to try it

1. Open the live app and click **Open demo**.
2. Click **Load sample data**, then **Review payments**.
3. Watch the route checks, fix the flagged row, turn off the dry run and send.
4. Download the CSV or PDF receipt.

## 60-second video script

- 0:00 "Paying twenty volunteers in CRC one by one takes forever. This does it in a minute."
- 0:08 Open the app, click Open demo, load sample data.
- 0:18 Show the validation: a bad address turns red, duplicates can be merged.
- 0:28 Go to review. Point at the route badges and the person with no route. Remove them.
- 0:38 Turn off the dry run, tick the box, press send. Show the progress bar.
- 0:48 Show the one that fails and retry it.
- 0:55 Download the receipt. "Open source, free, and it runs in your browser."
