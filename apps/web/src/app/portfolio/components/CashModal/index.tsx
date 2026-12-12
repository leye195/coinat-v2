'use client';

import { useEffect, useState } from 'react';
import { Modal, ModalContent } from 'ownui-system';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { cn, setComma } from '@/lib/utils';
import { parseAmount } from '../../lib/portfolio';
import { usePortfolioStore } from '../../store/portfolio';

type Props = {
  isOpen: boolean;
  onClose: () => void;
};

const CashModal = ({ isOpen, onClose }: Props) => {
  const cash = usePortfolioStore((s) => s.cash);
  const setCash = usePortfolioStore((s) => s.setCash);
  const [value, setValue] = useState('');

  useEffect(
    function resetFormOnOpen() {
      if (isOpen) setValue(cash > 0 ? String(cash) : '');
    },
    // Reset only when the modal opens, not on every cash change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isOpen],
  );

  const trimmed = value.trim();
  const parsed = parseAmount(value);
  const valid = trimmed === '' || parsed !== null;

  const handleSubmit = () => {
    if (!valid) return;
    setCash(parsed ?? 0);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} onOpenChange={() => onClose()}>
      <ModalContent className="!h-auto !w-auto !overflow-visible !bg-transparent !shadow-none">
        <form
          className={cn(
            'w-[340px] max-w-[90vw] p-6 rounded-2xl',
            'bg-surface text-fg border border-border shadow-xl',
          )}
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit();
          }}
        >
          <h2 className={cn('m-0 mb-1 text-lg font-bold')}>현금 수정</h2>
          <p className={cn('m-0 mb-4 text-sm text-fg-muted')}>
            보유 중인 현금(KRW)을 입력하세요.
            {parsed ? ` (${setComma(parsed)}원)` : ''}
          </p>
          <Input
            autoFocus
            inputMode="decimal"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="0"
            aria-label="현금 (KRW)"
            className={cn(
              'w-full rounded-lg px-3 py-2.5 text-sm',
              'bg-bg text-fg border border-border',
              'placeholder:text-fg-muted',
              'focus:outline-none focus:ring-2 focus:ring-[#f8b64c]/60 focus:border-[#f8b64c]',
            )}
          />
          <div className={cn('flex justify-end gap-2 mt-6')}>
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
              disabled={!valid}
            >
              저장
            </Button>
          </div>
        </form>
      </ModalContent>
    </Modal>
  );
};

export default CashModal;
