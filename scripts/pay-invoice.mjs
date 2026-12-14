// Pay an invoice on Stellar testnet and read back what the chain recorded.
//
//   PAYER_SECRET=S... node scripts/pay-invoice.mjs <treasury C…> <invoice id> <amount in stroops>
//
// 1. Derives the invoice's muxed contract address (W…): the treasury's 32-byte contract id
//    followed by the invoice id as a big-endian u64.
// 2. Sends a native XLM Stellar Asset Contract `transfer` from the payer to that address.
//    No memo: the invoice id travels in the address.
// 3. Reads the transfer event back from RPC and prints it. The event's value carries
//    `to_muxed_id`, the invoice id.
import * as S from "@stellar/stellar-sdk";

const RPC = process.env.STELLAR_RPC_URL ?? "https://soroban-testnet.stellar.org";
const NETWORK = S.Networks.TESTNET;

const [treasury, idArg, stroopsArg] = process.argv.slice(2);
if (!treasury || !idArg || !stroopsArg || !process.env.PAYER_SECRET) {
  console.error("usage: PAYER_SECRET=S... node scripts/pay-invoice.mjs <treasury C…> <invoice id> <amount in stroops>");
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
const sac = S.Asset.native().contractId(NETWORK);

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

const topic = Buffer.from(S.Address.fromString(treasury).toScVal().toXDR()).toString("base64");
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
