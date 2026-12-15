# Decisions
Append-only. To change a decision, add a new entry that supersedes it.

## D-001 · Build invoice receivables on muxed contract addresses · 2026-12-14 · accepted
**Context:** Businesses paid on Stellar match payments to invoices with memos. Memos are optional, payers forget them, and a missing memo leaves the payment unattributed until someone matches it by hand. Protocol 30 (CAP-84, mainnet 2026-11-23) added muxed contract addresses (`W…`): a contract address plus a 64-bit id, reported as `to_muxed_id` in Stellar Asset Contract `transfer` events.
**Decision:** Build Lodgement: one treasury contract per business, one `W…` address per invoice, an indexer that books each `transfer` event against its invoice, and a console where every credit links to its transaction. Target network: Stellar testnet.
**Alternatives:** A payments analytics dashboard was considered and rejected: it reports on payments without changing how they are matched.
**Consequences:** Depends on wallets that can send to `W…` (verified for Varial 5.54.0 and the JS SDK; others vary), so the pay page carries its own signer. Testnet only during the event.
**Evidence:** platform behaviour summarised in docs/CONTEXT.md; re-verified with in-window contracts in docs/EVIDENCE.md.

## D-002 · Stack · 2026-12-14 · accepted
**Decision:** Next.js 16 (App Router) on Vercel for the landing, console, pay page, API and indexer; Postgres for invoices and the persisted event copy; Rust `soroban-sdk` 30.0.0 for the treasury contract; `@stellar/stellar-sdk` 17.5.0 in the app. Versions pinned in AGENTS.md.
**Alternatives:** A separate long-running indexer service. Rejected for now: the indexer can run as a scheduled route plus an on-demand check per invoice, which keeps one deployable. Revisit if latency from payment to Lodged exceeds about 10 seconds.
**Consequences:** RPC keeps events for 7 days, so the indexer must persist what it reads and be able to backfill.

## D-003 · The treasury is a contract with a narrow operator key · 2026-12-14 · accepted
**Context:** Muxed accounts (`M…`, CAP-27) already give an ordinary account an id per payer. What CAP-84 adds is the same for a contract address. A treasury only needs to be a contract if the contract does something an ordinary account can't. Classic multisig weights signers per operation category and cannot limit amounts or destinations, so automating refunds on an ordinary account means giving the automation a key that can move everything.
**Decision:** The treasury contract has an `owner` (full control) and an `operator` (Lodgement's server key). The operator can only call `refund(invoice_id, to, amount)`, up to a daily cap the owner sets, and every refund emits its invoice id. Payouts are owner only. The owner can change the cap or revoke the operator at any time. An over-cap refund fails with a named contract error.
**Consequences:** Promise: Lodgement can refund for you, but it can never empty your treasury. Stated limit: the operator chooses who a refund goes to, within the cap; the cap bounds the damage if that key is compromised, but cannot prevent a refund to the wrong address. Owner signing uses an ordinary Stellar key; a passkey smart account is out of scope unless time allows (to be decided, not assumed).

## D-004 · Test wallet on the pay page · 2026-12-14 · accepted
**Decision:** The hosted pay page offers "Pay with a test wallet" on testnet only: issue a fresh test invoice, create a keypair in the browser (sessionStorage only), fund it from Friendbot, and send a real `transfer` to the invoice's `W…` address. Labelled as a test wallet funded by Friendbot.
**Consequences:** Anyone can see an invoice lodge without installing a wallet. Never shown on mainnet. Open: how a test wallet gets testnet USDC (Friendbot gives XLM only), which decides whether USDC keeps the one-click path.

## D-005 · Invoice states · 2026-12-14 · accepted
**Decision:** An invoice's state is derived from the sum of credits lodged against its id: Awaiting payment (nothing), Part-paid (less than due), Lodged (equal), Lodged with an excess (more than due; the excess is refundable). An excess below an owner-set threshold (default 0.10 in the invoice's asset) is noted, not refunded automatically.
**Consequences:** Every partial payment and top-up is its own credit row with its own transaction link.

## D-006 · Repository visibility · 2026-12-14 · accepted
**Decision:** The repository is private during the build and made public before submission, as the event requires a public repository.

## D-007 · Correct the refund promise · 2026-12-14 · accepted · supersedes the "Promise" line of D-003
**Context:** The break test on "Lodgement can refund for you, but it can never empty your treasury" fails: the operator may refund up to the cap every day, so over enough days it could refund the whole balance.
**Decision:** The public wording is "Lodgement can refund for you, within a daily cap you set. It can never pay out, raise its own cap, or replace itself." (claim C-2). The old sentence is recorded as false (C-2a) and must not be used.
**Evidence:** contract tests and E-004, E-005.

## D-008 · Postgres on Neon through the Vercel marketplace · 2026-12-14 · accepted
**Decision:** Neon (`lodgement-db`), provisioned through the Vercel marketplace and connected to every environment of the `lodgement` project. The app uses Neon's serverless driver; migrations are plain SQL files applied with `npm run db:migrate`.
**Alternatives:** Supabase. Not chosen: the app only needs Postgres, and Neon connects to the Vercel project in one step.

## D-009 · The indexer runs on demand, with a daily backstop · 2026-12-14 · accepted
**Context:** Vercel's Hobby plan runs crons at most once a day. RPC keeps events for about 7 days.
**Decision:** `POST /api/sync` reads new transfers into the books whenever the pay page or the console asks, throttled to one run per 3 seconds; a daily cron (`GET /api/sync`, authorised by `CRON_SECRET`) catches anything nobody looked at. Each run reads from its cursor in windows of at most 10,000 ledgers, records each event once, and reports a gap if RPC no longer holds ledgers it never read.
**Alternatives:** a long-running worker polling every few seconds (a second service to run and pay for); a per-minute cron (not available on the plan).
**Consequences:** a payment nobody looks at for more than 7 days would be lost to RPC's retention, which the daily cron prevents and the gap report would expose.

## D-010 · One paper theme; colour carries meaning · 2026-12-15 · accepted
**Decision:** One theme, chosen for the product: paper ground (`#f4f0e6`), ink text. No system dark mode. Signature colours, each with one job:
- **carbon** `#1f33c7`: lodged, the primary action, the invoice id inside an address (carbon-copy ink; the counterfoil is the payment's carbon copy)
- **amber** `#f3c84b` with `#3f2e00` text: waiting or needs a person (awaiting payment, part-paid, unmatched credits)
- **umber** `#6e3a0c`: money going back (refunds, an excess)
- **refused** `#8f1d17`: the network or the contract said no; never decoration
Type: Anybody (condensed) for headings and numbers, Figtree for text, JetBrains Mono only for addresses, hashes and raw events. All text pairs meet WCAG 2.2 AAA, measured.

## D-011 · The counterfoil: the vertical stub · 2026-12-15 · accepted
**Context:** The signature component is the depositor's half of a lodgement slip, filled in from the chain. Three variants were built on the same real data (invoice 4245, tx 1cf5caa4…) and screenshotted at 375 and 1440: A, a vertical stub with notches at the perforation and the stamp crossing it; B, a landscape slip (counterfoil | perforation | details); C, a narrow teller receipt with the stamp at the foot.
**Decision:** A. Only A keeps the stamp, the moment the payment lodges, beside the invoice number at both widths. B crowds itself at desktop (the amber state wraps, the stamp collides with the match row); C puts the stamp below the fold of a first screen.
**Consequences:** The address on it breaks only between four chunks (14 + 13 + 13 + 13 characters, then the invoice id and checksum), so no character is ever orphaned and copying yields the exact address.

## D-012 · Paper is the material of objects, not the page · 2026-12-15 · accepted · supersedes the ground in D-010
**Context:** An art-direction review (squint, notan and heat-map views, plus an automated finding) showed the paper ground read as a generated default and hid the counterfoil, the product's best object, which was cream on cream.
**Decision:** The page ground is a cool grey tinted towards carbon (`#e8eaf1`); paper (`#f4f0e6`) is the material of the counterfoil and the sheets, so the warm paper is the thing to look at. The landing's first screen is the carbon field with the counterfoil on it. On each screen the main action is the one dark mass: "Create invoice" on the console (the Unmatched credits figure moves to a carbon wash), "Copy address" on the pay page. Colour meanings from D-010 are unchanged; every text pair still meets AAA, re-measured.

## D-013 · Refunds go back in instalments within the cap, to whoever paid last · 2026-12-15 · accepted (owner)
**Context:** Invoice 4254 was overpaid by 1.20 XLM, more than the 1.00 XLM daily cap, and the console refunded an invoice's whole excess at once, so it could never refund it. Its excess also came from a second payer, which the first rule (one payer only) refused.
**Decision:** The console refunds the smaller of the outstanding excess and what today's cap still allows; the rest stays on the invoice for a later day, and the console says so. When the cap is used up it says when it resets (00:00 UTC) and sends nothing. The excess goes back to whoever paid last: an invoice is settled oldest payment first, so walking the payments from newest back until they cover the excess, if they all came from one address, that address gets it; if they span different addresses, the console refuses to guess.
**Alternatives:** leave refunds over the cap to the owner's key (rejected by the owner: an excess would sit stuck in the console).
**Consequences:** The operator key's limits are unchanged; the contract still has the final word, and a refund that races another past the cap is still refused by it.

## D-014 · USDC joins the one-click path · 2026-12-15 · accepted · resolves the open question in D-004
**Context:** Friendbot gives XLM only, so a test wallet had no USDC. Invoices in USDC are what a business sends.
**Evidence:** The testnet exchange has an XLM/USDC pool for Circle's testnet USDC (Horizon `paths/strict-send`: 50 XLM → 117.56 USDC, 2026-12-15). A fresh wallet added the trustline and swapped for exactly 1.00 USDC in one classic transaction, then paid invoice 4257's W address through the USDC asset contract: the event carried `to_muxed_id: 4257` and the books lodged it with no USDC-specific code (E-017).
**Decision:** The test wallet pays USDC invoices (trustline + exact-amount path payment, then the transfer); the landing's test invoice is USDC. If the exchange can't fill the swap, the wallet says so and offers an XLM test invoice instead.
**Consequences:** The USDC path depends on testnet exchange liquidity we don't control; the XLM fallback keeps the judge path working without it. USDC adds one transaction: 27.8 s landing to Lodged on production, against 19–25 s for XLM (single runs).

## D-015 · Polish after the first design critique · 2026-12-15 · accepted (owner chose the scope)
**Context:** A dual-agent critique (design review plus detector) scored 24/40 and found 6 P1 issues, all where money moves. Snapshot: `.impeccable/critique/2026-12-15T06-46-56Z__src-app-page-tsx.md` (private).
**Decisions:**
- The pay page changes with the invoice. Unpaid: amount (what's left, if part-paid), the test wallet, the address, the status, the QR, and the memo trial collapsed. Settled: "Paid in full", the payments, the address folded away, and the invoice's own counterfoil with its stamp; nothing asks for money. When an invoice settles while the page is open, the counterfoil scrolls into view and is announced.
- On the testnet pay page the test wallet is the one filled primary; "Copy address" is an outline button.
- The console reads today's refund cap with the page: a refund the cap won't allow shows as "X to refund after 00:00 UTC", not a button; the dialog sends nothing until the cap and the payer are known; the irreversible button is umber.
- Every credit in the console links to its transaction.
- The console says it is a public testnet demo with a shared refund cap; test invoices from the landing fold into their own group.
- No eyebrow labels above headings anywhere (an Impeccable craft-floor ban).

## D-016 · The mark is the counterfoil's stub · 2026-12-15 · accepted
The favicon, app icon, header lockup and link preview were still the starter's defaults. The mark is drawn from the product's own object: the counterfoil's stub, notched where it tears, with a condensed L. Three directions were rendered at 16, 32, 64 and 180 px on light and dark tab bars: the stub (kept), the LODGED stamp (distinctive, but its double border turns to mush at 16 px and its paper tile vanishes on a light tab bar), and an L over an amber bar (it reads as "!"). A dashed perforation was tried and dropped: below 32 px it is noise. Carbon stub on light grounds, paper stub on the carbon hero. One outline in `src/components/logo.tsx` feeds every surface; `scripts/brand.mjs` regenerates the icon files from it. The link preview uses Anybody at width 70, weight 900 (a static instance of the OFL variable font, in `assets/`), so it matches the hero.

## D-017 · The repository is public · 2026-12-15 · accepted (owner)
Carries out D-006 ahead of the submission form, which requires a public GitHub link. Checked before the switch: 53 commits, all authored and committed by one identity; gitleaks over the full history found no leaks; no private path was ever committed (only the blank `.env.example`); every commit message read once as an outside reader would. A local review note (`see.md`) was committed by mistake in a7643de and untracked in 3c36b04. The owner chose to leave it in history rather than rewrite it: a rewrite would change every commit hash cited in docs/EVIDENCE.md, and the note holds nothing private.

## D-018 · Submitted, without a release tag · 2026-12-15 · accepted (owner)
The entry was created on DoraHacks on 2026-12-15 at about 10:40 UTC, after preflight (E-026); main was at e8b6836, with no code change since 992c68a. No `submission` tag: the rules judge the repository as it stands at the deadline, so a tag would point judges at nothing they use. Until the deadline, `main` changes only for fixes that keep the demo path working, each through the full gate.

## D-019 · A product pass after submitting · 2026-12-15 · accepted (owner)
Refines D-018: the repository is judged as it stands at the deadline, so the owner chose to raise the screens a judge reaches rather than freeze them. Three changes, each through the full gate (E-027): the unpaid pay page became one checkout sheet (summary beside the ways to pay, test wallet first, address and QR together); the counterfoil's stamp no longer covers the address; the console gained state filters and whole-row links. Considered and declined: stock photography; every image on the site is the product's own record, and a photo would be the one thing on screen not read from the books. Known cost: the film (2:58) shows the earlier pay page layout; the flow, wording and states it shows are unchanged.
