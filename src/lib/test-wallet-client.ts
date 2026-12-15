// The browser-side test wallet, shared by "Pay with a test wallet" and "Try it with a memo".
// Testnet only. The key lives in this tab's session storage.
import { FRIENDBOT, HORIZON, TESTNET_RPC, TESTNET_USDC_SAC, TESTNET_XLM_SAC, USDC_ISSUER } from "./testnet";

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

export type Asset = "XLM" | "USDC";

/**
 * Make sure the wallet holds `stroops` of testnet USDC: add the USDC trustline if it's missing,
 * and swap faucet XLM for exactly what's lacking on the testnet exchange (a path payment), in one
 * classic transaction. Throws a SwapUnavailable error if the exchange can't fill it.
 */
export class SwapUnavailable extends Error {}
export async function ensureUsdc(S: Sdk, w: Awaited<ReturnType<typeof ensureWallet>>, stroops: bigint) {
  const usdc = new S.Asset("USDC", USDC_ISSUER);
  const horizon = new S.Horizon.Server(HORIZON);
  const acct = await horizon.loadAccount(w.kp.publicKey());
  const line = acct.balances.find((b) => "asset_code" in b && b.asset_code === "USDC" && "asset_issuer" in b && b.asset_issuer === USDC_ISSUER);
  const have = line ? BigInt(Math.round(Number(line.balance) * 1e7)) : 0n;
  if (line && have >= stroops) return;
  const need = stroops - have;
  const amount = (Number(need) / 1e7).toFixed(7);
  const b = new S.TransactionBuilder(acct, { fee: "10000", networkPassphrase: S.Networks.TESTNET });
  if (!line) b.addOperation(S.Operation.changeTrust({ asset: usdc }));
  // Generous ceiling: testnet USDC has traded near 0.43 XLM; a test wallet holds 10,000 XLM.
  b.addOperation(
    S.Operation.pathPaymentStrictReceive({ sendAsset: S.Asset.native(), sendMax: String(Math.max(5, Math.ceil(Number(need) / 1e7) * 3)), destination: w.kp.publicKey(), destAsset: usdc, destAmount: amount, path: [] }),
  );
  const tx = b.setTimeout(60).build();
  tx.sign(w.kp);
  try {
    await horizon.submitTransaction(tx);
  } catch {
    throw new SwapUnavailable("The testnet exchange couldn't swap XLM for USDC just now.");
  }
}

/** A prepared (simulated and assembled) transfer of `asset` from the wallet to `to`. */
export async function preparedTransfer(S: Sdk, w: Awaited<ReturnType<typeof ensureWallet>>, to: string, stroops: bigint, asset: Asset = "XLM") {
  // Always the current sequence number: a USDC swap just before this used one.
  const account = await w.server.getAccount(w.kp.publicKey());
  const tx = new S.TransactionBuilder(account, { fee: "1000000", networkPassphrase: S.Networks.TESTNET })
    .addOperation(
      new S.Contract(asset === "USDC" ? TESTNET_USDC_SAC : TESTNET_XLM_SAC).call(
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
