import {renderSignals} from './signal-ui.mjs';
import {ambush} from './ambush.mjs';
import {WINDOWS,executionQuality} from './market-depth.mjs';
const $=id=>document.getElementById(id),v=Number.isFinite;
const num=(x,d=2)=>v(x)?x.toLocaleString('zh-TW',{maximumFractionDigits:d,minimumFractionDigits:d}):'—';
const pct=(x,d=2)=>v(x)?(x>0?'+':'')+num(x,d)+'%':'—';const price=x=>v(x)&&x>0?Number(x.toPrecision(8)).toLocaleString('en-US',{maximumFractionDigits:15}):'—';
const amount=x=>v(x)?Math.abs(x)>=1e6?num(x/1e6)+'M':Math.abs(x)>=1000?num(x/1000,1)+'K':num(x,0):'—';
const time=x=>v(x)?new Date(x).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false}):'—';
const node=(tag,t,cls)=>{const x=document.createElement(tag);if(t!==undefined)x.textContent=t;if(cls)x.className=cls;return x};
function table(headers,rows){const t=node('table',undefined,'depth-table'),head=node('thead'),hr=node('tr'),body=node('tbody');for(const x of headers)hr.append(node('th',x));head.append(hr);for(const row of rows){const tr=node('tr');row.forEach((x,i)=>{const d=node('td',x);d.dataset.label=headers[i];tr.append(d)});body.append(tr)}t.append(head,body);return t}
export function renderMarketDepth(r){
 const root=$('market-depth');if(!root)return;root.replaceChildren();
 const profile=r.profile||{},oi=r.flow?.oi,rat=r.flow?.accounts,pr=r.premium,score=ambush(r);
 root.append(node('p','V6 評分｜多 '+num(score.long,0)+' ／ 空 '+num(score.short,0)+'｜主因子覆蓋 '+score.coverage+'%｜'+score.reason,'flow-head'));
 if(v(score.baseLong)||v(score.baseShort))root.append(node('p','V5基礎分 '+num(score.baseLong,0)+'／'+num(score.baseShort,0)+'；V6以擁擠、基差及較長週期風險調整，不重複堆疊高度相關指標。','substatus'));if(score.riskNotes?.length)root.append(node('p',score.riskNotes.join('；'),'substatus'));
 const cards=node('div',undefined,'flow-cards');
 for(const [label,a,b] of [
 ['市場規模',oi?.cap?amount(oi.cap)+' USDT':'—','估計流通市值；流通量 '+amount(oi?.supply)+'；單所合約/現貨24h量 '+amount(r.flow?.turnover)+' / '+amount(r.spotTurnover)+' U'],
 ['OI＋槓桿擁擠',pct(oi?.deltas?.['24h']),'24h 持倉量變動｜1h增幅歷史百分位 '+num(oi?.rank1h,1)+'%（'+(oi?.rankN??0)+'短樣本）｜OI／流通量 '+pct(oi?.oiFloat)+'｜OI／24h成交量 '+(oi?.usd>0&&r.flow?.turnover>0?pct(100*oi.usd/r.flow.turnover):'—')],
 ['市場帳戶多空比',rat?num(rat.ratio)+' 倍':'—',rat?'多 '+pct(rat.longPct)+'／空 '+pct(rat.shortPct)+'；1h變化 '+pct(rat.changes['1h'])+'（百分點）｜自身多頭占比百分位 '+num(rat.rank,1)+'%（'+rat.rankN+'短樣本）｜'+time(rat.t):'未取得，不解讀成零；帳戶數非持倉量'],
 ['標記／指數基差',pr?pct(pr.pct):'—',pr?'標記 '+price(pr.mark)+'／指數 '+price(pr.index)+'｜'+time(pr.ts):'缺資料'],
 ['前20根高低區間',profile.levels?price(profile.levels.high)+' / '+price(profile.levels.low):'—','參考區間，非預測價格'],
 ['近24小時波動',pct(profile.windows?.['24h']?.rv),'已收15m對數報酬平方和開根號（非年化）']
 ]){const c=node('article');c.append(node('span',label,'tiny'),node('strong',a),node('span',b,'tiny'));cards.append(c)}root.append(cards);
 root.append(table(['週期','價格漲跌','相對BTC','高低振幅','成交額(U)','成交筆數','均筆金額(U)','VWAP'],WINDOWS.map(([k])=>{const x=profile.windows?.[k];return [k,pct(x?.ret),pct(x?.relative),pct(x?.range),amount(x?.volume),v(x?.trades)?num(x.trades,0):'—',amount(x?.avgTrade),price(x?.vwap)]})));
 renderSignals(r,root);const deep=r.deep;
 if(!deep){root.append(node('p','正在查詢或尚未取得即時訂單簿及結算歷史；歷史分數不以尚未完成的查詢改寫。','foot'));return;}
 root.append(node('h2','可見訂單簿・試算滑價'));
 const books=[deep.spot,deep.futures].filter(Boolean);
 if(!books.length)root.append(node('p','未取得有效訂單簿。','foot'));
 for(const x of books){const b=x.bands['0.5'],c=x.bands['1'],z=x.bands['2'],f=(z,full)=>(full?'':'≥')+amount(z),s=(t)=>v(t.slippage)?pct(t.slippage):'不足（'+num(t.fillPct,1)+'%）';root.append(node('p',x.source+'｜'+time(x.exchangeTs??x.receivedAt)+'（'+(x.exchangeTs?'交易所時間':'接收時間')+'）｜'+(executionQuality(x,Date.now())??'快照已過60秒，請更新'),'substatus'));root.append(table(['範圍／金額','買方掛單／買入試算','賣方掛單／賣出試算','說明'],[['±0.5%',f(b.bid,b.bidFull)+' U',f(b.ask,b.askFull)+' U','失衡 '+pct(b.imbalance)],['±1%',f(c.bid,c.bidFull)+' U',f(c.ask,c.askFull)+' U','失衡 '+pct(c.imbalance)],['±2%',f(z.bid,z.bidFull)+' U',f(z.ask,z.askFull)+' U','失衡 '+pct(z.imbalance)],['1,000 U',s(x.sweep['1000'].buy),s(x.sweep['1000'].sell),'相對中間價'],['10,000 U',s(x.sweep['10000'].buy),s(x.sweep['10000'].sell),'相對中間價']]));}
 const hist=deep.funding;if(Array.isArray(hist)&&hist.length){root.append(node('h2','實際資金費率結算歷史'));root.append(table(['結算時間','本期費率','距上次結算','8h等值'],hist.slice(-8).reverse().map(x=>[time(x.t),pct(x.rate,5),v(x.hours)?num(x.hours,0)+'h':'—',v(x.normalized)?num(x.normalized,4)+'%':'—'])))}
 root.append(node('p','訂單簿只反映短暫可見掛單，可撤單；≥ 表示回傳深度不足以覆蓋整個區間，並非精確總額。滑價不含手續費、網路延遲及價格變動。資料超過60秒請重新查詢。','foot'));
}
