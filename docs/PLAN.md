# Plan
Build window: 2026-12-14 16:00 UTC → 2026-12-29 20:00 UTC
Started: 2026-12-14 21:47 UTC
Deadline source: Stellar Hacks: Full Orbit rules on DoraHacks ("The DoraHacks countdown is the official clock. Late submissions are not accepted."). Buffer: 10% of the window, at least 2 hours and at most 24. Freeze: 80% of the window, or 48 hours before the deadline, whichever is later.

| # | Milestone | When | Exit criteria (a stranger could check these) | Due | Status |
|---|---|---|---|---|---|
| M0 | Rigged | 10% | Repo, guard, docs and CI in place; the starter app deployed to Vercel production serving the thesis; the treasury contract builds on soroban-sdk 30.0.0 and is deployed to testnet; a W payment to it re-verified in the window, with the event captured in docs/evidence | 2026-12-16 09:36 UTC | done 2026-12-14 (CI run green: gate + contracts) |
| M1 | Walking skeleton | 40% | On the deployed app: create an invoice (Postgres write) → its W address and pay page appear → a testnet payment → the indexer persists the event → the invoice shows Lodged with its transaction link; the counterfoil renders real data, chosen from three variants | 2026-12-20 21:04 UTC | |
| M2 | Core claim | 65% | Every invoice state from real payments (Awaiting, Part-paid, Lodged, excess); a capped refund linked to its invoice on-chain; owner-only payout to a W invoice; both refusals reproduced in the app (memo on a contract call, over-cap refund); the test wallet pays a fresh invoice in one click | 2026-12-24 14:37 UTC | |
| M3 | UI pass | 75% | `impeccable critique` and `polish` findings fixed; motion pass done; `ui-audit.mjs` shows no FAIL lines on the deployed app; AAA text contrast; keyboard and VoiceOver pass on the core flow | 2026-12-26 02:26 UTC | |
| M4 | Proof surface | freeze | README proof section with contract ids and transaction hashes; every claim has a verified row in docs/EVIDENCE.md; demo video recorded on the finished UI; benchmark run | 2026-12-27 20:00 UTC | |
| M5 | Submitted | when preflight passes; 2026-12-28 20:00 UTC at the latest | Form submitted with the verbatim thesis; repo public; preflight passed from a phone on cellular | 2026-12-28 20:00 UTC | |

## Work items (sprint profile)
### M0 · Rigged
- [x] Repo with public-repo guard (refuses a staged private file; tested 2026-12-14), `.gitignore`, AGENTS.md, docs/ — done when this commit exists
- [x] Next.js starter merged at the root; `npm run lint`, `typecheck`, `build` green — done: exit 0 locally and in CI run 49402941455
- [x] Private GitHub repo with CI (lint, typecheck, build, secrets scan) — done: CI run 49402941455 green (45 s)
- [x] Deployed to Vercel production — done: https://lodgement.vercel.app serves the thesis as the h1; `ui-audit.mjs` reports no FAIL lines (E-001)
- [x] `contracts/treasury` crate on soroban-sdk 30.0.0 with owner and operator roles; `cargo test` green — done: fmt, clippy (0 warnings), 12/12 tests, `stellar contract build` (6,057 bytes)
- [x] Treasury deployed to testnet; a W payment to it emits `to_muxed_id` — done: `CCIHRRIABODBQLKSXCRD3GYPH5OZ5KMKEA7RVYQJ4AYXEHICGWT62SGG`, E-002 (plus the capped refund and its refusal, E-004, E-005)

### M1 · Walking skeleton
- [x] Schema and books: invoices, credits (idempotent on RPC event id, raw event kept), indexer cursor, derived invoice state; matching by invoice number **and** asset — done: 11 tests on real Postgres (PGlite) with real testnet events, and a mutation check (dropping the asset match fails a test)
- [x] Neon Postgres connected to the Vercel project (`DATABASE_URL` in production) and the migration applied — done: `lodgement-db` (PostgreSQL 18.7) connected to all environments; `npm run db:migrate` applied 0001 and skips on rerun; `select count(*) from invoices` → 0
- [x] Indexer route: reads the treasury's transfer events from RPC since the cursor, records credits, advances the cursor — done: `POST /api/sync` locally against testnet + Neon recorded the payments to 4242 and 4244 as credit rows with their tx hashes (E-006); re-running added nothing; 5 indexer tests (windows, resume, gap, throttle)
- [x] Create invoice (API + console form): persists, returns the row, shows the W address — done: `POST /api/invoices` created 4242 and 4244, which lodged the waiting payments on creation (4244 shows its 0.40 excess); the console form created 4245; 409 on a taken number, 400 with per-field errors; AAA contrast at 375 and 1440 (E-007). The pay link is added with the pay page.
- [x] Pay page `/pay/<number>`: amount, W address with copy and QR, live state — done: on https://lodgement.vercel.app/pay/4245 a `scripts/pay-invoice.mjs` payment turned the page to Lodged with its transaction link, 5.3 s after the payment confirmed (n = 1, E-008); unknown invoices answer 404; AAA contrast at 375 and 1440
- [x] The counterfoil renders real data on the deployed app, chosen from three variants — done: three variants on invoice 4245's real payment, screenshotted at 375 and 1440, stub chosen (D-011); server-rendered on the landing from the books (in the first HTML, cached ~1 min); first-screen audit: signature visible in under 200 ms at every width, tap targets pass

### M2 · Core claim
Order matters: item 1 first, because RPC forgets the Dec 14 refund around 2026-12-21 22:00 UTC.
- [x] **Money going back, read into the books.** The indexer also reads the treasury contract's own `refund` and `payout` events (backfilling from the deploy ledger) into the books; each refund is linked to its invoice by the `invoice_id` in its topic. The console and pay page show "0.40 refunded" with its transaction instead of "+0.40 over". — done when invoice 4244 shows its 0.40 refund with a link to tx 499a713c…, read from RPC by the indexer (not typed in), and a re-run adds nothing — done 2026-12-15: migration 0002 on Neon; the treasury stream backfilled from ledger 6,252,600, read 3 events and recorded the refund; 4244 shows 0.40 refunded, nothing outstanding, tx 499a713c (E-009); 5 new tests on the real events
- [x] **Refund an excess from the console.** "Refund 0.40 XLM to GDV4…R4ZG" on an overpaid invoice: a confirm step that states the consequence and the remaining daily cap, then the server signs `refund(invoice_id, …)` with the operator key (`OPERATOR_SECRET`). Only an invoice's excess, only to the address that paid it. — done when a real overpayment is refunded from the deployed console, lands on-chain and shows in the books — done 2026-12-15: invoice 4246 overpaid by 0.50 (tx b0eeee67…) and refunded through the console's API (tx 2af61f4e…), booked from chain at once; a second request was refused, nothing left (E-010)
- [x] **The over-cap refusal, in the app.** A refund that would pass today's cap is refused by the contract (`RefundCapExceeded`) and the console says so in red: "Refused: over today's refund cap (0.60 XLM left today)". — done when the refusal is reproduced from the deployed console, with nothing moved (balance read before and after) — done 2026-12-15 on https://lodgement.vercel.app/console: invoice 4247's 0.70 refund refused as over today's cap (0.50 left); treasury balance 127000000 stroops before and after (E-011)
- [x] **Pay a supplier's invoice address.** The owner pays invoice 77 on a second treasury contract (its W address) with `scripts/pay-supplier.mjs` (owner key from the CLI key store, never the server); the books show the payout with its transaction. — done when the payout appears in the console's ledger, read from chain, and the event carries `to_muxed_id: 77` — done 2026-12-15: supplier treasury `CDMTWPFI…G5JROE` deployed; `scripts/pay-supplier.mjs` paid its invoice 77 1.00 XLM (tx 34c0e876…, transfer event `to_muxed_id: 77`, treasury `payout` event); the console's Money out lists it from chain (E-012)
- [x] **The test wallet** (D-004). On the pay page: "Issue a test invoice" creates a fresh one; "Pay with a test wallet" makes a keypair in the browser, funds it from Friendbot and sends the transfer; the counterfoil fills in. — done when, from a cold private browser on the deployed app, one click takes a fresh invoice to Lodged with its transaction link, with no wallet installed — done 2026-12-15 on https://lodgement.vercel.app from a cold private browser: invoice 4251, landing to Lodged in 23.1 s, Lodged 0.8 s after the payment confirmed, tx c70fd84a… (E-013). Local runs: 31.5 s, then 19.3 s after the status panel learned to check at once
- [x] **The memo refusal, in the app.** In the test wallet: "Try it with a memo" sends the same transfer with a memo; the network refuses it (`TxSorobanInvalid`) and the page shows the refusal and that nothing was applied. Verifies claim C-3 inside the window. — done when the refusal is reproduced on the deployed app and its rejected transaction hash is recorded — done 2026-12-15 on https://lodgement.vercel.app/pay/4250: "Refused by the network: txSorobanInvalid (-17)", rejected tx 5e02c120… NOT_FOUND on the ledger, invoice unchanged (E-014)
- [ ] **Every state from real payments.** A real part-payment and its top-up on the new treasury, so Part-paid → Lodged is shown from chain data. — done when one invoice has two credits that sum to its amount due, both linked
- [ ] **USDC or not, decided.** Check whether a test wallet can get testnet USDC (a trustline plus Circle's faucet, or a DEX path payment). — done when a USDC payment to a W address is verified on testnet and the test wallet can use it, or the decision to stay on XLM is recorded in DECISIONS with the reason
- [ ] **The designed landing around the counterfoil.** Carbon hero with the thesis and the live counterfoil, the address anatomy (C vs W), the memo-vs-address comparison with the refusal, the live books, and the limits. — done when it is deployed, every factual sentence on it has a verified row in docs/EVIDENCE.md, and the first-screen audit shows no FAIL lines at 375 and 1440

### M3 · UI pass
- [ ] Placeholder. Carried in: first paint of the counterfoil measured 2.75 s once on tablet (budget 2.5 s); three font families load first. Check `next/font` preload and weights.

### M4 · Proof surface
- [ ] Placeholder.

## Cut list
Things deliberately not being built. Each entry links the DECISIONS entry that cut it.
- (none yet)
