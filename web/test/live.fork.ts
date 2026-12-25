/**
 * The whole money path against the real USDC contract, on a local copy of Base Sepolia:
 *   npx hardhat node --network baseSepoliaFork     (in contracts/)
 *   node test/live.fork.ts                         (here)
 * The relayer key is made up on the spot. Nothing touches the real network.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
registerHooks({ resolve: (s, c, next) => { try { return next(s, c); } catch { try { return next(`${s}.ts`, c); } catch { return next(s, { ...c, parentURL: import.meta.url }); } } } });

const RPC = "http://127.0.0.1:8545";
process.env.EXPO_PUBLIC_RPC_URL = RPC;
const { createWalletClient, encodeAbiParameters, http, keccak256, parseEther, toHex } = await import("viem");
const { generatePrivateKey, privateKeyToAccount } = await import("viem/accounts");
const { readChain, loadBalances, USDC_ADDRESS, waitFor, readContractFacts } = await import("../../app/src/lib/chain.ts");
const { poolQuote, poolSwap } = await import("../../app/src/lib/uniswap.ts");
const { minimumOut } = await import("../../app/src/lib/swap.ts");
const core = await import("../../core/src/index.ts");
const { handle } = await import("../server/api.ts");

const rpc = (method: string, params: unknown[]) => fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }).then((r) => r.json()) as Promise<any>;
const relayer = privateKeyToAccount(generatePrivateKey());
const sender = privateKeyToAccount(generatePrivateKey());
const receiver = privateKeyToAccount(generatePrivateKey());
const thief = privateKeyToAccount(generatePrivateKey());
const env = { RELAYER_PRIVATE_KEY: undefined as string | undefined, RPC_URL: RPC };

const giveUsdc = async (to: string, amount: bigint) => {
  const slot = keccak256(encodeAbiParameters([{ type: "address" }, { type: "uint256" }], [to as `0x${string}`, 9n]));
  await rpc("hardhat_setStorageAt", [USDC_ADDRESS, slot, toHex(amount, { size: 32 })]);
};
const usdc = async (a: `0x${string}`) => (await loadBalances(a)).usdc;
let step = 0;
const ok = (what: string) => console.log(`ok ${++step}  ${what}`);
const post = async (body: unknown) => {
  const r = await handle(new Request("http://localhost/api/relay", { method: "POST", body: JSON.stringify(body), headers: { "x-real-ip": String(Math.random()) } }), env);
  return { status: r.status, ...((await r.json()) as { hash?: `0x${string}`; error?: string }) };
};
const must = async (body: unknown) => { const r = await post(body); assert.ok(r.hash, JSON.stringify(r)); assert.ok(await waitFor(r.hash)); };
const now = async () => (await readChain.getBlock()).timestamp;

const { default: artifact } = JSON.parse(`{"default":${fs.readFileSync(process.env.ARTIFACT!, "utf8")}}`);
const key = generatePrivateKey();
const payer = privateKeyToAccount(key);
await rpc("hardhat_setBalance", [payer.address, toHex(parseEther("0.05"))]);
env.RELAYER_PRIVATE_KEY = key;
const status = async () => (await handle(new Request("http://localhost/api/status"), env)).json() as Promise<{ live: boolean; escrow: `0x${string}` }>;
assert.equal((await status()).live, false);
ok("server says it is offline until the contract exists");

const wallet = createWalletClient({ account: payer, chain: readChain.chain, transport: http(RPC) });
await waitFor(await wallet.deployContract({ abi: artifact.abi, bytecode: artifact.bytecode, args: [USDC_ADDRESS] }));
const { getContractAddress } = await import("viem");
const escrow = getContractAddress({ from: payer.address, nonce: 0n });
await new Promise((r) => setTimeout(r, 30_100)); // the server remembers "offline" for 30 seconds
assert.deepEqual(await status(), { live: true, escrow, ai: false });
ok("contract deployed at the address worked out in advance, server goes live by itself");

const d = { chainId: 84532, escrow, usdc: USDC_ADDRESS };
await giveUsdc(sender.address, 100_000_000n);
assert.equal(await usdc(sender.address), 100_000_000n);

const t = { from: sender.address, to: receiver.address, amount: 5_000_000n, validBefore: (await now()) + 1800n, nonce: core.randomNonce() };
const sig = await sender.signTypedData(core.transferTypedData(d, t));
const transfer = { action: "transfer", from: t.from, to: t.to, amount: "5000000", validBefore: String(t.validBefore), nonce: t.nonce, signature: sig };
assert.equal((await post({ ...transfer, to: thief.address })).error, "REFUSED");
assert.equal((await post({ ...transfer, amount: "50000000" })).error, "REFUSED");
await must(transfer);
assert.equal(await usdc(receiver.address), 5_000_000n);
assert.equal((await post(transfer)).error, "REFUSED");
ok("gas-free transfer: a changed receiver, changed amount and a replay are all refused");

const link = async (amount: bigint, hours = 24n) => {
  const k = core.createClaimKey();
  const terms = { sender: sender.address, amount, claimKey: k.address, expiresAt: (await now()) + hours * 3600n, validBefore: (await now()) + 1800n };
  const signature = await sender.signTypedData(core.createTypedData(d, terms));
  await must({ action: "create", sender: terms.sender, amount: String(amount), claimKey: k.address, expiresAt: String(terms.expiresAt), validBefore: String(terms.validBefore), signature });
  return { id: core.remittanceId(sender.address, k.address), secret: k.secret };
};
const read = async (id: `0x${string}`) => { const r = await readChain.readContract({ address: escrow, abi: core.escrowAbi, functionName: "remittances", args: [id] }); return { status: core.LINK_STATUS[r[2]], amount: r[4] }; };

const a = await link(20_000_000n);
const opened = core.parseClaimLink(core.buildClaimLink("https://vornex-wallet.vercel.app", a.id, a.secret))!;
assert.deepEqual(await read(opened.id), { status: "waiting", amount: 20_000_000n });
const claimSig = await core.signClaim(d, opened.secret, opened.id, receiver.address);
assert.equal((await post({ action: "claim", id: a.id, recipient: thief.address, signature: claimSig })).error, "REFUSED");
await must({ action: "claim", id: a.id, recipient: receiver.address, signature: claimSig });
assert.equal(await usdc(receiver.address), 25_000_000n);
assert.equal((await read(a.id)).status, "claimed");
assert.equal((await post({ action: "claim", id: a.id, recipient: receiver.address, signature: claimSig })).error, "REFUSED");
ok("money link: claimed by a brand-new wallet with no gas; a stolen signature and a second claim are refused");

const b = await link(10_000_000n);
const thiefSig = await thief.signTypedData(core.cancelTypedData(d, b.id));
assert.equal((await post({ action: "cancel", id: b.id, signature: thiefSig })).error, "REFUSED");
await must({ action: "cancel", id: b.id, signature: await sender.signTypedData(core.cancelTypedData(d, b.id)) });
assert.equal((await read(b.id)).status, "returned");
ok("cancel: only the sender can, and the money comes back");

const c = await link(7_000_000n, 2n);
assert.equal((await post({ action: "refund", id: c.id })).error, "REFUSED");
await rpc("evm_increaseTime", [7300]); await rpc("evm_mine", []);
const late = await core.signClaim(d, c.secret, c.id, receiver.address);
assert.equal((await post({ action: "claim", id: c.id, recipient: receiver.address, signature: late })).error, "REFUSED");
await must({ action: "refund", id: c.id });
assert.equal(await usdc(sender.address), 75_000_000n);
assert.equal(await usdc(escrow), 0n);
ok("refund: refused early, a late claim is refused, then the full amount returns and the contract is empty");

await rpc("hardhat_setBalance", [sender.address, toHex(parseEther("0.01"))]);
await rpc("evm_setNextBlockTimestamp", [Math.max(Number(await now()) + 1, Math.floor(Date.now() / 1000))]).catch(() => {});
const before = await loadBalances(sender.address);
const quote = await poolQuote("usdc", 10_000_000n);
const skew = Number(await now()) - Math.floor(Date.now() / 1000);
if (skew > 0) { const real = Date.now; Date.now = () => real() + (skew + 5) * 1000; }
const first = BigInt(await readChain.getTransactionCount(sender));
assert.ok(await waitFor(await poolSwap(sender, "usdc", 10_000_000n, quote)));
let gas = 0n; // approve + swap, taken from the receipts
for (let n = await readChain.getBlockNumber(), found = 0n; found < BigInt(await readChain.getTransactionCount(sender)) - first; n--)
  for (const hash of (await readChain.getBlock({ blockNumber: n })).transactions) {
    const r = await readChain.getTransactionReceipt({ hash });
    if (r.from === sender.address.toLowerCase()) { gas += r.gasUsed * r.effectiveGasPrice + BigInt((r as { l1Fee?: string }).l1Fee ?? 0); found++; }
  }
const after = await loadBalances(sender.address);
assert.equal(before.usdc - after.usdc, 10_000_000n);
assert.ok(after.eth - before.eth + gas >= minimumOut(quote), `got ${after.eth - before.eth + gas}, wanted ${minimumOut(quote)}`);
const back = await poolQuote("eth", 100_000_000_000_000n);
assert.ok(await waitFor(await poolSwap(sender, "eth", 100_000_000_000_000n, back)));
assert.ok((await usdc(sender.address)) - after.usdc >= minimumOut(back));
await assert.rejects(poolSwap(sender, "usdc", 10_000_000n, quote * 2n));
ok("swap: USDC to ETH and back on the real Uniswap pool, and refused when the price is worse than agreed");

const facts = await readContractFacts(escrow, sender.address);
assert.equal(facts?.token, null);
assert.equal((await readContractFacts(USDC_ADDRESS, sender.address))?.token?.symbol, "USDC");
assert.equal(await readContractFacts(thief.address, sender.address), null);
ok("contract reader tells a token, another contract and a wallet apart");
console.log("ALL PASSED");
