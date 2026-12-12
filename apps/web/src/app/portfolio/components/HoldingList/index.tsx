import Link from 'next/link';
import { ReactNode } from 'react';
import Button from '@/components/ui/Button';
import { getCoinSymbolImage } from '@/lib/coin';
import { cn, setComma } from '@/lib/utils';
import {
  amountSign,
  amountTone,
  formatAmount,
  formatPrice,
  formatRate,
  rateSign,
  rateTone,
} from '../../lib/format';
import {
  ExchangeQuote,
  HoldingRow,
  SORT_OPTIONS,
  SortKey,
} from '../../lib/portfolio';
import { ListView, usePortfolioStore } from '../../store/portfolio';

type Props = {
  rows: HoldingRow[];
  sortKey: SortKey;
  onSortChange: (key: SortKey) => void;
  onEdit: (holding: HoldingRow) => void;
  onAdd: () => void;
  // Whether the chart page can show this symbol.
  hasChart: (symbol: string) => boolean;
};

type Cell = { label: string; node: ReactNode };

const VIEW_OPTIONS: { key: ListView; label: string }[] = [
  { key: 'value', label: '평가금' },
  { key: 'price', label: '현재가' },
];

const Empty = () => <span className={cn('text-fg-muted')}>-</span>;

const Rate = ({ value }: { value: number }) => (
  <span className={cn('text-xs', rateTone(value))}>
    {rateSign(value)}
    {formatRate(value)}%
  </span>
);

const Amount = ({ value, small }: { value: number; small?: boolean }) => (
  <span className={cn(small && 'text-xs', amountTone(value))}>
    {amountSign(value)}
    {formatAmount(value)}원
  </span>
);

/** Total profit against the average price, on Upbit prices. */
const TotalProfit = ({ row }: { row: HoldingRow }) => {
  if (!row.upbit) return <Empty />;
  return (
    <div className={cn('flex flex-col')}>
      <Amount value={row.upbit.profit} />
      <Rate value={row.upbit.profitRate} />
    </div>
  );
};

/** Exchange price with the return against the average price. */
const QuotePrice = ({ quote }: { quote: ExchangeQuote | null }) => {
  if (!quote) return <Empty />;
  return (
    <div className={cn('flex flex-col')}>
      <span>{formatPrice(quote.price)}</span>
      <Rate value={quote.profitRate} />
    </div>
  );
};

/** Per-coin price change since the previous close. */
const DailyChange = ({ row }: { row: HoldingRow }) => {
  if (!row.upbit) return <Empty />;
  return (
    <div className={cn('flex flex-col')}>
      <span className={cn(rateTone(row.dailyRate))}>
        {rateSign(row.dailyRate)}
        {formatRate(row.dailyRate)}%
      </span>
      <span className={cn('text-xs', rateTone(row.dailyRate))}>
        {rateSign(row.dailyRate)}
        {formatPrice(row.dailyChange)}
      </span>
    </div>
  );
};

const valueCells = (row: HoldingRow): Cell[] => [
  { label: '수량', node: setComma(row.quantity, 8) },
  { label: '평단가', node: formatPrice(row.avgPrice) },
  {
    label: '평가금',
    node: row.upbit ? `${setComma(row.value, 0)}원` : <Empty />,
  },
  { label: '총 손익', node: <TotalProfit row={row} /> },
  {
    label: '일간 수익',
    node: row.upbit ? <Amount value={row.dailyProfit} /> : <Empty />,
  },
];

const priceCells = (row: HoldingRow): Cell[] => [
  { label: '평단가', node: formatPrice(row.avgPrice) },
  { label: '업비트', node: <QuotePrice quote={row.upbit} /> },
  { label: '바이낸스', node: <QuotePrice quote={row.binance} /> },
  { label: '일간 등락', node: <DailyChange row={row} /> },
];

const VIEWS: Record<
  ListView,
  { cols: string; cells: (row: HoldingRow) => Cell[]; labels: string[] }
> = {
  value: {
    cols: 'grid-cols-[1.2fr_1fr_1fr_1.2fr_1.3fr_1.1fr_auto]',
    cells: valueCells,
    labels: ['수량', '평단가', '평가금', '총 손익', '일간 수익'],
  },
  price: {
    cols: 'grid-cols-[1.2fr_1fr_1.3fr_1.3fr_1.1fr_auto]',
    cells: priceCells,
    labels: ['평단가', '업비트', '바이낸스', '일간 등락'],
  },
};

const Coin = ({ symbol, hasChart }: { symbol: string; hasChart: boolean }) => {
  const content = (
    <>
      <picture>
        <img
          className="w-6 min-w-5 rounded-full"
          alt=""
          src={getCoinSymbolImage(symbol)}
          width={24}
          height={24}
        />
      </picture>
      {symbol}
    </>
  );
  const className = 'flex w-fit items-center gap-2 font-semibold text-fg';

  if (!hasChart) return <div className={cn(className)}>{content}</div>;

  return (
    <Link
      href={`/trading-view?code=${symbol}&type=KRW`}
      aria-label={`${symbol} 차트 보기`}
      className={cn(className, 'hover:underline')}
    >
      {content}
    </Link>
  );
};

const EditButton = ({
  symbol,
  onClick,
}: {
  symbol: string;
  onClick: () => void;
}) => (
  <Button
    className={cn(
      'px-3 py-1.5 rounded-md text-xs font-medium',
      'border border-border bg-transparent text-fg-muted',
      'hover:text-fg transition-colors',
    )}
    aria-label={`${symbol} 수정`}
    onClick={onClick}
  >
    수정
  </Button>
);

const HoldingList = ({
  rows,
  sortKey,
  onSortChange,
  onEdit,
  onAdd,
  hasChart,
}: Props) => {
  const listView = usePortfolioStore((s) => s.listView);
  const setListView = usePortfolioStore((s) => s.setListView);
  const view = VIEWS[listView] ?? VIEWS.value;

  if (rows.length === 0) {
    return (
      <div
        className={cn(
          'flex flex-col items-center gap-3 rounded-xl py-16',
          'border border-border bg-surface text-fg-muted',
        )}
      >
        <p className={cn('m-0 text-sm')}>등록된 보유 코인이 없습니다.</p>
        <Button
          className={cn(
            'px-4 py-2 rounded-lg text-sm font-semibold',
            'bg-[#f8b64c] text-black hover:opacity-90 transition-opacity',
          )}
          onClick={onAdd}
        >
          코인 추가
        </Button>
      </div>
    );
  }

  return (
    <div className={cn('rounded-xl border border-border bg-surface')}>
      <div
        className={cn('flex flex-wrap items-center justify-between gap-2 p-4')}
      >
        <h2 className={cn('m-0 text-base font-bold')}>보유 코인</h2>
        <div className={cn('flex items-center gap-2')}>
          <div
            role="group"
            aria-label="보기 전환"
            className={cn(
              'flex rounded-lg border border-border bg-bg p-0.5 text-sm',
            )}
          >
            {VIEW_OPTIONS.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                aria-pressed={listView === key}
                onClick={() => setListView(key)}
                className={cn(
                  'cursor-pointer rounded-md px-3 py-1 transition-colors',
                  listView === key
                    ? 'bg-[#f8b64c] font-semibold text-black'
                    : 'text-fg-muted hover:text-fg',
                )}
              >
                {label}
              </button>
            ))}
          </div>
          <select
            aria-label="정렬"
            value={sortKey}
            onChange={(e) => onSortChange(e.target.value as SortKey)}
            className={cn(
              'rounded-lg border border-border bg-bg px-3 py-1.5 text-sm text-fg',
              'focus:outline-none focus:ring-2 focus:ring-[#f8b64c]/60',
            )}
          >
            {SORT_OPTIONS.map(({ key, label }) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div
        className={cn(
          'grid gap-3 px-4 pb-2 text-xs text-fg-muted max-md:hidden',
          view.cols,
        )}
      >
        <span>코인</span>
        {view.labels.map((label) => (
          <span key={label}>{label}</span>
        ))}
        <span className={cn('w-12')} />
      </div>

      <ul className={cn('m-0 list-none p-0')}>
        {rows.map((row) => {
          const cells = view.cells(row);
          return (
            <li
              key={row.symbol}
              className={cn('border-t border-border px-4 py-3 text-sm')}
            >
              <div
                className={cn(
                  'grid items-start gap-3 max-md:hidden',
                  view.cols,
                )}
              >
                <Coin symbol={row.symbol} hasChart={hasChart(row.symbol)} />
                {cells.map(({ label, node }) => (
                  <div key={label}>{node}</div>
                ))}
                <EditButton symbol={row.symbol} onClick={() => onEdit(row)} />
              </div>

              <div className={cn('hidden flex-col gap-3 max-md:flex')}>
                <div className={cn('flex items-center justify-between')}>
                  <Coin symbol={row.symbol} hasChart={hasChart(row.symbol)} />
                  <EditButton symbol={row.symbol} onClick={() => onEdit(row)} />
                </div>
                <dl className={cn('m-0 grid grid-cols-3 gap-2')}>
                  {cells.map(({ label, node }) => (
                    <div key={label}>
                      <dt className={cn('text-xs text-fg-muted')}>{label}</dt>
                      <dd className={cn('m-0')}>{node}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default HoldingList;
