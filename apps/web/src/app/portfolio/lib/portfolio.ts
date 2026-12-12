import type { Exchange } from '@/types/Ticker';

export type Holding = { symbol: string; quantity: number; avgPrice: number };

export type ExchangeQuote = {
  price: number;
  profitRate: number;
  profit: number;
};

export type HoldingRow = Holding & {
  cost: number;
  upbit: ExchangeQuote | null;
  binance: ExchangeQuote | null;
  value: number;
  dailyProfit: number;
  /** Signed Upbit price change per coin vs previous close. 0 when no price. */
  dailyChange: number;
  /** Upbit change vs previous close, in percent. 0 when no price. */
  dailyRate: number;
};

export type Summary = {
  totalValue: number;
  coinValue: number;
  totalCost: number;
  totalProfit: number;
  totalProfitRate: number;
  dailyProfit: number;
  cash: number;
};

export type SortKey =
  | 'valueDesc'
  | 'valueAsc'
  | 'rateDesc'
  | 'rateAsc'
  | 'priceDesc';

export const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'valueDesc', label: '평가금 높은 순' },
  { key: 'valueAsc', label: '평가금 낮은 순' },
  { key: 'rateDesc', label: '수익률 높은 순' },
  { key: 'rateAsc', label: '수익률 낮은 순' },
  { key: 'priceDesc', label: '가격 순' },
];

export type Allocation = { label: string; value: number; ratio: number };

const toQuote = (price: number, holding: Holding): ExchangeQuote => ({
  price,
  profitRate:
    holding.avgPrice === 0
      ? 0
      : ((price - holding.avgPrice) / holding.avgPrice) * 100,
  profit: holding.quantity * (price - holding.avgPrice),
});

const binanceKrwPrice = (
  symbol: string,
  tickers: Exchange,
  btcKrw: number,
): number | null => {
  const usdtKrw = tickers.upbit.krw.USDT?.tradePrice;
  // Binance BTC/USDT is stored under binance.btc.BTC (price is in USDT).
  const usdtPrice =
    symbol === 'BTC'
      ? tickers.binance.btc.BTC?.tradePrice
      : tickers.binance.usdt[symbol]?.tradePrice;
  if (usdtPrice && usdtKrw) return usdtPrice * usdtKrw;
  if (symbol === 'BTC') return null;

  const btcPrice = tickers.binance.btc[symbol]?.tradePrice;
  if (btcPrice && btcKrw) return btcPrice * btcKrw;

  return null;
};

const signedChange = (change?: string, changePrice = 0): number => {
  if (change === 'EVEN') return 0;
  return change === 'FALL' ? -Math.abs(changePrice) : Math.abs(changePrice);
};

export const buildRows = (
  holdings: Holding[],
  tickers: Exchange | null,
  btcKrw: number,
): HoldingRow[] =>
  holdings.map((holding) => {
    const cost = holding.quantity * holding.avgPrice;
    const upbitTicker = tickers?.upbit.krw[holding.symbol];

    if (!tickers || !upbitTicker?.tradePrice) {
      return {
        ...holding,
        cost,
        upbit: null,
        binance: null,
        value: 0,
        dailyProfit: 0,
        dailyChange: 0,
        dailyRate: 0,
      };
    }

    const binancePrice = binanceKrwPrice(holding.symbol, tickers, btcKrw);
    const dailyChange = signedChange(
      upbitTicker.change,
      upbitTicker.changePrice,
    );
    const prevClose = upbitTicker.tradePrice - dailyChange;

    return {
      ...holding,
      cost,
      upbit: toQuote(upbitTicker.tradePrice, holding),
      binance: binancePrice === null ? null : toQuote(binancePrice, holding),
      value: holding.quantity * upbitTicker.tradePrice,
      dailyProfit: holding.quantity * dailyChange,
      dailyChange,
      dailyRate: prevClose > 0 ? (dailyChange / prevClose) * 100 : 0,
    };
  });

export const summarize = (rows: HoldingRow[], cash: number): Summary => {
  const coinValue = rows.reduce((sum, row) => sum + row.value, 0);
  const totalCost = rows.reduce(
    (sum, row) => (row.upbit ? sum + row.cost : sum),
    0,
  );
  const totalProfit = coinValue - totalCost;

  return {
    totalValue: coinValue + cash,
    coinValue,
    totalCost,
    totalProfit,
    totalProfitRate: totalCost === 0 ? 0 : (totalProfit / totalCost) * 100,
    dailyProfit: rows.reduce((sum, row) => sum + row.dailyProfit, 0),
    cash,
  };
};

const sortMetric: Record<SortKey, (row: HoldingRow) => number> = {
  valueDesc: (row) => row.value,
  valueAsc: (row) => -row.value,
  rateDesc: (row) => row.upbit?.profitRate ?? 0,
  rateAsc: (row) => -(row.upbit?.profitRate ?? 0),
  priceDesc: (row) => row.upbit?.price ?? 0,
};

export const sortRows = (rows: HoldingRow[], key: SortKey): HoldingRow[] => {
  const metric = sortMetric[key];
  return [...rows].sort((a, b) => {
    if (a.upbit === null && b.upbit === null) return 0;
    if (a.upbit === null) return 1;
    if (b.upbit === null) return -1;
    return metric(b) - metric(a);
  });
};

export const buildAllocations = (
  rows: HoldingRow[],
  cash: number,
  maxSlices = 6,
): Allocation[] => {
  const coins = rows
    .filter((row) => row.value > 0)
    .sort((a, b) => b.value - a.value)
    .map((row) => ({ label: row.symbol, value: row.value }));
  const hasCash = cash > 0;
  const cashSlots = hasCash ? 1 : 0;

  let slices = coins;
  if (coins.length + cashSlots > maxSlices) {
    const keep = Math.max(maxSlices - cashSlots - 1, 0);
    const rest = coins.slice(keep);
    slices = [
      ...coins.slice(0, keep),
      { label: '기타', value: rest.reduce((sum, c) => sum + c.value, 0) },
    ];
  }
  if (hasCash) slices = [...slices, { label: '현금', value: cash }];

  const total = slices.reduce((sum, s) => sum + s.value, 0);
  if (total === 0) return [];

  return slices.map((s) => ({ ...s, ratio: s.value / total }));
};

export const parseAmount = (input: string): number | null => {
  const cleaned = input.replace(/,/g, '').trim();
  if (cleaned === '') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? n : null;
};
