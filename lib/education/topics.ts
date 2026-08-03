export interface EducationTopic {
  key: string;
  title: string;
  summary: string;
  body: string;
  category: "basics" | "risk" | "orders" | "derivatives" | "options";
}

export const EDUCATION_TOPICS: EducationTopic[] = [
  {
    key: "long-short",
    title: "Long and short positions",
    category: "basics",
    summary: "Long profits if price rises; short profits if price falls — both can lose.",
    body: "A long position benefits when price increases from entry. A short position benefits when price decreases. Neither direction is inherently safer. Risk comes from size, leverage, and distance to your invalidation — not from the label long or short.",
  },
  {
    key: "margin-vs-notional",
    title: "Margin versus notional",
    category: "risk",
    summary: "Margin is capital committed; notional is full exposure.",
    body: "Notional (exposure) is the full value of the position. Margin is the capital posted to support that exposure. With 10× leverage and $45 margin, notional is about $450. Always read both numbers — confusing them understates risk.",
  },
  {
    key: "leverage",
    title: "Leverage",
    category: "risk",
    summary: "Leverage amplifies gains and losses relative to margin.",
    body: "Effective leverage ≈ notional ÷ margin. Higher leverage moves liquidation closer to entry and makes small adverse moves more damaging. Leverage is a risk multiplier, not a skill multiplier.",
  },
  {
    key: "isolated-vs-cross",
    title: "Isolated versus cross margin",
    category: "risk",
    summary: "Isolated limits loss to position margin; cross can tap more of the account.",
    body: "Isolated margin confines liquidation risk primarily to the margin assigned to that position. Cross margin shares collateral across positions, which can protect a position longer but put more of the account at risk. EdgeBook warns on cross by default.",
  },
  {
    key: "stop-vs-liquidation",
    title: "Stop-loss versus liquidation",
    category: "risk",
    summary: "Stops are your plan; liquidation is the venue forcing closure.",
    body: "A stop-loss is your planned exit when the idea is wrong. Liquidation is the exchange closing the position when margin is insufficient. Stops are not guaranteed in fast markets. Liquidation estimates in EdgeBook are approximate unless a venue-specific formula is used.",
  },
  {
    key: "market-vs-limit",
    title: "Market versus limit orders",
    category: "orders",
    summary: "Market prioritizes fill; limit prioritizes price.",
    body: "Market orders seek immediate execution and may slip. Limit orders seek a price and may not fill. For journaling, record intended type and actual fill when known.",
  },
  {
    key: "risk-to-reward",
    title: "Risk-to-reward",
    category: "risk",
    summary: "Compares planned reward to planned loss — not a win probability.",
    body: "Reward-to-risk (R:R) divides expected profit at targets by loss at the stop (including fee estimates). A high R:R does not mean a trade is likely to win. It only describes payoff geometry on your plan.",
  },
  {
    key: "funding-rates",
    title: "Funding rates",
    category: "derivatives",
    summary: "Periodic payments between longs and shorts on perpetual futures.",
    body: "Funding is not a trading fee in the same sense as taker fees. Positive funding usually means longs pay shorts (venue rules vary). Estimate funding separately from entry/exit fees in your plan.",
  },
  {
    key: "slippage",
    title: "Slippage",
    category: "orders",
    summary: "Difference between expected and actual fill price.",
    body: "Slippage grows with volatility, order size, and thin books. Conservative planning treats fees and slippage as part of break-even, not afterthoughts.",
  },
  {
    key: "options-premium",
    title: "Options premium",
    category: "options",
    summary: "Price paid (debit) or received (credit) for an options contract.",
    body: "Premium is the option’s market price. Buyers risk premium (for long options); sellers have different risk profiles. EdgeBook’s options mode is a planning placeholder — not an execution or pricing engine.",
  },
  {
    key: "strike-price",
    title: "Strike price",
    category: "options",
    summary: "The price at which the option can be exercised.",
    body: "Calls become intrinsically valuable above strike; puts below. Strike choice shapes defined risk and probability characteristics — education only here.",
  },
  {
    key: "expiration",
    title: "Expiration",
    category: "options",
    summary: "Date/time when the option contract ends.",
    body: "Time decay generally works against long premium positions as expiration approaches, all else equal. Expiration risk is separate from underlying direction risk.",
  },
  {
    key: "contract-multiplier",
    title: "Contract multiplier",
    category: "options",
    summary: "Converts premium per unit into total cash value.",
    body: "Equity options often use a 100 multiplier. Always confirm the contract specs for the instrument you are planning.",
  },
  {
    key: "basic-greeks",
    title: "Basic Greeks",
    category: "options",
    summary: "Delta, gamma, theta, vega describe sensitivity — not destiny.",
    body: "Delta approximates direction sensitivity; theta time decay; vega implied volatility sensitivity; gamma how delta changes. Greeks are models, not guarantees.",
  },
  {
    key: "defined-risk-spreads",
    title: "Defined-risk spreads",
    category: "options",
    summary: "Structures that cap maximum loss when constructed correctly.",
    body: "Vertical spreads and similar structures can define max loss as the net debit (or width minus credit). Defined risk still requires correct modeling of multipliers and early assignment scenarios.",
  },
  {
    key: "assignment-risk",
    title: "Assignment risk",
    category: "options",
    summary: "Short options may be assigned, creating underlying positions.",
    body: "American-style short options can be assigned early. Assignment can create stock positions and margin requirements you did not intend. Treat short options as advanced risk.",
  },
];

export function getTopic(key: string) {
  return EDUCATION_TOPICS.find((t) => t.key === key) ?? null;
}
