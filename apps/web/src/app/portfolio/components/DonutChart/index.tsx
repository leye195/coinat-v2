import { cn } from '@/lib/utils';
import type { Allocation } from '../../lib/portfolio';

type Props = {
  allocations: Allocation[];
};

const PALETTE = [
  '#f8b64c',
  '#4c8df8',
  '#34c38f',
  '#f46a6a',
  '#a78bfa',
  '#94a3b8',
];
const CASH_COLOR = '#94a3b8';
const RADIUS = 48;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const colorOf = (allocation: Allocation, index: number) =>
  allocation.label === '현금' ? CASH_COLOR : PALETTE[index % PALETTE.length];

const DonutChart = ({ allocations }: Props) => {
  const isEmpty = allocations.length === 0;
  const description = isEmpty
    ? '자산 비중 차트: 등록된 자산 없음'
    : `자산 비중: ${allocations
        .map((a) => `${a.label} ${(a.ratio * 100).toFixed(1)}%`)
        .join(', ')}`;

  const slices = allocations.reduce<
    { allocation: Allocation; color: string; offset: number }[]
  >((acc, allocation, index) => {
    const offset = acc.reduce((sum, s) => sum + s.allocation.ratio, 0);
    return [...acc, { allocation, color: colorOf(allocation, index), offset }];
  }, []);

  return (
    <div className={cn('flex items-center gap-4 max-md:flex-col')}>
      <svg
        viewBox="0 0 120 120"
        className={cn('h-36 w-36 shrink-0')}
        role="img"
        aria-label={description}
      >
        <g transform="rotate(-90 60 60)">
          {isEmpty ? (
            <circle
              cx="60"
              cy="60"
              r={RADIUS}
              fill="none"
              stroke="#94a3b8"
              strokeOpacity={0.25}
              strokeWidth={16}
            />
          ) : (
            slices.map(({ allocation, color, offset }) => (
              <circle
                key={allocation.label}
                cx="60"
                cy="60"
                r={RADIUS}
                fill="none"
                stroke={color}
                strokeWidth={16}
                strokeDasharray={`${
                  allocation.ratio * CIRCUMFERENCE
                } ${CIRCUMFERENCE}`}
                strokeDashoffset={-offset * CIRCUMFERENCE}
              />
            ))
          )}
        </g>
      </svg>
      {isEmpty ? (
        <p className={cn('m-0 text-sm text-fg-muted')}>
          보유 자산을 등록하면 비중이 표시됩니다.
        </p>
      ) : (
        <ul className={cn('m-0 flex list-none flex-col gap-1.5 p-0 text-sm')}>
          {slices.map(({ allocation, color }) => (
            <li
              key={allocation.label}
              className={cn('flex items-center gap-2')}
            >
              <span
                className={cn('h-2.5 w-2.5 shrink-0 rounded-full')}
                style={{ backgroundColor: color }}
              />
              <span className={cn('flex-1')}>{allocation.label}</span>
              <span className={cn('text-fg-muted')}>
                {(allocation.ratio * 100).toFixed(1)}%
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default DonutChart;
