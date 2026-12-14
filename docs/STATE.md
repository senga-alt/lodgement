# State
_Last verified: 2026-12-14 22:10 UTC at (first commit)_

**Thesis:** Every payment carries its invoice in the address itself: no memo to forget, and every credit in the books links to the transfer that proves it.
**Milestone:** M0 · Rigged (checkpoint 2026-12-16 09:36 UTC) · **Deadline:** 2026-12-29 20:00 UTC (time left: the clock line)
**Next action:** merge the Next.js starter at the root and get lint, typecheck and build green (M0 item 2)
**Blocked on:** npm installs fail intermittently with `ERR_SSL_BAD_DECRYPT` on the builder's network; installs run with the VPN on.

## Works (verified this session)
| Capability | Verified by | Evidence |
|---|---|---|
| Public-repo guard | staged `internal/THESIS.md` with `git add -f`; the commit was refused | — |

## Deployed
| What | Network or environment | Address / URL | Last checked |
|---|---|---|---|
| nothing yet | | | |

## Broken or unverified
- No app code, no contract, no deployment yet.

## Claims not yet verified
- C-1 to C-4 (docs/EVIDENCE.md): each needs in-window proof from the project's own contracts.

## Open questions
- Postgres provider for Vercel — decide at M1 (owner).
- How a test wallet gets testnet USDC (Friendbot gives XLM only) — check before choosing USDC as the demo asset.
- Owner signing: ordinary key (default) or passkey smart account — owner's call if time allows.
