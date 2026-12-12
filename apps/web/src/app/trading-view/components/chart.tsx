'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Suspense, useEffect, useId, useMemo, useState } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import MetaTags from '@/components/common/Metatags';
import { Divider } from '@/components/ui/Divider';
import { Flex } from '@/components/ui/Flex';
import Skeleton from '@/components/ui/Skeleton';
import Spacing from '@/components/ui/Spacing';
import Tab, { ActiveBar } from '@/components/ui/Tab';
import Text from '@/components/ui/Text';
import { timeTabs } from '@/data/tab';
import { useExchangeData } from '@/hooks';
import { getCoins, getCoinSymbolImage } from '@/lib/coin';
import { Unit } from '@/lib/trading-view/utils';
import { cn, formatPrice, setComma } from '@/lib/utils';
import { palette } from '@/styles/variables';
import { Coin, TickerType } from '@/types/Coin';
import CoinInfo from './CoinInfo';
import { CoinInfoSkeleton } from './CoinInfo/CoinInfoSkeleton';
import Loading from './loading';
import { BtcCoinSelector, KrwCoinSelector, UsdtCoinSelector } from './Selector';
import TradingViewChart from './TradingView';

interface ChartProps {
  code: string;
  type: string;
}

const DEFAULT_TAB = {
  value: 'days',
  index: 2,
};

const EXCHANGE_RATE = 1;

export default function Chart({ code, type }: ChartProps) {
  const id = useId();
  const [activeTimeTab, setActiveTimeTab] = useState(DEFAULT_TAB);

  const priceSymbol = type as TickerType;
  const navigate = useRouter();

  const { data } = useExchangeData({
    code,
    type: type === 'BTC' ? 'BTC' : 'KRW',
    exchange: 'upbit',
    exchangeRate: EXCHANGE_RATE,
  });

  const status = useMemo(() => {
    const color =
      data?.change === 'FALL'
        ? palette.blue
        : data?.change === 'RISE'
        ? palette.red
        : palette.black;

    const changeRate = (data?.changeRate ?? 0) * 100;

    return {
      color,
      changeRate: setComma(changeRate),
      changeSymbol: changeRate > 0 ? '+' : '',
    };
  }, [data]);

  const onClickTimeTab = (value: string, index: number) => () => {
    setActiveTimeTab({
      value,
      index,
    });
  };

  useEffect(
    function redirectOnUnknownCode() {
      const checkCodeValidation = async () => {
        // USDT-market coins are charted on their Upbit KRW pair, but they
        // are listed under the USDT market, so validate against that list.
        const response = await getCoins(
          type === 'BTC' ? 'BTC' : type === 'USDT' ? 'USDT' : 'KRW',
        );
        const data = response.find((item: Coin) => item.name === code);

        if (!data) {
          navigate.replace('/');
          return;
        }
      };

      checkCodeValidation();
    },
    [code, navigate, type],
  );

  useEffect(
    function resetTimeTabOnCodeChange() {
      setActiveTimeTab(DEFAULT_TAB);
    },
    [code],
  );

  return (
    <Flex
      className={cn('mt-2 mx-auto mb-0 max-w-[1024px]')}
      flexDirection="column"
    >
      <MetaTags
        title={`${formatPrice(
          data?.tradePrice ?? 0,
          EXCHANGE_RATE,
          type === 'BTC' ? 'BTC' : 'KRW',
        )} ${code.toUpperCase()}/${type === 'BTC' ? 'BTC' : 'KRW'}`}
      />
      <Flex
        className="bg-surface p-3"
        isFull
        flexDirection="column"
        justifyContent="center"
      >
        <Flex alignItems="center" justifyContent="space-between" isFull>
          <Flex alignItems="center" gap="4px">
            <Image
              alt={code}
              src={getCoinSymbolImage(code)}
              width={24}
              height={24}
              unoptimized
            />
            <Text fontWeight={800} fontSize="18px">
              {code}
            </Text>
          </Flex>
          {priceSymbol === 'KRW' && code && <KrwCoinSelector code={code} />}
          {priceSymbol === 'USDT' && code && <UsdtCoinSelector code={code} />}
          {priceSymbol === 'BTC' && code && <BtcCoinSelector code={code} />}
        </Flex>
        <Divider
          type="horizontal"
          size="1px"
          style={{
            width: '100%',
            marginBlock: '12px',
          }}
        />
        <Flex alignItems="center" justifyContent="space-between" isFull>
          <div
            className={cn(
              'flex gap-[2px] items-end',
              'max-sm:flex-col max-sm:gap-[8px] max-sm:items-start',
            )}
          >
            <Flex alignItems="flex-end" gap="2px">
              <Text fontSize="24px" fontWeight={800} color={status.color}>
                {formatPrice(
                  data?.tradePrice ?? 0,
                  EXCHANGE_RATE,
                  priceSymbol === 'BTC' ? 'BTC' : 'KRW',
                )}
              </Text>
            </Flex>
            <Text fontSize="14px" color={status.color}>
              ({status.changeSymbol}
              {status.changeRate}%, {status.changeSymbol}
              {formatPrice(
                data?.changePrice ?? 0,
                EXCHANGE_RATE,
                priceSymbol === 'BTC' ? 'BTC' : 'KRW',
              )}
              )
            </Text>
          </div>
          <Flex
            className="min-w-[150px]"
            flexDirection="column"
            alignItems="stretch"
          >
            <Flex alignItems="center" justifyContent="space-between">
              <Text fontSize="12px">고가</Text>
              {data ? (
                <Text fontSize="12px" fontWeight={800} color={palette.red}>
                  {formatPrice(
                    data.highPrice,
                    EXCHANGE_RATE,
                    priceSymbol === 'BTC' ? 'BTC' : 'KRW',
                  )}
                </Text>
              ) : (
                <Skeleton height={12} width={32} />
              )}
            </Flex>
            <Divider
              type="horizontal"
              size="1px"
              style={{
                width: '100%',
                marginBlock: '6px',
              }}
            />
            <Flex alignItems="center" justifyContent="space-between">
              <Text fontSize="12px">저가</Text>
              {data ? (
                <Text fontSize="12px" fontWeight={800} color={palette.blue}>
                  {formatPrice(
                    data.lowPrice,
                    EXCHANGE_RATE,
                    priceSymbol === 'BTC' ? 'BTC' : 'KRW',
                  )}
                </Text>
              ) : (
                <Skeleton height={12} width={32} />
              )}
            </Flex>
          </Flex>
        </Flex>
      </Flex>
      <Spacing size="16px" type="vertical" />
      <Flex className="mt-2 bg-surface" isFull justifyContent="space-between">
        <Tab.Group>
          {timeTabs.map(({ name, value }, idx) => (
            <Tab.Button
              key={`${id}-${name}`}
              onClick={onClickTimeTab(value, idx)}
            >
              <Text fontSize="14px">{name}</Text>
            </Tab.Button>
          ))}
          <ActiveBar
            width={`${100 / timeTabs.length}%`}
            left={`${(100 / timeTabs.length) * activeTimeTab.index}%`}
          />
        </Tab.Group>
      </Flex>
      <Flex isFull>
        <Loading isLoading={!data}>
          <TradingViewChart
            code={code}
            interval={activeTimeTab.value as Unit}
            type={priceSymbol}
          />
        </Loading>
      </Flex>
      <Spacing size="16px" type="vertical" />
      <ErrorBoundary fallback={<></>}>
        <Suspense fallback={<CoinInfoSkeleton />}>
          <CoinInfo code={code} />
        </Suspense>
      </ErrorBoundary>
    </Flex>
  );
}
