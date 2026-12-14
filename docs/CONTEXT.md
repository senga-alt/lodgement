# Context
Verified facts about everything this project depends on. Each entry says how it was
verified, so no session has to re-derive it or trust training data. Read before
touching an integration.

Facts marked "research, 2026-12-12/13" were checked on testnet before the build window opened, with throwaway contracts. They describe the platform; each one is re-verified with the project's own contracts during the build and recorded in docs/EVIDENCE.md.

## Platforms and environments
| Name | Kind | ID | Endpoint (env var) | Explorer | Verified |
|---|---|---|---|---|---|
| Stellar testnet | chain | passphrase `Test SDF Network ; September 2015`, protocol 30 | `STELLAR_RPC_URL` (https://soroban-testnet.stellar.org) | stellar.expert/explorer/testnet | RPC `getLatestLedger` → protocol 30 (research, 2026-12-12) |
| Vercel | hosting | — | — | — | CLI logged in (2026-12-14) |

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

## Behaviour (verified on testnet)
- A SAC `transfer` to `W…` credits the underlying `C…` contract. Event topics `[transfer, from, to (the C… address), asset]`; value `{amount, to_muxed_id}`. With no mux id the value is a bare `i128`. (research, 2026-12-12)
- RPC `getHealth` → `ledgerRetentionWindow: 120960`, about 7 days. (research, 2026-12-12)
- A contract can pay out to a `W…` address through `MuxedAddress`; the event carries `to_muxed_id`. (research, 2026-12-12)
- A memo on a Soroban transaction: the JS SDK throws "Soroban transactions cannot have a memo"; forced in via XDR, the network rejects it with `TxSorobanInvalid`. (research, 2026-12-12)
- A plain `Address` contract argument rejects `W…` (`HostError: Error(WasmVm, InvalidAction)`); SAC `balance(W…)` is refused (`Error(Value, UnexpectedType)`). (research, 2026-12-12)
- `getEvents` ranges above 10,000 ledgers fail with "request exceeded processing limit threshold"; query in windows. Topic filters must be base64 ScVal XDR. (research, 2026-12-12)
- Varial 5.54.0 (GitHub release build) sends XLM to `W…`, but still offers a Memo button for `W…` destinations; adding a memo makes the transaction invalid. (research, 2026-12-12)

## Traps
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
| `DATABASE_URL` | Postgres | the Vercel-connected database |
