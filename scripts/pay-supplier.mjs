// Pay a supplier's invoice from the treasury: the owner pays the supplier's own invoice
// address (a W address on the supplier's treasury contract), so the supplier's books match it
// by the address, with no memo.
//
//   OWNER_SECRET=S... node scripts/pay-supplier.mjs <our treasury C…> <supplier treasury C…> <supplier invoice id> <amount in stroops>
//
// The owner key signs locally and is never sent anywhere else. Prints the transaction and the
// two events it produced: the treasury's `payout` and the asset's `transfer` with to_muxed_id.
import * as S from "@stellar/stellar-sdk";

const RPC = process.env.STELLAR_RPC_URL ?? "https://soroban-testnet.stellar.org";
const NETWORK = S.Networks.TESTNET;
const [treasury, supplier, idArg, stroopsArg] = process.argv.slice(2);
if (!treasury || !supplier || !idArg || !stroopsArg || !process.env.OWNER_SECRET) {
  console.error("usage: OWNER_SECRET=S... node scripts/pay-supplier.mjs <treasury C…> <supplier treasury C…> <invoice id> <amount in stroops>");
  process.exit(2);
}
const amount = BigInt(stroopsArg);
if (amount <= 0n) throw new Error("amount must be positive");

const bytes = new Uint8Array(40);
bytes.set(S.StrKey.decodeContract(supplier), 0);
new DataView(bytes.buffer).setBigUint64(32, BigInt(idArg));
const supplierInvoice = S.StrKey.encodeMuxedContract(bytes);

const owner = S.Keypair.fromSecret(process.env.OWNER_SECRET);
const server = new S.rpc.Server(RPC);
const xlm = S.Asset.native().contractId(NETWORK);

const account = await server.getAccount(owner.publicKey());
const tx = new S.TransactionBuilder(account, { fee: "1000000", networkPassphrase: NETWORK })
  .addOperation(
    new S.Contract(treasury).call(
      "pay",
      S.Address.fromString(xlm).toScVal(),
      S.Address.fromString(supplierInvoice).toScVal(),
      S.nativeToScVal(amount, { type: "i128" }),
    ),
  )
  .setTimeout(120)
  .build();
const sim = await server.simulateTransaction(tx);
if (S.rpc.Api.isSimulationError(sim)) throw new Error(`refused in simulation: ${sim.error.split("\n")[0]}`);
const ready = S.rpc.assembleTransaction(tx, sim).build();
ready.sign(owner);
const sent = await server.sendTransaction(ready);
if (sent.status === "ERROR") throw new Error("not accepted");
let got;
for (let i = 0; i < 60; i++) {
  got = await server.getTransaction(sent.hash);
  if (got.status !== "NOT_FOUND") break;
  await new Promise((r) => setTimeout(r, 1000));
}
if (got.status !== "SUCCESS") throw new Error(`transaction ${sent.hash}: ${got.status}`);

const { events } = await server.getEvents({
  startLedger: got.ledger,
  endLedger: got.ledger + 1,
  filters: [{ type: "contract", contractIds: [treasury, xlm] }],
  limit: 100,
});
const json = (v) => JSON.stringify(v, (_, x) => (typeof x === "bigint" ? x.toString() : x));
console.log(
  json({
    tx: sent.hash,
    ledger: got.ledger,
    paidTo: supplierInvoice,
    events: events
      .filter((e) => e.txHash === sent.hash)
      .map((e) => ({ contract: e.contractId.toString(), topics: e.topic.map((t) => String(S.scValToNative(t))), value: S.scValToNative(e.value) })),
  }),
);
