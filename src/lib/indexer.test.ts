import { beforeEach, describe, expect, it } from "vitest";
import { freshDb } from "./test-db";
import { MAX_WINDOW, REREAD_LEDGERS, syncTreasury, type FetchEvents } from "./indexer";
import { createInvoice, ensureTreasury, getInvoice, unmatchedCount, type Query } from "./ledger";
import { parseTransfer, type RawEvent } from "./stellar";
import fixtures from "./__fixtures__/testnet-transfers.json";

const TREASURY = "CCIHRRIABODBQLKSXCRD3GYPH5OZ5KMKEA7RVYQJ4AYXEHICGWT62SGG";
const XLM = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";
const events = fixtures.events as RawEvent[];
// RPC only returns transfers *to* the treasury (the topic filter); the refund goes out.
const incoming = events.filter((e) => parseTransfer(e)?.to === TREASURY);
const LATEST = 6_252_949;

/**
 * Stellar RPC as observed on testnet, over the captured events: windows are
 * [startLedger, endLedger) with endLedger exclusive, ranges over 10,000 ledgers are refused,
 * and nothing older than `oldest` is held.
 */
function recordedRpc(oldest = 6_131_990) {
  const calls: Array<{ startLedger: number; endLedger: number }> = [];
  const fetchEvents: FetchEvents = async (req) => {
    if ("cursor" in req) throw new Error("no further pages in this fixture");
    if (req.endLedger - req.startLedger > MAX_WINDOW) throw new Error("request exceeded processing limit threshold");
    calls.push(req);
    const evs = incoming.filter((e) => e.ledger >= req.startLedger && e.ledger < req.endLedger && e.ledger >= oldest);
    return { events: evs, cursor: "", latestLedger: LATEST, oldestLedger: oldest };
  };
  return { fetchEvents, calls, latestLedger: async () => ({ latest: LATEST, oldest }) };
}

describe("syncTreasury", () => {
  let q: Query;
  let treasuryId: string;

  beforeEach(async () => {
    q = await freshDb();
    treasuryId = await ensureTreasury(q, { contractId: TREASURY, network: "testnet", name: "Main treasury" });
  });

  it("reads the treasury's payments from its deploy ledger and lodges them", async () => {
    const inv = await createInvoice(q, { treasuryId, number: 4242n, asset: XLM, amountDue: 30_000_000n });
    const rpc = recordedRpc();

    const r = await syncTreasury({ q, treasuryId, startLedger: 6_252_600, ...rpc });

    expect(r).toMatchObject({ fromLedger: 6_252_600, toLedger: LATEST, read: 2, recorded: 2, gap: null });
    expect((await getInvoice(q, inv.id)).state).toBe("lodged");
    // 4244 has no invoice yet, so its payment waits unmatched.
    expect(await unmatchedCount(q, treasuryId)).toBe(1);
  });

  it("records nothing twice and resumes from its cursor", async () => {
    const rpc = recordedRpc();
    await syncTreasury({ q, treasuryId, startLedger: 6_252_600, ...rpc });
    const again = await syncTreasury({ q, treasuryId, startLedger: 6_252_600, ...rpc });

    expect(again.recorded).toBe(0);
    const [{ n }] = await q<{ n: number }>("select count(*)::int as n from credits");
    expect(n).toBe(2);
  });

  it("reads a long range in windows RPC accepts, without gaps or overlaps", async () => {
    const rpc = recordedRpc();
    const start = LATEST - 25_000;
    const r = await syncTreasury({ q, treasuryId, startLedger: start, ...rpc });

    expect(r.recorded).toBe(2);
    expect(rpc.calls.length).toBe(3);
    expect(rpc.calls[0].startLedger).toBe(start);
    for (let i = 1; i < rpc.calls.length; i++) {
      expect(rpc.calls[i].startLedger).toBe(rpc.calls[i - 1].endLedger);
    }
    expect(rpc.calls.at(-1)!.endLedger).toBe(LATEST + 1);
  });

  it("reports a gap when RPC no longer holds ledgers it never read", async () => {
    const rpc = recordedRpc(6_252_665); // after the 4242 payment, before the 4244 one
    const r = await syncTreasury({ q, treasuryId, startLedger: 6_252_600, ...rpc });

    expect(r.gap).toEqual({ from: 6_252_600, to: 6_252_664 });
    expect(r.fromLedger).toBe(6_252_665);
    expect(r.recorded).toBe(1);
  });

  it("never skips a payment when the events server is a ledger behind the health check", async () => {
    // Testnet RPC sits behind several servers: getHealth can report ledger L while the server
    // answering getEvents has only reached L - 1. The payment in L must still be read later.
    const pay4244 = incoming.find((e) => e.ledger > 6_252_665)!;
    const L = pay4244.ledger;
    const behind: FetchEvents = async (req) => {
      if ("cursor" in req) throw new Error("no further pages in this fixture");
      const evs = incoming.filter((e) => e.ledger >= req.startLedger && e.ledger < req.endLedger && e.ledger < L);
      return { events: evs, cursor: "", latestLedger: L - 1, oldestLedger: 6_131_990 };
    };
    const first = await syncTreasury({ q, treasuryId, startLedger: 6_252_600, fetchEvents: behind, latestLedger: async () => ({ latest: L, oldest: 6_131_990 }) });
    expect(first.recorded).toBe(1); // 4242 only: 4244's ledger isn't in the events server yet

    const caughtUp = recordedRpc();
    const second = await syncTreasury({ q, treasuryId, startLedger: 6_252_600, ...caughtUp });
    expect(second.recorded).toBe(1); // 4244, read on the next sync
    const [{ n }] = await q<{ n: number }>("select count(*)::int as n from credits");
    expect(n).toBe(2);
  });

  it("re-reads the last few ledgers, so a late event in them is still booked", async () => {
    const rpc = recordedRpc();
    await syncTreasury({ q, treasuryId, startLedger: 6_252_600, ...rpc });
    const again = await syncTreasury({ q, treasuryId, startLedger: 6_252_600, ...rpc });
    expect(again.fromLedger).toBe(LATEST + 1 - REREAD_LEDGERS);
    expect(again.recorded).toBe(0);
  });

  it("skips when a sync ran moments ago", async () => {
    const rpc = recordedRpc();
    await syncTreasury({ q, treasuryId, startLedger: 6_252_600, ...rpc });
    const calls = rpc.calls.length;
    const r = await syncTreasury({ q, treasuryId, startLedger: 6_252_600, throttleMs: 60_000, ...rpc });

    expect(r.skipped).toBe("throttled");
    expect(rpc.calls.length).toBe(calls);
  });
});
