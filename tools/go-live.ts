/**
 * Puts Vornex on the real Base Sepolia test network, then makes real payments between the
 * showcase wallets. Safe to run again: finished steps are skipped.
 *   node tools/go-live.ts            (add RPC_URL=http://127.0.0.1:8545 to rehearse on a local copy)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createPublicClient, createWalletClient, defineChain, erc20Abi, formatEther, formatUnits, getContractAddress, http, type Address, type Hex } from "../core/node_modules/viem/_esm/index.js";
import { privateKeyToAccount } from "../core/node_modules/viem/_esm/accounts/index.js";
import { accountFromPhrase, createClaimKey, createTypedData, randomNonce, relayCall, remittanceId, signClaim, transferTypedData } from "../core/src/index.ts";
import { PEOPLE, phraseFromEnv } from "./showcase.ts";

const RPC = process.env.RPC_URL ?? "https://sepolia.base.org";
const USDC: Address = "0x036CbD53842c5426634e7929541eC2318f3dCF7e";
const env = readFileSync(new URL("../.env", import.meta.url), "utf8");
const relayer = privateKeyToAccount(/RELAYER_PRIVATE_KEY="?(0x[0-9a-fA-F]{64})/.exec(env)![1] as Hex);
const phrase = phraseFromEnv()!;
const people = Object.fromEntries(["me", ...PEOPLE].map((n, i) => [n, accountFromPhrase(phrase, i)]));

const chain = defineChain({ id: 84532, name: "Base Sepolia", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [RPC] } } });
const read = createPublicClient({ chain, transport: http(RPC) });
const wallet = createWalletClient({ account: relayer, chain, transport: http(RPC) });
const escrow = getContractAddress({ from: relayer.address, nonce: 0n });
const d = { chainId: 84532, escrow, usdc: USDC };
const balance = (a: Address) => read.readContract({ address: USDC, abi: erc20Abi, functionName: "balanceOf", args: [a] });
const now = async () => (await read.getBlock()).timestamp; // the chain's clock, not this computer's
const log: { what: string; hash: Hex }[] = [];

async function settle(what: string, hash: Hex) {
  const r = await read.waitForTransactionReceipt({ hash });
  if (r.status !== "success") throw new Error(`${what} failed: ${hash}`);
  log.push({ what, hash });
  console.log(`${what.padEnd(34)} ${hash}`);
  return hash;
}
const relay = async (what: string, q: Parameters<typeof relayCall>[1]) => {
  const call = relayCall(d, q) as any;
  await read.simulateContract({ ...call, account: relayer });
  return settle(what, await wallet.writeContract(call));
};
/** Signed by the sender, paid for by the relayer: exactly what the app does. */
async function pay(from: string, to: string, dollars: number) {
  const a = people[from]!, t = { from: a.address, to: people[to]!.address, amount: BigInt(Math.round(dollars * 1e6)), validBefore: (await now()) + 1800n, nonce: randomNonce() };
  const signature = await a.signTypedData(transferTypedData(d, t));
  await relay(`${from} pays ${to} $${dollars}`, { action: "transfer", from: t.from, to: t.to, amount: t.amount.toString(), validBefore: t.validBefore.toString(), nonce: t.nonce, signature });
}
async function link(dollars: number, hours: bigint, receiver?: string) {
  const me = people.me!, key = createClaimKey(), expiresAt = (await now()) + hours * 3600n;
  const terms = { sender: me.address, amount: BigInt(Math.round(dollars * 1e6)), claimKey: key.address, expiresAt, validBefore: (await now()) + 1800n };
  const signature = await me.signTypedData(createTypedData(d, terms));
  await relay(`me sends a $${dollars} link`, { action: "create", sender: me.address, amount: terms.amount.toString(), claimKey: key.address, expiresAt: expiresAt.toString(), validBefore: terms.validBefore.toString(), signature });
  if (!receiver) return;
  const id = remittanceId(me.address, key.address), recipient = people[receiver]!.address;
  await relay(`${receiver} claims it`, { action: "claim", id, recipient, signature: await signClaim(d, key.secret, id, recipient) });
}

const gas = await read.getBalance({ address: relayer.address }), money = await balance(people.me!.address);
console.log(`relayer ${relayer.address}: ${formatEther(gas)} ETH\nwallet  ${people.me!.address}: ${formatUnits(money, 6)} USDC\nescrow  ${escrow}`);
if (gas === 0n) { console.log("Waiting for test ETH on the relayer address."); process.exit(1); }

const code = await read.getCode({ address: escrow });
if (!code || code === "0x") {
  if (await read.getTransactionCount({ address: relayer.address }) !== 0) throw new Error("The relayer's first transaction was not the contract");
  const { abi, bytecode } = JSON.parse(readFileSync(new URL("../contracts/build/VornexEscrow.json", import.meta.url), "utf8"));
  await settle("contract deployed", await wallet.deployContract({ abi, bytecode, args: [USDC] }));
} else console.log("contract is already there");

if (money < 15_000_000n) console.log("The wallet needs 15 test USDC for the payments. Skipped.");
else {
  await pay("me", "bilal", 3.5); await pay("me", "hira", 2.25); await pay("me", "sana", 1.75);
  await pay("bilal", "me", 1.2); await link(2, 24n, "ammi"); await pay("sana", "me", 0.85); await link(1.5, 168n);
}
if (log.length && !RPC.includes("127.0.0.1")) writeFileSync(new URL("../docs/transactions.json", import.meta.url), `${JSON.stringify({ escrow, network: "Base Sepolia", at: new Date().toISOString(), transactions: log }, null, 2)}\n`);
