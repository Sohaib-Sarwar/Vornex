import { createPublicClient, createWalletClient, defineChain, erc20Abi, getAddress, http, type Address, type Hex, type LocalAccount } from 'viem';
import { getJson } from './http';

export const RPC = process.env.EXPO_PUBLIC_RPC_URL || 'https://sepolia.base.org';
export const USDC_ADDRESS: Address = '0x036CbD53842c5426634e7929541eC2318f3dCF7e';
export const EXPLORER = 'https://sepolia.basescan.org';

export const CHAIN_ID = 84532;

const chain = defineChain({
  id: CHAIN_ID,
  name: 'Base Sepolia',
  nativeCurrency: { name: 'Test Ether', symbol: 'ETH', decimals: 18 },
  rpcUrls: { default: { http: [RPC] } },
  testnet: true,
});
export const readChain = createPublicClient({ chain, transport: http(RPC, { timeout: 12_000 }) });

export async function loadBalances(address: Address): Promise<{ usdc: bigint; eth: bigint }> {
  const [usdc, eth] = await Promise.all([
    readChain.readContract({ address: USDC_ADDRESS, abi: erc20Abi, functionName: 'balanceOf', args: [address] }),
    readChain.getBalance({ address }),
  ]);
  return { usdc, eth };
}

export const isContract = async (address: Address): Promise<boolean> => {
  const code = await readChain.getCode({ address });
  return !!code && code !== '0x';
};

export interface ChainTransfer { hash: Hex; from: Address; to: Address; amount: bigint; at: number }

/** Only the real USDC contract is read, so a fake token called "USDC" never shows up as money. */
export async function loadTransfers(address: Address): Promise<ChainTransfer[]> {
  const data = (await getJson(
    `https://base-sepolia.blockscout.com/api/v2/addresses/${address}/token-transfers?type=ERC-20&token=${USDC_ADDRESS}`,
  )) as { items?: any[] };
  return (data.items ?? [])
    .filter((i) => String(i?.token?.address_hash).toLowerCase() === USDC_ADDRESS.toLowerCase())
    .map((i) => ({
      hash: i.transaction_hash as Hex,
      from: getAddress(i.from.hash),
      to: getAddress(i.to.hash),
      amount: BigInt(i.total.value),
      at: Date.parse(i.timestamp),
    }));
}

export const sendUsdc = (account: LocalAccount, to: Address, amount: bigint): Promise<Hex> =>
  createWalletClient({ account, chain, transport: http(RPC) }).writeContract({
    address: USDC_ADDRESS, abi: erc20Abi, functionName: 'transfer', args: [to, amount],
  });

export const waitFor = async (hash: Hex): Promise<boolean> =>
  (await readChain.waitForTransactionReceipt({ hash, timeout: 60_000 })).status === 'success';

export interface ContractFacts {
  address: Address;
  name: string | null;
  verified: boolean;
  flagged: boolean;
  deployer: Address | null;
  token: { name: string; symbol: string; decimals: number; supply: bigint; held: bigint } | null;
}

/** Reads a contract straight from the chain. The explorer only adds its name and whether its code is public. */
export async function readContractFacts(address: Address, holder: Address): Promise<ContractFacts | null> {
  if (!(await isContract(address))) return null;
  const token = { address, abi: erc20Abi } as const;
  const [facts, about] = await Promise.all([
    Promise.all([
      readChain.readContract({ ...token, functionName: 'name' }),
      readChain.readContract({ ...token, functionName: 'symbol' }),
      readChain.readContract({ ...token, functionName: 'decimals' }),
      readChain.readContract({ ...token, functionName: 'totalSupply' }),
      readChain.readContract({ ...token, functionName: 'balanceOf', args: [holder] }),
    ]).catch(() => null), // not a token: that is fine, most contracts are not
    getJson(`https://base-sepolia.blockscout.com/api/v2/addresses/${address}`).catch(() => null) as Promise<any>,
  ]);
  return {
    address,
    name: typeof about?.name === 'string' ? about.name : null,
    verified: about?.is_verified === true,
    flagged: about?.is_scam === true,
    deployer: about?.creator_address_hash ? getAddress(about.creator_address_hash) : null,
    token: facts && { name: facts[0], symbol: facts[1], decimals: facts[2], supply: facts[3], held: facts[4] },
  };
}
