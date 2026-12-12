import { setComma } from '@/lib/utils';

const roundTo = (n: number, digits: number): number => {
  const factor = 10 ** digits;
  // `+ 0` normalizes -0 to 0.
  return Math.round(n * factor) / factor + 0;
};

export const AMOUNT_DIGITS = 0;
export const RATE_DIGITS = 2;

/** Color class decided from the displayed (rounded) value. */
export const tone = (n: number, digits: number): string => {
  const r = roundTo(n, digits);
  return r > 0 ? 'text-up' : r < 0 ? 'text-down' : 'text-fg';
};

/** '+' only when the displayed (rounded) value is positive. */
export const sign = (n: number, digits: number): string =>
  roundTo(n, digits) > 0 ? '+' : '';

export const formatAmount = (n: number): string =>
  setComma(roundTo(n, AMOUNT_DIGITS), AMOUNT_DIGITS);

/** Per-coin prices need more precision than amounts (sub-won coins). */
export const formatPrice = (n: number): string => setComma(n, 6);

/** Plain decimal string (no exponent, no separators) for form pre-fill. */
export const toPlainDecimal = (n: number): string =>
  n.toLocaleString('en-US', {
    useGrouping: false,
    maximumFractionDigits: 20,
  });

export const formatRate = (n: number): string =>
  roundTo(n, RATE_DIGITS).toFixed(RATE_DIGITS);

export const amountTone = (n: number): string => tone(n, AMOUNT_DIGITS);
export const amountSign = (n: number): string => sign(n, AMOUNT_DIGITS);
export const rateTone = (n: number): string => tone(n, RATE_DIGITS);
export const rateSign = (n: number): string => sign(n, RATE_DIGITS);
