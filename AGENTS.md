<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Lodgement: notes for developers and coding agents

Every payment carries its invoice in the address itself: no memo to forget, and every credit in the books links to the transfer that proves it.

Lodgement gives every invoice its own muxed contract address (`W…`, CAP-84, Stellar Protocol 30) on one treasury contract per business. A payment to that address carries the invoice id in the Stellar Asset Contract `transfer` event (`to_muxed_id`), so it is matched without a memo. The treasury contract gives Lodgement's server a narrow, revocable key that can refund within a daily cap and nothing else.

How to run it is in the README, under [How to run](README.md#how-to-run).

## Repo layout

```
src/                  Next.js app: landing, merchant console, hosted pay page, API routes, indexer
contracts/treasury    Soroban treasury contract (Rust)
db/migrations         Postgres schema
scripts/              payment and setup scripts anyone can re-run against testnet
docs/                 DECISIONS (why), EVIDENCE (proof and the claims it backs), CONTEXT (verified facts about dependencies)
```

Run everything from the root, one command per job: `npm run setup` (once, for a local run: your own testnet treasury and .env.local), `npm run dev`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`; contracts: `npm run contracts:test`, `npm run contracts:build`.

## Pinned versions
Looked up on 2026-12-14, never from memory. Re-check before any upgrade.

| | Pinned |
|---|---|
| Node | 26.x (newest LTS 26.15.0; local 26.14.0). `@stellar/stellar-sdk` needs ≥22.12 |
| Next.js | 16.5.1 · React 19.3.1 |
| TypeScript | 6.0.3. **7.x must not appear:** typescript-eslint 8.76.0 and eslint-config-next 16.5.1 accept only `>=4.8.4 <6.1.0` |
| ESLint | 10.17.0 · typescript-eslint 8.76.0 |
| `@stellar/stellar-sdk` | 17.5.0 (W strkeys: `StrKey.encodeMuxedContract`, `Address.fromString(W)`) |
| Stellar CLI | 30.0.1 |
| `soroban-sdk` (Rust) | 30.0.0. **`stellar contract init` still writes `"29"`; 29 has no muxed contract addresses and must not appear** |
| Rust | 1.100.1 |

```bash
npm view <pkg> version
npm view <tool> peerDependencies   # which versions a tool actually accepts
cargo search soroban-sdk --limit 1
```

## Rules

1. **No mocks, no fake data, no demo mode.** Every rendered value comes from a real source: the chain (Stellar testnet via RPC) or Postgres, which holds the indexer's persisted copy of every event. The chain is authoritative for money; Postgres is authoritative for invoices (number, amount due, status history).
2. **Verify every SDK and contract call before writing it.** TypeScript: the installed types (`node_modules/@stellar/stellar-sdk/**/*.d.ts`). Rust: the `soroban-sdk` 30.0.0 docs and source. RPC: the Stellar RPC reference.
3. **Every write persists, and the response returns the persisted row**, never an object built in memory.
4. **Tests cover failure paths**: refused memos, plain `Address` arguments that reject `W…`, over-cap refunds, unknown invoice ids, part- and over-payments, RPC gaps.
5. **Secrets live in env vars only**, with blank-valued keys in `.env.example`. The `.githooks/pre-commit` guard refuses commits that stage a secret.

## Domain rules

- Amounts are `bigint` stroops (7 decimals) end to end. Format only at the UI edge; never pass a float to the chain.
- A `transfer` event's value is a bare `i128` when there's no mux id and a map `{amount, to_muxed_id}` when there is one. Parse both.
- RPC keeps events for 7 days. The indexer persists every event it reads and can backfill; nothing depends on RPC history older than that.
- Invoice state comes from the sum of credits lodged against its id: Awaiting payment, Part-paid, Lodged, Lodged with an excess. Every credit is its own row with its own transaction link.
- Red means refused, nothing else. Waiting or needing a person is amber; lodged is carbon blue.

## Frontend conventions

- Build mobile-first at 375 px, and check 375 and 1440 before committing a UI change.
- Text meets WCAG 2.2 AAA contrast (7:1, or 4.5:1 for large text). Smallest text 12 px. No opacity on text.
- Monospace only for addresses, hashes and raw events.
- Every animation checks `prefers-reduced-motion`.
- Async calls wrap in `try/catch`; a failure must never strand a flow in an in-flight state.

## The gate

CI runs the same commands on every push.

| Part | Gate |
|---|---|
| App (npm) | `npm run lint` (zero warnings) · `npm run typecheck` · `npm test` · `npm run build` |
| Contracts (Rust) | `cargo fmt --check` · `cargo clippy --all-targets -- -D warnings` · `cargo test` · `stellar contract build` |

Why things are the way they are: [docs/DECISIONS.md](docs/DECISIONS.md). Facts about Stellar, the SDK and RPC that this code relies on, and the traps found: [docs/CONTEXT.md](docs/CONTEXT.md).
