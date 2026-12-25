import { getAddress, isAddress, parseAbi, type Address, type Hex } from "viem";
import type { Deployment } from "./remittance.ts";

/**
 * What the app asks the relay server to submit. The server pays the gas and nothing else:
 * every request carries a signature that the chain checks, so the server cannot change an
 * amount or a receiver, and a request that would fail is refused before any gas is spent.
 */
export type RelayRequest =
  | { action: "transfer"; from: Address; to: Address; amount: string; validBefore: string; nonce: Hex; signature: Hex }
  | { action: "create"; sender: Address; amount: string; claimKey: Address; expiresAt: string; validBefore: string; signature: Hex }
  | { action: "claim"; id: Hex; recipient: Address; signature: Hex }
  | { action: "cancel"; id: Hex; signature: Hex }
  | { action: "refund"; id: Hex };

export const escrowAbi = parseAbi([
  "function create(address sender, uint256 amount, address claimKey, uint64 expiresAt, uint256 validAfter, uint256 validBefore, uint8 v, bytes32 r, bytes32 s) returns (bytes32 id)",
  "function claim(bytes32 id, address recipient, bytes signature)",
  "function cancel(bytes32 id, bytes signature)",
  "function refundExpired(bytes32 id)",
  "function remittances(bytes32 id) view returns (address sender, uint64 expiresAt, uint8 status, address claimKey, uint256 amount)",
  "error ZeroValue()",
  "error BadExpiry()",
  "error AlreadyExists()",
  "error NotPending()",
  "error Expired()",
  "error NotExpired()",
  "error BadSignature()",
]);

export const usdcAbi = parseAbi([
  "function transferWithAuthorization(address from, address to, uint256 value, uint256 validAfter, uint256 validBefore, bytes32 nonce, uint8 v, bytes32 r, bytes32 s)",
]);

/** Order of the contract's Status enum. */
export const LINK_STATUS = ["none", "waiting", "claimed", "returned"] as const;

const hex = (bytes: number) => new RegExp(`^0x[0-9a-fA-F]{${bytes * 2}}$`);
const uint = (v: unknown): v is string => typeof v === "string" && /^(0|[1-9]\d{0,38})$/.test(v);
const addr = (v: unknown): v is Address => typeof v === "string" && isAddress(v);
const word = (v: unknown): v is Hex => typeof v === "string" && hex(32).test(v);
const sig = (v: unknown): v is Hex => typeof v === "string" && hex(65).test(v);

/** Accepts exactly the known shapes and drops every other field. */
export function parseRelayRequest(input: unknown): RelayRequest | null {
  if (typeof input !== "object" || input === null) return null;
  const x = input as Record<string, unknown>;
  switch (x.action) {
    case "transfer":
      return addr(x.from) && addr(x.to) && uint(x.amount) && x.amount !== "0" && uint(x.validBefore) && word(x.nonce) && sig(x.signature)
        ? { action: "transfer", from: getAddress(x.from), to: getAddress(x.to), amount: x.amount, validBefore: x.validBefore, nonce: x.nonce, signature: x.signature }
        : null;
    case "create":
      return addr(x.sender) && uint(x.amount) && x.amount !== "0" && addr(x.claimKey) && uint(x.expiresAt) && x.expiresAt.length < 15 && uint(x.validBefore) && sig(x.signature)
        ? { action: "create", sender: getAddress(x.sender), amount: x.amount, claimKey: getAddress(x.claimKey), expiresAt: x.expiresAt, validBefore: x.validBefore, signature: x.signature }
        : null;
    case "claim":
      return word(x.id) && addr(x.recipient) && sig(x.signature)
        ? { action: "claim", id: x.id, recipient: getAddress(x.recipient), signature: x.signature }
        : null;
    case "cancel":
      return word(x.id) && sig(x.signature) ? { action: "cancel", id: x.id, signature: x.signature } : null;
    case "refund":
      return word(x.id) ? { action: "refund", id: x.id } : null;
    default:
      return null;
  }
}

const split = (s: Hex) => {
  const v = Number.parseInt(s.slice(130), 16);
  return { r: s.slice(0, 66) as Hex, s: `0x${s.slice(66, 130)}` as Hex, v: v < 27 ? v + 27 : v };
};

/** The one contract call that a request stands for. */
export function relayCall(d: Deployment, q: RelayRequest) {
  switch (q.action) {
    case "transfer": {
      const { v, r, s } = split(q.signature);
      return { address: d.usdc, abi: usdcAbi, functionName: "transferWithAuthorization", args: [q.from, q.to, BigInt(q.amount), 0n, BigInt(q.validBefore), q.nonce, v, r, s] } as const;
    }
    case "create": {
      const { v, r, s } = split(q.signature);
      return { address: d.escrow, abi: escrowAbi, functionName: "create", args: [q.sender, BigInt(q.amount), q.claimKey, BigInt(q.expiresAt), 0n, BigInt(q.validBefore), v, r, s] } as const;
    }
    case "claim":
      return { address: d.escrow, abi: escrowAbi, functionName: "claim", args: [q.id, q.recipient, q.signature] } as const;
    case "cancel":
      return { address: d.escrow, abi: escrowAbi, functionName: "cancel", args: [q.id, q.signature] } as const;
    case "refund":
      return { address: d.escrow, abi: escrowAbi, functionName: "refundExpired", args: [q.id] } as const;
  }
}
