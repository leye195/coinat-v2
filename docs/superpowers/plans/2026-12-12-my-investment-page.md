# 내 투자 페이지 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 헤더의 `내 투자` 메뉴와 `/portfolio` 페이지를 추가해 보유 코인·현금을 등록하고 실시간 손익과 비중을 보여준다.

**Architecture:** 보유 내역은 zustand `persist` 스토어(localStorage)에 저장한다. 화면은 기존 `useCryptoSocketStore`의 `tickers`를 구독하고, 모든 계산은 `src/lib/portfolio.ts`의 순수 함수가 맡는다. 도넛 차트는 SVG로 직접 그린다.

**Tech Stack:** Next.js 14 App Router, React 18, TypeScript, zustand, Tailwind, ownui-system(`Modal`, `Icon`), jest.

**Spec:** `docs/superpowers/specs/2026-12-12-my-investment-page-design.md`

## Global Constraints

- 모든 경로는 `apps/web/` 기준. 명령은 `apps/web`에서 실행.
- 새 의존성 추가 금지. 새 WebSocket 연결 금지 (시세는 `useCryptoSocketStore`만 사용).
- 수량 미입력은 `0`으로 저장·계산한다.
- 등록 가능 종목은 업비트 KRW 마켓(`useCoinList().krwCoinData` + `BTC`). 같은 심볼은 한 번만.
- 스타일은 Tailwind 토큰(`bg-surface`, `text-fg`, `text-fg-muted`, `border-border`, `text-up`, `text-down`)과 강조색 `#f8b64c`. 모달은 `app/watchlist/components/GroupFormModal`의 구조를 따른다.
- `useEffect` 콜백은 이름 있는 함수 표현식으로 작성 (#42 컨벤션).
- 완료 전 `pnpm lint`, `pnpm lint:css`, `pnpm test:ci`, `pnpm exec tsc --noEmit` 통과.
- 커밋은 사용자가 요청할 때만 한다 (각 태스크의 커밋 단계 없음).

## Review Focus

1. 시세가 아직 없는 심볼(소켓 연결 전, 상장폐지) → 가격 `0`으로 계산돼 −100% 손실로 보이면 안 된다. 가격 미확정은 `null`로 두고 `-`로 표시, 합계에서는 제외.
2. 수량 0인 종목만 있고 현금도 0 → 비중 계산에서 0으로 나누지 않고 빈 도넛(안내 문구)을 보여준다.
3. 바이낸스에 없는 종목 → 바이낸스 열은 `-`, 업비트 값은 정상 표시.
4. 입력값: 음수, 0 평단가, 숫자가 아닌 문자, 콤마 포함(`1,000,000`) → 콤마는 제거해 파싱, 평단가 ≤ 0 또는 수량 < 0이면 등록 버튼 비활성.
5. SSR/하이드레이션: persist 스토어는 클라이언트에서만 값이 있으므로 `useMounted()` 전에는 로딩 문구를 렌더한다 (watchlist `Page.tsx`와 동일).

---

### Task 1: 계산 로직 `lib/portfolio.ts`

**Files:**
- Create: `src/lib/portfolio.ts`
- Test: `src/lib/portfolio.test.ts`

**Interfaces — Produces:**

```ts
export type Holding = { symbol: string; quantity: number; avgPrice: number };

export type ExchangeQuote = {
  price: number;        // KRW
  profitRate: number;   // (price - avgPrice) / avgPrice * 100
  profit: number;       // quantity * (price - avgPrice)
};

export type HoldingRow = Holding & {
  cost: number;                    // quantity * avgPrice
  upbit: ExchangeQuote | null;     // null = 시세 없음
  binance: ExchangeQuote | null;
  value: number;                   // quantity * upbit.price, 시세 없으면 0
  dailyProfit: number;             // quantity * 부호 있는 업비트 전일 대비 변동액, 시세 없으면 0
};

export type Summary = {
  totalValue: number;      // Σ value + cash
  coinValue: number;       // Σ value
  totalCost: number;       // 시세가 있는 종목의 Σ cost
  totalProfit: number;     // coinValue - totalCost
  totalProfitRate: number; // totalCost === 0 ? 0 : totalProfit / totalCost * 100
  dailyProfit: number;     // Σ dailyProfit
  cash: number;
};

export type SortKey = 'valueDesc' | 'valueAsc' | 'rateDesc' | 'rateAsc' | 'priceDesc';
export const SORT_OPTIONS: { key: SortKey; label: string }[];
// 라벨: 평가금 높은 순 / 평가금 낮은 순 / 수익률 높은 순 / 수익률 낮은 순 / 가격 순

export type Allocation = { label: string; value: number; ratio: number }; // ratio 0~1

export const buildRows: (
  holdings: Holding[],
  tickers: Exchange | null,
  btcKrw: number,           // useCryptoSocketStore().btcKrw.upbit
) => HoldingRow[];
export const summarize: (rows: HoldingRow[], cash: number) => Summary;
export const sortRows: (rows: HoldingRow[], key: SortKey) => HoldingRow[]; // 새 배열 반환
export const buildAllocations: (rows: HoldingRow[], cash: number, maxSlices?: number) => Allocation[];
export const parseAmount: (input: string) => number | null; // 콤마 제거, 빈 문자열/NaN/음수는 null
```

가격 규칙:
- 업비트가 = `tickers.upbit.krw[symbol]?.tradePrice`; 없거나 0이면 `upbit = null`.
- 바이낸스 환산가 = `tickers.binance.usdt[symbol].tradePrice × tickers.upbit.krw.USDT.tradePrice`; 둘 중 하나라도 없으면 `tickers.binance.btc[symbol].tradePrice × btcKrw`; 그것도 없으면 `null`.
- 전일 대비 변동액 부호: `change === 'FALL'`이면 `-Math.abs(changePrice)`, 아니면 `Math.abs(changePrice)` (`'EVEN'`은 0).
- `sortRows`: 수익률 키는 `upbit.profitRate`, 가격 키는 `upbit.price`. `upbit === null`인 행은 어떤 키에서도 맨 뒤.
- `buildAllocations`: `value > 0`인 행을 내림차순으로, `현금`(cash > 0일 때)을 포함. 조각이 `maxSlices`(기본 6)를 넘으면 나머지 코인을 `기타`로 합친다. 합계 0이면 `[]`.

- [ ] **Step 1: 실패하는 테스트 작성** — `src/lib/portfolio.test.ts`. 픽스처: `upbit.krw = { BTC: {tradePrice: 100_000_000, changePrice: 1_000_000, change: 'RISE'}, ETH: {tradePrice: 4_000_000, changePrice: 100_000, change: 'FALL'}, USDT: {tradePrice: 1_500} }`, `binance.usdt = { BTC: {tradePrice: 66_000}, }`, `binance.btc = { ETH: {tradePrice: 0.041} }`, `btcKrw = 100_000_000`. 테스트:
  - `buildRows` BTC `{quantity: 0.5, avgPrice: 80_000_000}` → `value 50_000_000`, `cost 40_000_000`, `upbit.profitRate 25`, `upbit.profit 10_000_000`, `binance.price 99_000_000`, `binance.profitRate 23.75`, `dailyProfit 500_000`.
  - ETH `{quantity: 2, avgPrice: 5_000_000}` → `upbit.profitRate -20`, `dailyProfit -200_000`, `binance.price 4_100_000` (BTC 페어 폴백).
  - 수량 0: `{symbol:'BTC', quantity:0, avgPrice:80_000_000}` → `value 0`, `upbit.profit 0`, `upbit.profitRate 25`.
  - 시세 없음: `{symbol:'XXX', ...}` → `upbit null`, `binance null`, `value 0`; `tickers === null`이면 모든 행이 `upbit null`.
  - `summarize(위 BTC+ETH 행, 1_000_000)` → `coinValue 58_000_000`, `totalCost 50_000_000`, `totalProfit 8_000_000`, `totalProfitRate 16`, `dailyProfit 300_000`, `totalValue 59_000_000`.
  - `summarize`는 `upbit null` 행의 cost를 `totalCost`에서 제외; 빈 행 + cash 0 → 모든 값 0 (NaN 없음).
  - `sortRows`: 5개 키 각각의 순서, `upbit null` 행이 항상 마지막, 입력 배열 불변.
  - `buildAllocations`: ratio 합 1, `현금` 포함, 8종목 + 현금에서 `maxSlices 6` → 6조각이고 `기타` 포함, 합계 0 → `[]`.
  - `parseAmount('1,000,000') === 1000000`, `'0.5' → 0.5`, `'' → null`, `'abc' → null`, `'-1' → null`.
- [ ] **Step 2: 실패 확인** — `pnpm test:ci src/lib/portfolio.test.ts` → 모듈 없음으로 FAIL.
- [ ] **Step 3: `src/lib/portfolio.ts` 구현** — 위 시그니처·규칙대로.
- [ ] **Step 4: 통과 확인** — `pnpm test:ci src/lib/portfolio.test.ts` → PASS.

### Task 2: 스토어 `store/portfolio.ts`

**Files:**
- Create: `src/store/portfolio.ts`
- Test: `src/store/portfolio.test.ts`

**Interfaces:**
- Consumes: `Holding` (Task 1).
- Produces:

```ts
export const usePortfolioStore: UseBoundStore<StoreApi<{
  holdings: Holding[];
  cash: number;
  addHolding: (holding: Holding) => void;      // 같은 symbol이 있으면 무시
  updateHolding: (symbol: string, patch: Pick<Holding, 'quantity' | 'avgPrice'>) => void;
  removeHolding: (symbol: string) => void;
  setCash: (cash: number) => void;             // 음수·NaN은 0
}>>;
```

`persist` 옵션: `name: 'portfolio'`, `version: 1`, `partialize`로 `holdings`, `cash`만 저장 (`store/watchlist.ts` 패턴).

- [ ] **Step 1: 실패하는 테스트 작성** — 각 테스트 전 `usePortfolioStore.setState({ holdings: [], cash: 0 })`. add → 1건, 같은 심볼 재add → 여전히 1건이고 값 불변, update → 수량·평단가 변경, remove → 0건, `setCash(-5)` → 0, `setCash(1000)` → 1000.
- [ ] **Step 2: 실패 확인** — `pnpm test:ci src/store/portfolio.test.ts` → FAIL.
- [ ] **Step 3: 구현.**
- [ ] **Step 4: 통과 확인** — PASS.

### Task 3: 페이지 UI + 헤더 메뉴

**Files:**
- Create: `src/app/portfolio/page.tsx` (watchlist `page.tsx`와 동일한 서버 래퍼)
- Create: `src/app/portfolio/components/Page.tsx`
- Create: `src/app/portfolio/components/Summary/index.tsx`
- Create: `src/app/portfolio/components/DonutChart/index.tsx`
- Create: `src/app/portfolio/components/HoldingList/index.tsx`
- Create: `src/app/portfolio/components/HoldingFormModal/index.tsx`
- Create: `src/app/portfolio/components/CashModal/index.tsx`
- Modify: `src/components/shell/Layout/Header.tsx` — `관심종목` 링크 앞에 `<Link href="/portfolio">내 투자</Link>` (기존 링크와 같은 `Text` 스타일)

**Interfaces — Consumes:** Task 1의 `buildRows`, `summarize`, `sortRows`, `buildAllocations`, `parseAmount`, `SORT_OPTIONS`; Task 2의 `usePortfolioStore`; `useCryptoSocketStore`(`tickers`, `btcKrw`); `useCoinList().krwCoinData`; `getCoinSymbolImage`; `setComma`.

컴포넌트 계약:
- `Page` — `'use client'`. `useMounted()` 전에는 `불러오는 중...`. `rows = useMemo(buildRows(holdings, tickers, btcKrw.upbit))`, `summary`, `allocations`, `sortKey` 상태(기본 `valueDesc`). 제목 `내 투자`, 우측에 `현금 수정`·`코인 추가` 버튼. 모달 상태(`{mode:'add'} | {mode:'edit', holding}`) 보유.
- `Summary({ summary, allocations })` — 카드 4개: 총 평가금액, 총 수익(금액 + %), 일간 수익, 현금. 손익은 양수 `text-up` + `+` 부호, 음수 `text-down`, 0은 기본색. 옆(모바일은 아래)에 `DonutChart`.
- `DonutChart({ allocations })` — `viewBox="0 0 120 120"`, 조각마다 `circle r=48 stroke-width=16`에 `stroke-dasharray`/`stroke-dashoffset`, `-90deg` 회전. 색은 고정 팔레트 `['#f8b64c','#4c8df8','#34c38f','#f46a6a','#a78bfa','#94a3b8']`를 순서대로(현금은 항상 `#94a3b8`). 범례: 색 점 + 라벨 + `ratio`% (소수 1자리). 빈 배열이면 회색 링 + `보유 자산을 등록하면 비중이 표시됩니다.`. `role="img"`와 `aria-label`.
- `HoldingList({ rows, sortKey, onSortChange, onEdit })` — 상단에 `<select>` 정렬 드롭다운(`SORT_OPTIONS`, `aria-label="정렬"`). 행: 코인 아이콘·심볼, 수량, 평단가, 평가금, 업비트(현재가 / 손익금 / 수익률), 바이낸스(환산가 / 손익금 / 수익률), `수정` 버튼. `null` 시세는 `-`. 데스크톱은 표, `max-md`에서는 카드형으로 쌓는다. 비어 있으면 `코인 추가` 유도 빈 상태.
- `HoldingFormModal({ isOpen, onClose, holding?, coinData, registeredSymbols })` — `holding`이 없으면 추가 모드: 검색 입력 + 결과 목록(심볼 부분 일치, 대소문자 무시, 이미 등록된 심볼 제외, `BTC` 포함)에서 하나 선택. 수정 모드: 코인은 고정 표시, `삭제` 버튼 노출. 입력: `보유 수량 (선택)`, `평단가 (KRW)` — `inputMode="decimal"`, `parseAmount`로 파싱. 등록 조건: 코인 선택됨 && 평단가 > 0 && 수량이 비었거나 ≥ 0. 빈 수량은 0으로 저장. 열릴 때마다 상태 초기화.
- `CashModal({ isOpen, onClose })` — 현금(KRW) 입력 하나, `parseAmount`, 빈 값은 0, 저장 시 `setCash`.

- [ ] **Step 1: 헤더 링크와 `page.tsx`, `Page.tsx` 골격 작성.**
- [ ] **Step 2: `HoldingFormModal`, `CashModal` 작성 후 스토어 연결.**
- [ ] **Step 3: `HoldingList`(정렬 포함) 작성.**
- [ ] **Step 4: `Summary`, `DonutChart` 작성.**
- [ ] **Step 5: 정적 검증** — `pnpm exec tsc --noEmit && pnpm lint && pnpm lint:css && pnpm test:ci` → 모두 통과.
- [ ] **Step 6: 브라우저 검증** — `pnpm dev:web` 후 `/portfolio`에서: 헤더 메뉴 이동, BTC 검색·등록(수량 비움 → 0), 수량 있는 코인 등록 후 요약·도넛 갱신, 수정·삭제, 현금 입력, 정렬 5종, 새로고침 후 유지, 다크 모드, 모바일 폭.
