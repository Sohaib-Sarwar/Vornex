import type { RiskCode } from '@vornex/core';

/** Fixed explanations. They work with no network and no AI. */
export const RISK: Record<RiskCode, { title: string; body: string }> = {
  INVALID_ADDRESS: { title: 'That address isn’t valid', body: 'Ask for it again.' },
  BURN_ADDRESS: { title: 'Money sent there is lost', body: 'Nobody controls this address.' },
  SELF_TRANSFER: { title: 'That’s your own address', body: 'Choose someone else.' },
  TOKEN_CONTRACT: { title: 'That’s the USDC contract', body: 'Money sent there is lost.' },
  LOOKALIKE_ADDRESS: { title: 'Stopped. This isn’t', body: 'It only looks like an address you know.' },
  INSUFFICIENT_BALANCE: { title: 'You don’t have enough', body: 'Choose a smaller amount.' },
  CONTRACT_RECIPIENT: { title: 'This is a contract', body: 'It may not be able to send money back.' },
  FIRST_TIME_RECIPIENT: { title: 'First payment to this address', body: 'Check it with them. This can’t be undone.' },
  LARGE_SHARE_OF_BALANCE: { title: 'More than half your balance', body: 'Are you sure?' },
  RAPID_TRANSFERS: { title: 'Several payments this hour', body: 'If someone is rushing you, stop.' },
};

export const FAILURE: Record<string, string> = {
  NO_GAS: 'Fee service offline. Nothing was sent.',
  SWAP_GAS: 'Swaps need a little test ETH for the network fee.',
  NOT_LIVE: 'Links are offline right now. Nothing was sent.',
  LOCKED: 'Locked. Unlock and try again.',
};
export const failure = (e: unknown): string => FAILURE[(e as Error)?.message] ?? 'Failed. Nothing was sent. Check your internet.';
