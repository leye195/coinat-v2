import { cn } from '@/lib/utils';
import {
  amountSign,
  amountTone,
  formatAmount,
  formatRate,
  rateSign,
} from '../../lib/format';
import type { Allocation, Summary as SummaryData } from '../../lib/portfolio';
import DonutChart from '../DonutChart';

type Props = {
  summary: SummaryData;
  isPricePending: boolean;
  allocations: Allocation[];
};

const Card = ({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) => (
  <div className={cn('rounded-xl border border-border bg-surface p-4')}>
    <div className={cn('text-sm text-fg-muted')}>{label}</div>
    <div className={cn('mt-1 text-lg font-bold max-md:text-base')}>
      {children}
    </div>
  </div>
);

const Pending = () => <span className={cn('text-fg-muted')}>-</span>;

const Summary = ({ summary, allocations, isPricePending }: Props) => (
  <div className={cn('flex gap-4 max-md:flex-col')}>
    <div className={cn('grid flex-1 grid-cols-2 gap-3')}>
      <Card label="총 평가금액">{formatAmount(summary.totalValue)}원</Card>
      <Card label="총 수익">
        {isPricePending ? (
          <Pending />
        ) : (
          <span className={amountTone(summary.totalProfit)}>
            {amountSign(summary.totalProfit)}
            {formatAmount(summary.totalProfit)}원
            <span className={cn('ml-1 text-sm font-medium')}>
              ({rateSign(summary.totalProfitRate)}
              {formatRate(summary.totalProfitRate)}%)
            </span>
          </span>
        )}
      </Card>
      <Card label="일간 수익">
        {isPricePending ? (
          <Pending />
        ) : (
          <span className={amountTone(summary.dailyProfit)}>
            {amountSign(summary.dailyProfit)}
            {formatAmount(summary.dailyProfit)}원
          </span>
        )}
      </Card>
      <Card label="현금">{formatAmount(summary.cash)}원</Card>
    </div>
    <div
      className={cn(
        'rounded-xl border border-border bg-surface p-4',
        'flex items-center justify-center md:w-[340px]',
      )}
    >
      <DonutChart allocations={allocations} />
    </div>
  </div>
);

export default Summary;
