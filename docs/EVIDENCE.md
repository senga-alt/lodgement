# Evidence
Every public claim, and the proof behind it. Proofs are append-only. Claims are re-checked
against live state before anything is published.

## Claims
| # | Claim (verbatim) | Appears in | Proof | Status | Checked |
|---|---|---|---|---|---|
| C-1 | Every payment carries its invoice in the address itself: no memo to forget, and every credit in the books links to the transfer that proves it. | README h1, repo description, landing h1, form, video close | — | unverified | — |
| C-2 | Lodgement can refund for you, but it can never empty your treasury. | README, landing, video | — | unverified | — |
| C-3 | A memo on a contract payment is refused by the network (`TxSorobanInvalid`). | landing, video | — | unverified | — |
| C-4 | A refund over the daily cap is refused by the treasury contract. | landing, video | — | unverified | — |

## Proofs
| # | Date | Claim | Proof | Commit |
|---|---|---|---|---|
| E-001 | 2026-12-14 | The app is deployed to production and its first screen passes the audit (thesis in the server HTML, link-preview image, signature component visible, no sideways scroll) | https://lodgement.vercel.app · `node scripts/ui-audit.mjs https://lodgement.vercel.app --phrase "<thesis>"`: no FAIL lines, 3 WARN (placeholder accent colour, default typeface, phone headline length) · captures `docs/evidence/E-001-desktop.png`, `E-001-phone.png` | d42923c |
