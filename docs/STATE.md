# State
_Last verified: 2026-12-14 22:35 UTC at d852da3 (+ docs)_

**Thesis:** Every payment carries its invoice in the address itself: no memo to forget, and every credit in the books links to the transfer that proves it.
**Milestone:** M0 · Rigged: all items done; closes when the CI contract job is green. Next: M1 · Walking skeleton (checkpoint 2026-12-20 21:04 UTC) · **Deadline:** 2026-12-29 20:00 UTC
**Next action:** itemise M1 in docs/PLAN.md, starting with the Postgres choice and the invoice table (owner decides the provider)
**Blocked on:** nothing. Deploys go through the GitHub integration (push to `main`); the Vercel CLI's uploads time out on the builder's network.

## Works (verified this session)
| Capability | Verified by | Evidence |
|---|---|---|
| Public-repo guard | staged private files with `git add -f`; commits refused | — |
| App gate | lint (0 warnings), typecheck, build, locally and in CI | — |
| First screen in production | `ui-audit.mjs` on https://lodgement.vercel.app: no FAIL lines | E-001 |
| Treasury contract | fmt, clippy (0 warnings), 12/12 tests, `stellar contract build` locally | — |
| W payment to the treasury | `scripts/pay-invoice.mjs` → event `{amount, to_muxed_id: 4242}` | E-002 |
| Capped refund and its refusal | operator refunded 0.40 for invoice 4244; 0.70 more refused with `RefundCapExceeded` | E-004, E-005 |

## Deployed
| What | Network or environment | Address / URL | Last checked |
|---|---|---|---|
| Next.js app | Vercel production | https://lodgement.vercel.app | 2026-12-14 22:25 UTC |
| Treasury | Stellar testnet | `CCIHRRIABODBQLKSXCRD3GYPH5OZ5KMKEA7RVYQJ4AYXEHICGWT62SGG` (balance 6.00 XLM) | 2026-12-14 22:30 UTC |

## Broken or unverified
- CI contract job: failed on the plain `cargo build` (soroban-sdk 30 needs the Stellar CLI); fixed to use `stellar contract build`, re-run pending.
- The landing is the starter's floor, not the designed page.
- No database, indexer, console or pay page yet.

## Claims not yet verified
- C-1 (thesis): needs the indexer booking a payment against its invoice, with the transaction link.
- C-3 (memo refused): needs in-window reproduction.

## Open questions
- Postgres provider for Vercel (owner).
- How a test wallet gets testnet USDC (Friendbot gives XLM only).
- Owner signing: ordinary key (default) or passkey smart account (owner's call, if time allows).
