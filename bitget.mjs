// Public anonymous, on-demand market observations. No authentication or redistribution.
// Venue-specific context only. Do not incorporate into ranks without causal validation.
const BASE='https://api.bitget.com/api/v3/market/';
let lastTaker=0;
async function takerRequest(get,sym){if(Date.now()-lastTaker<1200)return null;lastTaker=Date.now();return get('https://api.bitget.com/api/v2/mix/market/taker-buy-sell?symbol='+encodeURIComponent(sym)+'&period=15m')}
const num=x=>x==null||x===''?NaN:Number(x);
const fresh=(t,now,ms)=>Number.isFinite(t)&&t>=now-ms&&t<=now+5000;
const checked=d=>{if(d?.code!=='00000')throw Error('Bitget 資料不可用');return d.data};
export async function bitgetContext(get,symbol,referencePrice,now=Date.now()){
 if(!/^[A-Z0-9]{1,30}$/.test(symbol)||!(referencePrice>0))throw Error('代號或價格無法核對');
 const sym=symbol+'USDT',query='category=USDT-FUTURES&symbol='+encodeURIComponent(sym);
 const instruments=checked(await get(BASE+'instruments?'+query));
 const spec=(Array.isArray(instruments)?instruments:[]).find(x=>x.symbol===sym&&x.baseCoin===symbol&&x.quoteCoin==='USDT'&&x.symbolType==='crypto'&&x.type==='perpetual'&&x.status==='online');
 if(!spec)throw Error('Bitget 未核對正常交易的同名加密永續合約');
 const ticker=checked(await get(BASE+'tickers?'+query));
 const t=(Array.isArray(ticker)?ticker:[]).find(v=>v.symbol===sym);
 const p=num(t?.lastPrice??t?.lastPr),ts=num(t?.ts);
 if(!(p>0&&fresh(ts,now,120000)&&p/referencePrice>=.8&&p/referencePrice<=1.25))throw Error('Bitget 同名合約不存在、報價過舊或價格比例不符');
 // Do not retry blocked or rate-limited services. One request per endpoint per click.
 const requests=await Promise.allSettled([
  get(BASE+'open-interest-history?'+query+'&period=15m'),
  get(BASE+'liquidations?'+query+'&limit=100'),
  get(BASE+'orderbook?'+query+'&limit=5'),takerRequest(get,sym),get(BASE+'current-fund-rate?'+query)
 ]);
 const data=i=>{try{return requests[i].status==='fulfilled'?checked(requests[i].value):null}catch{return null}};
 const rawOi=data(0), rawLi=data(1), rawBook=data(2),rawTaker=data(3),rawFund=data(4);
 const ois=(Array.isArray(rawOi?.list)?rawOi.list:[]).filter(x=>x.symbol===sym&&num(x.oneSideOpenInterest)>0&&fresh(num(x.timestamp),now,4*3600000)).map(x=>({t:num(x.timestamp),q:num(x.oneSideOpenInterest)})).sort((a,b)=>b.t-a.t);
 const o=ois[0],old=o&&ois.find(x=>o.t-x.t===3600000);
 const oi=o&&fresh(o.t,now,45*60000)?{ts:o.t,quantity:o.q,change:old?100*(o.q/old.q-1):null}:null;
 const lq=Array.isArray(rawLi?.list)?rawLi.list.filter(x=>x.symbol===sym&&['buy','sell'].includes(x.side)&&num(x.price)>0&&num(x.amount)>0&&fresh(num(x.ts),now,72*3600000)):null;
 // Bounds may contain delayed or truncated rows; not comprehensive exchange totals.
 const liquidations=lq?{returned:lq.length,recent:lq.filter(x=>num(x.ts)>=now-3600000).length,latest:lq.length?Math.max(...lq.map(x=>num(x.ts))):null,recentLong:lq.filter(x=>x.side==='buy'&&num(x.ts)>=now-3600000).reduce((a,x)=>a+num(x.price)*num(x.amount),0),recentShort:lq.filter(x=>x.side==='sell'&&num(x.ts)>=now-3600000).reduce((a,x)=>a+num(x.price)*num(x.amount),0)}:null;
 const bookSum=xs=>Array.isArray(xs)&&xs.length&&xs.every(x=>Array.isArray(x)&&num(x[0])>0&&num(x[1])>=0)?xs.reduce((s,x)=>s+num(x[0])*num(x[1]),0):NaN;
 const bid=bookSum(rawBook?.b),ask=bookSum(rawBook?.a),bookTs=num(rawBook?.ts);
 const book=Number.isFinite(bid)&&Number.isFinite(ask)&&bid+ask>0&&fresh(bookTs,now,120000)?{bid,ask,ts:bookTs,imbalance:(bid-ask)/(bid+ask)*100}:null;
 const tk=(Array.isArray(rawTaker)?rawTaker:[]).filter(x=>num(x.buyVolume)>=0&&num(x.sellVolume)>=0&&num(x.buyVolume)+num(x.sellVolume)>0&&fresh(num(x.ts),now,60*60000)&&num(x.ts)+900000<=now).sort((a,b)=>num(b.ts)-num(a.ts))[0];
 const taker=tk?{ts:num(tk.ts),imbalance:100*(num(tk.buyVolume)-num(tk.sellVolume))/(num(tk.buyVolume)+num(tk.sellVolume))}:null;
 const fd=(Array.isArray(rawFund)?rawFund:[]).find(f=>f.symbol===sym);
 const fr=num(fd?.fundingRate),fh=num(fd?.fundingRateInterval),fn=num(fd?.nextUpdate);
 const funding=Number.isFinite(fr)&&fh>0&&fh<=24&&Number.isFinite(fn)&&fn>=now-120000?{current:fr*100,normalized:fr*100*8/fh,hours:fh,next:fn}:null;
 return {symbol:sym,tickerTs:ts,price:p,oi,liquidations,book,taker,funding};
}
