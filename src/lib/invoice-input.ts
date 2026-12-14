// Validating a new invoice from a form or the API. Errors are per field, in words a person
// can act on.
import { TESTNET_ASSETS } from "./config";
import { parseAmount } from "./money";

export type AssetCode = keyof typeof TESTNET_ASSETS;
export const ASSET_CODES = Object.keys(TESTNET_ASSETS) as AssetCode[];
const MAX_STROOPS = 10n ** 15n; // 100,000,000 units: well past any test invoice

export type InvoiceInput = { asset: AssetCode; amountDue: bigint; description: string; number?: bigint };
export type FieldErrors = Partial<Record<"asset" | "amount" | "description" | "number", string>>;

export function validateInvoiceInput(body: unknown): { ok: true; value: InvoiceInput } | { ok: false; errors: FieldErrors } {
  const b = (typeof body === "object" && body ? body : {}) as Record<string, unknown>;
  const errors: FieldErrors = {};

  const asset = String(b.asset ?? "XLM") as AssetCode;
  if (!ASSET_CODES.includes(asset)) errors.asset = `Choose ${ASSET_CODES.join(" or ")}`;

  let amountDue = 0n;
  try {
    amountDue = parseAmount(String(b.amount ?? ""));
    if (amountDue > MAX_STROOPS) errors.amount = "That's more than this testnet treasury takes (100,000,000 at most)";
  } catch (e) {
    errors.amount = (e as Error).message;
  }

  const description = String(b.description ?? "").trim();
  if (description.length > 500) errors.description = "Keep the description under 500 characters";

  let number: bigint | undefined;
  const rawNumber = String(b.number ?? "").trim();
  if (rawNumber) {
    if (!/^\d{1,18}$/.test(rawNumber) || BigInt(rawNumber) < 1n || BigInt(rawNumber) > 9_223_372_036_854_775_807n) {
      errors.number = "Use a whole number from 1, or leave it blank for the next one";
    } else number = BigInt(rawNumber);
  }

  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value: { asset, amountDue, description, number } };
}
