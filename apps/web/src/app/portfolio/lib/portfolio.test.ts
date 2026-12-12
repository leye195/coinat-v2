import type { Exchange } from '@/types/Ticker';
import {
  buildAllocations,
  buildRows,
  parseAmount,
  sortRows,
  summarize,
} from './portfolio';
import type { HoldingRow } from './portfolio';

const tickers = {
  upbit: {
    krw: {
      BTC: { tradePrice: 100_000_000, changePrice: 1_000_000, change: 'RISE' },
      ETH: { tradePrice: 4_000_000, changePrice: 100_000, change: 'FALL' },
      USDT: { tradePrice: 1_500 },
    },
    btc: {},
    usdt: {},
  },
  binance: {
    krw: {},
    btc: { BTC: { tradePrice: 66_000 }, ETH: { tradePrice: 0.041 } },
    usdt: {},
  },
} as unknown as Exchange;

const BTC_KRW = 100_000_000;

const btcHolding = { symbol: 'BTC', quantity: 0.5, avgPrice: 80_000_000 };
const ethHolding = { symbol: 'ETH', quantity: 2, avgPrice: 5_000_000 };

describe('buildRows', () => {
  it('computes BTC row with USDT-pair binance price', () => {
    const [row] = buildRows([btcHolding], tickers, BTC_KRW);
    expect(row.value).toBe(50_000_000);
    expect(row.cost).toBe(40_000_000);
    expect(row.upbit?.profitRate).toBeCloseTo(25);
    expect(row.upbit?.profit).toBe(10_000_000);
    expect(row.binance?.price).toBe(99_000_000);
    expect(row.binance?.profitRate).toBeCloseTo(23.75);
    expect(row.dailyProfit).toBe(500_000);
    expect(row.dailyChange).toBe(1_000_000);
    expect(row.dailyRate).toBeCloseTo((1_000_000 / 99_000_000) * 100);
  });

  it('returns null binance for BTC when upbit USDT ticker is missing', () => {
    const noUsdt = {
      ...tickers,
      upbit: {
        ...tickers.upbit,
        krw: { BTC: tickers.upbit.krw.BTC },
      },
    } as unknown as Exchange;
    const [row] = buildRows([btcHolding], noUsdt, BTC_KRW);
    expect(row.upbit).not.toBeNull();
    expect(row.binance).toBeNull();
  });

  it('computes ETH row with BTC-pair binance fallback and negative daily', () => {
    const [row] = buildRows([ethHolding], tickers, BTC_KRW);
    expect(row.upbit?.profitRate).toBeCloseTo(-20);
    expect(row.dailyProfit).toBe(-200_000);
    expect(row.dailyChange).toBe(-100_000);
    expect(row.dailyRate).toBeCloseTo((-100_000 / 4_100_000) * 100);
    expect(row.binance?.price).toBeCloseTo(4_100_000);
  });

  it('handles zero quantity', () => {
    const [row] = buildRows(
      [{ symbol: 'BTC', quantity: 0, avgPrice: 80_000_000 }],
      tickers,
      BTC_KRW,
    );
    expect(row.value).toBe(0);
    expect(row.upbit?.profit).toBe(0);
    expect(row.upbit?.profitRate).toBeCloseTo(25);
  });

  it('returns null quotes when no ticker exists', () => {
    const [row] = buildRows(
      [{ symbol: 'XXX', quantity: 1, avgPrice: 100 }],
      tickers,
      BTC_KRW,
    );
    expect(row.upbit).toBeNull();
    expect(row.binance).toBeNull();
    expect(row.value).toBe(0);
  });

  it('returns null upbit for every row when tickers is null', () => {
    const rows = buildRows([btcHolding, ethHolding], null, BTC_KRW);
    expect(rows.every((r) => r.upbit === null)).toBe(true);
  });
});

describe('buildRows without a binance pair', () => {
  it('keeps upbit values and nulls binance', () => {
    const t = {
      ...tickers,
      upbit: {
        ...tickers.upbit,
        krw: { ...tickers.upbit.krw, DOGE: { tradePrice: 500 } },
      },
    } as unknown as Exchange;
    const [row] = buildRows(
      [{ symbol: 'DOGE', quantity: 10, avgPrice: 400 }],
      t,
      BTC_KRW,
    );
    expect(row.binance).toBeNull();
    expect(row.upbit?.price).toBe(500);
    expect(row.value).toBe(5_000);
  });
});

describe('summarize', () => {
  it('sums BTC and ETH rows with cash', () => {
    const rows = buildRows([btcHolding, ethHolding], tickers, BTC_KRW);
    const s = summarize(rows, 1_000_000);
    expect(s.coinValue).toBe(58_000_000);
    expect(s.totalCost).toBe(50_000_000);
    expect(s.totalProfit).toBe(8_000_000);
    expect(s.totalProfitRate).toBeCloseTo(16);
    expect(s.dailyProfit).toBe(300_000);
    expect(s.totalValue).toBe(59_000_000);
    expect(s.cash).toBe(1_000_000);
  });

  it('excludes cost of rows without upbit quote', () => {
    const rows = buildRows(
      [btcHolding, { symbol: 'XXX', quantity: 1, avgPrice: 999 }],
      tickers,
      BTC_KRW,
    );
    expect(summarize(rows, 0).totalCost).toBe(40_000_000);
  });

  it('returns all zeros for empty rows and no cash', () => {
    expect(summarize([], 0)).toEqual({
      totalValue: 0,
      coinValue: 0,
      totalCost: 0,
      totalProfit: 0,
      totalProfitRate: 0,
      dailyProfit: 0,
      cash: 0,
    });
  });
});

describe('sortRows', () => {
  const rows = buildRows(
    [{ symbol: 'XXX', quantity: 1, avgPrice: 1 }, btcHolding, ethHolding],
    tickers,
    BTC_KRW,
  );
  const symbols = (r: HoldingRow[]) => r.map((x) => x.symbol);

  it('sorts by each key with null-quote rows last', () => {
    expect(symbols(sortRows(rows, 'valueDesc'))).toEqual(['BTC', 'ETH', 'XXX']);
    expect(symbols(sortRows(rows, 'valueAsc'))).toEqual(['ETH', 'BTC', 'XXX']);
    expect(symbols(sortRows(rows, 'rateDesc'))).toEqual(['BTC', 'ETH', 'XXX']);
    expect(symbols(sortRows(rows, 'rateAsc'))).toEqual(['ETH', 'BTC', 'XXX']);
    expect(symbols(sortRows(rows, 'priceDesc'))).toEqual(['BTC', 'ETH', 'XXX']);
  });

  it('is stable for equal sort values', () => {
    const same = buildRows(
      [
        { symbol: 'ETH', quantity: 1, avgPrice: 1 },
        { symbol: 'ETH2', quantity: 1, avgPrice: 1 },
      ],
      {
        ...tickers,
        upbit: {
          ...tickers.upbit,
          krw: {
            ...tickers.upbit.krw,
            ETH2: { tradePrice: 4_000_000, changePrice: 0, change: 'EVEN' },
          },
        },
      } as unknown as Exchange,
      BTC_KRW,
    );
    expect(symbols(sortRows(same, 'valueDesc'))).toEqual(['ETH', 'ETH2']);
    expect(symbols(sortRows([...same].reverse(), 'valueDesc'))).toEqual([
      'ETH2',
      'ETH',
    ]);
  });

  it('does not mutate the input array', () => {
    const before = symbols(rows);
    sortRows(rows, 'valueAsc');
    expect(symbols(rows)).toEqual(before);
  });
});

describe('buildAllocations', () => {
  const makeRow = (symbol: string, value: number) =>
    ({ symbol, value } as unknown as HoldingRow);

  it('includes cash and ratios sum to 1', () => {
    const rows = [makeRow('BTC', 60), makeRow('ETH', 30)];
    const result = buildAllocations(rows, 10);
    expect(result.map((a) => a.label)).toEqual(['BTC', 'ETH', '현금']);
    expect(result.reduce((sum, a) => sum + a.ratio, 0)).toBeCloseTo(1);
  });

  it('merges overflow coins into 기타 when over maxSlices', () => {
    const rows = Array.from({ length: 8 }, (_, i) => makeRow(`C${i}`, 100 - i));
    const result = buildAllocations(rows, 50, 6);
    expect(result).toHaveLength(6);
    expect(result.map((a) => a.label)).toContain('기타');
    expect(result.map((a) => a.label)).toContain('현금');
    expect(result.reduce((sum, a) => sum + a.ratio, 0)).toBeCloseTo(1);
  });

  it('returns [] when total is 0', () => {
    expect(buildAllocations([makeRow('BTC', 0)], 0)).toEqual([]);
  });
});

describe('parseAmount', () => {
  it('parses valid and rejects invalid input', () => {
    expect(parseAmount('1,000,000')).toBe(1000000);
    expect(parseAmount('0.5')).toBe(0.5);
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('abc')).toBeNull();
    expect(parseAmount('-1')).toBeNull();
    expect(parseAmount('Infinity')).toBeNull();
    expect(parseAmount('1e999')).toBeNull();
  });
});
