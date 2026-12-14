// Stellar RPC, adapted to the indexer's FetchEvents shape (topics and value as base64 XDR,
// the same shape the books store as the raw event).
import { Address, rpc, type xdr } from "@stellar/stellar-sdk";
import type { FetchEvents } from "./indexer";
import type { RawEvent } from "./stellar";

const b64 = (v: xdr.ScVal) => v.toXdr("base64");

export function rpcServer(url: string) {
  return new rpc.Server(url);
}

/** Transfers of the given assets whose recipient is the treasury. */
export function treasuryTransfers(server: rpc.Server, treasury: string, assets: string[]): FetchEvents {
  const to = b64(Address.fromString(treasury).toScVal());
  return contractEvents(server, [{ type: "contract", contractIds: assets, topics: [["*", "*", to, "*"]] }]);
}

/** Everything the treasury contract itself emits (refunds, payouts, its setup). */
export function treasuryOwnEvents(server: rpc.Server, treasury: string): FetchEvents {
  return contractEvents(server, [{ type: "contract", contractIds: [treasury] }]);
}

function contractEvents(server: rpc.Server, filters: rpc.Api.EventFilter[]): FetchEvents {
  return async (req, limit) => {
    const r =
      "cursor" in req
        ? await server.getEvents({ cursor: req.cursor, filters, limit })
        : await server.getEvents({ startLedger: req.startLedger, endLedger: req.endLedger, filters, limit });
    return {
      cursor: r.cursor,
      latestLedger: r.latestLedger,
      oldestLedger: r.oldestLedger,
      events: r.events.map(
        (e): RawEvent => ({
          id: e.id,
          ledger: e.ledger,
          ledgerClosedAt: e.ledgerClosedAt,
          contractId: e.contractId?.toString() ?? "",
          txHash: e.txHash,
          topic: e.topic.map(b64),
          value: b64(e.value),
        }),
      ),
    };
  };
}

/** The newest ledger, and the oldest one RPC still holds events for. */
export function ledgerRange(server: rpc.Server) {
  return async () => {
    const h = await server.getHealth();
    return { latest: h.latestLedger, oldest: h.oldestLedger };
  };
}
