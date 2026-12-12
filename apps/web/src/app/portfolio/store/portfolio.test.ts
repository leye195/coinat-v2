import { usePortfolioStore } from './portfolio';

const btc = { symbol: 'BTC', quantity: 1, avgPrice: 100 };

describe('usePortfolioStore', () => {
  beforeEach(() => {
    usePortfolioStore.setState({ holdings: [], cash: 0, listView: 'value' });
  });

  it('adds a holding', () => {
    usePortfolioStore.getState().addHolding(btc);
    expect(usePortfolioStore.getState().holdings).toEqual([btc]);
  });

  it('ignores a duplicate symbol', () => {
    const { addHolding } = usePortfolioStore.getState();
    addHolding(btc);
    addHolding({ symbol: 'BTC', quantity: 9, avgPrice: 999 });
    expect(usePortfolioStore.getState().holdings).toEqual([btc]);
  });

  it('updates quantity and avgPrice', () => {
    usePortfolioStore.getState().addHolding(btc);
    usePortfolioStore
      .getState()
      .updateHolding('BTC', { quantity: 2, avgPrice: 150 });
    expect(usePortfolioStore.getState().holdings).toEqual([
      { symbol: 'BTC', quantity: 2, avgPrice: 150 },
    ]);
  });

  it('removes a holding', () => {
    usePortfolioStore.getState().addHolding(btc);
    usePortfolioStore.getState().removeHolding('BTC');
    expect(usePortfolioStore.getState().holdings).toHaveLength(0);
  });

  it('clamps negative and NaN cash to 0', () => {
    const { setCash } = usePortfolioStore.getState();
    setCash(-5);
    expect(usePortfolioStore.getState().cash).toBe(0);
    setCash(NaN);
    expect(usePortfolioStore.getState().cash).toBe(0);
    setCash(1000);
    expect(usePortfolioStore.getState().cash).toBe(1000);
  });

  it('defaults to the value view and switches list view', () => {
    expect(usePortfolioStore.getState().listView).toBe('value');
    usePortfolioStore.getState().setListView('price');
    expect(usePortfolioStore.getState().listView).toBe('price');
  });
});
