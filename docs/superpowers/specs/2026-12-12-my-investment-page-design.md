# 내 투자 페이지 설계

## 의도

보유 중인 코인과 현금을 등록해 두고, 실시간 시세 기준으로 계좌 전체 평가금액·수익과
종목별 손익을 한 화면에서 확인한다. 헤더의 **내 투자** 메뉴로 진입한다.

## 목표

- 헤더에 `내 투자` 메뉴 추가, `/portfolio` 페이지 추가.
- 코인 등록: 코인 이름(목록 검색), 보유 수량(선택), 평단가(KRW, 필수).
- 현금 보유량 입력.
- 등록 코인 수정(및 삭제).
- 종목별: 평단가, 업비트 가격·바이낸스 KRW 환산가, 각 거래소 가격 대비 손익(금액, %).
- 상단 요약: 총 평가금액, 총 수익(금액, %), 일간 수익, 현금, 비중 도넛 차트.
- 정렬 드롭다운: 평가금 높은 순 / 낮은 순, 총 수익률 높은 순 / 낮은 순, 가격 순.

## 비목표

- 로그인, 서버 저장, 기기 간 동기화.
- 매매 내역(분할 매수) 기록, 평단가 자동 계산.
- BTC/USDT 마켓 전용 종목 (업비트 KRW 마켓 종목만 등록 가능).

## 결정 사항

- **수량 미입력은 0으로 취급** (사용자 결정). 평가금·수익금·비중은 0이 되고,
  수익률(%)과 거래소별 가격 비교는 그대로 표시된다.
- 같은 코인은 한 번만 등록 가능. 이미 등록된 코인은 검색 목록에서 제외.

## 접근 방식

1. **localStorage + 기존 시세 스토어 (채택)** — zustand `persist` 스토어
   (`store/portfolio.ts`, 관심종목과 동일 패턴)에 보유 내역을 저장하고,
   `useCryptoSocketStore`의 `tickers`를 구독해 순수 함수로 계산한다.
   새 연결·의존성·백엔드 변경이 없다.
2. Supabase 저장 — 기기 간 동기화가 되지만 인증이 없어 사용자 식별이 불가능하다. 제외.
3. 차트 라이브러리(recharts 등) 도입 — 도넛 하나를 위해 의존성을 늘릴 이유가 없다.
   SVG `circle` + `stroke-dasharray`로 직접 그린다.

## 구조

- `src/app/portfolio/store/portfolio.ts` — `{ holdings: Holding[], cash: number }`,
  `addHolding / updateHolding / removeHolding / setCash`.
  `Holding = { symbol, quantity, avgPrice }`.
- `src/app/portfolio/lib/portfolio.ts` — 순수 계산 함수 (jest 테스트 대상).
  - 업비트가 = `tickers.upbit.krw[symbol].tradePrice`
  - 바이낸스 환산가 = `binance.usdt[symbol] × upbit.krw.USDT`,
    없으면 `binance.btc[symbol] × btcKrw.upbit`, 둘 다 없으면 미표시.
  - 평가금 = 수량 × 업비트가, 매수금 = 수량 × 평단가.
  - 수익률 = (현재가 − 평단가) / 평단가.
  - 일간 수익 = 수량 × 업비트 전일 대비 부호 있는 변동액 (`tradePrice − 전일 종가`).
  - 총 평가금액 = Σ평가금 + 현금. 총 수익 = Σ평가금 − Σ매수금.
  - 정렬, 비중(코인별 + 현금) 계산.
- `src/app/portfolio/` — `page.tsx`, `components/Page.tsx`, `Summary`, `DonutChart`,
  `HoldingList`, `HoldingFormModal`(추가/수정 겸용, 코인 검색 포함), `CashModal`.
- `Header.tsx` — `내 투자` 링크 추가.

## 빌더 재량

컴포넌트 세부 분할, 스타일(기존 관심종목 카드·모달 톤을 따름), 도넛 색상 팔레트,
비중이 작은 종목의 `기타` 묶음 기준.
