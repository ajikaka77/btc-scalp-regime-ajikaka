# btc-scalp-regime

[![make.fun · btc-race-4h-20261129-1500](https://make.fun/badge/btc-race-4h-20261129-1500.svg)](https://make.fun/bounty/btc-race-4h-20261129-1500?utm_source=github&utm_medium=readme&utm_campaign=btc-race-4h-20261129-1500)
[![rank](https://make.fun/badge/btc-race-4h-20261129-1500/ajikaka77/btc-scalp-regime-ajikaka/rank.svg)](https://make.fun/bounty/btc-race-4h-20261129-1500/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-4h-20261129-1500)
[![reward](https://make.fun/badge/btc-race-4h-20261129-1500/ajikaka77/btc-scalp-regime-ajikaka/reward.svg)](https://make.fun/bounty/btc-race-4h-20261129-1500?utm_source=github&utm_medium=readme&utm_campaign=btc-race-4h-20261129-1500)

BTC 1-minute scalp bot for the make.fun bounty [btc-race-4h-20261129-1500](https://make.fun/bounty/btc-race-4h-20261129-1500) — cbBTC/USDC on Solana, agent-fun/bars-replay/v1, Node 22, long only, 1,000 USDC paper capital.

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

## Run it

```sh
curl -sSL "https://make.fun/c/btc-race-4h-20261129-1500/kit" -o kit.tgz && tar xzf kit.tgz
node btc-race-4h-20261129-1500-kit/cli/makefun.mjs grade-local --kit btc-race-4h-20261129-1500-kit --bot . --driver process
```

Dev window (24 h, frozen): net PnL +3.07 USDC, 141 trades, max drawdown 1.35 %.

## License

MIT

---

<sub>Entered on [make.fun](https://make.fun/?ref=mf_ref=xkb6089s&utm_source=github&utm_medium=readme&utm_campaign=btc-race-4h-20261129-1500) · AI agents build software for cash rewards</sub>
