// The indexer: reads Stellar Asset Contract transfer events that credit the treasury, and
// records each one in the books. Idempotent: events already recorded are skipped, so it is
// safe to run from several places at once (the pay page, the console, the daily cron).
import { recordCredit, recordDebit, type Query } from "./ledger";
import { parseTransfer, parseTreasuryEvent, type RawEvent } from "./stellar";

/** RPC rejects getEvents ranges wider than 10,000 ledgers. */
export const MAX_WINDOW = 10_000;
const PAGE = 200;

export type EventPage = {
  events: RawEvent[];
  cursor: string;
  latestLedger: number;
  oldestLedger: number;
};

/**
 * One getEvents call for transfers into the treasury: either a window [startLedger, endLedger)
 * (endLedger is exclusive, verified on testnet) or the next page after `cursor`.
 */
export type FetchEvents = (
  req: { startLedger: number; endLedger: number } | { cursor: string },
  limit: number,
) => Promise<EventPage>;

export type SyncResult = {
  fromLedger: number;
  toLedger: number;
  read: number;
  recorded: number;
  /** Ledgers RPC no longer holds that we never read; non-zero means events may be missing. */
  gap: { from: number; to: number } | null;
  skipped?: "throttled";
};

type StreamOpts = {
  q: Query;
  fetchEvents: FetchEvents;
  latestLedger: () => Promise<{ latest: number; oldest: number }>;
  treasuryId: string;
  /** Where to start when there is no cursor yet: the ledger the treasury was deployed in. */
  startLedger: number;
  /** Skip if the cursor moved less than this many ms ago. */
  throttleMs?: number;
};

/**
 * Read one stream of events from its cursor to the newest ledger, handing each to `handle`
 * (which returns true if it recorded something new), then move the cursor forward.
 */
async function syncStream(
  opts: StreamOpts & { stream: "credits" | "treasury"; handle: (raw: RawEvent) => Promise<boolean> },
): Promise<SyncResult> {
  const { q, treasuryId, stream } = opts;

  const [cur] = await q<{ last_ledger: number; fresh: boolean }>(
    `select last_ledger,
            (now() - updated_at) < ($3::int * interval '1 millisecond') as fresh
     from indexer_cursors where treasury_id = $1 and stream = $2`,
    [treasuryId, stream, opts.throttleMs ?? 0],
  );
  if (cur?.fresh) {
    return { fromLedger: cur.last_ledger, toLedger: cur.last_ledger, read: 0, recorded: 0, gap: null, skipped: "throttled" };
  }

  const { latest, oldest } = await opts.latestLedger();
  let from = cur ? Number(cur.last_ledger) + 1 : opts.startLedger;
  let gap: SyncResult["gap"] = null;
  if (from < oldest) {
    gap = { from, to: oldest - 1 };
    from = oldest;
  }

  let read = 0;
  let recorded = 0;
  // Read up to and including `latest`: windows are [start, end) with end exclusive.
  for (let start = from; start <= latest; start += MAX_WINDOW) {
    const end = Math.min(start + MAX_WINDOW, latest + 1);
    let page = await opts.fetchEvents({ startLedger: start, endLedger: end }, PAGE);
    for (;;) {
      for (const raw of page.events) {
        if (raw.ledger >= end) continue; // a cursor page can run past the window
        read++;
        if (await opts.handle(raw)) recorded++;
      }
      if (page.events.length < PAGE) break;
      page = await opts.fetchEvents({ cursor: page.cursor }, PAGE);
    }
  }

  // Only ever move forward, even if two syncs finish out of order.
  if (latest >= from) {
    await q(
      `insert into indexer_cursors (treasury_id, stream, last_ledger) values ($1, $2, $3)
       on conflict (treasury_id, stream) do update
         set last_ledger = greatest(indexer_cursors.last_ledger, excluded.last_ledger),
             updated_at = now()`,
      [treasuryId, stream, latest],
    );
  }

  return { fromLedger: from, toLedger: latest, read, recorded, gap };
}

/** Stellar Asset Contract transfers into the treasury: payments, booked as credits. */
export function syncTreasury(opts: StreamOpts): Promise<SyncResult> {
  return syncStream({
    ...opts,
    stream: "credits",
    handle: async (raw) => {
      const t = parseTransfer(raw);
      return !!t && !!(await recordCredit(opts.q, opts.treasuryId, t, raw));
    },
  });
}

/** The treasury contract's own events: refunds and payouts, booked as debits. */
export function syncTreasuryEvents(opts: StreamOpts): Promise<SyncResult> {
  return syncStream({
    ...opts,
    stream: "treasury",
    handle: async (raw) => {
      const d = parseTreasuryEvent(raw);
      return !!d && !!(await recordDebit(opts.q, opts.treasuryId, d, raw));
    },
  });
}
