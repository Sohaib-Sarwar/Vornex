import { bytesToHex, randomBytes } from "@noble/hashes/utils.js";
import { encodeAbiParameters, keccak256, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";

export interface Deployment {
  chainId: number;
  escrow: Address;
  usdc: Address;
}

export interface EscrowTerms {
  sender: Address;
  /** USDC base units: 1 USDC = 1_000_000n. */
  amount: bigint;
  claimKey: Address;
  expiresAt: bigint;
  validBefore: bigint;
}

/** A one-time key. Its address goes on chain; its secret travels only in the claim link. */
export function createClaimKey(): { secret: Hex; address: Address } {
  const secret: Hex = `0x${bytesToHex(randomBytes(32))}`;
  return { secret, address: privateKeyToAccount(secret).address };
}

export const remittanceId = (sender: Address, claimKey: Address): Hex =>
  keccak256(encodeAbiParameters([{ type: "address" }, { type: "address" }], [sender, claimKey]));

/** Must match VornexEscrow.authorizationNonce. */
export const authorizationNonce = (d: Deployment, claimKey: Address, expiresAt: bigint): Hex =>
  keccak256(
    encodeAbiParameters(
      [{ type: "uint256" }, { type: "address" }, { type: "address" }, { type: "uint64" }],
      [BigInt(d.chainId), d.escrow, claimKey, expiresAt],
    ),
  );

/** What the sender signs to lock the money. One signature, no token approval left behind. */
export const createTypedData = (d: Deployment, t: EscrowTerms) =>
  ({
    domain: { name: "USDC", version: "2", chainId: d.chainId, verifyingContract: d.usdc },
    types: {
      ReceiveWithAuthorization: [
        { name: "from", type: "address" },
        { name: "to", type: "address" },
        { name: "value", type: "uint256" },
        { name: "validAfter", type: "uint256" },
        { name: "validBefore", type: "uint256" },
        { name: "nonce", type: "bytes32" },
      ],
    },
    primaryType: "ReceiveWithAuthorization",
    message: {
      from: t.sender,
      to: d.escrow,
      value: t.amount,
      validAfter: 0n,
      validBefore: t.validBefore,
      nonce: authorizationNonce(d, t.claimKey, t.expiresAt),
    },
  }) as const;

const escrowDomain = (d: Deployment) =>
  ({ name: "VornexEscrow", version: "1", chainId: d.chainId, verifyingContract: d.escrow }) as const;

export const cancelTypedData = (d: Deployment, id: Hex) =>
  ({
    domain: escrowDomain(d),
    types: { Cancel: [{ name: "id", type: "bytes32" }] },
    primaryType: "Cancel",
    message: { id },
  }) as const;

export const signClaim = (d: Deployment, claimSecret: Hex, id: Hex, recipient: Address): Promise<Hex> =>
  privateKeyToAccount(claimSecret).signTypedData({
    domain: escrowDomain(d),
    types: {
      Claim: [
        { name: "id", type: "bytes32" },
        { name: "recipient", type: "address" },
      ],
    },
    primaryType: "Claim",
    message: { id, recipient },
  });

/** The secret sits after '#', a part of the URL that browsers never send to the server. */
export const buildClaimLink = (origin: string, id: Hex, secret: Hex): string =>
  `${origin.replace(/\/$/, "")}/claim#${id.slice(2)}.${secret.slice(2)}`;

export function parseClaimLink(link: string): { id: Hex; secret: Hex } | null {
  const match = /\/claim#([0-9a-f]{64})\.([0-9a-f]{64})$/i.exec(link.trim());
  return match ? { id: `0x${match[1]!.toLowerCase()}`, secret: `0x${match[2]!.toLowerCase()}` } : null;
}

export interface TransferTerms {
  from: Address;
  to: Address;
  amount: bigint;
  validBefore: bigint;
  nonce: Hex;
}

/** A direct payment the sender signs and someone else submits, so the sender needs no ETH. */
export const transferTypedData = (d: Pick<Deployment, "chainId" | "usdc">, t: TransferTerms) =>
  ({
    domain: { name: "USDC", version: "2", chainId: d.chainId, verifyingContract: d.usdc },
    types: {
      TransferWithAuthorization: [
        { name: "from", type: "address" },
        { name: "to", type: "address" },
        { name: "value", type: "uint256" },
        { name: "validAfter", type: "uint256" },
        { name: "validBefore", type: "uint256" },
        { name: "nonce", type: "bytes32" },
      ],
    },
    primaryType: "TransferWithAuthorization",
    message: { from: t.from, to: t.to, value: t.amount, validAfter: 0n, validBefore: t.validBefore, nonce: t.nonce },
  }) as const;

export const randomNonce = (): Hex => `0x${bytesToHex(randomBytes(32))}`;
