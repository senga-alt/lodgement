// The browser-side test wallet, shared by "Pay with a test wallet" and "Try it with a memo".
// Testnet only. The key lives in this tab's session storage.
import { FRIENDBOT, TESTNET_RPC, TESTNET_XLM_SAC } from "./testnet";

const KEY = "lodgement-test-wallet";
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
type Sdk = typeof import("@stellar/stellar-sdk");

export async function loadSdk(): Promise<Sdk> {
  return import("@stellar/stellar-sdk");
}

/** This tab's test wallet, created and funded from Friendbot if it doesn't exist yet. */
export async function ensureWallet(S: Sdk, onFund?: () => void) {
  const saved = sessionStorage.getItem(KEY);
  const kp = saved ? S.Keypair.fromSecret(saved) : S.Keypair.random();
  sessionStorage.setItem(KEY, kp.secret());
  const server = new S.rpc.Server(TESTNET_RPC);
  let account = await server.getAccount(kp.publicKey()).catch(() => null);
  if (!account) {
    onFund?.();
    const res = await fetch(`${FRIENDBOT}/?addr=${kp.publicKey()}`);
    if (!res.ok) throw new Error("Friendbot didn't fund the wallet. It may be busy; try again in a minute.");
    for (let i = 0; i < 15 && !account; i++) {
      await pause(1000);
      account = await server.getAccount(kp.publicKey()).catch(() => null);
    }
    if (!account) throw new Error("The new wallet didn't appear on testnet in time. Try again.");
  }
  return { kp, account, server };
}

/** A prepared (simulated and assembled) XLM transfer from the wallet to `to`. */
export async function preparedTransfer(S: Sdk, w: Awaited<ReturnType<typeof ensureWallet>>, to: string, stroops: bigint) {
  const tx = new S.TransactionBuilder(w.account, { fee: "1000000", networkPassphrase: S.Networks.TESTNET })
    .addOperation(
      new S.Contract(TESTNET_XLM_SAC).call(
        "transfer",
        S.Address.fromString(w.kp.publicKey()).toScVal(),
        S.Address.fromString(to).toScVal(),
        S.nativeToScVal(stroops, { type: "i128" }),
      ),
    )
    .setTimeout(120)
    .build();
  return w.server.prepareTransaction(tx);
}

export type MemoOutcome =
  | { refused: true; hash: string; code: number; codeName: string; onLedger: false }
  | { refused: false; hash: string; status: string };

/**
 * Send the same transfer with a text memo. The SDK won't build a contract call with a memo,
 * so the memo goes into the signed envelope directly, exactly as an old memo-style wallet
 * would send it. The network refuses it (txSorobanInvalid, code -17) and it never reaches the
 * ledger; this reports what the network answered and checks the ledger.
 */
export async function sendWithMemo(S: Sdk, to: string, memo: string): Promise<MemoOutcome> {
  const w = await ensureWallet(S);
  const prepared = await preparedTransfer(S, w, to, 1n);
  const wire = prepared.toEnvelope().toXdrObject();
  if (wire.type !== 2) throw new Error("unexpected envelope type");
  wire.v1.tx.memo = { type: 1, text: new S.xdr.XdrString(memo) };
  const withMemo = new S.Transaction(S.xdr.TransactionEnvelope.fromXdrObject(wire), S.Networks.TESTNET);
  withMemo.sign(w.kp);
  const sent = await w.server.sendTransaction(withMemo);
  if (sent.status === "ERROR" && sent.errorResult) {
    const code = Number(sent.errorResult.toXdrObject().result.code);
    const names: Record<number, string> = { [-17]: "txSorobanInvalid" };
    await pause(5000);
    const got = await w.server.getTransaction(sent.hash);
    if (got.status === "NOT_FOUND") return { refused: true, hash: sent.hash, code, codeName: names[code] ?? `code ${code}`, onLedger: false };
  }
  return { refused: false, hash: sent.hash, status: sent.status };
}

/** What is still due on the invoice right now: syncs the books from the chain, then reads them. */
export async function remainingNow(number: string): Promise<bigint> {
  await fetch("/api/sync", { method: "POST" }).catch(() => null);
  const res = await fetch(`/api/invoices/${number}`, { cache: "no-store" });
  if (!res.ok) throw new Error("Couldn't read what's still due on this invoice. Try again.");
  const body = (await res.json()) as { invoice: { remainingStroops: string } };
  return BigInt(body.invoice.remainingStroops);
}
