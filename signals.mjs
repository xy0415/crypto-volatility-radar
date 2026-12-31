import {STEP} from './model.mjs';
const valid=Number.isFinite,avg=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null,n=x=>x==null||x===''?NaN:Number(x);
const DAY=86400000;
export function percentile(value,past,min=20){const a=past.filter(valid);if(!valid(value)||a.length<min)return null;return 100*(a.filter(x=>x<value).length+.5*a.filter(x=>x===value).length)/a.length}
export function technical(a,step=STEP){
 if(!a||a.length<51)return null;
 const ordered=a.slice().sort((x,y)=>x.t-y.t),end=ordered.at(-1);
 // Keep the latest continuous segment; no bridging missing bars.
 let first=ordered.length-1;while(first>0&&ordered[first].t-ordered[first-1].t===step)first--;const xs=ordered.slice(first);if(xs.length<51)return null;
 const tr=xs.map((b,i)=>i?Math.max(b.h-b.l,Math.abs(b.h-xs[i-1].c),Math.abs(b.l-xs[i-1].c)):null);
 const stat=i=>{
  if(i<50)return null;const b=xs[i],prev=xs.slice(i-20,i),close=xs.slice(i-19,i+1).map(y=>y.c),m=avg(close),sd=Math.sqrt(avg(close.map(c=>(c-m)**2)));
  const atr=avg(tr.slice(i-13,i+1)),atr50=avg(tr.slice(i-49,i+1));
  const high=Math.max(...prev.map(b=>b.h)),low=Math.min(...prev.map(b=>b.l)),rv=avg(prev.map(b=>b.v));
  const breakout=b.c>high?1:b.c<low?-1:0,atrDistance=atr>0?breakout===1?(b.c-high)/atr:breakout===-1?(low-b.c)/atr:0:null;
  const kMid=avg(close),kRange=1.5*atr,compression=(m>0&&atr50>0)?atr/atr50:null;
  return {bbw:m>0?400*sd/m:null,atr,atrRatio:compression,rvol:rv>0?b.v/rv:null,nr7:b.h-b.l<=Math.min(...xs.slice(i-6,i).map(y=>y.h-y.l)),squeeze:valid(atr)&&2*sd<=kRange,breakout,atrDistance,rangePosition:high>low?100*(b.c-low)/(high-low):null};
 };
 const series=xs.map((_,i)=>stat(i));const cur=series.at(-1);if(!cur)return null;
 // Relative standing excludes current; 20-band history only after continuous data is available.
 const past=series.slice(0,-1).filter(Boolean).map(x=>x.bbw);const rank=percentile(cur.bbw,past,step===DAY?90:20);
 let streak=0;for(let i=series.length-1;i>=0;i--){const v=series[i];if(!v)break;const rank=percentile(v.bbw,series.slice(0,i).filter(Boolean).map(x=>x.bbw),step===DAY?90:20);if(rank===null||rank>=10||v.atrRatio>=.8)break;streak++}
 return {...cur,bbwRank:rank,rankN:past.length,streak,cutoff:end.t+step,step};
}
export function sevenDayFunding(hist,now){
 if(!Array.isArray(hist))return null;
 const a=hist.filter(x=>valid(x.hours)&&x.hours>0&&x.hours<=24&&x.t>now-7*DAY&&x.t<=now);
 if(!a.length)return null;const hours=a.reduce((s,x)=>s+x.hours,0),rate=a.reduce((s,x)=>s+x.rate,0);
 return {hours,mean8h:hours>=160&&hours<=184&&now-a.at(-1).t<=DAY?rate*8/hours:null,positive:a.filter(x=>x.rate>0).length,negative:a.filter(x=>x.rate<0).length,n:a.length};
}
// Long-horizon OI using actual 4h quantity snapshots; max 30-day provider data.
export function oiWeek(rows,symbol,now){
 const interval=4*3600000,cutoff=Math.floor(now/interval)*interval,m=new Map();
 for(const x of Array.isArray(rows)?rows:[]){const t=n(x.timestamp),q=n(x.sumOpenInterest);if(x.symbol===symbol&&valid(t)&&t<=cutoff&&t%interval===0&&q>0)m.set(t,q)}
 const last=Math.max(...m.keys());if(!valid(last)||cutoff-last>interval)return null;
 const calc=t=>m.has(t)&&m.has(t-42*interval)?100*(m.get(t)/m.get(t-42*interval)-1):null;
 const change=calc(last),a=[...m.keys()].filter(t=>t<last).map(calc).filter(valid);
 return {change,rank:percentile(change,a,30),n:a.length,days:(last-Math.min(...m.keys()))/DAY,ts:last};
}
export function fear(raw,now){const x=raw?.data?.[0],value=n(x?.value),ts=n(x?.timestamp)*1000;return value>=0&&value<=100&&valid(ts)&&ts<=now+5000&&now-ts<=2*DAY?{value,ts}:null}
export function stableSupply(raw,now){
 const a=(Array.isArray(raw)?raw:[]).map(x=>({t:n(x.date)*1000,q:n(x.totalCirculating?.peggedUSD)})).filter(x=>valid(x.t)&&x.t<=now&&x.q>0).sort((a,b)=>a.t-b.t),last=a.at(-1);if(!last||now-last.t>3*DAY)return null;
 const change=d=>{const old=a.find(x=>x.t===last.t-d*DAY);return old?100*(last.q/old.q-1):null};return {q:last.q,ts:last.t,week:change(7),month:change(30)};
}
export function pegQuote(raw,receivedAt){const a={};for(const [sym,id] of [['USDT','USDTZUSD'],['USDC','USDCUSD']]){const bid=n(raw?.result?.[id]?.b?.[0]),ask=n(raw?.result?.[id]?.a?.[0]);if(bid>0&&ask>=bid){const mid=(bid+ask)/2;a[sym]={mid,dev:100*(mid-1),bid,ask}}}return {a,receivedAt};}
