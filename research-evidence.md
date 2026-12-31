# Evidence audit — 2026-12-31
User-supplied Muse research is a set of hypotheses, not a calibrated strategy. No live orders.
| Subject | Assessment and use |
|---|---|
| Funding extremes | Cost and crowding, not guaranteed reversal. Verified Coinbase institutional analysis; actual 7-day interval-normalized settlement history on detail. |
| OI expansion/contraction | Quantity rather than mechanically price-inflated USD value; 15m/1h/4h/24h and 7d rank vs available ~30d, state not direction. |
| Liquidation | Bitget on-demand realized sample only. Heatmaps and inferred leverage clusters are not orders; no magnet target. |
| Long/short ratio | Binance global account-count ratio and relative historical changes. Not aggregate positions. Top-trader endpoint documentation requires API key; not used. |
| Basis | Mark/index contemporaneous premium is not dated-contract annualized basis; modest crowding penalty only. |
| Options | Deribit official notice: public OI delayed 8 hours from 2026-11-10. No real-time gamma or max-pain forecast. |
| OI/float | Single-venue OI/CMC circulating supply and OI/turnover. No global ELR without verified exchange reserve series. |
| BBW/ATR/NR7 | 15m short history on all; confirmed daily history on selection, prior-only rank, simplified squeeze explicitly labeled. Compression state separated from direction. |
| Relative volume/CVD | Multi-window taker quote net and imbalance, volume ratio, count, average trade size and VWAP. No claims of true cash inflow or wash-trade detection. |
| Breakout | Prior 20 ranges, close vs edge and ATR; prospective trigger cohort requires 0.5 ATR, RVOL >=1.5, ATR ratio >=1.2. No backfilled signals. |
| Exchange flow/whales | No verified free address classification or identity map; defer. Transfers are not sales; do not infer wallets. |
| Stablecoins | DefiLlama total USD-pegged circulating supply with date and 7d/30d change; not exchange flows. Kraken USD mid at receipt, single-venue not persistent global depeg. |
| Unlocks | Animoca 35k/89 sample and Keyrock 16k findings verified as author reports, not universal directional probabilities. Tokenomist matched research finds weaker/no clear mature-token effect. Paid/trial unlock API, no unapproved key/paid access. |
| Low float/high FDV/concentration | Only CMC circulating supply from Binance OI; total/max supply, verified chain identity and wallet concentration not yet covered. Do not invent FDV or safety. |
| Thin books | Spot/future native snapshots, +/-0.5/1/2% depth, truncated bounds, costless fixed-size simulated slippage; not guaranteed fill. |
| Market maker/spoofing | Do not identify actor or intentional manipulation from price/volume alone. |
| Listings/delistings | Official OKX announcement endpoint HTTP 200 but no browser CORS; Binance official announcement websocket requires authentication. Link official sources, no fake live event feed. Current eligibility excludes non-live and newly listed <18d. |
| Exchange withdrawal/PoR | Independent operational risks, no reliable multi-exchange live feed. PoR alone not solvency. |
| Depeg and liquidation cascade | Independent market background, depth and spread; no claim of forced-order prediction. |
| Social/KOL/Trends | No verified spam-adjusted per-asset data; defer; no callouts/trading signals. |
| Fear/greed | Alternative.me BTC-only source volatility and momentum/volume each 25% published base weight; background only, with attribution. |
| Narrative rotation | Relative BTC already displayed; no unverified token sector/category inference. |
| Composite model | Avoid correlated double-count. V6 scores apply risk caps for prior 4h/24h movement, account crowding, premium. Compression/breakout and V5/V6 recorded separately, direction-specific hit, no guarantee. |

## Primary-source checks
- [Animoca Brands Research, Jan 2025](https://www.smartkarma.com/insights/the-impact-of-token-unlock-events-on-cryptocurrency-prices-an-empirical-analysis): 35,000 events across 89 coins, Jan 2022–Sep 2024. Reported association around unlocks exceeding 1% of circulating supply; cannot extrapolate as guaranteed decline. Public summary, underlying data not independently reproduced.
- [Keyrock, Dec 2024](https://keyrock.com/from-locked-to-liquidity-what-16000-token-unlocks-teach-us/): >16,000 events, ETH-normalized analysis; sample outcomes depend on recipient and timing. The reported 90% negative pressure is not a trade win rate.
- [Tokenomist matched evidence](https://tokenomist.ai/research/why-tokenomics-matters-part-2-when-tokens-arrive-and-why-anyone-holds-them), [event research](https://tokenomist.ai/research/what-the-market-does-around-a-token-unlock): matched early-stage and mature cohorts differ; check percent of circulating amount, recipient, realized sale and liquidity.
- [Coinbase perpetual futures primer](https://www.coinbase.com/institutional/research-insights/research/market-intelligence/a-primer-on-perpetual-futures): funding changes may lag momentum; sustained high funding sometimes precedes elevated volatility, not always.
- [Perpetual futures research](https://www.research.ed.ac.uk/en/publications/anatomy-of-cryptocurrency-perpetual-futures-returns/): basis and price-volume factors explain many candidate strategies; no reason to add multiple correlated weights blindly.
- [Deribit API announcement](https://support.deribit.com/hc/en-us/articles/40275495462301-10-November-2026): 8-hour publication delay in public OI.
- [Alternative.me methodology](https://alternative.me/crypto/fear-and-greed-index/), [DefiLlama FAQ](https://docs.llama.fi/faqs/frequently-asked-questions), [Kraken ticker](https://docs.kraken.com/api-reference/market-data/get-ticker-information).
- [Binance official market data](https://developers.binance.com/en/docs/catalog/core-trading-derivatives-trading-usd-s-m-futures/api/rest-api/market-data), [OKX API](https://www.okx.com/docs-v5/en/), [Tokenomist pricing](https://tokenomist.ai/pricing), [DefiLlama pricing](https://docs.llama.fi/pro-api).

Unverified exact claims (610万结算、109假设、94次到期、巨鯨样本比例、KOL/声量具体收益与用户未附来源的数字): do not use as empirical thresholds. Full six strategy stress tests require an actual trading model; prospective events here are not executable returns, fees or slippage adjusted. No historical book snapshots; don't backfill live snapshots as history.
