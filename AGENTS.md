<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Lodgement — build rules and pinned context

Every payment carries its invoice in the address itself: no memo to forget, and every credit in the books links to the transfer that proves it.

**Read `docs/STATE.md` first.** It is the current truth: what works, what's deployed, what's next.

Lodgement gives every invoice its own muxed contract address (`W…`, CAP-84, Stellar Protocol 30) on one treasury contract per business. A payment to that address carries the invoice id in the Stellar Asset Contract `transfer` event (`to_muxed_id`), so it is matched without a memo. The treasury contract gives Lodgement's server a narrow, revocable key that can refund within a daily cap and nothing else.

## Repo layout

```
src/                  Next.js app: landing, merchant console, hosted pay page, API routes, indexer
contracts/treasury    Soroban treasury contract (Rust)
scripts/              one-off checks and measurements a judge can re-run
docs/                 STATE, PLAN, DECISIONS, EVIDENCE, CONTEXT (see the protocol below)
internal/             research and strategy (gitignored, never commit)
```

Run everything from the root, one command per job: `npm run dev`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`; contracts: `npm run contracts:test`, `npm run contracts:build`.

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
2. **Verify every SDK and contract call before writing it.** TypeScript: the installed types (`node_modules/@stellar/stellar-sdk/**/*.d.ts`). Rust: the `soroban-sdk` 30.0.0 docs and source. RPC: the Stellar RPC reference. If a call cannot be verified, stop and say so.
3. **Phase-gated.** Build the current milestone only, then stop for confirmation. Milestones and exit criteria are in `docs/PLAN.md`; the current one is in `docs/STATE.md`.
4. **Every write persists, and the response returns the persisted row**, never an object built in memory.
5. **Tests cover failure paths**: refused memos, plain `Address` arguments that reject `W…`, over-cap refunds, unknown invoice ids, part- and over-payments, RPC gaps.
6. **Nothing private is ever committed.** The repo will be public, so files, commit messages and branch names are written for the public from the first commit. Secrets live in env vars only, with blank-valued keys in `.env.example`. The `.githooks/pre-commit` guard blocks private paths and secrets; never bypass it with `--no-verify` without the owner's say-so, and never rewrite pushed history.
7. **Never cut scope silently.** Cuts are the owner's decision. Present the tradeoff on technical merits and record an accepted cut in `docs/DECISIONS.md`.
8. **Complete, not just working.** No dead ends: every button does something real, or isn't there. No `TODO` stubs, placeholder text or "coming soon" on any route a judge can reach. Every input validated, every failure with a message and a way out. The core claim has tests that fail if it stops being true, and a clean clone runs from the README alone.
9. **Verify, never assume.** Check facts, APIs, data shapes and versions at their source before using them; render and measure UI before calling it done. Anything not yet checked is marked `unknown` and not built on.

## Domain rules

- Amounts are `bigint` stroops (7 decimals) end to end. Format only at the UI edge; never pass a float to the chain.
- A `transfer` event's value is a bare `i128` when there's no mux id and a map `{amount, to_muxed_id}` when there is one. Parse both.
- RPC keeps events for 7 days. The indexer persists every event it reads and can backfill; nothing depends on RPC history older than that.
- Invoice state comes from the sum of credits lodged against its id: Awaiting payment, Part-paid, Lodged, Lodged with an excess. Every credit is its own row with its own transaction link.
- Red means refused, nothing else. Waiting or needing a person is amber; lodged is carbon blue.

## Frontend conventions

- `docs/DESIGN-RULES.md` is the authority for every interface, above any skill or tool. Build mobile-first at 375 px, and screenshot 375 and 1440 before committing a UI change.
- Text meets WCAG 2.2 AAA contrast (7:1, or 4.5:1 for large text). Smallest text 12 px. No opacity on text.
- Monospace only for addresses, hashes and raw events.
- Every animation checks `prefers-reduced-motion`.
- Async calls wrap in `try/catch` with a shared error component; a failure must never strand a flow in an in-flight state.

## Verification before any gate

All green before any milestone closes; CI runs the same commands on every push.

| Part | Gate |
|---|---|
| App (npm) | `npm run lint` (zero warnings) · `npm run typecheck` · `npm test` · `npm run build` |
| Contracts (Rust) | `cargo fmt --check` · `cargo clippy --all-targets -- -D warnings` · `cargo test` · `stellar contract build` |

## Where things live
| Concern | File |
|---|---|
| Current truth: what works, what's deployed, what's next | docs/STATE.md (read it first) |
| Time left and current phase | the clock line printed at session start (a local hook, not committed) |
| Milestones, the build window and its checkpoints, work items | docs/PLAN.md |
| Why we chose what we chose | docs/DECISIONS.md (append-only) |
| Proof that things work, and every public claim it backs | docs/EVIDENCE.md (raw captures in docs/evidence/) |
| Verified facts about dependencies, and traps | docs/CONTEXT.md. Read it before touching any integration. |
| Research and strategy | internal/ (gitignored) |

## Operating protocol
- **Start:** read docs/STATE.md and the clock line, then the open work items for the current milestone and the last 3 entries of docs/DECISIONS.md. Say the next action back before starting.
- **Work:** one item at a time, as a small commit to `main` that passes the gate, with the evidence in the message.
- **Parallel agents** only on independent items with their own acceptance criteria, each in its own git worktree, each merged only when its gate is green. Never two agents on the demo path at once.
- **Before publishing** a post, README change, submission or video: every factual sentence in it has a `verified` row in the claims table in docs/EVIDENCE.md, re-checked against live state today.
- **Finish:** append EVIDENCE and DECISIONS, update CONTEXT and the claims table, tick work items with evidence, rewrite docs/STATE.md, commit.
- **Truth rule:** never write a claim into STATE, README, an issue or a commit that wasn't verified this session. Write "unverified" instead.
- **Decisions:** never relitigate an accepted decision without new evidence; supersede it with a new entry.
