import {binanceUniverse,convertBinance} from './binance.mjs';
import {bars,feature,STEP} from './model.mjs';
import {parseOiHistory,evidence} from './flow.mjs';
import {outcome,WINDOWS} from './ledger.mjs';
const BASE='https://fapi.binance.com';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let last=0;
async function get(url){const wait=200-(Date.now()-last);if(wait>0)await sleep(wait);last=Date.now();const r=await fetch(url,{signal:AbortSignal.timeout(15000)});if(!r.ok){const e=new Error('HTTP '+r.status);e.status=r.status;throw e}return r.json()}
const m=await binanceUniverse(get), cutoff=Math.floor(m.serverTime/STEP)*STEP, count=Math.min(120,m.eligible.length);
const instruments=[...new Set(Array.from({length:count},(_,i)=>m.eligible[Math.round(i*(m.eligible.length-1)/Math.max(1,count-1))].symbol))];
const getBars=async sym=>bars(convertBinance(await get(BASE+'/fapi/v1/klines?symbol='+encodeURIComponent(sym)+'&interval=15m&limit=500&endTime='+(cutoff-1)),cutoff));
const btc=await getBars('BTCUSDT'), bmap=new Map(btc.map(b=>[b.t,b]));
const modes=['early','volume','buildup','capital'];
const init=()=>Object.fromEntries(modes.map(k=>[k,Object.fromEntries(WINDOWS.map(([h])=>[h,{n:0,up:0,down:0,hit:0,dedupN:0,dedupHit:0}]))]));
const stats=init();let validSymbols=0,missing=0,observed=0,aligned=0,halt=false,failed=0,min=Infinity,max=-Infinity;
for(const id of instruments){
 try{
  const a=await getBars(id), raw=await get(BASE+'/futures/data/openInterestHist?symbol='+encodeURIComponent(id)+'&period=15m&limit=500&endTime='+cutoff);
  if(!Array.isArray(raw)||a.length<200)throw Error('insufficient data');
  const oiMap=new Map(raw.map(r=>[+r.timestamp,r]));
  let validRows=0;
  const lastMode={};
  for(let i=96;i<a.length;i++){
   const f=feature(a,i,bmap);if(!f||!f.early||f.t+98*STEP>cutoff)continue;
   observed++;
   const start=f.t+2*STEP;
   const history=Array.from({length:24},(_,j)=>oiMap.get(f.t-(23-j)*STEP)).filter(Boolean);
   const oi=parseOiHistory(history,id,f.t,f.price);
   const r={...f,bars:a.slice(i-96,i+1),flow:{oi}};
   const e=evidence(r);
   if(e.accumulation===null)continue;
   const out=Object.fromEntries(WINDOWS.map(([h,k,t])=>[h,outcome(a,start,k,t,cutoff)]));
   if(Object.values(out).some(x=>!x))continue;
   aligned++;validRows++;min=Math.min(min,f.t);max=Math.max(max,f.t);
   const tests={early:true,volume:f.volume>=2,buildup:f.buildup>=60,capital:e.accumulation===true};
   for(const g of modes){
    if(!tests[g])continue;
    const dedup=start-(lastMode[g]??-Infinity)>=96*STEP;if(dedup)lastMode[g]=start;
    for(const [h] of WINDOWS){const x=stats[g][h],o=out[h];x.n++;x.up+=Number(o.upHit);x.down+=Number(o.downHit);x.hit+=Number(o.upHit||o.downHit);if(dedup){x.dedupN++;x.dedupHit+=Number(o.upHit||o.downHit)}}
   }
  }
  if(validRows)validSymbols++;else missing++;
 }catch(e){failed++;missing++;if([403,418,429,451].includes(e.status)){halt=true;break}}
 if((validSymbols+missing)%20===0)console.error('processed '+(validSymbols+missing)+'/'+instruments.length);
}
console.log(JSON.stringify({provider:'Binance',generatedAt:new Date().toISOString(),cutoff,planned:instruments.length,validSymbols,missing,unattempted:instruments.length-validSymbols-missing,halt,observed,aligned,first:min===Infinity?null:new Date(min).toISOString(),last:max===-Infinity?null:new Date(max).toISOString(),stats,notes:'Fixed preliminary event rules; current eligible stratified sample; retrospective 500 closed 15m candles and matching OI; common complete 24h labels, paper entry two bars after close. No cost/strategy or blind test. 24h dedup each coin/group. No raw data output.'},null,2));