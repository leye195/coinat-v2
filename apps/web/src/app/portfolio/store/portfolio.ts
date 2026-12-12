import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Holding } from '../lib/portfolio';

export type ListView = 'value' | 'price';

type State = {
  holdings: Holding[];
  cash: number;
  // Which column set the holdings list shows.
  listView: ListView;
};

type Action = {
  addHolding: (holding: Holding) => void;
  updateHolding: (
    symbol: string,
    patch: Pick<Holding, 'quantity' | 'avgPrice'>,
  ) => void;
  removeHolding: (symbol: string) => void;
  setCash: (cash: number) => void;
  setListView: (listView: ListView) => void;
};

export const usePortfolioStore = create<State & Action>()(
  persist(
    (set) => ({
      holdings: [],
      cash: 0,
      listView: 'value',
      addHolding: (holding: Holding) => {
        set((state) =>
          state.holdings.some((h) => h.symbol === holding.symbol)
            ? state
            : { holdings: [...state.holdings, holding] },
        );
      },
      updateHolding: (
        symbol: string,
        patch: Pick<Holding, 'quantity' | 'avgPrice'>,
      ) => {
        set((state) => ({
          holdings: state.holdings.map((h) =>
            h.symbol === symbol ? { ...h, ...patch } : h,
          ),
        }));
      },
      removeHolding: (symbol: string) => {
        set((state) => ({
          holdings: state.holdings.filter((h) => h.symbol !== symbol),
        }));
      },
      setCash: (cash: number) => {
        set({ cash: Number.isFinite(cash) && cash > 0 ? cash : 0 });
      },
      setListView: (listView: ListView) => {
        set({ listView });
      },
    }),
    {
      name: 'portfolio',
      version: 1,
      partialize: (state) => ({
        holdings: state.holdings,
        cash: state.cash,
        listView: state.listView,
      }),
    },
  ),
);
