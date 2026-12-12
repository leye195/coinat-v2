'use client';

import { useEffect, useMemo, useState } from 'react';
import { Icon, Modal, ModalContent } from 'ownui-system';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { getCoinSymbolImage } from '@/lib/coin';
import { cn } from '@/lib/utils';
import { toPlainDecimal } from '../../lib/format';
import { Holding, parseAmount } from '../../lib/portfolio';
import { usePortfolioStore } from '../../store/portfolio';

type Props = {
  isOpen: boolean;
  onClose: () => void;
  holding?: Holding;
  coinData: { name: string }[];
  registeredSymbols: string[];
};

const inputClass = cn(
  'w-full rounded-lg px-3 py-2.5 text-sm',
  'bg-bg text-fg border border-border',
  'placeholder:text-fg-muted',
  'focus:outline-none focus:ring-2 focus:ring-[#f8b64c]/60 focus:border-[#f8b64c]',
);

const CoinIcon = ({ symbol }: { symbol: string }) => (
  <picture>
    <img
      className="w-6 min-w-5 rounded-full"
      alt={symbol}
      src={getCoinSymbolImage(symbol)}
      width={24}
      height={24}
    />
  </picture>
);

const HoldingFormModal = ({
  isOpen,
  onClose,
  holding,
  coinData,
  registeredSymbols,
}: Props) => {
  const addHolding = usePortfolioStore((s) => s.addHolding);
  const updateHolding = usePortfolioStore((s) => s.updateHolding);
  const removeHolding = usePortfolioStore((s) => s.removeHolding);

  const [keyword, setKeyword] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [quantity, setQuantity] = useState('');
  const [avgPrice, setAvgPrice] = useState('');

  const isEdit = !!holding;

  useEffect(
    function resetFormOnOpen() {
      if (!isOpen) return;
      setKeyword('');
      setSelected(holding?.symbol ?? null);
      setQuantity(
        holding && holding.quantity > 0 ? toPlainDecimal(holding.quantity) : '',
      );
      setAvgPrice(holding ? toPlainDecimal(holding.avgPrice) : '');
    },
    [isOpen, holding],
  );

  const candidates = useMemo(() => {
    const registered = new Set(registeredSymbols);
    const trimmed = keyword.trim().toLowerCase();
    return coinData
      .filter(({ name }) => !registered.has(name))
      .filter(({ name }) => !trimmed || name.toLowerCase().includes(trimmed));
  }, [coinData, registeredSymbols, keyword]);

  const parsedPrice = parseAmount(avgPrice);
  const parsedQuantity = parseAmount(quantity);
  const quantityValid = quantity.trim() === '' || parsedQuantity !== null;
  const canSubmit =
    selected !== null &&
    parsedPrice !== null &&
    parsedPrice > 0 &&
    quantityValid;

  const handleSubmit = () => {
    if (!canSubmit || selected === null || parsedPrice === null) return;
    const patch = { quantity: parsedQuantity ?? 0, avgPrice: parsedPrice };
    if (isEdit) updateHolding(selected, patch);
    else addHolding({ symbol: selected, ...patch });
    onClose();
  };

  const handleRemove = () => {
    if (!holding) return;
    removeHolding(holding.symbol);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} onOpenChange={() => onClose()}>
      <ModalContent className="!h-auto !w-auto !overflow-visible !bg-transparent !shadow-none">
        <form
          className={cn(
            'w-[380px] max-w-[92vw] p-6 rounded-2xl',
            'bg-surface text-fg border border-border shadow-xl',
          )}
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit();
          }}
        >
          <h2 className={cn('m-0 mb-4 text-lg font-bold')}>
            {isEdit ? '보유 코인 수정' : '코인 추가'}
          </h2>

          {isEdit || selected !== null ? (
            <div
              className={cn(
                'mb-4 flex items-center gap-3 rounded-lg px-3 py-2.5',
                'border border-border bg-bg',
              )}
            >
              <CoinIcon symbol={selected ?? ''} />
              <span className={cn('flex-1 text-sm font-semibold')}>
                {selected}
              </span>
              {!isEdit && (
                <Button
                  type="button"
                  className={cn(
                    'px-2 py-1 rounded-md text-xs text-fg-muted',
                    'hover:text-fg transition-colors',
                  )}
                  onClick={() => setSelected(null)}
                >
                  변경
                </Button>
              )}
            </div>
          ) : (
            <div className={cn('mb-4')}>
              <div className={cn('relative')}>
                <span
                  className={cn(
                    'absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted',
                    'pointer-events-none',
                  )}
                >
                  <Icon name="Search" size={16} />
                </span>
                <Input
                  autoFocus
                  type="search"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.preventDefault();
                  }}
                  placeholder="코인 검색 (예: BTC)"
                  aria-label="코인 검색"
                  className={cn(inputClass, 'pl-9')}
                />
              </div>
              <ul
                className={cn(
                  'mt-2 max-h-[200px] overflow-y-auto rounded-lg',
                  'border border-border',
                )}
              >
                {candidates.length === 0 ? (
                  <li className={cn('py-6 text-center text-sm text-fg-muted')}>
                    검색 결과가 없습니다.
                  </li>
                ) : (
                  candidates.map(({ name }) => (
                    <li key={name}>
                      <button
                        type="button"
                        className={cn(
                          'flex w-full items-center gap-3 px-3 py-2.5',
                          'cursor-pointer text-left text-sm hover:bg-bg',
                          'bg-transparent transition-colors',
                        )}
                        onClick={() => setSelected(name)}
                      >
                        <CoinIcon symbol={name} />
                        <span>{name}</span>
                      </button>
                    </li>
                  ))
                )}
              </ul>
            </div>
          )}

          <div className={cn('flex flex-col gap-3')}>
            <label className={cn('flex flex-col gap-1 text-sm')}>
              <span className={cn('text-fg-muted')}>보유 수량 (선택)</span>
              <Input
                inputMode="decimal"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="0"
                aria-label="보유 수량 (선택)"
                className={inputClass}
              />
            </label>
            <label className={cn('flex flex-col gap-1 text-sm')}>
              <span className={cn('text-fg-muted')}>평단가 (KRW)</span>
              <Input
                inputMode="decimal"
                value={avgPrice}
                onChange={(e) => setAvgPrice(e.target.value)}
                placeholder="0"
                aria-label="평단가 (KRW)"
                className={inputClass}
              />
            </label>
          </div>

          <div className={cn('flex items-center gap-2 mt-6')}>
            {isEdit && (
              <Button
                type="button"
                className={cn(
                  'px-4 py-2 rounded-lg text-sm font-medium',
                  'text-down hover:bg-bg transition-colors',
                )}
                onClick={handleRemove}
              >
                삭제
              </Button>
            )}
            <div className={cn('ml-auto flex gap-2')}>
              <Button
                type="button"
                className={cn(
                  'px-4 py-2 rounded-lg text-sm font-medium',
                  'text-fg-muted hover:bg-bg transition-colors',
                )}
                onClick={onClose}
              >
                취소
              </Button>
              <Button
                type="submit"
                className={cn(
                  'px-4 py-2 rounded-lg text-sm font-semibold',
                  'bg-[#f8b64c] text-black transition-opacity',
                  'hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed',
                )}
                disabled={!canSubmit}
              >
                {isEdit ? '저장' : '등록'}
              </Button>
            </div>
          </div>
        </form>
      </ModalContent>
    </Modal>
  );
};

export default HoldingFormModal;
