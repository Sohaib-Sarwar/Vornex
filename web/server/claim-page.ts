import { createPublicClient, formatUnits, http, type Address } from "viem";
import { escrowAbi, LINK_STATUS, parseClaimLink } from "../../core/src/index.ts";

/**
 * Runs in the browser. The secret after the # is never sent to any server: this page only
 * looks up the payment's public number on the chain and hands the link to the app.
 */
const $ = (id: string) => document.getElementById(id)!;
const say = (text: string) => { $("line").textContent = text; };
const link = parseClaimLink(location.href);

async function run() {
  if (!link) { $("sum").textContent = "Not a money link"; return say("Check that you copied all of it."); }
  const open = $("open") as HTMLAnchorElement;
  open.href = `vornex://claim${location.hash}`;
  open.hidden = false;
  const { live, escrow } = (await fetch("/api/status").then((r) => r.json())) as { live: boolean; escrow: Address | null };
  if (!live || !escrow) return say("Vornex’s server is offline. The money is safe, try later.");
  const chain = createPublicClient({ transport: http("https://sepolia.base.org") });
  const [, expiresAt, status, , amount] = await chain.readContract({ address: escrow, abi: escrowAbi, functionName: "remittances", args: [link.id] });
  if (amount > 0n) $("sum").textContent = `$${Number(formatUnits(amount, 6)).toLocaleString("en-US", { minimumFractionDigits: 2 })}`;
  const kind = LINK_STATUS[status];
  const late = Number(expiresAt) * 1000 < Date.now();
  if (kind !== "waiting" || late) open.hidden = true;
  say(kind === "none" ? "No payment found for this link." : kind === "claimed" ? "Already claimed." : kind === "returned" || late ? "This link has expired." : `Test money. Claim it before ${new Date(Number(expiresAt) * 1000).toLocaleString("en-GB", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}.`);
}
run().catch(() => say("Couldn’t check the link. Open it in the app."));
