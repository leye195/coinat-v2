import { formatPrice, getKrwFractionDigits } from '@/lib/utils';

describe('getKrwFractionDigits', () => {
  it('keeps 2 decimals for prices of 1 won or more, and for 0', () => {
    expect(getKrwFractionDigits(64_481_000)).toBe(2);
    expect(getKrwFractionDigits(1)).toBe(2);
    expect(getKrwFractionDigits(0)).toBe(2);
  });

  it('widens precision for sub-won prices', () => {
    expect(getKrwFractionDigits(0.5)).toBe(4);
    expect(getKrwFractionDigits(0.01)).toBe(4);
    expect(getKrwFractionDigits(0.00488)).toBe(8);
    expect(getKrwFractionDigits(-0.00001)).toBe(8);
  });
});

describe('formatPrice', () => {
  it('formats KRW prices without hiding sub-won values', () => {
    expect(formatPrice(1_979_000, 1, 'KRW')).toBe('1,979,000');
    expect(formatPrice(0.00488, 1, 'KRW')).toBe('0.00488');
    expect(formatPrice(-0.00001, 1, 'KRW')).toBe('-0.00001');
  });

  it('keeps 8 fixed decimals for BTC prices', () => {
    expect(formatPrice(0.0307, 1, 'BTC')).toBe('0.03070000');
  });
});
