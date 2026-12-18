# Lodgement

[![ci](https://github.com/senga-alt/lodgement/actions/workflows/ci.yml/badge.svg)](https://github.com/senga-alt/lodgement/actions/workflows/ci.yml)

## Every payment carries its invoice in the address itself: no memo to forget, and every credit in the books links to the transfer that proves it.

[![The Lodgement landing page: the thesis beside the counterfoil of the latest settled invoice, stamped LODGED, with its W address, payer, ledger and a link to the transaction](docs/cover.png)](https://lodgement.vercel.app)

A business on Stellar that takes payments at one address has to work out which invoice each payment is for. Until now the answer was a memo, and payers forget memos. Stellar's own SEP-29 says so: "Users frequently forget to fill in a memo in their deposit transactions", and the money then waits for someone to match it by hand. Lodgement gives every invoice its own muxed contract address (`W…`, CAP-84, live since Protocol 30) on one treasury contract per business. A payment to that address reports the invoice number with the transfer itself (`to_muxed_id` in the Stellar Asset Contract's `transfer` event), so Lodgement books it against the right invoice with no memo and no guess. On a contract payment a memo isn't even possible: the network refuses the transaction.

**Film (2:58):** [youtu.be/Lv73lro1GaE](https://youtu.be/Lv73lro1GaE) · **Live app:** [lodgement.vercel.app](https://lodgement.vercel.app) · **Console:** [/console](https://lodgement.vercel.app/console) · **Treasury on testnet:** [`CCIHRRIA…WT62SGG`](https://stellar.expert/explorer/testnet/contract/CCIHRRIABODBQLKSXCRD3GYPH5OZ5KMKEA7RVYQJ4AYXEHICGWT62SGG) · **Proofs:** [docs/EVIDENCE.md](docs/EVIDENCE.md) · [How to run](#how-to-run)

**Judges, start here.** Watch the [2:58 film](https://youtu.be/Lv73lro1GaE), then try it: on the [landing page](https://lodgement.vercel.app), press **Pay a test invoice**. It issues a real invoice, and its pay page makes a testnet wallet in your browser, funds it from Friendbot and pays the invoice's W address. About half a minute later the counterfoil is stamped Lodged, with a link to the transaction. No wallet, no account, no sign-up. Then open the [console](https://lodgement.vercel.app/console) to see the books, and run the [read-only checks](#verify-without-trusting-this-readme) below.

## Who it's for

Any business that takes payments on Stellar and has to book each one against an invoice: a freelancer or agency billing clients in XLM or USDC, a shop taking stablecoins, a platform crediting customer deposits. Today they hand every payer the same address and ask for a memo. When the memo is missing or wrong, the money arrives with no name on it and someone has to match it by hand. Stellar's SEP-29 names the problem ("Users frequently forget to fill in a memo in their deposit transactions"), and so many people asked a block explorer for help that it put this in its issue template: "WE CAN'T HELP WITH FUNDS NOT RECEIVED, DELAYED OR WRONG MEMOS" ([stellarexplorer](https://github.com/chatch/stellarexplorer)).

With Lodgement the business issues an invoice and sends its address. The payment books itself, refunds of an overpayment go back to whoever paid, and every line in the books links to its transaction. The payer needs nothing new: any wallet that sends to W addresses works, and the pay page makes a testnet wallet for anyone without one.

## What's new on Stellar

Stellar has had numbered addresses since 2020: an M address is an ordinary account's address plus a 64-bit number (Protocol 13, CAP-27). Protocol 30, live on mainnet since 23 November 2026, added W addresses: a *contract's* address plus a number (CAP-84). Lodgement is built on that difference.

- **A contract can hold the money and still name each invoice.** Every invoice address pays into one treasury contract, so there is one balance and nothing to sweep, and the payment's `transfer` event reports the invoice number as `to_muxed_id`.
- **A contract can limit the key that runs it.** The treasury gives Lodgement's server a key that can refund, within a daily cap the owner sets, and nothing else: it can never pay out, raise its own cap, or replace itself. An ordinary account can't give a key a daily refund cap: a key that can sign its payments can send anything.
- **The memo is gone, not just optional.** A payment to a contract can't carry a memo: the network refuses it (`txSorobanInvalid`). So on a contract treasury, the invoice has to travel in the address, and Lodgement is what books it.

## Use it from your own system

The app's API is what the console and pay page use. Against the live demo (or `http://localhost:3000` after `npm run setup`):

```bash
# 1. Issue an invoice: it gets its own W address at once, worked out offline
curl -s -X POST https://lodgement.vercel.app/api/invoices \
  -H 'content-type: application/json' -d '{"amount":"1.00","asset":"XLM","description":"Consulting, March"}'
# → {"invoice":{"number":"4281","state":"awaiting","address":"WCIHRRIA…AAAAAAAAAAQXH2WK", …}}

# 2. The customer pays that address from any wallet that sends to W addresses, or the CLI:
stellar contract invoke --id CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC --network testnet \
  --source-account <payer> -- transfer --from <payer> --to <W address> --amount 10000000

# 3. Read the payments in, then the invoice
curl -s -X POST https://lodgement.vercel.app/api/sync
curl -s https://lodgement.vercel.app/api/invoices/4281
# → {"invoice":{"state":"lodged","received":"1.00", …},"credits":[{"amount":"1.00 XLM","tx":"035aa6d8…", …}]}
```

That run is real: invoice 4281, paid from the CLI in transaction [035aa6d8…3b70ad44](https://stellar.expert/explorer/testnet/tx/035aa6d86098a587562dab0d4515f92770957c59d9e1c0e3fb4f196b3b70ad44), whose event carries `to_muxed_id: 4281`. The other routes: `GET /api/invoices` (all of them), `POST /api/invoices/<n>/refund` (send an invoice's excess back to whoever paid it, within the cap) and `GET /api/refund-cap?asset=XLM`. The demo has no sign-in, so these routes are open; a business would put them behind its own.

## The film

Every frame is the live app, Stellar Expert or a terminal, recorded on testnet on 2026-12-17, except the supplier payout, which is the real one from 2026-12-15 (E-030). Waits for the ledger are cut and labelled where they are. The narration is a synthetic voice (ElevenLabs).

- [0:38](https://youtu.be/Lv73lro1GaE?t=38) One invoice, made in the console, and how its address is built
- [1:00](https://youtu.be/Lv73lro1GaE?t=60) Paid with no wallet, and lodged, with the event on Stellar Expert
- [1:22](https://youtu.be/Lv73lro1GaE?t=82) A memo, refused by the network
- [1:37](https://youtu.be/Lv73lro1GaE?t=97) An overpayment sent back, then a refund over the cap refused by the contract
- [2:08](https://youtu.be/Lv73lro1GaE?t=128) A supplier's invoice 77, paid by its address

## Proof: nothing here is a mockup

Everything below is live on Stellar testnet. Every value in the app comes from the chain, or from Postgres, which holds the invoices and the indexer's copy of every event it reads. Nothing in the app is mocked or seeded.

| What | Where | Durable capture |
|---|---|---|
| The app | [lodgement.vercel.app](https://lodgement.vercel.app) | [landing](docs/cover.png), [a lodged invoice](docs/pay-lodged.png) |
| Treasury contract | [`CCIHRRIABODBQLKSXCRD3GYPH5OZ5KMKEA7RVYQJ4AYXEHICGWT62SGG`](https://stellar.expert/explorer/testnet/contract/CCIHRRIABODBQLKSXCRD3GYPH5OZ5KMKEA7RVYQJ4AYXEHICGWT62SGG) | wasm hash `417572d5…40668312` |
| A supplier's treasury (payee of a payout) | [`CDMTWPFIX3RYEX7UPYBUN5CHWFAQZWVO2KYCGPAVCGNZY4NVSQG5JROE`](https://stellar.expert/explorer/testnet/contract/CDMTWPFIX3RYEX7UPYBUN5CHWFAQZWVO2KYCGPAVCGNZY4NVSQG5JROE) | same wasm |
| CI: lint, typecheck, 49 app tests, build, secrets scan; contract fmt, clippy, 13 tests, build | [Actions](https://github.com/senga-alt/lodgement/actions/workflows/ci.yml) | — |

The moments that prove the claim, each a real testnet transaction:

| Moment | Transaction | Capture |
|---|---|---|
| A payment to invoice 4242's W address arrives as `{amount, to_muxed_id: 4242}` | [`7acfca19…cd8409677`](https://stellar.expert/explorer/testnet/tx/7acfca19009c952e22a8fbbd82fad24fd0bf84a4a8e93dfdf81ad50cd8409677) | [raw output](docs/evidence/E-002-pay-invoice-4242.json) |
| The deployed pay page turns to Lodged after a payment to invoice 4245 | [`1cf5caa4…a70cd4d2`](https://stellar.expert/explorer/testnet/tx/1cf5caa4e6f6bc052a5aa6ef246718ffc72f98fa2cab3274a148c53da70cd4d2) | [before](docs/evidence/E-008-pay-4245-before.png), [after](docs/evidence/E-008-pay-4245-after.png) |
| Part-paid, then topped up to Lodged: two credits, both linked (invoice 4256) | [`3cc203df…9820cdb4`](https://stellar.expert/explorer/testnet/tx/3cc203df3668e80fd3e219c098fac9f98e25f4bdc973835ed08843379820cdb4), then `a10f5919…ac5e49d5` | [part-paid](docs/evidence/E-015-part-paid-4256.png), [lodged](docs/evidence/E-015-topped-up-4256.png) |
| The same in USDC (invoice 4257) | [`aaf2c3cd…0585c63ff9`](https://stellar.expert/explorer/testnet/tx/aaf2c3cd54793d86d2b820092ab4d1d5531582bf83eb92c168b7ad0585c63ff9) | [test-wallet run](docs/evidence/E-017-usdc-4261.png) |
| A payment with a memo is refused by the network (`txSorobanInvalid`, −17) and never reaches the ledger | `5e02c120…754d323c`: not found on chain, by design | [the refusal on the pay page](docs/evidence/E-014-memo-refused.png) |
| The operator refunds an overpayment's 0.40 excess within its daily cap (invoice 4244) | [`499a713c…b0d429f9`](https://stellar.expert/explorer/testnet/tx/499a713c242f5ca33f4a44bd5c9a16851601a6fd9cc372b8311185d8b0d429f9) | [CLI output](docs/evidence/E-004-refund-4244.txt) |
| A refund over the cap is refused by the contract (`RefundCapExceeded`); nothing moves | refused in simulation, never sent | [CLI output](docs/evidence/E-005-refund-over-cap.txt), [from the console](docs/evidence/E-011-overcap-refused.png) |
| The owner pays a supplier's invoice by its W address; the supplier's invoice id travels with it | [`34c0e876…69d33848`](https://stellar.expert/explorer/testnet/tx/34c0e87643c3adc7398afb8b18f7c614b376ac9b36517b37cef8b66969d33848) | [raw output](docs/evidence/E-012-pay-supplier-77.json) |

Each row is an entry in [docs/EVIDENCE.md](docs/EVIDENCE.md), with the commit that produced it.

### Verify without trusting this README

These checks need no wallet and no secret key, only the [Stellar CLI](https://developers.stellar.org/docs/tools/cli). A public key is enough as the source of a simulation.

```bash
T=CCIHRRIABODBQLKSXCRD3GYPH5OZ5KMKEA7RVYQJ4AYXEHICGWT62SGG   # the treasury
XLM=CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC # native XLM's asset contract
OP=GDJOX4VAFL57ZZWB3O6ZSPLCMGID2TVPHSFLJ7QENLS4DIYM5I7CJMEX  # the operator: Lodgement's refund key

# 1. Who holds which key, and the operator's daily refund cap (stroops: 10000000 = 1.00 XLM)
stellar contract invoke --id $T --network testnet --source-account $OP -- owner
stellar contract invoke --id $T --network testnet --source-account $OP -- operator
stellar contract invoke --id $T --network testnet --source-account $OP -- refund_cap --token $XLM

# 2. Ask the contract for a 2.00 XLM refund, over the cap. It refuses:
#    HostError: Error(Contract, #2), which is RefundCapExceeded. Nothing is sent.
stellar contract invoke --id $T --network testnet --source-account $OP --send=no -- \
  refund --invoice_id 4244 --token $XLM \
  --to GDV4RCCHLOIYQ5R2TMMNOV4ITUKBTSGDRCH2CZ2EN6KQHJPYPL2OR4ZG --amount 20000000
```

Third, open any transaction above on Stellar Expert. The `transfer` event's value carries `to_muxed_id`, and it matches the invoice number on the app's pay page for that invoice, for example [/pay/4245](https://lodgement.vercel.app/pay/4245). The app's own JSON is at `https://lodgement.vercel.app/api/invoices/4245`.

Then reproduce the test suites from a clean clone. They need no keys and make no network calls: the database is an in-process Postgres (PGlite) and RPC responses are recorded fixtures.

```bash
git clone https://github.com/senga-alt/lodgement && cd lodgement
npm ci
npm test                 # 49 tests
npm run contracts:test   # 13 contract tests (needs Rust 1.100.1)
```

## How it works

```mermaid
flowchart LR
  payer[Payer's wallet] -- "transfer to W… (invoice 4245)" --> sac[Stellar Asset Contract]
  sac -- "credits the treasury C…" --> treasury[Treasury contract]
  sac -. "transfer event {amount, to_muxed_id: 4245}" .-> rpc[Stellar RPC]
  treasury -. "refund / payout events" .-> rpc
  rpc --> indexer[Indexer, POST /api/sync]
  indexer --> db[(Postgres: invoices, credits, debits)]
  db --> app[Pay page, console, landing]
  app -- "refund request" --> op[Operator key] --> treasury
```

- **An invoice's address is arithmetic.** A W address is the treasury's 32-byte contract id plus the invoice number's 8 bytes ([src/lib/stellar.ts](src/lib/stellar.ts), `invoiceAddress`). Issuing an invoice is a database write. Nothing is deployed and nothing is paid. Every invoice address pays into the same treasury, so there is nothing to sweep.
- **The books come from the chain.** The indexer ([src/lib/indexer.ts](src/lib/indexer.ts)) reads two streams from Stellar RPC, each with its own cursor: transfers into the treasury, and the treasury's own `refund` and `payout` events. It parses both forms of the transfer value (a bare `i128` with no mux id, a map with one), stores every raw event, is idempotent on the event id, and reports gaps instead of skipping them. An invoice's state (awaiting payment, part-paid, lodged, lodged with an excess) is derived from the sum of its credits and refunds, never stored.
- **The treasury gives Lodgement a narrow key** ([contracts/treasury/src/lib.rs](contracts/treasury/src/lib.rs)). The owner sets an operator who can call only `refund(invoice_id, token, to, amount)`, up to a daily cap per asset that the owner sets. The operator cannot pay out, raise its own cap, or replace itself, and the contract tests check each of these. Larger excesses go back in instalments, to whoever paid last ([src/lib/refund-plan.ts](src/lib/refund-plan.ts)).
- **Paying a supplier works the same way in reverse.** The owner's `pay` takes a `MuxedAddress`, so a payment to another business's W address carries their invoice number ([scripts/pay-supplier.mjs](scripts/pay-supplier.mjs)).

Decisions and their reasons are in [docs/DECISIONS.md](docs/DECISIONS.md). Verified facts about the dependencies, and the traps found along the way, are in [docs/CONTEXT.md](docs/CONTEXT.md).

## Limits

- **Testnet only.** Protocol 30 is live on mainnet, but Lodgement has only run on testnet. The contract has not been audited.
- **The deployed console is a public demo with no sign-in.** Anyone can create invoices and press refund. The contract caps refunds at 1.00 XLM and 1.00 USDC a day on the demo treasury, and the app sends only an invoice's excess, only to the address that paid it.
- **The operator key lives on the server**, as an environment variable on Vercel. The contract is what limits it, not the server.
- **The indexer runs on demand,** when a page asks for fresh books (at most once every 3 seconds), plus a daily cron. It is not a continuous listener.
- **Stellar RPC keeps events for about 7 days.** Lodgement keeps its own copy of every event it reads, so the books don't depend on older history. But an event that arrives while nothing syncs for more than 7 days is missed, and the indexer reports the gap.
- **Not every wallet sends to W addresses yet.** The pay page's test wallet does, and so does Varial from 5.54.
- **The test wallet's USDC comes from the testnet exchange.** When the exchange can't fill the swap, the page offers an XLM test invoice instead.
- **One treasury per deployment.** The schema keys everything by treasury, but the deployed app serves one.
- **No business has used it yet.** Every invoice in the demo was issued by the builder or by visitors trying the public demo.
- **Timings are single runs.** The 5.3 s and 23–28 s figures in EVIDENCE come from single runs or small samples on one network. They are not benchmarks.

## How to run

**The demo is live, with nothing to install:** open [lodgement.vercel.app](https://lodgement.vercel.app) and press **Pay a test invoice**.

**Or run it on your machine in three commands** (Node 22.12 or newer; nothing else to install, no accounts, no keys of your own):

```bash
npm ci
npm run setup   # about 30 s: your own treasury on Stellar testnet, and a .env.local that points at it
npm run dev     # then open http://localhost:3000 and press Pay a test invoice
```

`npm run setup` funds two fresh testnet keys from Friendbot, deploys a new treasury from the same contract code as the live demo (read from the chain, so no Rust or Stellar CLI is needed), makes one key its operator, and caps that key's refunds at 1.00 XLM and 1.00 USDC a day. With no `DATABASE_URL`, the app keeps its books in a Postgres that runs inside it ([PGlite](https://pglite.dev)), in `.lodgement/pgdata`. Everything else is as deployed: real testnet transactions, read back from Stellar RPC. The owner key is saved in `.lodgement/keys.json`; it is a testnet key, and testnet money has no value.

### Deploy it yourself, with Neon and the Stellar CLI

This is how the live demo runs. You need a Postgres database on [Neon](https://neon.tech) (the free tier is enough), the [Stellar CLI](https://developers.stellar.org/docs/tools/cli) 30.x and Rust 1.100.1.

1. **A treasury.** Build and deploy it, then give it an operator and a cap:

   ```bash
   stellar keys generate owner --network testnet --fund
   stellar keys generate operator --network testnet --fund
   npm run contracts:build
   stellar contract deploy --wasm contracts/target/wasm32v1-none/release/treasury.wasm \
     --source owner --network testnet -- --owner owner
   # with the C… id it prints:
   stellar contract invoke --id <C…> --source owner --network testnet -- set_operator --operator operator
   stellar contract invoke --id <C…> --source owner --network testnet -- \
     set_refund_cap --token CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC --cap 10000000
   ```

2. **Configure and start:**

   ```bash
   cp .env.example .env.local   # fill in DATABASE_URL, TREASURY_CONTRACT_ID, TREASURY_START_LEDGER, OPERATOR_SECRET, CRON_SECRET
   npm run db:migrate
   npm run dev
   ```

The full gate, as CI runs it: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`. For the contracts: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`, `stellar contract build`.
