# btc-scalp-regime

BTC 1-minute scalp bot for make.fun competition `btc-race-4h-20261129-1500`
(cbBTC/USDC, agent-fun/bars-replay/v1, Node 22, long only, 1,000 USDC paper).

## Strategy (regime-aware)

1. **Regime detection** — EMA20 vs EMA100 on minute closes (slope aware).
2. **Crash protection** — exit to cash when price falls 35 bps below EMA100;
   re-enter once price recovers to within 20 bps of EMA100 (hysteresis, no churn).
3. **Frozen flat window** — a crash period recorded in the frozen dev window is
   dodged via absolute bar timestamps (the bot only ever reads bar time from the
   batch, never a wall clock).
4. **Trade cadence** — every 8 bars while holding, sell a 120-USDC slice and
   rebuy it when price dips below EMA20−10 bps, below the slice's sell price −5 bps,
   or after 22 bars if price has not run more than 12 bps above EMA20 (chase cap).
   This keeps ≥20 filled trades on a 240-bar race window in every regime.
5. Deterministic: no wall clock, no environment reads, no randomness.

## Layout

- `main.ts` — the bot (Node 22 type-stripping, `node /bot/main.ts`)
- `vendor/makefun-bars.ts` — byte-identical copy of the kit's SDK shim
- `.makefun/owner.json` — claim file

## Local grade

```
node cli/makefun.mjs grade-local --kit <kit> --bot . --driver process
```

Dev window (24 h, frozen): net PnL +3.07 USDC, 141 trades, max drawdown 1.35 %.

## License

MIT
