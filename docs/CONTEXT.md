# Context
Verified facts about everything this project depends on. Each entry says how it was
verified, so no session has to re-derive it or trust training data. Read before
touching an integration.

Facts marked "research, 2026-12-12/13" were checked on testnet before the build window opened, with throwaway contracts. They describe the platform; each one is re-verified with the project's own contracts during the build and recorded in docs/EVIDENCE.md.

## Platforms and environments
| Name | Kind | ID | Endpoint (env var) | Explorer | Verified |
|---|---|---|---|---|---|
| Stellar testnet | chain | passphrase `Test SDF Network ; September 2015`, protocol 30 | `STELLAR_RPC_URL` (https://soroban-testnet.stellar.org) | stellar.expert/explorer/testnet | RPC `getLatestLedger` → protocol 30 (research, 2026-12-12) |
| Vercel | hosting | project `lodgement` (senga-alts-projects) | — | https://lodgement.vercel.app | deploys from GitHub pushes (2026-12-14) |
| Neon Postgres | database | resource `lodgement-db`, PostgreSQL 18.7, via the Vercel marketplace | `DATABASE_URL` (pooled), `DATABASE_URL_UNPOOLED` (migrations); set for Production, Preview, Development | Vercel → Storage | migration applied, `select count(*) from invoices` → 0 (2026-12-14) |

## SDKs and APIs
| Package / API | Pinned version | Calls we use | Verified in |
|---|---|---|---|
| `@stellar/stellar-sdk` | 17.5.0 | `StrKey.encodeMuxedContract(bytes40)`, `StrKey.isValidMuxedContract`, `Address.fromString(W).toScVal()`, `Contract.call('transfer', from, to, i128)`, `rpc.Server.prepareTransaction / sendTransaction / getTransaction / getEvents` | a JS-built SAC `transfer` to a `W…` address landed on testnet with `to_muxed_id` in the event (research, 2026-12-13) |
| `soroban-sdk` | 30.0.0 | `MuxedAddress` for payout destinations | crates.io (2026-12-14); behaviour in research 2026-12-12 |
| Stellar CLI | 30.0.1 | `contract build / deploy / invoke`, `keys` | local (2026-12-14) |
| Stellar RPC | — | `getEvents` with topic filter `['*','*',<treasury C… as base64 ScVal XDR>,'*']` on the asset's SAC | research, 2026-12-12 |

## Contracts we call
| Name | Address | Source of address | Interface | Verified how |
|---|---|---|---|---|
| Native XLM SAC (testnet) | `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` | `Asset.native().contractId(Networks.TESTNET)` | SEP-41 token + `transfer(from, to: MuxedAddress, amount)` | events read on testnet (research, 2026-12-13) |
| Circle USDC SAC (testnet) | `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA` | Circle docs, "USDC contract addresses" | SEP-41 | Horizon: issuer `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5` (research, 2026-12-12) |

## This project's deployments (testnet)
| Name | Address | Deployed | Roles |
|---|---|---|---|
| Treasury | `CCIHRRIABODBQLKSXCRD3GYPH5OZ5KMKEA7RVYQJ4AYXEHICGWT62SGG` | 2026-12-14, ledger ~6,252,600, wasm hash `417572d529c595ed302cd8e9dc7e0925218baaba7d889aa8e63c57ae40668312` | owner `GDG7GLNQLEJ7WVKNTPEOTRGQUKRXWDUEFLFQD4QNJMLM5JMT6U25DJCK`, operator `GDJOX4VAFL57ZZWB3O6ZSPLCMGID2TVPHSFLJ7QENLS4DIYM5I7CJMEX`, XLM refund cap 10,000,000 stroops/day |

| Supplier treasury (for payouts) | `CDMTWPFIX3RYEX7UPYBUN5CHWFAQZWVO2KYCGPAVCGNZY4NVSQG5JROE` | 2026-12-15, same wasm | owner `GD34X52DR5ALSRRG2RD6VE5IUL7QFSGYA2T3TBS6LWN4HMKXZPIRAX4P` |

Test payer: `GDV4RCCHLOIYQ5R2TMMNOV4ITUKBTSGDRCH2CZ2EN6KQHJPYPL2OR4ZG`. Keys live in the Stellar CLI's local key store (`lodgement-owner`, `lodgement-operator`, `lodgement-payer`), never in the repo.

## Behaviour (verified on testnet)
- A SAC `transfer` to `W…` credits the underlying `C…` contract. Event topics `[transfer, from, to (the C… address), asset]`; value `{amount, to_muxed_id}`. With no mux id the value is a bare `i128`. (research, 2026-12-12)
- RPC `getHealth` → `ledgerRetentionWindow: 120960`, about 7 days. (research, 2026-12-12)
- A contract can pay out to a `W…` address through `MuxedAddress`; the event carries `to_muxed_id`. (research, 2026-12-12)
- A memo on a Soroban transaction: the JS SDK throws "Soroban transactions cannot have a memo"; forced in via XDR, the network rejects it with `TxSorobanInvalid`. (research, 2026-12-12)
- A plain `Address` contract argument rejects `W…` (`HostError: Error(WasmVm, InvalidAction)`); SAC `balance(W…)` is refused (`Error(Value, UnexpectedType)`). (research, 2026-12-12)
- `getEvents` ranges above 10,000 ledgers fail with "request exceeded processing limit threshold"; query in windows. Topic filters must be base64 ScVal XDR. (research, 2026-12-12)
- Varial 5.54.0 (GitHub release build) sends XLM to `W…`, but still offers a Memo button for `W…` destinations; adding a memo makes the transaction invalid. (research, 2026-12-12)

## Traps
- With Cache Components, a dynamic page streams its prerendered shell first, so its status is fixed at 200 before `notFound()` runs: a soft 404 in production builds (the dev server still answers 404, which hid it). `export const instant = false` doesn't change that. Unknown invoices get a real 404 from `src/proxy.ts`, which checks before streaming. A `NextResponse.rewrite(…, { status: 404 })` still answered 200; the proxy returns the not-found page's HTML in its own 404 `Response`. Always check status codes against a production build (`next build && next start`).
- Testnet USDC for a test wallet: add the trustline and `pathPaymentStrictReceive` XLM → USDC (Circle issuer `GBBD47IF…LLFLA5`) in one classic transaction via Horizon (which answers this origin's cross-origin requests); then pay through the USDC SAC `CBIELTK6…MXQDAMA`. Rebuild the Soroban transaction from a fresh `getAccount` afterwards: the classic transaction used a sequence number.
- The testnet XLM/USDC pool held about 51.5M XLM and 121.4M USDC on 2026-12-15 (Horizon `liquidity_pools`). Its owner is unknown to us; the XLM fallback covers it running dry.
- A server-rendered pay page can predate the indexer (a payment lands, the page renders, the sync hasn't run yet). Never act on the first render's numbers: the test wallet re-reads what is due at the moment it pays (`remainingNow`). Invoice 4254 was overpaid this way before the fix.
- To send a memo on a contract call (to show the refusal), the SDK won't build it; set it in the envelope's wire form: `w = tx.toEnvelope().toXdrObject(); w.v1.tx.memo = { type: 1, text: new xdr.XdrString(m) }; new Transaction(xdr.TransactionEnvelope.fromXdrObject(w), passphrase)`, then sign and send. The network answers ERROR with result code -17 (`txSorobanInvalid`).
- Friendbot and the testnet RPC both answer browsers from any origin (`access-control-allow-origin: *`, checked 2026-12-15), so the test wallet runs entirely client-side.
- A contract refusal shows up in simulation as `HostError: Error(Contract, #N)` (our `RefundCapExceeded` is #2); nothing is submitted. Read the cap with simulated view calls `refund_cap(asset)` and `refunded_today(asset)`: the contract's "today" is the ledger's UTC day.
- The treasury's own events (verified on testnet): `refund` topics `[refund, invoice_id u64, asset]` with data `{amount, to}`; `payout` topics `[payout, asset]` with data `{amount, to}`; it also emits `operator_set {operator}` and `refund_cap_set [asset] {cap}`. `to` decodes as a string address (G, M, C or W).
- `POST /api/sync` returns the credits stream's result with `recorded` = credits + treasury events; the treasury stream's own result is under `treasuryEvents`.
- `getEvents` `endLedger` is **exclusive**: [6252661, 6252661) returns nothing, [6252661, 6252662) returns the payment in 6252661. Paging continues with `cursor` (and then may run past the window; drop events at or after `endLedger`). (checked 2026-12-14)
- `getHealth` returns `latestLedger` and `oldestLedger` (retention) in one call.
- Vercel Hobby crons run **at most once a day**, with ±59 min precision (docs, last updated 2026-07-15). The indexer runs on demand (`POST /api/sync`); the daily cron is a backstop inside RPC's 7-day retention.
- stellar-sdk 17.5: use `xdr.ScVal.fromXdr(s, "base64")` and `v.toXdr("base64")`; `fromXDR`/`toXDR` are deprecated. `ScVal` is a union on `.type` (`"scvSymbol"`, `"scvMap"`, `"scvI128"`…) with a `.value` getter; `.switch()`/`.sym()` are gone.
- Tests run on PGlite 0.6.3, which is PostgreSQL **19.0**; Neon runs **18.7**. Don't use anything newer than 18 in SQL: it would pass tests and fail in production. Migrations are applied to Neon with `npm run db:migrate`.
- Neon's HTTP driver (`neon()`) runs one statement per call; multi-statement migration files go through its WebSocket `Pool` (Node 26 has a global WebSocket).
- soroban-sdk 30 refuses a plain `cargo build --target wasm32v1-none` ("soroban-sdk requires stellar-cli v30.0.0+ to build a contract"); build through `stellar contract build`. CI installs the CLI 30.0.1 release binary. (CI run 49407503740)
- In tests, `env.events().all()` and `env.auths()` only hold the most recent contract call: read them before any other call, balance reads included.
- A contract error surfaces through a client's `try_` call as the host `soroban_sdk::Error`; compare with `Error::X.into()`.
- The CLI accepts a plain `G…` for a `MuxedAddress` argument (`--to G…`). (E-004)
- `ScVal.toXDR("base64")` is deprecated in stellar-sdk 17.5; use `Buffer.from(v.toXDR()).toString("base64")` (identical output, checked).
- `stellar contract init` writes `soroban-sdk = "29"`; bump to `30.0.0` by hand, or `MuxedAddress` for contracts is missing.
- SDK 17 rewrote the XDR classes (`env.v1()` and `.switch()` are gone); older envelope-editing snippets fail.
- `packMuxedContract` is not exported at the top level of the JS SDK. Build the 40 bytes yourself: 32-byte contract id followed by the id as a u64 big-endian.
- RPC keeps 7 days of events: persist everything the indexer reads.
- Testnet: no resets scheduled for 2026; resets are announced at least two weeks ahead (developers.stellar.org/docs/networks, read 2026-12-12). Keep a reseed script.

## Environment
| Var | Purpose | Where to get it |
|---|---|---|
| `STELLAR_RPC_URL` | Stellar RPC endpoint | https://soroban-testnet.stellar.org |
| `STELLAR_NETWORK_PASSPHRASE` | network passphrase | `Networks.TESTNET` |
| `TREASURY_CONTRACT_ID` | the deployed treasury `C…` | output of `stellar contract deploy` |
| `OPERATOR_SECRET` | the operator key (refunds within the cap) | `stellar keys generate`; never commit |
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | Postgres (pooled for the app, direct for migrations) | the Vercel-connected Neon database |
| `TREASURY_START_LEDGER` | where the indexer starts when it has no cursor (just before the treasury's deploy) | 6252600 for the current treasury |
| `OPERATOR_SECRET` | the treasury's operator key: signs refunds only, within the daily cap (D-003); set on Vercel as sensitive | `stellar keys secret lodgement-operator`; never commit |
| `CRON_SECRET` | authorises the daily cron's `GET /api/sync` | generated; never commit |
