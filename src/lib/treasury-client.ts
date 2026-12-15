// Calls into the treasury contract from the server, signed by the operator key. The operator
// can only refund, within the daily cap the owner set; the contract enforces both.
import { Address, Contract, Keypair, Networks, TransactionBuilder, nativeToScVal, rpc, scValToNative, xdr } from "@stellar/stellar-sdk";
import { serverConfig } from "./config";

// The treasury's contract errors (contracts/treasury/src/lib.rs).
const CONTRACT_ERRORS: Record<number, { code: string; message: string }> = {
  1: { code: "InvalidAmount", message: "The amount must be positive." },
  2: { code: "RefundCapExceeded", message: "Refused by the treasury: over today's refund cap." },
  3: { code: "NoOperator", message: "Refused by the treasury: Lodgement has no refund key on this treasury." },
  4: { code: "InvalidCap", message: "The cap can't be negative." },
};

export type RefundResult =
  | { status: "sent"; tx: string; ledger: number }
  | { status: "refused"; code: string; message: string };

function setup() {
  const c = serverConfig();
  const secret = process.env.OPERATOR_SECRET;
  if (!secret) throw new Error("OPERATOR_SECRET is not set");
  return { c, server: new rpc.Server(c.rpcUrl), operator: Keypair.fromSecret(secret), treasury: new Contract(c.treasury) };
}

async function build(server: rpc.Server, source: string, op: xdr.Operation) {
  const account = await server.getAccount(source);
  return new TransactionBuilder(account, { fee: "1000000", networkPassphrase: Networks.TESTNET }).addOperation(op).setTimeout(60).build();
}

/** The contract error code in a simulation error, e.g. "HostError: Error(Contract, #2)". */
export function contractErrorCode(error: string): number | null {
  const m = /Error\(Contract, #(\d+)\)/.exec(error);
  return m ? Number(m[1]) : null;
}

/** Today's refund cap for an asset, and how much of it is used, as the contract counts it. */
export async function readRefundCap(asset: string): Promise<{ cap: bigint; refundedToday: bigint }> {
  const { server, operator, treasury } = setup();
  const read = async (fn: string) => {
    const sim = await server.simulateTransaction(await build(server, operator.publicKey(), treasury.call(fn, Address.fromString(asset).toScVal())));
    if (!rpc.Api.isSimulationSuccess(sim) || !sim.result) throw new Error(`${fn}: ${"error" in sim ? sim.error : "no result"}`);
    return BigInt(scValToNative(sim.result.retval) as bigint);
  };
  const [cap, refundedToday] = await Promise.all([read("refund_cap"), read("refunded_today")]);
  return { cap, refundedToday };
}

/**
 * Send a refund through the treasury. If the contract refuses it in simulation (for example
 * over the cap), nothing is submitted and the refusal is returned.
 */
export async function sendRefund(r: { invoiceNumber: bigint; asset: string; to: string; amount: bigint }): Promise<RefundResult> {
  const { server, operator, treasury } = setup();
  const tx = await build(
    server,
    operator.publicKey(),
    treasury.call(
      "refund",
      nativeToScVal(r.invoiceNumber, { type: "u64" }),
      Address.fromString(r.asset).toScVal(),
      Address.fromString(r.to).toScVal(),
      nativeToScVal(r.amount, { type: "i128" }),
    ),
  );
  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) {
    const known = CONTRACT_ERRORS[contractErrorCode(sim.error) ?? -1];
    if (known) return { status: "refused", ...known };
    throw new Error(`refund simulation failed: ${sim.error.split("\n")[0]}`);
  }
  const ready = rpc.assembleTransaction(tx, sim).build();
  ready.sign(operator);
  const sent = await server.sendTransaction(ready);
  if (sent.status === "ERROR") throw new Error(`refund not accepted: ${sent.status}`);
  for (let i = 0; i < 60; i++) {
    const got = await server.getTransaction(sent.hash);
    if (got.status === "SUCCESS") return { status: "sent", tx: sent.hash, ledger: got.ledger };
    if (got.status === "FAILED") throw new Error(`refund transaction ${sent.hash} failed`);
    await new Promise((res) => setTimeout(res, 1000));
  }
  throw new Error(`refund transaction ${sent.hash} not confirmed in 60 s`);
}
