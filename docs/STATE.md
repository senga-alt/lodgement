# State
_Last verified: 2026-12-15 21:55 UTC_

**Thesis:** Every payment carries its invoice in the address itself: no memo to forget, and every credit in the books links to the transfer that proves it.
**Milestone:** M2 · Core claim: done 2026-12-15 (checkpoint was 2026-12-24). Next: M3 · UI pass (checkpoint 2026-12-26 02:26 UTC) · **Deadline:** 2026-12-29 20:00 UTC
**Next action:** re-shoot the film after 00:00 UTC 2026-12-17, when the USDC refund cap resets (take script fixed; E-028, E-029), then a new YouTube link into the README and the entry. Submitted 2026-12-15 (D-018). Until the deadline, only fixes that keep the demo path working; every push to `main` is what judges will see. Owner checks: phone on mobile data, VoiceOver pass, a first-time user. After 00:00 UTC refund the rest of 4247 (4254 done, E-029)
**Blocked on:** nothing. Deploys go through the GitHub integration (push to `main`); the Vercel CLI's uploads time out on the builder's network.

## Works (verified this session)
| Capability | Verified by | Evidence |
|---|---|---|
| Public-repo guard | staged private files with `git add -f`; commits refused | — |
| App gate | lint (0 warnings), typecheck, build, locally and in CI | — |
| First screen in production | `ui-audit.mjs` on https://lodgement.vercel.app: no FAIL lines | E-001 |
| Treasury contract | fmt, clippy (0 warnings), 12/12 tests, `stellar contract build`, locally and in CI | — |
| W payment to the treasury | `scripts/pay-invoice.mjs` → event `{amount, to_muxed_id: 4242}` | E-002 |
| Indexer | `POST /api/sync` recorded 2 real payments into Neon; rerun added nothing; 16 tests | E-006 |
| Console | `/console` lists invoices with derived state, creates invoices, checks for payments on open; AAA contrast, 375 and 1440 | E-007 |
| Pay page, end to end | a real payment to 4245 turned the deployed pay page to Lodged in 5.3 s (n = 1) | E-008 |
| Counterfoil on the landing | server-rendered from the books; production first-screen audit: no FAIL, visible in 1.3–2.2 s | D-011 |
| Refund from the console | 4246 excess refunded and booked (E-010); over-cap refusal on the deployed console, balance unchanged (E-011) | E-010, E-011 |
| Test wallet | production, cold browser: landing to Lodged in 23.1 s, no wallet installed | E-013 |
| Memo refused, in the app | production pay page: txSorobanInvalid (-17), never on the ledger | E-014 |
| Part-paid to Lodged | production, invoice 4256: 1.20 then a 0.80 top-up, both credits linked | E-015 |
| Refunds in instalments | 4254: 0.50 of 1.20 refunded to the last payer within the cap; the rest waits for the reset | E-016 |
| USDC | invoice 4257 lodged in USDC; production cold browser: USDC test invoice to Lodged in 27.8 s | E-017 |
| Accessibility | axe: 0 violations on 8 routes and states at both widths; all core flows by keyboard | E-018 |
| README proof surface | every check and the local deploy steps run as written; clean clone: 44 + 13 tests, no keys | E-022 |
| Demo film | 2:58, 1920x1080, 5,332 frames, −15.9 LUFS; every beat from the production take | E-024, E-025 |
| Product pass (D-019) | pay page as one checkout sheet, stamp clear of the address, console state filters and row links; axe 0 in 14 runs; CI green on a72d688; live on production | E-027 |
| Capped refund and its refusal | operator refunded 0.40 for invoice 4244; 0.70 more refused with `RefundCapExceeded` | E-004, E-005 |

## Deployed
| What | Network or environment | Address / URL | Last checked |
|---|---|---|---|
| Repository | GitHub, public since 2026-12-15 (D-017) | https://github.com/senga-alt/lodgement | 2026-12-15 |
| Next.js app | Vercel production | https://lodgement.vercel.app | 2026-12-14 22:25 UTC |
| Neon Postgres `lodgement-db` | Vercel marketplace, all environments | `DATABASE_URL` | 2026-12-14, schema 0001 applied |
| Treasury | Stellar testnet | `CCIHRRIABODBQLKSXCRD3GYPH5OZ5KMKEA7RVYQJ4AYXEHICGWT62SGG` (balance 6.00 XLM) | 2026-12-14 22:30 UTC |

## Broken or unverified
- The landing is designed end to end (D-012); production audit: no FAIL lines, tap targets pass, counterfoil visible in 1.5–2.0 s.
- The test wallet pays XLM and USDC invoices; USDC depends on testnet exchange liquidity, with an XLM fallback (D-014).
- Refunds and payouts are read into the books (E-009, E-012).

## Claims not yet verified
- None open; all public claims (C-1 to C-20) are verified. Re-check them the day the repo goes public.

## Open questions
- Invoice 4252 was paid by the owner testing the live site (2026-12-15 00:41 UTC); it is team usage, not outside usage.
- How a test wallet gets testnet USDC (Friendbot gives XLM only).
- Owner signing: ordinary key (default) or passkey smart account (owner's call, if time allows).
