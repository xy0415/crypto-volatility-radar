import {ambush} from './ambush.mjs';
import {STEP} from './model.mjs';
import {evidence} from './flow.mjs';
export const WINDOWS=[['1h',4,5],['4h',16,10],['24h',96,20]];
export const GROUPS=['early','capital','burst','volume','mover','matched','cap_volume','cap_mover','cap_matched','ambush_long','ambush_short','ambush_v6_long','ambush_v6_short','compression','compression_match','trigger_up','trigger_down'];
export const MAX_RECORDS=5000;
export const KEY='radar-prospective-v4';
const DAY=96*STEP;
const finite=Number.isFinite;
const identity=r=>r.venue+':'+r.id;
export const blank=()=>({version:4,records:[],batches:[],skipped:0});
export function readLedger(storage){
 try{const raw=storage.getItem(KEY);if(!raw)return {ledger:blank(),error:null};
 const x=JSON.parse(raw);
 if(x.version!==4||!Array.isArray(x.records)||!Array.isArray(x.batches)||x.records.some(r=>!Array.isArray(r.groups)||!finite(r.entry)||!finite(r.observedAt)||!r.outcomes))throw Error('格式不符');
 return {ledger:x,error:null};
 }catch{return {ledger:blank(),error:'既有紀錄無法讀取；暫停寫入以保護資料。'}}
}
export function writeLedger(storage,ledger){try{storage.setItem(KEY,JSON.stringify(ledger));return null}catch{return '本機儲存空間不足或權限受限。新紀錄未保存，請保留此頁並匯出。'}}
export function outcome(bars,entry,k,threshold,now){
 const end=entry+k*STEP;if(now<end)return null;
 const m=new Map((bars||[]).filter(b=>b.t>=entry&&b.t+STEP<=end).map(b=>[b.t,b]));
 const xs=Array.from({length:k},(_,i)=>m.get(entry+i*STEP));
 if(xs.some(x=>!x||!(x.o>0&&x.h>=x.l&&x.l>0&&x.c>0)))return null;
 const p=xs[0].o,up=100*(Math.max(...xs.map(x=>x.h))/p-1),down=100*(1-Math.min(...xs.map(x=>x.l))/p),first=xs.find(x=>100*(x.h/p-1)>=threshold||100*(1-x.l/p)>=threshold);
 return {state:'done',entryPrice:p,up,down,close:100*(xs.at(-1).c/p-1),upHit:up>=threshold,downHit:down>=threshold,firstHitBarEnd:first?first.t+STEP:null};
}
export function settle(ledger,rows,now){
 const by=new Map(rows.map(r=>[identity(r),r]));
 for(const x of ledger.records){
  const r=by.get(identity(x));
  if(r&&r.t<=now&&now-r.t<=2*STEP&&now>x.observedAt&&now<=x.entry+DAY){
   const reasons=[];
   if(x.groups.includes('early'))reasons.push(!r.early?'蓄勢：已大幅移動':r.buildup>=60?'蓄勢：條件仍成立':'蓄勢：分數未達60');
   if(x.groups.includes('capital')){const c=evidence(r).accumulation;reasons.push(c===true?'增倉：條件仍成立':c===null?'增倉：資料不足':'增倉：條件未達')}
   if(x.groups.includes('burst'))reasons.push(r.burst>=60?'爆發：條件仍成立':'爆發：分數未達60');
   if(reasons.length){const note=reasons.join('；');if(x.latestCondition!==note){x.transitions=[...(x.transitions||[]),{at:now,note}].slice(-16)}x.latestCondition=note;x.latestAt=now;}
  }
  for(const [label,k,threshold] of WINDOWS){
   if(x.outcomes[label])continue;
   const o=r?outcome(r.bars,x.entry,k,threshold,now):null;
   if(o)x.outcomes[label]=o;
   else if(now>=x.entry+120*STEP)x.outcomes[label]={state:'missing'};
  }
 }
}
const already=(last,row,g,entry)=>entry-(last.get(identity(row)+':'+g)??-Infinity)<DAY;
const clean=x=>finite(x)?Number(x.toFixed(4)):null;
// Freeze all observed eligible alerts at actual receipt time. Comparators are sampled
// from the same scan/closed-bar cohort; no historical reconstruction of a missed signal.
export function freeze(ledger,rows,now,target){
 settle(ledger,rows,now);
 const eligible=rows.filter(r=>finite(r.t)&&r.t<=now&&now-r.t<=2*STEP&&r.price>0);
 if(!eligible.length)return 0;
 const entry=(Math.floor(now/STEP)+2)*STEP, last=new Map();
 for(const x of ledger.records)for(const g of x.groups){const key=identity(x)+':'+g;last.set(key,Math.max(last.get(key)??-Infinity,x.entry))}
 const grouped=new Map();
 for(const r of eligible){const key=r.venue+':'+r.t;if(!grouped.has(key))grouped.set(key,[]);grouped.get(key).push(r)}
 let added=0;
 for(const rs of grouped.values()){
  const picks=new Map();
  const add=(r,g)=>{if(already(last,r,g,entry))return false;const id=identity(r);if(!picks.has(id))picks.set(id,{r,groups:[]});const x=picks.get(id);if(x.groups.includes(g))return false;x.groups.push(g);last.set(id+':'+g,entry);return true};
  for(const r of rs){const a=ambush(r);if(a.long>=60)add(r,a.model==='V6'?'ambush_v6_long':'ambush_long');if(a.short>=60)add(r,a.model==='V6'?'ambush_v6_short':'ambush_short')}
  const compressed=rs.filter(r=>r.technical?.streak>0&&!already(last,r,'compression',entry));for(const r of compressed)add(r,'compression');
  for(const r of rs){const t=r.technical;if(t?.breakout&&t.atrDistance>=.5&&t.rvol>=1.5&&t.atrRatio>=1.2)add(r,t.breakout===1?'trigger_up':'trigger_down')}
  for(const r of compressed){const v=evidence(r).volatility;if(!(v>0))continue;const options=rs.filter(c=>c.technical&&c.technical.bbwRank!==null&&c.technical.streak===0&&!already(last,c,'compression_match',entry)).map(c=>({c,d:Math.abs(Math.log(evidence(c).volatility/v))})).filter(x=>Number.isFinite(x.d)&&x.d<=Math.log(1.5)).sort((a,b)=>a.d-b.d||a.c.id.localeCompare(b.c.id));if(options.length)add(options[0].c,'compression_match')}
  const early=rs.filter(r=>r.early&&r.buildup>=60&&!already(last,r,'early',entry));
  for(const r of early)add(r,'early');
  const capital=rs.filter(r=>evidence(r).accumulation===true&&!already(last,r,'capital',entry));for(const r of capital)add(r,'capital');for(const r of rs)if(r.burst>=60)add(r,'burst');
  // Equal attempted group sizes, actual counts displayed. Same-time early universe for volume
  // and volatility-matched controls; unrestricted movers intentionally represent late momentum.
  const base=rs.filter(r=>r.early);
  const select=(arr,g,count)=>{let k=0;for(const r of arr){if(k>=count)break;if(add(r,g))k++}};
  select([...base].sort((a,b)=>b.volume-a.volume||a.id.localeCompare(b.id)),'volume',early.length);
  select([...rs].sort((a,b)=>Math.abs(b.ret)-Math.abs(a.ret)||a.id.localeCompare(b.id)),'mover',early.length);
  const covered=base.filter(r=>evidence(r).accumulation!==null);
  select([...covered].sort((a,b)=>b.volume-a.volume||a.id.localeCompare(b.id)),'cap_volume',capital.length);
  select([...rs].filter(r=>evidence(r).accumulation!==null).sort((a,b)=>Math.abs(b.ret)-Math.abs(a.ret)||a.id.localeCompare(b.id)),'cap_mover',capital.length);
  const controls=base.filter(r=>r.buildup<60&&finite(evidence(r).volatility));
  for(const r of early){
   const v=evidence(r).volatility;if(!(v>0))continue;
   const matches=controls.filter(c=>!already(last,c,'matched',entry)).map(c=>({c,d:Math.abs(Math.log(evidence(c).volatility/v))})).filter(x=>x.d<=Math.log(1.5)).sort((a,b)=>a.d-b.d||a.c.id.localeCompare(b.c.id));
   if(matches.length)add(matches[0].c,'matched');
  }
  for(const r of capital){
   const v=evidence(r).volatility;if(!(v>0))continue;
   const matches=covered.filter(c=>evidence(c).accumulation===false&&!already(last,c,'cap_matched',entry)).map(c=>({c,d:Math.abs(Math.log(evidence(c).volatility/v))})).filter(x=>Number.isFinite(x.d)&&x.d<=Math.log(1.5)).sort((a,b)=>a.d-b.d||a.c.id.localeCompare(b.c.id));
   if(matches.length)add(matches[0].c,'cap_matched');
  }
  if(!picks.size)continue;
  let kept=0;
  for(const {r,groups} of picks.values()){
   if(ledger.records.length>=MAX_RECORDS){ledger.skipped++;continue}
   const e=evidence(r);
   ledger.records.push({venue:r.venue,id:r.id,sym:r.sym,t:r.t,observedAt:now,entry,price:r.price,groups,buildup:clean(r.buildup),burst:clean(r.burst),volume:clean(r.volume),oi1h:clean(r.flow?.oi?.deltas['1h']),oiFloat:clean(e.oiFloat),funding8h:clean(e.funding),fundingChange1h:clean(r.flow?.fundingChange1h),direction:e.direction,ambushLong:clean(ambush(r).long),ambushShort:clean(ambush(r).short),ambushCoverage:ambush(r).coverage,ret:clean(r.ret),volatility:clean(e.volatility),outcomes:{}});
   kept++;added++;
  }
  ledger.batches.push({venue:rs[0].venue,t:rs[0].t,observedAt:now,sampled:rs.length,target,kept});
 }
 // Metadata only: bound batch metadata, keep all signal rows until the explicit cap.
 if(ledger.batches.length>1000)ledger.batches=ledger.batches.slice(-1000);
 return added;
}
export function summarize(ledger,venue,label){
 return GROUPS.map(g=>{
  const all=ledger.records.filter(r=>(venue==='all'||r.venue===venue)&&r.groups.includes(g));
  const done=all.filter(r=>r.outcomes[label]?.state==='done');
  const up=done.filter(r=>r.outcomes[label].upHit).length,down=done.filter(r=>r.outcomes[label].downHit).length,hit=done.filter(r=>r.outcomes[label].upHit||r.outcomes[label].downHit).length;
  const missing=all.filter(r=>r.outcomes[label]?.state==='missing').length;
  return {g,n:all.length,done:done.length,up,down,hit:['ambush_long','ambush_v6_long','trigger_up'].includes(g)?up:['ambush_short','ambush_v6_short','trigger_down'].includes(g)?down:hit,missing,pending:all.length-done.length-missing};
 });
}
