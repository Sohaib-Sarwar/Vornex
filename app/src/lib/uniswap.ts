import { createWalletClient, encodeFunctionData, erc20Abi, http, parseAbi, type Address, type Hex, type LocalAccount } from 'viem';
import { readChain, RPC, USDC_ADDRESS, waitFor } from './chain';
import { minimumOut } from './swap';

/** Uniswap v3 on Base Sepolia, from Uniswap's own deployment list. */
const QUOTER: Address = '0xC5290058841028F1614F3A6F0F5816cAd0df5E27';
export const ROUTER: Address = '0x94cC0AaC535CCDB3C01d6787D6413C739ae12bc4';
const WETH: Address = '0x4200000000000000000000000000000000000006';
const FEE = 3000;
const ROUTER_ITSELF: Address = '0x0000000000000000000000000000000000000002';

const quoterAbi = parseAbi(['function quoteExactInputSingle((address tokenIn, address tokenOut, uint256 amountIn, uint24 fee, uint160 sqrtPriceLimitX96)) returns (uint256 amountOut, uint160 sqrtPriceX96After, uint32 initializedTicksCrossed, uint256 gasEstimate)']);
const routerAbi = parseAbi([
  'function exactInputSingle((address tokenIn, address tokenOut, uint24 fee, address recipient, uint256 amountIn, uint256 amountOutMinimum, uint160 sqrtPriceLimitX96)) payable returns (uint256 amountOut)',
  'function multicall(uint256 deadline, bytes[] data) payable returns (bytes[])',
  'function unwrapWETH9(uint256 amountMinimum, address recipient) payable',
]);
export type Side = 'usdc' | 'eth';
const tokens = (from: Side) => (from === 'usdc' ? ([USDC_ADDRESS, WETH] as const) : ([WETH, USDC_ADDRESS] as const));

/** Asks the pool itself what it would pay right now. */
export async function poolQuote(from: Side, amount: bigint): Promise<bigint> {
  const [tokenIn, tokenOut] = tokens(from);
  const { result } = await readChain.simulateContract({ address: QUOTER, abi: quoterAbi, functionName: 'quoteExactInputSingle', args: [{ tokenIn, tokenOut, amountIn: amount, fee: FEE, sqrtPriceLimitX96: 0n }] });
  return result[0];
}

/** Swaps on the real pool. The router may only ever take this exact amount, and only once. */
export async function poolSwap(account: LocalAccount, from: Side, amount: bigint, quote: bigint): Promise<Hex> {
  const wallet = createWalletClient({ account, chain: readChain.chain, transport: http(RPC) });
  const [tokenIn, tokenOut] = tokens(from);
  if (from === 'usdc') {
    const allowed = await readChain.readContract({ address: USDC_ADDRESS, abi: erc20Abi, functionName: 'allowance', args: [account.address, ROUTER] });
    if (allowed < amount) {
      const ok = await waitFor(await wallet.writeContract({ address: USDC_ADDRESS, abi: erc20Abi, functionName: 'approve', args: [ROUTER, amount] }));
      if (!ok) throw new Error('FAILED');
    }
  }
  const least = minimumOut(quote);
  const swap = encodeFunctionData({ abi: routerAbi, functionName: 'exactInputSingle', args: [{ tokenIn, tokenOut, fee: FEE, recipient: from === 'usdc' ? ROUTER_ITSELF : account.address, amountIn: amount, amountOutMinimum: least, sqrtPriceLimitX96: 0n }] });
  const calls = from === 'usdc' ? [swap, encodeFunctionData({ abi: routerAbi, functionName: 'unwrapWETH9', args: [least, account.address] })] : [swap];
  const { request } = await readChain.simulateContract({
    account, address: ROUTER, abi: routerAbi, functionName: 'multicall',
    args: [BigInt(Math.floor(Date.now() / 1000) + 300), calls], value: from === 'eth' ? amount : 0n,
  });
  return wallet.writeContract(request);
}
