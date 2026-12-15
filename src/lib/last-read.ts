// The signature component's last real state, read on the server.
//
// The first screen arrives complete: the latest lodged payment, already filled in and labelled
// with when it was read. A judge, an AI screen or a link preview never sees a loading box.
// Never invented: if the read fails, the page says so.

import { cacheLife } from "next/cache";
import type { CounterfoilData } from "@/components/counterfoil/counterfoil";
import { readLandingBooks, readLatestCounterfoil } from "./books";

export type LastRead<T> = {
  value: T;
  /** ISO time the value was read from its source. */
  readAt: string;
  /** Where it was read, as a judge should see it. */
  source: string;
};

// Cached about once a minute ("minutes" profile), so the filled first screen is part of the
// prerendered HTML.
export async function readLastState(): Promise<LastRead<CounterfoilData | null>> {
  "use cache";
  cacheLife("minutes");
  const readAt = new Date().toISOString();
  try {
    const value = await readLatestCounterfoil();
    return { value, readAt, source: value ? "Stellar testnet, via Lodgement's books" : "no payment lodged yet" };
  } catch (err) {
    console.error("counterfoil read failed", err);
    return { value: null, readAt, source: "the books couldn't be read just now" };
  }
}

/** The landing's live books, cached about a minute so they're in the first HTML. */
export async function readLandingBooksCached() {
  "use cache";
  cacheLife("minutes");
  const readAt = new Date().toISOString();
  try {
    return { ok: true as const, readAt, ...(await readLandingBooks()) };
  } catch (err) {
    console.error("landing books read failed", err);
    return { ok: false as const, readAt };
  }
}
