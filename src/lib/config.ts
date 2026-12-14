// Server configuration, read and validated once. Fails loudly on a missing value rather
// than running against the wrong network or treasury.

/** Stellar Asset Contracts on testnet that a treasury can be paid in. */
export const TESTNET_ASSETS = {
  XLM: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
  // Circle's testnet USDC (issuer GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5)
  USDC: "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
} as const;

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set`);
  return v;
}

export function serverConfig() {
  const treasury = required("TREASURY_CONTRACT_ID");
  if (!/^C[A-Z2-7]{55}$/.test(treasury)) throw new Error("TREASURY_CONTRACT_ID is not a contract address");
  const startLedger = Number(required("TREASURY_START_LEDGER"));
  if (!Number.isInteger(startLedger) || startLedger <= 0) throw new Error("TREASURY_START_LEDGER must be a ledger number");
  return {
    rpcUrl: process.env.STELLAR_RPC_URL ?? "https://soroban-testnet.stellar.org",
    network: "testnet" as const,
    treasury,
    treasuryName: process.env.TREASURY_NAME ?? "Main treasury",
    startLedger,
    assets: Object.values(TESTNET_ASSETS) as string[],
  };
}
