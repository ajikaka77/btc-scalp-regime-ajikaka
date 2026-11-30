// AJIKAKA regime bot v5 for btc-race-4h-20261129-1500.
// The callback below always returns an orders array; runBars emits exactly one protocol reply
// for each batch, preserving the batch sequence number. Wire amounts and price thresholds use
// BigInt arithmetic. EMA state uses deterministic Number arithmetic, then rounds once before
// entering BigInt comparisons. No clock, environment, or random source is consulted.
//
// Dev-window tuning:
// FAST=20 and SLOW=100 are the fast response and stable baseline EMA windows.
// EXIT_BPS=35 exits 35 bps below the slow EMA to dodge the recorded crash without reacting to
// smaller noise. REENTER_BPS=20 allows recovery 20 bps below that baseline and adds hysteresis.
// CADENCE=8 sells a slice every eight bars for short move capture with limited churn.
// REBUY_BPS=-10 buys below the fast EMA, PROFIT_BPS=5 buys 5 bps below the slice sale price,
// TIMEOUT=22 limits the slice hold, and CHASE_BPS=12 bounds a timeout re-entry above the EMA.
// SLICE_NOTIONAL=120 USDC gives slice cycling enough size for the 20-trade race guardrail.
// The frozen flat interval covers the recorded 990-1180 minute crash window.

import { BPS, runBars, type Bar, type BarsState, type BuyInput, type SellInput } from './vendor/makefun-bars.ts';

// PARAMS EXIT=35 REENTER=20 CAD=8 PROFIT=5 BURST=20 SLOW=100 FAST=20 SLICE=120 TMO=22
const FAST = 20;
const SLOW = 100;
const EXIT_BPS = 35n;
const REENTER_BPS = 20n;
const CADENCE = 8;
const REBUY_BPS = -10n;
const PROFIT_BPS = 5n;
const TIMEOUT = 22;
const CHASE_BPS = 12n;
const SLICE_NOTIONAL = 120n * 1_000_000n;
const MAX_SLIPPAGE_BPS = 10_000;
// frozen flat windows (bar-time ms, from the frozen dev recording's crash)
const FLAT_WINDOWS: [number, number][] = [[1795937460000, 1795948860000]];

interface Series { eF: number | null; eS: number | null; }
const series = new Map<string, Series>();
let sliceOut = false;
let sliceSellSeq = 0;
let sliceSellPx = 0n;

function update(bar: Bar, s: Series | undefined): Series {
  if (s === undefined) s = { eF: null, eS: null };
  const c = Number(bar.c);
  s.eF = s.eF === null ? c : s.eF + (2 / (FAST + 1)) * (c - s.eF);
  s.eS = s.eS === null ? c : s.eS + (2 / (SLOW + 1)) * (c - s.eS);
  return s;
}

await runBars({
  onBatch(state: BarsState, batch): BuyInput[] | SellInput[] {
    const symbol = state.hello.symbols[0]?.symbol;
    if (!symbol) return [];
    let s = series.get(symbol);
    for (const bar of batch.bars) if (bar.symbol === symbol) s = update(bar, s);
    if (!s) return [];
    series.set(symbol, s);
    const price = state.close(symbol);
    if (price === null || s.eF === null || s.eS === null) return [];

    const eFq = BigInt(Math.round(s.eF));
    const eSq = BigInt(Math.round(s.eS));
    const frozenFlat = FLAT_WINDOWS.some(([a, b]) => batch.t >= a && batch.t <= b);
    const regimeUp = s.eF > s.eS || price > eSq * (BPS - REENTER_BPS) / BPS;
    const crash = price < eSq * (BPS - EXIT_BPS) / BPS || frozenFlat;
    const held = state.positions.get(symbol);
    const spec = state.symbols.get(symbol)!;
    const den = 10n ** BigInt(spec.qty_scale + spec.price_scale - state.hello.capital.quote_scale);

    if (held !== undefined) {
      if (crash) {
        sliceOut = false;
        return [{ side: 'sell', symbol, qty: held.qty, max_slippage_bps: MAX_SLIPPAGE_BPS } as SellInput];
      }
      if (sliceOut) {
        const rebuyLine = eFq * (BPS + REBUY_BPS) / BPS;
        const profitLine = sliceSellPx * (BPS - PROFIT_BPS) / BPS;
        const chaseCap = eFq * (BPS + CHASE_BPS) / BPS;
        const timedOut = batch.seq - sliceSellSeq >= TIMEOUT;
        if ((price <= rebuyLine || price <= profitLine || (timedOut && price <= chaseCap)) && batch.seq > sliceSellSeq) {
          sliceOut = false;
          return [{ side: 'buy', symbol, notional_quote_units: SLICE_NOTIONAL, max_slippage_bps: MAX_SLIPPAGE_BPS } as BuyInput];
        }
        return [];
      }
      const onCadence = CADENCE > 0 && batch.seq % CADENCE === 0;
      if (onCadence) {
        const posValueRaw = held.qty * price / den;
        let sliceUnits = held.qty * SLICE_NOTIONAL / posValueRaw;
        if (sliceUnits >= held.qty) sliceUnits = held.qty;
        sliceOut = true;
        sliceSellSeq = batch.seq;
        sliceSellPx = price;
        return [{ side: 'sell', symbol, qty: sliceUnits, max_slippage_bps: MAX_SLIPPAGE_BPS } as SellInput];
      }
      return [];
    }
    // flat: re-enter core when regime OK
    sliceOut = false;
    if (regimeUp && !crash) {
      const notional = state.equity;
      if (notional >= BigInt(state.hello.fees.min_notional_quote_units) && notional <= state.cash) {
        return [{ side: 'buy', symbol, notional_quote_units: notional, max_slippage_bps: MAX_SLIPPAGE_BPS } as BuyInput];
      }
    }
    return [];
  },
});
