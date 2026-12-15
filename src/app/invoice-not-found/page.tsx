import type { Metadata } from "next";
import { InvoiceNotFoundBody } from "@/components/invoice-not-found";

// Served by the proxy, with status 404, for /pay/<n> when there is no invoice n.
export const metadata: Metadata = { title: "No such invoice · Lodgement", robots: { index: false } };

export default function Page() {
  return <InvoiceNotFoundBody />;
}
