import { erc20Abi, formatEther, getAddress, parseEventLogs, toFunctionSelector, type Address, type Hex } from 'viem';
import { CHAIN_ID, readChain, USDC_ADDRESS } from './chain';

/** Sent to the network, written in a block, then its batch is on Ethereum, then nobody can reverse it. */
export type Stage = 'sent' | 'block' | 'safe' | 'final' | 'failed';
export interface Track {
  hash: Hex; stage: Stage; block: bigint | null; blockHash: Hex | null; confirmations: number; at: number | null;
  /** Who put it on the chain and paid the fee. With Vornex that is our server, not the sender. */
  payer: Address; contract: Address | null; nonce: number; fee: string | null; method: string; protocol: string;
  /** The USDC that really moved, read from the token contract's own log. */
  moves: { from: Address; to: Address; amount: bigint }[];
}

const METHODS: [string, name: string, protocol: string][] = [
  ['transfer(address,uint256)', 'transfer', 'ERC-20'],
  ['transferFrom(address,address,uint256)', 'transferFrom', 'ERC-20'],
  ['approve(address,uint256)', 'approve', 'ERC-20'],
  ['transferWithAuthorization(address,address,uint256,uint256,uint256,bytes32,uint8,bytes32,bytes32)', 'transferWithAuthorization', 'ERC-20, EIP-3009'],
  ['transferWithAuthorization(address,address,uint256,uint256,uint256,bytes32,bytes)', 'transferWithAuthorization', 'ERC-20, EIP-3009'],
  ['multicall(bytes[])', 'multicall', 'Uniswap v3'],
];
const KNOWN = new Map(METHODS.map(([sig, name, protocol]) => [toFunctionSelector(sig), { name, protocol }]));

export const stageOf = (block: bigint, safe: bigint, final: bigint): Stage => (block <= final ? 'final' : block <= safe ? 'safe' : 'block');

/** Everything here comes from a Base node. Nothing is taken from Vornex's own server or memory. */
export async function track(hash: Hex): Promise<Track | null> {
  const tx = await readChain.getTransaction({ hash }).catch((e: Error) => { if (e.name === 'TransactionNotFoundError') return null; throw e; });
  if (!tx) return null;
  const known = KNOWN.get(tx.input.slice(0, 10) as Hex);
  const base = {
    hash, payer: getAddress(tx.from), contract: tx.to && getAddress(tx.to), nonce: tx.nonce,
    method: known?.name ?? (tx.input === '0x' ? 'ETH transfer' : tx.input.slice(0, 10)), protocol: known?.protocol ?? 'EVM',
  };
  if (tx.blockNumber === null) return { ...base, stage: 'sent', block: null, blockHash: null, confirmations: 0, at: null, fee: null, moves: [] };
  const [receipt, block, head, safe, final] = await Promise.all([
    readChain.getTransactionReceipt({ hash }), readChain.getBlock({ blockNumber: tx.blockNumber }), readChain.getBlockNumber({ cacheTime: 0 }),
    readChain.getBlock({ blockTag: 'safe' }), readChain.getBlock({ blockTag: 'finalized' }),
  ]);
  const l1 = BigInt((receipt as unknown as { l1Fee?: string }).l1Fee ?? 0); // Base also charges for storing the data on Ethereum
  const moves = parseEventLogs({ abi: erc20Abi, eventName: 'Transfer', logs: receipt.logs.filter((l) => l.address.toLowerCase() === USDC_ADDRESS.toLowerCase()) })
    .map((l) => ({ from: getAddress(l.args.from), to: getAddress(l.args.to), amount: l.args.value }));
  return {
    ...base, stage: receipt.status === 'reverted' ? 'failed' : stageOf(tx.blockNumber, safe.number, final.number), block: tx.blockNumber, blockHash: tx.blockHash,
    confirmations: Math.max(1, Number(head - tx.blockNumber) + 1), at: Number(block.timestamp) * 1000, fee: formatEther(receipt.gasUsed * receipt.effectiveGasPrice + l1), moves,
  };
}

/** The newest real USDC payment on the network, for people looking around in the demo. */
export async function latestPayment(): Promise<Hex | null> {
  const head = await readChain.getBlockNumber();
  const logs = await readChain.getContractEvents({ address: USDC_ADDRESS, abi: erc20Abi, eventName: 'Transfer', fromBlock: head - 60n, toBlock: head });
  return logs.filter((l) => (l.args.value ?? 0n) >= 10_000n).at(-1)?.transactionHash ?? null;
}
export const NETWORK = `Base Sepolia (${CHAIN_ID})`;
