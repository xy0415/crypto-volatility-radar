import {binanceUniverse,convertBinance} from './binance.mjs';
import {bars} from './model.mjs';
import {technical} from './signals.mjs';
import {pacer,pool,blocked} from './scan-speed.mjs';
import fs from 'node:fs';
const DAY=86400000;
async function get(url){const r=await fetch(url,{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Object.assign(Error('HTTP '+r.status),{status:r.status});return r.json()}
const market=await binanceUniverse(get),universe=market.eligible,target=120,cand=Array.from({length:Math.min(target,universe.length)},(_,i)=>universe[Math.round(i*(universe.length-1)/(Math.min(target,universe.length)-1))]);
const stop=Math.floor(market.serverTime/DAY)*DAY,start=stop-68*DAY,end=stop-8*DAY,pace=pacer(125),observations=[];let failed=0,halt=false,covered=0;
await pool(cand,8,async x=>{try{await pace.wait();const a=bars(convertBinance(await get('https://fapi.binance.com/fapi/v1/klines?symbol='+encodeURIComponent(x.symbol)+'&interval=1d&limit=300'),stop));
 let count=0;for(let i=0;i<a.length-8;i++){const cut=a[i].t+DAY;if(cut<start||cut>=end||a[i+8].t-a[i].t!==8*DAY)continue;const f=technical(a.slice(0,i+1),DAY);if(!f||f.bbwRank===null||!f.atr||!(a[i].c>0))continue;
 const entry=a[i+2].o,future=a.slice(i+2,i+9),up=Math.max(...future.map(b=>b.h))/entry-1,down=1-Math.min(...future.map(b=>b.l))/entry;const rv=Math.sqrt(future.reduce((s,b,j)=>s+Math.log(b.c/(j?future[j-1].c:entry))**2,0))*100;
 observations.push({id:x.symbol,cut,compressed:f.streak>=5,atr:f.atr/a[i].c,hit:up>=.2||down>=.2,up:up>=.2,down:down>=.2,rv});count++}
 if(count)covered++;else failed++;
 }catch(e){failed++;if(blocked(e)){halt=true;pace.stop()}}},()=>halt);
const agg=a=>({n:a.length,hit:a.filter(x=>x.hit).length,up:a.filter(x=>x.up).length,down:a.filter(x=>x.down).length,meanRV:a.length?a.reduce((s,x)=>s+x.rv,0)/a.length:null});
const all=observations.sort((a,b)=>a.cut-b.cut||a.id.localeCompare(b.id)),signals=all.filter(x=>x.compressed),last=new Map(),used=new Map(),selected=[],control=[],matchedSignals=[];const by=new Map();for(const x of all){if(!by.has(x.cut))by.set(x.cut,[]);by.get(x.cut).push(x)}
for(const x of signals){if(x.cut-(last.get(x.id)??-Infinity)<7*DAY)continue;last.set(x.id,x.cut);selected.push(x);const match=(by.get(x.cut)||[]).filter(c=>!c.compressed&&c.id!==x.id&&x.cut-(used.get(c.id)??-Infinity)>=7*DAY).map(c=>({c,d:Math.abs(Math.log(c.atr/x.atr))})).filter(v=>Number.isFinite(v.d)&&v.d<=Math.log(1.5)).sort((a,b)=>a.d-b.d||a.c.id.localeCompare(b.c.id))[0];if(match){control.push(match.c);matchedSignals.push(x);used.set(match.c.id,x.cut)}}
const result={version:1,source:'Binance closed UTC daily candles; current eligible surviving universe',start,end,attempted:cand.length,covered,failed,halt,rule:'Prior-only BBW percentile <10 AND SMA TR14/TR50 <0.8 for >=5 consecutive complete UTC daily candles, minimum 90 previous BBW samples; no threshold tuning',outcome:'observe after close, delay one full daily bar, entry open i+2; 7 full days; either extreme >=20%; no fees/strategy',rawBaseline:agg(all),rawCompression:agg(signals),dedup:agg(selected),matched:agg(control),matchedSignals:agg(matchedSignals),notes:['Current survivors only; no historical eligibility/delisted universe. Overlapping raw observations; dedup removes within-symbol overlap but market correlation persists. Matched counts may differ. Event frequency, not return or validated trading edge. No six strategy stress tests because no strategy or calibrated model was tested.']};
fs.writeFileSync('compression-pilot.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
