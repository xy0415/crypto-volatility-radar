import {percentile} from './signals.mjs';
import {STEP,median} from './model.mjs';
const N=x=>x==null||x===''?NaN:Number(x);
const valid=Number.isFinite;
const ratio=(a,b)=>valid(a)&&a>0&&valid(b)&&b>0?(a/b-1)*100:null;
export const horizons=[['15m',1],['1h',4],['4h',16],['24h',96]];
export function takerWindows(raw,cutoff,converted=false){
 const m=new Map();
 for(const r of Array.isArray(raw)?raw:[]){
  const t=N(r[0]),v=N(r[7]),b=N(r[10]);
  if(valid(t)&&t%STEP===0&&t+STEP<=cutoff&&(converted?r[8]==='1':N(r[6])===t+STEP-1)&&v>=0&&b>=0&&b<=v)m.set(t,{v,b});
 }
 return Object.fromEntries(horizons.map(([label,k])=>{
  const a=Array.from({length:k},(_,i)=>m.get(cutoff-(k-i)*STEP));
  if(a.some(x=>!x))return [label,null];
  const v=a.reduce((s,x)=>s+x.v,0),net=a.reduce((s,x)=>s+2*x.b-x.v,0);
  return [label,v>0?{net,imbalance:100*net/v,volume:v}:null];
 }));
}
export function parseOiHistory(raw,symbol,cutoff,referencePrice){
 const m=new Map();
 for(const r of Array.isArray(raw)?raw:[]){
  const t=N(r.timestamp),q=N(r.sumOpenInterest),usd=N(r.sumOpenInterestValue),supply=N(r.CMCCirculatingSupply);
  if(r.symbol===symbol&&valid(t)&&t%STEP===0&&t<=cutoff&&q>0&&usd>0)m.set(t,{t,q,usd,supply:supply>0?supply:null});
 }
 const latest=[...m.values()].sort((a,b)=>b.t-a.t)[0];
 if(!latest||cutoff-latest.t>STEP||!(referencePrice>0)||latest.usd/latest.q/referencePrice<.8||latest.usd/latest.q/referencePrice>1.25)return null;
 const deltas=Object.fromEntries(horizons.map(([label,k])=>[label,ratio(latest.q,m.get(latest.t-k*STEP)?.q)]));
 const seq=Array.from({length:5},(_,i)=>m.get(latest.t-(4-i)*STEP)?.q);
 const rises=seq.every(valid)?seq.slice(1).filter((q,i)=>q>seq[i]).length:null;
 const rankHistory=[...m.values()].filter(x=>x.t<latest.t).map(x=>ratio(x.q,m.get(x.t-4*STEP)?.q)).filter(valid);return {rank1h:percentile(deltas['1h'],rankHistory,30),rankN:rankHistory.length,source:'Binance 歷史 OI',ts:latest.t,q:latest.q,usd:latest.usd,deltas,rises,supply:latest.supply,cap:latest.supply?latest.supply*referencePrice:null,oiFloat:latest.supply?100*latest.q/latest.supply:null};
}
export function snapshotOi(cur,records,now){
 const q=N(cur?.oiCcy),ts=N(cur?.ts),usd=N(cur?.oiUsd);
 if(!(q>0&&valid(ts)&&ts<=now+5000&&now-ts<=10*60000))return null;
 // Actual locally observed points, no interpolation; tolerances 5/10/20 minutes.
 const a=(Array.isArray(records)?records:[]).filter(x=>valid(x.ts)&&x.ts<ts&&x.qty>0);
 const near=(t,tol)=>a.filter(x=>Math.abs(x.ts-t)<=tol).sort((x,y)=>Math.abs(x.ts-t)-Math.abs(y.ts-t))[0];
 const deltas={};
 for(const [label,k,tol] of [['15m',1,5],['1h',4,10],['4h',16,20]])deltas[label]=ratio(q,near(ts-k*STEP,tol*60000)?.qty);
 const prev=Array.from({length:4},(_,i)=>near(ts-(4-i)*STEP,5*60000));
 const distinct=prev.every(Boolean)&&new Set(prev.map(x=>x.ts)).size===4;
 const seq=distinct?[...prev.map(x=>x.qty),q]:[];
 const rises=distinct?seq.slice(1).filter((v,i)=>v>seq[i]).length:null;
 return {source:'OKX 本機快照（近似週期）',ts,q,usd:usd>0?usd:null,deltas,rises,supply:null,cap:null,oiFloat:null};
}
// Funding snapshot change is percentage points, not a relative return.
export function fundingDelta(rate,ts,previous){
 if(!valid(rate)||!valid(ts))return null;
 const a=(Array.isArray(previous)?previous:[]).filter(x=>valid(x.rate)&&valid(x.ts)&&x.ts<ts&&Math.abs(ts-x.ts-4*STEP)<=10*60000).sort((x,y)=>Math.abs(ts-x.ts-4*STEP)-Math.abs(ts-y.ts-4*STEP));
 return a.length?rate-a[0].rate:null;
}
export function evidence(r){
 const oi=r.flow?.oi, f=r.flow?.funding, a=r.flow?.futures, s=r.flow?.spot;
 const sufficient=oi&&valid(oi.deltas['1h'])&&valid(oi.rises);
 const accumulation=sufficient?!!(r.early&&r.volume>=2&&oi.deltas['1h']>=2&&oi.rises>=3):null;
 const derivatives=a?.['1h']?.imbalance,spot=s?.['1h']?.imbalance;
 const direction=r.direction===1||r.direction===-1?r.direction:0;
 const agree=valid(derivatives)&&valid(spot)?(Math.abs(derivatives)>=5&&Math.abs(spot)>=5&&Math.sign(derivatives)===Math.sign(spot)?Math.sign(spot):0):null;
 const flowAligned=agree===null?null:!!(agree&&direction===agree);
 return {accumulation,agree,flowAligned,direction,funding:valid(f)?f:null,oiFloat:oi?.oiFloat??null,oiTurnover:oi?.usd>0&&r.flow?.turnover>0?100*oi.usd/r.flow.turnover:null,volatility:median((r.bars||[]).slice(-97,-1).map(b=>Math.log(b.h/b.l)).filter(x=>valid(x)&&x>0))};
}
export async function binanceOiHistory(get,r){
 const raw=await get('https://fapi.binance.com/futures/data/openInterestHist?symbol='+encodeURIComponent(r.id)+'&period=15m&limit=100&endTime='+r.t);
 return parseOiHistory(raw,r.id,r.t,r.price);
}
export async function binanceSpotFlow(get,r){
 const raw=await get('https://data-api.binance.vision/api/v3/klines?symbol='+encodeURIComponent(r.id)+'&interval=15m&limit=96&endTime='+(r.t-1));
 return takerWindows(raw,r.t);
}
