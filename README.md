# 加密異動雷達

GitHub Pages：<https://xy0415.github.io/crypto-volatility-radar/>。

唯讀市場研究，非投資或交易建議。以 OKX 與 Binance 15 分鐘已收 K 線、公開現貨／永續行情、未平倉量、資金費率為資料來源，Binance 另涵蓋成交筆數與主動買賣成交量。沒有帳戶 API 連接、金鑰、下單能力或付費資料。個人非商業研究用途，行情由使用者的瀏覽器在手動更新或自行開啟定時更新時直接向交易所請求；若 CORS、區域、限速或網路限制使資料不可用，會顯示錯誤或過舊，不使用假資料。

## 研究

`model.mjs` 是研究與介面的共用因子函式；`research.json` 是 2026/12/17–30 的初步歷史事件檢驗聚合結果，不是策略回測。這批資料按當時可取得的現存交易對分層抽樣，含存活偏誤，前後各約 7 日，結果可能因重疊訊號、標的集中而高估。大波動事件為下一根 15m 開盤後 1 小時內最高或最低相對開盤波動達 5%。分數不能當成機率，未支持直接交易。

跨交易所試算使用最佳買賣檔及可修改的費率、滑價、再平衡成本，未計算完整訂單簿深度、兩腿成交差、實際資產身分與網路兼容、對手方、充提限制或借幣成本，因此只是價差觀察。資金費率單期試算也不是可鎖定收益。

`research-v2.json` 為擴大研究的聚合結果：固定流動性篩選與時間窗、近 60 日 OKX、2026/7–11 Binance Vision（各自實際有效樣本詳見網頁），1h ≥5% 與 4h ≥10% 事件基準、前兆／去重／誤報、方向、成本與 15 分鐘延遲。Binance 衍生品指標僅在真實歷史覆蓋內使用。前瞻紙上觀測分數在模擬進場基準前凍結，缺失批次不回溯填補。市場存活偏誤、四小時觀測重疊、小樣本與成交限制仍存在。

下一階段：至少 180 天含退市幣的點時標的清單、長期 OI、L2 深度、清算與消息／解鎖資料，以及更多前瞻觀測；須獨立驗證成本後表現，不設定虛假勝率。

## 資料授權
歷史研究聚合摘要使用 Binance Vision 公開資料，署名 [Binance Vision](https://github.com/binance/binance-public-data) 並依 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) 與其 [Vision Dataset Terms](https://github.com/binance/binance-public-data/blob/master/TERMS_AND_CONDITIONS.md) 提供非商業教育研究。本倉庫不包含原始歷史市場資料或模型權重。OKX 官方 [API 協議](https://www.okx.com/zh-hant/help/okx-api-agreement) 與資料權限亦適用；本工具不是資料轉售、付費訊號平台或交易代操服務。

## Dual score / additional public market data
- Buildup score (0–100): current volume 40, sustained four-bar volume 25, prior compression 20, containment 15. Not applicable when either last four-bar high/low range or absolute one-hour return reaches 5%.
- Burst score (0–100): current range 30, breakout 25, absolute recent movement 20, volume 15, BTC-relative move 10. Current movement, not a forecast.
- 60 and 70 are research thresholds, not probabilities. Retrospective evaluation in `dual-research.json` uses already inspected historical periods; not blind. Old research uses the old score, not the new score. High buildup score is not shown as an arbitrage signal.
- Bitget anonymous read-only detail lookup: [official derivatives API](https://www.bitget.com/docs/catalog/market/derivatives), [market API](https://www.bitget.com/docs/catalog/market/market-data), [taker activity](https://www.bitget.com/docs/catalog/classic-common-apidata/classic-common-apidata). On demand only; verifies online same-name crypto perpetual and plausible price, not chain identity. Open interest/funding, returned liquidation sample (not a total), 5-level order book and active flow remain separate, conservative timestamp checks and visible missing values. No key, no persisted third-party raw data, no automated trades. For personal noncommercial research, subject to provider terms.
- Gate documented public contract statistics are technically accessible but not integrated while applicable use restrictions for arbitrage/redistribution remain uncertain. Bybit/DEXScreener access failed; do not circumvent. CoinGecko market metadata is not joined without asset identity confirmation and appropriate API terms.

## V4 — Capital context and local prospective tracking
- Existing buildup and burst scores are unchanged. Capital candidate = strict early gate, current volume ratio >= 2, base-quantity OI change >= 2% over one hour, at least three of four 15m increments positive. Unvalidated research condition; missing is not false or zero.
- Binance USD-M public openInterestHist supports 15m snapshots and includes CMC circulating supply. Use matching instrument, completed interval timestamps and implied-price sanity checks; OI/float is single-venue OI divided by reported circulating units (equivalent to same-price OI/estimated circulating market cap). No separate market-cap key or ticker-only identity join. Binance spot quote flow for up to 12 candidates after scan and on demand, futures flow all scanned; exact 15m/1h/4h/24h windows only. OKX uses locally observed OI snapshots with explicit horizon tolerance; no synthetic history/taker data. Neither OI nor taker flow identifies a trader or future direction. Changes in normalized funding are observed local snapshots with an approximately one-hour comparison, not historical settlement rates.
- Local-only prospective ledger records actually observed signals, with 24h cooldown per venue/instrument/group, next full 15m interval after at least 15m delay for hypothetical entry, 1h/4h/24h high/low excursions and final return. Separate same-bar/venue volume leaderboard, absolute mover leaderboard and historical volatility matched controls for buildup and capital candidates are provisional comparators; not all-market recall, profit or statistical independence. Incomplete observations remain pending or missing, never counted as losses or hits. Browser must remain open/scan; no off-device persistence, no missed signal reconstruction. 5000-record cap stops new rows (no automatic deletion). Personal local JSON export; never publish raw provider data or actual user observations.
- API docs: https://developers.binance.com/docs/derivatives/usds-margined-futures/market-data/rest-api/Open-Interest-Statistics and https://developers.binance.com/docs/binance-spot-api-docs/rest-api/market-data-endpoints . Continue to respect provider terms. No on-chain or token unlock sources added without identity/coverage/usage verification.
- Tests: `node --test radar-v4.test.mjs`. Actual event performance must accumulate prospectively; tests use synthetic fixtures and verify behavior, not profitability.

## V5 掃描與多空埋伏
- Independent endpoint queues, bounded workers, same closed bar cache (no stale substitution), API stop on throttling. Binance attempts all-symbol aligned spot/OI; OKX retains unavailable fields.
- Ambush ranking is exploratory: 65% buildup, 25% OI expansion, 10% trade activity for readiness; 45% spot, 40% futures, 15% price direction. Weighted multi-window flow; directional readiness scaled by pressure, funding/crowding/spread penalties. Missing coverage caps scores; early gate excludes already moved assets. Not calibrated probabilities. Existing score/ledger preserved.

V5 live preview validation on 2026-12-31: Binance 250/250, 250 OI and 249 aligned spot, 25.7s cold; same closed candle 0.3s; OKX 126/126 12.5s. Timing is environment dependent. Previous global 190ms gate implied at least ~95s for 500 Binance per-symbol requests, excluding other overhead. No actual old timing measurement. Tests 21; responsive page 320/390/1440 checked.

## V6 data depth
- Same-window full-universe price/volume/relative/volatility, trade counts/VWAP on Binance, extended OI history to 24h, global account ratio (public endpoint), mark/index premium and market size context. Funding interval fallback only when adjusted-info response succeeded and next settlement matches standard 8h schedule.
- On selection load native visible spot/futures books, quote notional within 0.5/1% bands (lower bound if truncated), 1k/10k U base-quantity sweep relative to mid and funding settlement history. No post-scan snapshot in historical scores. OKX contract conversion only for verified linear base unit with multiplier 1.
- V6 adds conservative prior-move cap and crowding/basis penalties, not fitted; V5 and V6 prospective groups distinct. API docs: https://developers.binance.com/en/docs/catalog/core-trading-derivatives-trading-usd-s-m-futures/api/rest-api/market-data ; https://www.okx.com/docs-v5/en/ ; https://www.binance.com/en/support/faq/detail/360033525031 .

### User research audit
- Incorporate BBW rank, SMA ATR14/50, NR7, relative volume and simplified squeeze on all 15m rows (short samples); per-coin daily confirmed bars, 7d realized funding and 4h OI history (max 30 days) on detail. No price-direction claim from compression. Background: Alternative.me attribution, DefiLlama dated USD-pegged circulating supply, Kraken USD book-mid received snapshots. No background into scores.
- Tokenomist API paid/trial; only verified public research links, not promise unlock feed. OKX announcements endpoint returns HTTP 200 with no CORS; no proxy workaround. Binance monitoring tag is risk, not confirmed delisting. Deribit 8h-delayed OI (official notice 2026-11-10), no max pain/heatmap magnets. Coinbase research supports funding as carry/momentum background; quoted Muse numbers lack traceable datasets, not imported as backtest outcomes.

### Fixed compression pilot
119/120 assets, 60-day held-out signal dates 2026-10-24 <= close cutoff < 2026-12-23 UTC. 7,127 baseline 2,098 hits (29.44%); 29 compressed 6 (20.69%); 7 non-overlapping compressed 2 and same-date similar ATR% controls 2/7. No evidence of advantage in this small sample; V6 does not promote compression to direction score. Aggregate JSON only. Reproduce with node research-compression.mjs; current universe will vary.
