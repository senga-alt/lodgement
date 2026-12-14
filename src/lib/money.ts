// Amounts are bigint stroops end to end (7 decimals). Parse what a person typed exactly,
// format only at the edge. No floats.
export const DECIMALS = 7;
const SCALE = 10n ** BigInt(DECIMALS);

/** "3", "3.4", "3.40", "1,250.5" → stroops. Throws a RangeError with a message a person can act on. */
export function parseAmount(input: string): bigint {
  const s = input.trim().replace(/,/g, "");
  if (!/^\d+(\.\d+)?$/.test(s)) throw new RangeError("Enter an amount like 3.00");
  const [whole, frac = ""] = s.split(".");
  if (frac.length > DECIMALS) throw new RangeError(`Use at most ${DECIMALS} decimal places`);
  const stroops = BigInt(whole) * SCALE + BigInt(frac.padEnd(DECIMALS, "0"));
  if (stroops <= 0n) throw new RangeError("The amount must be more than zero");
  return stroops;
}

/** Stroops → "3.00" (at least two decimals, more only when they carry value), grouped. */
export function formatAmount(stroops: bigint): string {
  const neg = stroops < 0n;
  const abs = neg ? -stroops : stroops;
  const whole = abs / SCALE;
  let frac = (abs % SCALE).toString().padStart(DECIMALS, "0").replace(/0+$/, "");
  if (frac.length < 2) frac = frac.padEnd(2, "0");
  const grouped = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${neg ? "−" : ""}${grouped}.${frac}`;
}
