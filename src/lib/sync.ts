// One sync of the configured treasury, wired to the real database and RPC.
import { serverConfig } from "./config";
import { db } from "./db";
import { syncTreasury, type SyncResult } from "./indexer";
import { ensureTreasury } from "./ledger";
import { ledgerRange, rpcServer, treasuryTransfers } from "./rpc";

export async function syncNow(throttleMs: number): Promise<SyncResult & { treasury: string }> {
  const c = serverConfig();
  const q = db();
  const server = rpcServer(c.rpcUrl);
  const treasuryId = await ensureTreasury(q, { contractId: c.treasury, network: c.network, name: c.treasuryName });
  const result = await syncTreasury({
    q,
    treasuryId,
    startLedger: c.startLedger,
    throttleMs,
    fetchEvents: treasuryTransfers(server, c.treasury, c.assets),
    latestLedger: ledgerRange(server),
  });
  return { ...result, treasury: c.treasury };
}
