// Reading Stellar: invoice addresses and Stellar Asset Contract transfer events.
import { Address, StrKey, scValToNative, xdr } from "@stellar/stellar-sdk";

const U64_MAX = 18_446_744_073_709_551_615n;

/**
 * The invoice's muxed contract address (W…): the treasury's 32-byte contract id followed by
 * the invoice number as a big-endian u64 (CAP-84).
 */
export function invoiceAddress(treasuryContractId: string, invoiceNumber: bigint): string {
  if (invoiceNumber < 0n || invoiceNumber > U64_MAX) {
    throw new RangeError(`invoice number out of u64 range: ${invoiceNumber}`);
  }
  const bytes = new Uint8Array(40);
  bytes.set(StrKey.decodeContract(treasuryContractId), 0);
  new DataView(bytes.buffer).setBigUint64(32, invoiceNumber);
  return StrKey.encodeMuxedContract(bytes);
}

/** An event as Stellar RPC's getEvents returns it, with topics and value as base64 XDR. */
export type RawEvent = {
  id: string;
  ledger: number;
  ledgerClosedAt: string;
  contractId: string;
  txHash: string;
  topic: string[];
  value: string;
};

export type Transfer = {
  eventId: string;
  txHash: string;
  ledger: number;
  closedAt: string;
  /** The Stellar Asset Contract that emitted the event. */
  asset: string;
  from: string;
  to: string;
  amount: bigint;
  /** `to_muxed_id` when it is a u64; null when the payment carried no id. */
  muxedId: bigint | null;
};

/**
 * Parse a SAC `transfer` event. Topics are [transfer, from, to, asset name]. The value is a
 * bare i128 when the destination had no mux id, and a map {amount, to_muxed_id} when it had
 * one. Returns null for any other event.
 */
export function parseTransfer(e: RawEvent): Transfer | null {
  const topics = e.topic.map((t) => xdr.ScVal.fromXdr(t, "base64"));
  const name = topics[0];
  if (topics.length < 3 || name?.type !== "scvSymbol" || name.value !== "transfer") return null;

  const from = Address.fromScVal(topics[1]).toString();
  const to = Address.fromScVal(topics[2]).toString();
  const value = xdr.ScVal.fromXdr(e.value, "base64");

  let amount: bigint;
  let muxedId: bigint | null = null;
  if (value.type === "scvMap") {
    const native = scValToNative(value) as { amount: bigint; to_muxed_id?: unknown };
    amount = BigInt(native.amount);
    // CAP-67 allows u64, bytes or string here; only a u64 can be an invoice number.
    if (typeof native.to_muxed_id === "bigint") muxedId = native.to_muxed_id;
  } else if (value.type === "scvI128") {
    amount = BigInt(scValToNative(value) as bigint);
  } else {
    return null;
  }

  return {
    eventId: e.id,
    txHash: e.txHash,
    ledger: e.ledger,
    closedAt: e.ledgerClosedAt,
    asset: e.contractId,
    from,
    to,
    amount,
    muxedId,
  };
}

export type Debit = {
  kind: "refund" | "payout";
  eventId: string;
  txHash: string;
  ledger: number;
  closedAt: string;
  asset: string;
  to: string;
  amount: bigint;
  /** The invoice a refund names (its event topic); null for payouts. */
  invoiceNumber: bigint | null;
};

/**
 * Parse the treasury contract's money-out events (verified on testnet):
 *   refund: topics [refund, invoice_id u64, asset], data {amount, to}
 *   payout: topics [payout, asset], data {amount, to}
 * Returns null for its other events (operator_set, refund_cap_set) and anything malformed.
 */
export function parseTreasuryEvent(e: RawEvent): Debit | null {
  const topics = e.topic.map((t) => xdr.ScVal.fromXdr(t, "base64"));
  const name = topics[0];
  if (name?.type !== "scvSymbol") return null;
  const kind = name.value;
  if (kind !== "refund" && kind !== "payout") return null;

  let invoiceNumber: bigint | null = null;
  let assetTopic: xdr.ScVal | undefined;
  if (kind === "refund") {
    if (topics[1]?.type !== "scvU64") return null;
    invoiceNumber = BigInt(scValToNative(topics[1]) as bigint);
    assetTopic = topics[2];
  } else {
    assetTopic = topics[1];
  }
  if (assetTopic?.type !== "scvAddress") return null;

  const value = xdr.ScVal.fromXdr(e.value, "base64");
  if (value.type !== "scvMap") return null;
  const data = scValToNative(value) as { amount?: unknown; to?: unknown };
  if (typeof data.to !== "string" || (typeof data.amount !== "bigint" && typeof data.amount !== "number")) return null;

  return {
    kind,
    eventId: e.id,
    txHash: e.txHash,
    ledger: e.ledger,
    closedAt: e.ledgerClosedAt,
    asset: Address.fromScVal(assetTopic).toString(),
    to: data.to,
    amount: BigInt(data.amount),
    invoiceNumber,
  };
}
