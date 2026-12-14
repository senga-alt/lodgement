# Evidence
Every public claim, and the proof behind it. Proofs are append-only. Claims are re-checked
against live state before anything is published.

## Claims
| # | Claim (verbatim) | Appears in | Proof | Status | Checked |
|---|---|---|---|---|---|
| C-1 | Every payment carries its invoice in the address itself: no memo to forget, and every credit in the books links to the transfer that proves it. | README h1, repo description, landing h1, form, video close | — | unverified | — |
| C-2 | Lodgement can refund for you, within a daily cap you set. It can never pay out, raise its own cap, or replace itself. | README, landing, video | E-004, E-005; contract tests `the_operator_cannot_pay_out`, `the_operator_cannot_raise_its_own_cap`, `refunds_add_up_within_a_day` | verified (testnet + tests) | 2026-12-14 |
| C-2a | ~~Lodgement can refund for you, but it can never empty your treasury.~~ | nowhere; do not use | break test: the operator can refund up to the cap every day, so over enough days it could refund everything | false | 2026-12-14 |
| C-3 | A memo on a contract payment is refused by the network (`TxSorobanInvalid`). | landing, video | — | unverified | — |
| C-4 | A refund over the daily cap is refused by the treasury contract. | landing, video | E-005 | verified: refused as `Error(Contract, #2)` (`RefundCapExceeded`) during simulation, so it was never submitted | 2026-12-14 |

## Proofs
| # | Date | Claim | Proof | Commit |
|---|---|---|---|---|
| E-001 | 2026-12-14 | The app is deployed to production and its first screen passes the audit (thesis in the server HTML, link-preview image, signature component visible, no sideways scroll) | https://lodgement.vercel.app · `node scripts/ui-audit.mjs https://lodgement.vercel.app --phrase "<thesis>"`: no FAIL lines, 3 WARN (placeholder accent colour, default typeface, phone headline length) · captures `docs/evidence/E-001-desktop.png`, `E-001-phone.png` | d42923c |
| E-002 | 2026-12-14 | Treasury deployed to testnet; a payment to invoice 4242's W address credits it and the transfer event carries `to_muxed_id: 4242` | contract [CCIHRRIABODBQLKSXCRD3GYPH5OZ5KMKEA7RVYQJ4AYXEHICGWT62SGG](https://stellar.expert/explorer/testnet/contract/CCIHRRIABODBQLKSXCRD3GYPH5OZ5KMKEA7RVYQJ4AYXEHICGWT62SGG) · tx [7acfca19…cd8409677](https://stellar.expert/explorer/testnet/tx/7acfca19009c952e22a8fbbd82fad24fd0bf84a4a8e93dfdf81ad50cd8409677), ledger 6,252,661 · `node scripts/pay-invoice.mjs` output `docs/evidence/E-002-pay-invoice-4242.json` | d852da3 |
| E-003 | 2026-12-14 | An overpayment: 3.40 XLM to invoice 4244 (`to_muxed_id: 4244`) | tx [a746ba69…80fa6207](https://stellar.expert/explorer/testnet/tx/a746ba69295b6ace20eeb3a24e6d1ace6cbfa2cd9fc1d7480da2571f80fa6207), ledger 6,252,668 · `docs/evidence/E-003-pay-invoice-4244.json` | d852da3 |
| E-004 | 2026-12-14 | The operator refunds the 0.40 excess for invoice 4244 within the 1 XLM daily cap; the treasury emits `Refund {invoice_id: 4244, amount: 4000000}` | tx [499a713c…b0d429f9](https://stellar.expert/explorer/testnet/tx/499a713c242f5ca33f4a44bd5c9a16851601a6fd9cc372b8311185d8b0d429f9) · CLI output `docs/evidence/E-004-refund-4244.txt` · `refunded_today` read back: 4000000 | d852da3 |
| E-005 | 2026-12-14 | A further 0.70 refund the same day (total 1.10 > cap 1.00) is refused: `HostError: Error(Contract, #2)` = `RefundCapExceeded` | `docs/evidence/E-005-refund-over-cap.txt`; treasury balance read back: 60000000 (3.00 + 3.40 − 0.40) | d852da3 |
| E-006 | 2026-12-14 | The indexer reads the treasury's payments from testnet into Neon: two credits, `to_muxed_id` 4242 and 4244, with their tx hashes; a second run adds nothing | local `POST /api/sync` → `{fromLedger: 6252600, toLedger: 6252989, read: 2, recorded: 2, gap: null}`; then `GET` with the cron secret → `recorded: 0`; Neon `credits` rows show tx 7acfca19…, a746ba69… | (this commit) |
| E-007 | 2026-12-15 | Creating an invoice lodges payments that arrived for its number before it existed | `POST /api/invoices {number: 4242, amount: 3.00}` → `state: lodged, received: 3.00`; `{number: 4244}` → `state: overpaid, received: 3.40, excess: 0.40`; a repeat of 4242 → 409; bad input → 400 with per-field errors. Console contrast audit at 1440 and 375: 0 AA and 0 AAA failures | (this commit) |
