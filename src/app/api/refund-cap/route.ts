// GET /api/refund-cap?asset=XLM — today's refund cap and how much of it is used, read from
// the treasury contract.
import { connection } from "next/server";
import { refundCapFor } from "@/lib/books";
import { TESTNET_ASSETS } from "@/lib/config";

export async function GET(request: Request) {
  await connection();
  const code = new URL(request.url).searchParams.get("asset") ?? "XLM";
  const asset = TESTNET_ASSETS[code as keyof typeof TESTNET_ASSETS];
  if (!asset) return Response.json({ error: "Unknown asset" }, { status: 400 });
  try {
    return Response.json({ asset: code, ...(await refundCapFor(asset)) });
  } catch (err) {
    console.error("refund cap read failed", err);
    return Response.json({ error: "Couldn't read the refund cap" }, { status: 502 });
  }
}
