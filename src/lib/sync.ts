// One sync of the configured treasury, wired to the real database and RPC.
import { serverConfig } from "./config";
import { db } from "./db";
import { syncTreasury, syncTreasuryEvents, type SyncResult } from "./indexer";
import { ensureTreasury } from "./ledger";
import { ledgerRange, rpcServer, treasuryOwnEvents, treasuryTransfers } from "./rpc";

export async function syncNow(throttleMs: number): Promise<SyncResult & { treasury: string; treasuryEvents: SyncResult }> {
  const c = serverConfig();
  const q = db();
  const server = rpcServer(c.rpcUrl);
  const treasuryId = await ensureTreasury(q, { contractId: c.treasury, network: c.network, name: c.treasuryName });
  const latestLedger = ledgerRange(server);
  const base = { q, treasuryId, startLedger: c.startLedger, throttleMs, latestLedger };
  // Payments in, then the treasury's own refunds and payouts.
  const credits = await syncTreasury({ ...base, fetchEvents: treasuryTransfers(server, c.treasury, c.assets) });
  const treasuryEvents = await syncTreasuryEvents({ ...base, fetchEvents: treasuryOwnEvents(server, c.treasury) });
  return { ...credits, recorded: credits.recorded + treasuryEvents.recorded, treasury: c.treasury, treasuryEvents };
}
