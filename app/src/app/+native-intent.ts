import { claimFrom, setPending } from '@/lib/pending';

/** Other apps and websites may only open a money link. They cannot jump to any other screen. */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string | null {
  const claim = claimFrom(path);
  if (claim) setPending(claim);
  else if (__DEV__) return path;
  return initial ? '/' : null;
}
