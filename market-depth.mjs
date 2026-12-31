import {STEP,median,clamp,bars} from './model.mjs';
import {technical,oiWeek,percentile} from './signals.mjs';
import {convertBinance} from './binance.mjs';
const n=x=>x===null||x===undefined||x===''?NaN:Number(x),valid=Number.isFinite,pct=(a,b)=>a>0&&b>0?100*(a/b-1):null;
export const WINDOWS=[['15m',1],['1h',4],['4h',16],['24h',96]];
// Strictly closed, contiguous price/candle statistics. No extrapolated fills.
export function profile(a,btc,cutoff,raw=[]){
 const m=new Map(a.filter(b=>valid(b.t)&&b.t+STEP<=cutoff).map(b=>[b.t,b])), rm=new Map(raw.map(x=>[n(x[0]),x]));
 const end=m.get(cutoff-STEP),windows={};if(!end)return {windows};
 for(const [key,k] of WINDOWS){
  const bars=Array.from({length:k},(_,i)=>m.get(cutoff-(k-i)*STEP)),prev=m.get(cutoff-(k+1)*STEP);
  if(!prev||bars.some(b=>!b||!valid(b.v)))continue;
  const low=Math.min(...bars.map(x=>x.l)),high=Math.max(...bars.map(x=>x.h)),vol=bars.reduce((s,b)=>s+b.v,0);
  const ret=pct(end.c,prev.c),relative0=pct(btc?.get(cutoff-STEP)?.c,btc?.get(cutoff-(k+1)*STEP)?.c);
  const hist=Array.from({length:Math.min(96,120-k)},(_,i)=>m.get(cutoff-(k+i+1)*STEP)).filter(Boolean);
  const typical=hist.length>=24?median(hist.map(b=>b.v)):null;
  const rawbars=bars.map(b=>rm.get(b.t));
  const trades=rawbars.every(x=>x&&n(x[9])>=0)?rawbars.reduce((s,x)=>s+n(x[9]),0):null;
  const base=rawbars.every(x=>x&&n(x[5])>=0)?rawbars.reduce((s,x)=>s+n(x[5]),0):null;
  const logreturns=bars.map((b,i)=>Math.log(b.c/(i?bars[i-1].c:prev.c)));
  windows[key]={ret,relative:valid(relative0)&&valid(ret)?ret-relative0:null,low,high,range:pct(high,low),volume:vol,volumeRatio:typical>0?vol/(k*typical):null,trades,avgTrade:trades>0?vol/trades:null,vwap:base>0?vol/base:null,rv:100*Math.sqrt(logreturns.reduce((s,x)=>s+x*x,0))};
 }
 // Prior 20 completed bars exclude latest: explicit prices, not inferred targets.
 const prior=Array.from({length:20},(_,i)=>m.get(cutoff-(i+2)*STEP));
 const levels=prior.every(Boolean)?{high:Math.max(...prior.map(x=>x.h)),low:Math.min(...prior.map(x=>x.l))}:null;
 return {windows,levels,cutoff};
}
export function ratios(rows,symbol,cutoff){
 const m=new Map();for(const x of Array.isArray(rows)?rows:[]){
  const t=n(x.timestamp),l=n(x.longAccount),s=n(x.shortAccount),ratio=n(x.longShortRatio);
  if(x.symbol!==symbol||!valid(t)||t%STEP!==0||t>cutoff||!valid(l)||!valid(s)||l<0||s<0||Math.abs(l+s-1)>.015||!(ratio>0))continue;
  m.set(t,{l,s,ratio,t});
 }
 const last=[...m.values()].sort((a,b)=>b.t-a.t)[0];
 if(!last||cutoff-last.t>STEP)return null;
 const changes={};for(const [label,k] of WINDOWS){const old=m.get(last.t-k*STEP);changes[label]=old?100*(last.l-old.l):null}
 const history=[...m.values()].filter(x=>x.t<last.t).map(x=>x.l);return {...last,longPct:100*last.l,shortPct:100*last.s,changes,rank:percentile(last.l,history,30),rankN:history.length};
}
export function premium(mark,index,ts,now){return mark>0&&index>0&&valid(ts)&&ts<=now+5000&&now-ts<=120000?{pct:pct(mark,index),mark,index,ts}:null}
export function settlementHistory(rows,symbol,now){
 const a=[...new Map((Array.isArray(rows)?rows:[]).filter(x=>x.symbol===symbol&&(!x.rateType||x.rateType==='Regular')&&valid(n(x.fundingTime))&&n(x.fundingTime)<=now&&valid(n(x.fundingRate))).map(x=>[n(x.fundingTime),{t:n(x.fundingTime),rate:100*n(x.fundingRate)}])).values()].sort((a,b)=>a.t-b.t);
 return a.slice(-200).map((x,i,all)=>{const h=i?(x.t-all[i-1].t)/3600000:null;return {...x,hours:h>0&&h<=24?h:null,normalized:h>0&&h<=24?x.rate*8/h:null}});
}
function cleanLevels(a,mult,descending){const m=new Map();for(const r of Array.isArray(a)?a:[]){let p=n(r[0]),q=n(r[1])*mult;if(p>0&&q>0)m.set(p,(m.get(p)||0)+q)}return [...m.entries()].sort((x,y)=>descending?y[0]-x[0]:x[0]-y[0]);}
export function orderBook(raw,{multiplier=1,receivedAt,startedAt,exchangeTs=null,source=''}){
 if(!valid(multiplier)||multiplier<=0||!valid(receivedAt)||!valid(startedAt)||receivedAt-startedAt>8000||receivedAt<startedAt)return null;
 if(valid(exchangeTs)&&(exchangeTs>receivedAt+5000||receivedAt-exchangeTs>30000))return null;
 const bids=cleanLevels(raw?.bids,multiplier,true),asks=cleanLevels(raw?.asks,multiplier,false);
 if(!bids.length||!asks.length||asks[0][0]<bids[0][0])return null;
 const mid=(bids[0][0]+asks[0][0])/2;
 const band=distance=>{
  const low=mid*(1-distance/100),high=mid*(1+distance/100);
  const b=bids.filter(x=>x[0]>=low).reduce((s,[p,q])=>s+p*q,0),a=asks.filter(x=>x[0]<=high).reduce((s,[p,q])=>s+p*q,0);
  const bidFull=bids.at(-1)[0]<=low,askFull=asks.at(-1)[0]>=high;
  return {bid:b,ask:a,bidFull,askFull,imbalance:bidFull&&askFull&&b+a>0?100*(b-a)/(b+a):null};
 };
 const sweep=(levels,usd,side)=>{let need=usd/mid,cost=0,filled=0;for(const [p,q] of levels){const take=Math.min(need,q);cost+=take*p;filled+=take;need-=take;if(need<1e-9)break}
  return {fillPct:100*filled/(usd/mid),slippage:need<1e-8&&filled>0?side*pct(cost/filled,mid):null};
 };
 return {source,receivedAt,exchangeTs,mid,spread:100*(asks[0][0]-bids[0][0])/mid,levels:[bids.length,asks.length],bands:{'0.5':band(.5),'1':band(1),'2':band(2)},sweep:{'1000':{buy:sweep(asks,1000,1),sell:sweep(bids,1000,-1)},'10000':{buy:sweep(asks,10000,1),sell:sweep(bids,10000,-1)}}};
}
export function executionQuality(book,now){if(!book||now-book.receivedAt>60000)return null;const b=book.sweep['1000'];return b.buy.slippage===null||b.sell.slippage===null?'可見深度不足':Math.max(b.buy.slippage,b.sell.slippage)>.5?'滑價偏高':'可見深度可容納試算金額';}
export const bn='https://fapi.binance.com',spot='https://data-api.binance.vision',ok='https://www.okx.com';
export async function globalRatio(get,r){return ratios(await get(bn+'/futures/data/globalLongShortAccountRatio?symbol='+encodeURIComponent(r.id)+'&period=15m&limit=100&endTime='+r.t),r.id,r.t);}
export async function deepSnapshot(get,r,contract){
 const sym=encodeURIComponent(r.id),spotSym=encodeURIComponent(r.venue==='binance'?r.id:r.id.slice(0,-5));
 const request=async(url,source,multiplier,kind)=>{const startedAt=Date.now(),data=await get(url),receivedAt=Date.now(),raw=kind==='okx'?data?.code==='0'?data.data?.[0]:null:data;return orderBook(raw,{multiplier,startedAt,receivedAt,exchangeTs:kind==='okx'?n(raw?.ts):kind==='bn'?n(raw?.T):null,source});};
 const calls=r.venue==='binance'?[['spot',()=>request(spot+'/api/v3/depth?symbol='+sym+'&limit=100','Binance 現貨',1,'spot')],['futures',()=>request(bn+'/fapi/v1/depth?symbol='+sym+'&limit=50','Binance 永續',1,'bn')],['funding',async()=>settlementHistory(await get(bn+'/fapi/v1/fundingRate?symbol='+sym+'&limit=200&startTime='+(Date.now()-8*86400000)+'&endTime='+Date.now()),r.id,Date.now())],['daily',async()=>technical(bars(convertBinance(await get(bn+'/fapi/v1/klines?symbol='+sym+'&interval=1d&limit=300'),Date.now())),86400000)],['oiWeek',async()=>oiWeek(await get(bn+'/futures/data/openInterestHist?symbol='+sym+'&period=4h&limit=180&endTime='+Math.floor(Date.now()/14400000)*14400000),r.id,Date.now())]]:[['spot',()=>request(ok+'/api/v5/market/books?instId='+spotSym+'&sz=50','OKX 現貨',1,'okx')]];
 if(r.venue==='okx'&&contract?.ctType==='linear'&&contract?.ctValCcy===r.sym&&n(contract.ctMult)===1&&n(contract.ctVal)>0)calls.push(['futures',()=>request(ok+'/api/v5/market/books?instId='+sym+'&sz=50','OKX 永續',n(contract.ctVal),'okx')]);
 if(r.venue==='okx'){calls.push(['funding',async()=>{const x=await get(ok+'/api/v5/public/funding-rate-history?instId='+sym+'&limit=100');return settlementHistory(x?.code==='0'?(x.data||[]).map(v=>({symbol:v.instId,fundingTime:v.fundingTime,fundingRate:v.realizedRate})):[],r.id,Date.now())}],['daily',async()=>{const x=await get(ok+'/api/v5/market/history-candles?instId='+sym+'&bar=1Dutc&limit=300');return technical(bars(x?.code==='0'?x.data:[]),86400000)}])}
 const result={};await Promise.all(calls.map(async([k,fn])=>{try{result[k]=await fn()}catch(e){result[k]=null;result[k+'Error']='未取得（'+(e.status?'HTTP '+e.status:'連線失敗')+'）'}}));return result;
}
