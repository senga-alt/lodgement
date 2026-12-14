// The configured treasury's books, wired to the real database.
import { serverConfig, TESTNET_ASSETS } from "./config";
import { db } from "./db";
import { ensureTreasury, type InvoiceBalance } from "./ledger";
import { formatAmount } from "./money";
import { invoiceAddress } from "./stellar";

export async function currentBooks() {
  const config = serverConfig();
  const q = db();
  const treasuryId = await ensureTreasury(q, { contractId: config.treasury, network: config.network, name: config.treasuryName });
  return { q, treasuryId, config };
}

const CODE_BY_CONTRACT = Object.fromEntries(Object.entries(TESTNET_ASSETS).map(([code, id]) => [id, code]));

/** An invoice as the console, the pay page and the API show it. */
export type InvoiceView = {
  number: string;
  asset: string;
  assetContract: string;
  amountDue: string;
  received: string;
  /** received − due when positive. Refunds aren't read into the books yet, so this is not "refundable". */
  excess: string | null;
  state: InvoiceBalance["state"];
  credits: number;
  address: string;
  description: string;
  createdAt: string;
};

export function invoiceView(b: InvoiceBalance & { created_at?: unknown }, treasury: string): InvoiceView {
  const due = BigInt(b.amount_due);
  const received = BigInt(b.received);
  return {
    number: b.number,
    asset: CODE_BY_CONTRACT[b.asset] ?? b.asset,
    assetContract: b.asset,
    amountDue: formatAmount(due),
    received: formatAmount(received),
    excess: received > due ? formatAmount(received - due) : null,
    state: b.state,
    credits: Number(b.credit_count),
    address: invoiceAddress(treasury, BigInt(b.number)),
    description: b.description,
    createdAt: new Date(String(b.created_at)).toISOString(),
  };
}
