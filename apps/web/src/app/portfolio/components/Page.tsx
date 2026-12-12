'use client';

import { useMemo, useState } from 'react';
import { useMounted } from 'ownui-system';
import Button from '@/components/ui/Button';
import { useCoinList } from '@/hooks';
import { cn } from '@/lib/utils';
import { useCryptoSocketStore } from '@/store/socket';
import CashModal from './CashModal';
import HoldingFormModal from './HoldingFormModal';
import HoldingList from './HoldingList';
import Summary from './Summary';
import {
  buildAllocations,
  buildRows,
  Holding,
  sortRows,
  SortKey,
  summarize,
} from '../lib/portfolio';
import { usePortfolioStore } from '../store/portfolio';

type ModalState = { mode: 'add' } | { mode: 'edit'; holding: Holding };

const PortfolioPage = () => {
  const mounted = useMounted();
  const { krwCoinData, usdtCoinData } = useCoinList();

  const tickers = useCryptoSocketStore((s) => s.tickers);
  const btcKrw = useCryptoSocketStore((s) => s.btcKrw);
  const holdings = usePortfolioStore((s) => s.holdings);
  const cash = usePortfolioStore((s) => s.cash);

  const [sortKey, setSortKey] = useState<SortKey>('valueDesc');
  // Keep the last payload while the modal animates out so content doesn't flip.
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [modal, setModal] = useState<ModalState>({ mode: 'add' });
  const [cashOpen, setCashOpen] = useState(false);

  const rows = useMemo(
    () => buildRows(holdings, tickers, btcKrw.upbit),
    [holdings, tickers, btcKrw.upbit],
  );
  const summary = useMemo(() => summarize(rows, cash), [rows, cash]);
  const allocations = useMemo(() => buildAllocations(rows, cash), [rows, cash]);
  const isPricePending =
    rows.length > 0 && rows.every((row) => row.upbit === null);
  const openForm = (state: ModalState) => {
    setModal(state);
    setIsFormOpen(true);
  };
  const sortedRows = useMemo(() => sortRows(rows, sortKey), [rows, sortKey]);

  // Search universe: the USDT market list (Upbit KRW coins that also trade on
  // Binance USDT) plus the smaller KRW list, with BTC (in neither) first.
  const coinData = useMemo(() => {
    const names = new Set<string>();
    [...(usdtCoinData || []), ...(krwCoinData || [])].forEach(({ name }) =>
      names.add(name),
    );
    names.delete('BTC');
    return ['BTC', ...[...names].sort()].map((name) => ({ name }));
  }, [krwCoinData, usdtCoinData]);
  // The chart page validates a code against its market's list: KRW-list
  // coins open as KRW, the rest (USDT list) as USDT.
  const krwSymbols = useMemo(
    () => new Set(['BTC', ...(krwCoinData || []).map(({ name }) => name)]),
    [krwCoinData],
  );
  const registeredSymbols = useMemo(
    () => holdings.map((h) => h.symbol),
    [holdings],
  );

  const buttonClass = cn(
    'px-3 py-2 rounded-lg text-sm font-semibold transition-opacity hover:opacity-90',
  );

  return (
    <section className="pb-8 max-xl:pb-[5.25rem]">
      <div className={cn('w-full', 'max-md:mt-1')}>
        <div className={cn('mt-4 mb-4 flex items-start justify-between gap-3')}>
          <div>
            <h1 className={cn('m-0 text-2xl font-bold max-md:text-xl')}>
              내 투자
            </h1>
            <p className={cn('m-0 mt-1 text-sm text-fg-muted')}>
              보유 코인과 평단가를 등록해 수익률을 확인하세요.
            </p>
          </div>
          <div className={cn('flex shrink-0 items-center gap-2')}>
            <Button
              className={cn(
                buttonClass,
                'border border-border bg-surface text-fg',
              )}
              onClick={() => setCashOpen(true)}
            >
              현금 수정
            </Button>
            <Button
              className={cn(buttonClass, 'bg-[#f8b64c] text-black')}
              onClick={() => openForm({ mode: 'add' })}
            >
              코인 추가
            </Button>
          </div>
        </div>

        {!mounted ? (
          <div className={cn('py-16 text-center text-sm text-fg-muted')}>
            불러오는 중...
          </div>
        ) : (
          <div className={cn('flex flex-col gap-6')}>
            <Summary
              summary={summary}
              allocations={allocations}
              isPricePending={isPricePending}
            />
            <HoldingList
              chartTypeOf={(symbol) =>
                krwSymbols.has(symbol) ? 'KRW' : 'USDT'
              }
              rows={sortedRows}
              sortKey={sortKey}
              onSortChange={setSortKey}
              onEdit={(holding) => openForm({ mode: 'edit', holding })}
              onAdd={() => openForm({ mode: 'add' })}
            />
          </div>
        )}
      </div>

      <HoldingFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        holding={modal.mode === 'edit' ? modal.holding : undefined}
        coinData={coinData}
        registeredSymbols={registeredSymbols}
      />
      <CashModal isOpen={cashOpen} onClose={() => setCashOpen(false)} />
    </section>
  );
};

export default PortfolioPage;
