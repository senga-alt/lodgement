# State
_Last verified: 2026-12-14 22:25 UTC at d42923c_

**Thesis:** Every payment carries its invoice in the address itself: no memo to forget, and every credit in the books links to the transfer that proves it.
**Milestone:** M0 · Rigged (checkpoint 2026-12-16 09:36 UTC) · **Deadline:** 2026-12-29 20:00 UTC (time left: the clock line)
**Next action:** the treasury contract crate on soroban-sdk 30.0.0 with owner and operator roles (M0 item 5)
**Blocked on:** nothing. Note: the Vercel CLI's uploads time out on the builder's network; deploys go through the GitHub integration (push to `main`).

## Works (verified this session)
| Capability | Verified by | Evidence |
|---|---|---|
| Public-repo guard | staged `internal/THESIS.md` with `git add -f`; the commit was refused | — |
| Gate | lint (0 warnings), typecheck, build green locally and in CI run 49402941455 | — |
| First screen in production | `ui-audit.mjs` on https://lodgement.vercel.app: no FAIL lines | E-001 |

## Deployed
| What | Network or environment | Address / URL | Last checked |
|---|---|---|---|
| Next.js app | Vercel production | https://lodgement.vercel.app | 2026-12-14 22:25 UTC |

## Broken or unverified
- No contract yet. The landing is the starter's floor, not the designed page (placeholder accent colour, default typeface).

## Claims not yet verified
- C-1 to C-4 (docs/EVIDENCE.md): each needs in-window proof from the project's own contracts.

## Open questions
- Postgres provider for Vercel — decide at M1 (owner).
- How a test wallet gets testnet USDC (Friendbot gives XLM only) — check before choosing USDC as the demo asset.
- Owner signing: ordinary key (default) or passkey smart account — owner's call if time allows.
