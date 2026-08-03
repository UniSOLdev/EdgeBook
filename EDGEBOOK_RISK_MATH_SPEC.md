# EdgeBook Risk Math Spec

All critical monetary and quantity calculations use `decimal.js` (or integer minor units). **Do not** use native IEEE-754 floats for intermediate risk math.

Display may round for UI; stored calc snapshots keep sufficient precision (typically 8–12 dp for crypto prices, 2–4 for USD P&amp;L).

## 1. Notation

| Symbol | Meaning |
|--------|---------|
| \(B\) | Account balance |
| \(A\) | Available balance |
| \(E\) | Entry price |
| \(S\) | Stop-loss price |
| \(T_i\) | Target price \(i\) |
| \(Q\) | Position quantity (base units / shares) |
| \(N\) | Position notional (= \(Q \times E\) for linear contracts) |
| \(M\) | Margin committed |
| \(L\) | Leverage (effective \(N / M\) when both known) |
| \(F\) | Trading fees (absolute currency) |
| \(U\) | Estimated funding (absolute currency, signed) |
| \(R_{pct}\) | Account risk percent |

Side: `long` or `short`.

## 2. Core identities

### Notional
\[
N = Q \times E
\]
(For V1 linear crypto perps and stocks. Inverse contracts out of scope.)

### Margin and leverage
If user enters margin \(M\) and leverage \(L\):
\[
N = M \times L,\quad Q = N / E
\]
If user enters notional \(N\) and leverage \(L\):
\[
M = N / L
\]
If user enters quantity \(Q\):
\[
N = Q \times E,\quad L_{eff} = N / M \text{ (when } M > 0\text{)}
\]

**Never confuse entered margin with entered notional.** UI labels must be distinct.

### Stop distance
Long: \(D = E - S\) (must be \(> 0\))  
Short: \(D = S - E\) (must be \(> 0\))

### Maximum dollar loss at stop (pre-fee)
\[
Loss_{stop} = Q \times D
\]
With fees (conservative):
\[
Loss_{stop,fees} = Loss_{stop} + F_{entry+exit\ estimate}
\]

### Account risk percent
\[
R_{pct} = (Loss_{stop,fees} / B) \times 100
\]

### Position sizing from account risk
Given target risk percent \(r\) and stop distance \(D\):
\[
Loss_{budget} = B \times (r / 100),\quad Q = Loss_{budget} / D,\quad N = Q \times E
\]

### Target profit (pre-fee)
Long: \(P_i = Q_i \times (T_i - E)\)  
Short: \(P_i = Q_i \times (E - T_i)\)

Where \(Q_i = Q \times size\_pct_i / 100\).

### Risk-to-reward
For primary target (or weighted):
\[
RR = Reward_{net} / Loss_{stop,fees}
\]
Warn when \(RR <\) user `warn_below_rr` (default 1.0).

### Break-even after fees
Approximate flat fee model on round-trip:
Long: \(E_{be} = E + (F / Q)\)  
Short: \(E_{be} = E - (F / Q)\)

### Return on margin / account
\[
ROM = Reward_{net} / M,\quad ROA = Reward_{net} / B
\]

### R-multiple (realized)
\[
R = RealizedPnL / PlannedRiskDollars
\]
where PlannedRiskDollars is the plan’s \(Loss_{stop,fees}\) (must be \(> 0\)).

## 3. Liquidation estimate (generic)

When exchange-specific formula is **unknown**, show **approximate** isolated-margin estimate:

Long: \(Liq \approx E \times (1 - 1/L)\)  
Short: \(Liq \approx E \times (1 + 1/L)\)

Label: “Approximate liquidation estimate — not exchange-exact.”  
Never present as exact unless a venue formula module is implemented.

Warn when stop is on the wrong side of liq or liq is “too close” to stop (configurable threshold, default 10% of stop distance).

## 4. Worked example (required test fixture)

```
Account balance: $294.54
Side: short
Entry: $73.46
Stop: $74.60
Target: $71.20
Margin: $45
Leverage: 10x
```

Derived:

| Metric | Value |
|--------|-------|
| Notional \(N\) | \(45 \times 10 = 450\) |
| Quantity \(Q\) | \(450 / 73.46 ≈ 6.12578\) |
| Stop distance | \(74.60 - 73.46 = 1.14\) |
| Loss at stop (pre-fee) | \(Q \times 1.14 ≈ 6.983\) |
| Account risk % | \(6.983 / 294.54 × 100 ≈ 2.37\%\) |
| Target move | \(73.46 - 71.20 = 2.26\) |
| Profit at target | \(Q × 2.26 ≈ 13.844\) |
| R:R | \(13.844 / 6.983 ≈ 1.98\) |
| ROM (pre-fee) | \(13.844 / 45 ≈ 30.8\%\) |

UI must show **~$450 notional** separately from **$45 margin**, stop loss dollars, target profit, account risk, and ROM.

## 5. Bounds and validation

| Input | Bounds (V1) |
|-------|-------------|
| Prices | `> 0`, max `1e12` |
| Quantity | `> 0`, max `1e12` |
| Leverage | `≥ 1`, ≤ user max (hard ceiling 125) |
| Risk % | `> 0`, ≤ hard max (≤ 100) |
| Fees / funding | finite; funding may be negative |
| Targets | same side of trade as profitable direction |

Invalid combinations (e.g. long stop ≥ entry) → calculation error, not silent NaN.

## 6. Analytics formulas

- Win rate = wins / closed trades with P&amp;L
- Average win / average loss (absolute loss)
- Profit factor = gross wins / gross losses (undefined if no losses — label N/A)
- Expectancy = (win% × avg win) − (loss% × avg loss)
- Max drawdown = peak-to-trough on cumulative realized P&amp;L equity curve
- Rule-following % = count(rules_followed=true) / answered

When \(N < 30\), UI shows: “Small sample — treat statistics cautiously.”

## 7. Decision engine thresholds (initial)

| Rule | Severity |
|------|----------|
| No stop-loss | Block ready (cannot be `ready`) |
| Risk % > hard max | `blocked` |
| Risk % > default (1%) but ≤ hard max | `aggressive` warn |
| Leverage > user max | `blocked` |
| RR < warn_below_rr | warn → `wait` or `aggressive` |
| Missing thesis / invalidation | warn |
| Cross margin | warn |
| Daily loss limit reached | `blocked` |
| Liq too close to stop | warn |
| Averaging-down / revenge cues (user-flagged or consecutive losses) | warn |

Final status = worst severity among findings (`blocked` > `wait` > `aggressive` > `ready`).
