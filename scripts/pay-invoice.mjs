// Pay an invoice on Stellar testnet and read back what the chain recorded.
//
//   PAYER_SECRET=S... node scripts/pay-invoice.mjs <treasury C…> <invoice id> <amount in stroops> [XLM|USDC]
//
// 1. Derives the invoice's muxed contract address (W…): the treasury's 32-byte contract id
//    followed by the invoice id as a big-endian u64.
// 2. Sends a Stellar Asset Contract `transfer` (native XLM, or Circle's testnet USDC) from the
//    payer to that address. No memo: the invoice id travels in the address. For USDC, a payer
//    without enough first gets a trustline and swaps XLM for it on the testnet exchange.
// 3. Reads the transfer event back from RPC and prints it. The event's value carries
//    `to_muxed_id`, the invoice id.
import * as S from "@stellar/stellar-sdk";

const RPC = process.env.STELLAR_RPC_URL ?? "https://soroban-testnet.stellar.org";
const NETWORK = S.Networks.TESTNET;

const HORIZON = "https://horizon-testnet.stellar.org";
const USDC = new S.Asset("USDC", "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5");

const [treasury, idArg, stroopsArg, assetArg = "XLM"] = process.argv.slice(2);
if (!treasury || !idArg || !stroopsArg || !["XLM", "USDC"].includes(assetArg) || !process.env.PAYER_SECRET) {
  console.error("usage: PAYER_SECRET=S... node scripts/pay-invoice.mjs <treasury C…> <invoice id> <amount in stroops> [XLM|USDC]");
  process.exit(2);
}
const invoiceId = BigInt(idArg);
const amount = BigInt(stroopsArg);
if (amount <= 0n) throw new Error("amount must be positive");

export function invoiceAddress(contractId, id) {
  const bytes = new Uint8Array(40);
  bytes.set(S.StrKey.decodeContract(contractId), 0);
  new DataView(bytes.buffer).setBigUint64(32, id);
  return S.StrKey.encodeMuxedContract(bytes);
}

const W = invoiceAddress(treasury, invoiceId);
const payer = S.Keypair.fromSecret(process.env.PAYER_SECRET);
const server = new S.rpc.Server(RPC);
const asset = assetArg === "USDC" ? USDC : S.Asset.native();
const sac = asset.contractId(NETWORK);

if (assetArg === "USDC") {
  // Same calls as the pay page's test wallet (src/lib/test-wallet-client.ts, ensureUsdc).
  const horizon = new S.Horizon.Server(HORIZON);
  const acct = await horizon.loadAccount(payer.publicKey());
  const line = acct.balances.find((b) => b.asset_code === "USDC" && b.asset_issuer === USDC.getIssuer());
  const have = line ? BigInt(Math.round(Number(line.balance) * 1e7)) : 0n;
  if (have < amount) {
    const need = amount - have;
    const b = new S.TransactionBuilder(acct, { fee: "10000", networkPassphrase: NETWORK });
    if (!line) b.addOperation(S.Operation.changeTrust({ asset: USDC }));
    b.addOperation(
      S.Operation.pathPaymentStrictReceive({
        sendAsset: S.Asset.native(),
        sendMax: String(Math.max(5, Math.ceil(Number(need) / 1e7) * 3)),
        destination: payer.publicKey(),
        destAsset: USDC,
        destAmount: (Number(need) / 1e7).toFixed(7),
        path: [],
      }),
    );
    const swap = b.setTimeout(60).build();
    swap.sign(payer);
    await horizon.submitTransaction(swap);
  }
}

const account = await server.getAccount(payer.publicKey());
const op = new S.Contract(sac).call(
  "transfer",
  S.Address.fromString(payer.publicKey()).toScVal(),
  S.Address.fromString(W).toScVal(),
  S.nativeToScVal(amount, { type: "i128" }),
);
let tx = new S.TransactionBuilder(account, { fee: "1000000", networkPassphrase: NETWORK })
  .addOperation(op)
  .setTimeout(120)
  .build();
tx = await server.prepareTransaction(tx);
tx.sign(payer);

const sent = await server.sendTransaction(tx);
if (sent.status === "ERROR") throw new Error(`send failed: ${JSON.stringify(sent.errorResult)}`);
let result;
for (let i = 0; i < 60; i++) {
  result = await server.getTransaction(sent.hash);
  if (result.status !== "NOT_FOUND") break;
  await new Promise((r) => setTimeout(r, 1000));
}
if (result.status !== "SUCCESS") throw new Error(`transaction ${sent.hash}: ${result.status}`);

const topic = S.Address.fromString(treasury).toScVal().toXdr("base64");
const { events } = await server.getEvents({
  startLedger: result.ledger,
  filters: [{ type: "contract", contractIds: [sac], topics: [["*", "*", topic, "*"]] }],
  limit: 50,
});
const ev = events.find((e) => e.txHash === sent.hash);
if (!ev) throw new Error("transfer event not found");

const json = (v) => JSON.stringify(v, (_, x) => (typeof x === "bigint" ? x.toString() : x));
console.log(
  json({
    invoice: invoiceId,
    paidTo: W,
    amount,
    asset: assetArg,
    tx: sent.hash,
    ledger: result.ledger,
    closedAt: ev.ledgerClosedAt,
    event: {
      contract: sac,
      topics: ev.topic.map((t) => String(S.scValToNative(t))),
      value: S.scValToNative(ev.value),
    },
  }),
);
