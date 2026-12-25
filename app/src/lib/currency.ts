import { CURRENCIES, type Currency } from './rates';
import { group } from './money';
import { usePrices } from './prices';
import { useStore } from './store';

/** Shows a USDC amount in the currency the person picked. Null while there is no rate, or when they picked dollars. */
export function useLocal(): { code: Currency; show: (units: bigint) => string | null } {
  const { currency } = useStore();
  const { prices } = usePrices();
  const [, symbol, digits] = CURRENCIES[currency];
  return {
    code: currency,
    show: (units) => {
      if (!prices || currency === 'USD') return null;
      const n = (Number(units) / 1e6) * prices.fiat[currency];
      return symbol + n.toFixed(digits).replace(/^\d+/, group);
    },
  };
}
