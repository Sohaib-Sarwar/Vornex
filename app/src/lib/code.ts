import { containsSecret, parseClaimLink, readAddress } from '@vornex/core';
import { getAddress, isAddress, type Address, type Hex } from 'viem';

export type Code =
  | { kind: 'other'; family: 'btc' | 'tron' | 'sol'; address: string }
  | { kind: 'address'; address: Address }
  | { kind: 'payment'; token: Address; to: Address; amount: bigint | null }
  | { kind: 'claim'; id: Hex; secret: Hex }
  | { kind: 'problem'; reason: 'network' | 'secret' | 'checksum' | 'unknown' };

/**
 * Reads whatever a QR code or the clipboard contains: a plain address, a standard payment
 * request (EIP-681, the format MetaMask and Trust Wallet use) or a Vornex money link.
 */
export function readCode(text: string, chainId: number): Code {
  const input = text.trim();
  const claim = parseClaimLink(input);
  if (claim) return { kind: 'claim', ...claim };

  const uri = /^ethereum:(?:pay-)?(0x[0-9a-f]{40})(?:@(\d+))?(?:\/(\w+))?(?:\?(.*))?$/i.exec(input);
  if (uri) {
    const [, target, chain, fn, query = ''] = uri;
    if (chain && Number(chain) !== chainId) return { kind: 'problem', reason: 'network' };
    if (!isAddress(target!)) return { kind: 'problem', reason: 'checksum' };
    if (!fn) return { kind: 'address', address: getAddress(target!) };
    const params = new Map(query.split('&').map((p) => p.split('=') as [string, string]));
    const to = params.get('address') ?? '';
    const amount = params.get('uint256');
    if (fn !== 'transfer' || !isAddress(to)) return { kind: 'problem', reason: 'unknown' };
    if (amount !== undefined && !/^\d{1,30}$/.test(amount)) return { kind: 'problem', reason: 'unknown' };
    return { kind: 'payment', token: getAddress(target!), to: getAddress(to), amount: amount ? BigInt(amount) : null };
  }

  if (/^0x[0-9a-f]{40}$/i.test(input)) {
    // Mixed-case addresses carry a checksum. A wrong one means a typo or a tampered address.
    return isAddress(input) ? { kind: 'address', address: getAddress(input) } : { kind: 'problem', reason: 'checksum' };
  }
  const other = readAddress(input.replace(/^(bitcoin|tron|solana):/i, '').split('?')[0]!);
  if (other && other.family !== 'evm') return { kind: 'other', family: other.family, address: other.address };
  if (containsSecret(input)) return { kind: 'problem', reason: 'secret' };
  return { kind: 'problem', reason: 'unknown' };
}

export const paymentUri = (token: Address, chainId: number, to: Address, amount: bigint): string =>
  `ethereum:${token}@${chainId}/transfer?address=${to}&uint256=${amount}`;
