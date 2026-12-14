# Lodgement

**Every payment carries its invoice in the address itself: no memo to forget, and every credit in the books links to the transfer that proves it.**

Lodgement gives each invoice its own muxed contract address (`W…`, CAP-84, Stellar Protocol 30) on one treasury contract per business. A payment to that address reports the invoice id with the transfer (`to_muxed_id`), so Lodgement books it against the invoice without a memo, and every credit links to the Stellar transaction behind it.

## Status

In development on Stellar testnet. Nothing here is a finished product yet; what works, what's deployed and what's next are tracked in [docs/STATE.md](docs/STATE.md), and every claim with its proof in [docs/EVIDENCE.md](docs/EVIDENCE.md).

## Run locally

Requires Node 22.12 or newer.

```bash
npm install
npm run dev
```

The gate: `npm run lint`, `npm run typecheck`, `npm run build`.
