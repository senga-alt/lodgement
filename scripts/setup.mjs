// One-time setup for a local run: your own treasury on Stellar testnet, and the .env.local that
// points the app at it. No Rust, Stellar CLI or database account needed.
//
//   npm run setup        then   npm run dev
//
// It makes two testnet keys (an owner and an operator), funds them from Friendbot, and deploys a
// new treasury from the same contract code as https://lodgement.vercel.app's (read from the
// chain by its id, so it is the code in contracts/treasury). The owner then gives the operator
// a refund cap of 1.00 XLM and 1.00 USDC a day. With no DATABASE_URL, the app keeps its books in
// a Postgres that runs inside it (PGlite, in .lodgement/pgdata). Testnet money has no value.
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { Keypair, Networks, contract, rpc } from "@stellar/stellar-sdk";

const RPC_URL = "https://soroban-testnet.stellar.org";
const PASSPHRASE = Networks.TESTNET;
/** The deployed demo treasury: its code is what this script deploys again. */
const SOURCE_TREASURY = "CCIHRRIABODBQLKSXCRD3GYPH5OZ5KMKEA7RVYQJ4AYXEHICGWT62SGG";
const ASSETS = {
  XLM: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
  USDC: "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
};
const DAILY_CAP = 10_000_000n; // 1.00 in stroops (7 decimals)

const force = process.argv.includes("--force");
if (existsSync(".env.local") && !force) {
  console.error(".env.local already exists. Run `npm run dev`, or `npm run setup -- --force` to make a new treasury.");
  process.exit(1);
}

const step = (s) => console.log(`- ${s}`);
const server = new rpc.Server(RPC_URL);

async function fund(kp) {
  const res = await fetch(`https://friendbot.stellar.org?addr=${kp.publicKey()}`);
  if (!res.ok) throw new Error(`Friendbot refused to fund ${kp.publicKey()} (${res.status}). Try again in a minute.`);
}

const signer = (kp) => ({ publicKey: kp.publicKey(), ...contract.basicNodeSigner(kp, PASSPHRASE) });
const options = (kp) => ({ rpcUrl: RPC_URL, networkPassphrase: PASSPHRASE, restore: true, ...signer(kp) });

try {
  const owner = Keypair.random();
  const operator = Keypair.random();
  step("Funding an owner and an operator key from Friendbot (testnet)");
  await Promise.all([fund(owner), fund(operator)]);

  step(`Reading the treasury contract's code from ${SOURCE_TREASURY.slice(0, 4)}…${SOURCE_TREASURY.slice(-4)}`);
  const wasm = await server.getContractWasmByContractId(SOURCE_TREASURY);
  const wasmHash = createHash("sha256").update(wasm).digest("hex");

  const { sequence: startLedger } = await server.getLatestLedger();
  step("Deploying your treasury");
  const deploy = await contract.Client.deploy({ owner: owner.publicKey() }, { ...options(owner), wasmHash, format: "hex" });
  const deployed = (await deploy.signAndSend()).result;
  const treasury = deployed.options.contractId;

  const asOwner = await contract.Client.from({ ...options(owner), contractId: treasury });
  step("Making the operator key the treasury's refund key");
  await (await asOwner.set_operator({ operator: operator.publicKey() })).signAndSend();
  for (const [code, token] of Object.entries(ASSETS)) {
    step(`Capping its refunds at 1.00 ${code} a day`);
    await (await asOwner.set_refund_cap({ token, cap: DAILY_CAP })).signAndSend();
  }

  const read = await contract.Client.from({ rpcUrl: RPC_URL, networkPassphrase: PASSPHRASE, contractId: treasury, publicKey: owner.publicKey() });
  const check = (await read.operator()).result;
  if (check !== operator.publicKey()) throw new Error("The treasury didn't report the operator it was given.");

  mkdirSync(".lodgement", { recursive: true });
  writeFileSync(
    ".lodgement/keys.json",
    JSON.stringify({ network: "testnet", treasury, owner: { public: owner.publicKey(), secret: owner.secret() }, operator: { public: operator.publicKey() } }, null, 2) + "\n",
    { mode: 0o600 },
  );
  writeFileSync(
    ".env.local",
    [
      "# Written by npm run setup: a local run on Stellar testnet. Never commit this file.",
      "# No DATABASE_URL: the books live in .lodgement/pgdata (PGlite).",
      `TREASURY_CONTRACT_ID=${treasury}`,
      `TREASURY_START_LEDGER=${startLedger}`,
      "TREASURY_NAME=Your local treasury",
      `OPERATOR_SECRET=${operator.secret()}`,
      `CRON_SECRET=${randomBytes(24).toString("hex")}`,
      "",
    ].join("\n"),
    { mode: 0o600 },
  );

  console.log(`\nYour treasury: ${treasury}`);
  console.log(`  https://stellar.expert/explorer/testnet/contract/${treasury}`);
  console.log("The owner key is in .lodgement/keys.json (testnet only). Now run: npm run dev");
} catch (e) {
  console.error(`\nSetup stopped: ${e instanceof Error ? e.message : e}`);
  console.error("Nothing was written. Check your connection to soroban-testnet.stellar.org and friendbot.stellar.org, then run it again.");
  process.exit(1);
}
