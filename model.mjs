export const STEP=900000;
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export function median(xs){if(!xs.length)return null;const z=[...xs].sort((a,b)=>a-b);return z.length%2?z[z.length>>1]:(z[z.length/2-1]+z[z.length/2])/2}
export function bars(rows){
 const parse=x=>x==null||x===''||typeof x==='boolean'?NaN:Number(x);
 const valid=r=>Number.isSafeInteger(r.t)&&r.t>=0&&r.t%STEP===0&&[r.o,r.h,r.l,r.c,r.v].every(Number.isFinite)&&r.l>0&&r.h>=Math.max(r.o,r.c,r.l)&&r.l<=Math.min(r.o,r.c)&&r.v>=0;
 const mapped=(Array.isArray(rows)?rows:[]).filter(r=>Array.isArray(r)&&r[8]==='1').map(r=>({t:parse(r[0]),o:parse(r[1]),h:parse(r[2]),l:parse(r[3]),c:parse(r[4]),v:parse(r[7])})).filter(valid);
 return [...new Map(mapped.map(r=>[r.t,r])).values()].sort((a,b)=>a.t-b.t);
}
export function feature(a,i,btcByTime){
 if(i<96 || a[i].t-a[i-96].t!==96*STEP) return null;
 const x=a[i],prev=a.slice(i-96,i),r=a.slice(i-20,i),short=a.slice(i-8,i),base=a.slice(i-96,i-8);
 const tr=(b)=>Math.log(b.h/b.l); const medV=median(prev.map(b=>b.v));const mR=median(prev.map(tr));const baseR=median(base.map(tr)); if(!(medV>0&&mR>0&&baseR>0))return null;
 const volume=x.v/medV,range=tr(x)/mR,compression=median(short.map(tr))/baseR,ret=100*(x.c/a[i-4].c-1);
 const b=btcByTime.get(x.t), b0=btcByTime.get(x.t-4*STEP);
 if(!b||!b0) return null;
 const relative=ret-100*(b.c/b0.c-1);
 const hi=Math.max(...r.map(b=>b.h)),lo=Math.min(...r.map(b=>b.l));
 const breakDirection=x.c>hi?1:x.c<lo?-1:0;
 const brMagnitude=breakDirection===1?Math.log(x.c/hi)/mR:breakDirection===-1?Math.log(lo/x.c)/mR:0;
 const parts={vol:30*clamp(Math.log2(Math.max(1,volume))/3),range:20*clamp((range-1)/3),compression:15*clamp((1-compression)/.6),breakout:20*clamp(brMagnitude),relative:15*clamp(Math.abs(relative)/4)};
 const score=Object.values(parts).reduce((s,v)=>s+v,0);
 const last4=a.slice(i-3,i+1),pastRange=100*(Math.max(...last4.map(b=>b.h))/Math.min(...last4.map(b=>b.l))-1),early=pastRange<5&&Math.abs(ret)<5;
 const direction=breakDirection&&Math.sign(relative)===breakDirection?breakDirection:0;
 // Two separate research ranks. The price gate is deliberately not a zero/fill.
 const sustained=median(last4.map(b=>b.v))/medV;
 const buildupParts={volume:40*clamp(Math.log2(Math.max(1,volume))/3),sustained:25*clamp(Math.log2(Math.max(1,sustained))/2),compression:20*clamp((1-compression)/.6),containment:15*clamp(1-pastRange/5)};
 const burstParts={range:30*clamp((range-1)/3),breakout:25*clamp(brMagnitude),movement:20*clamp(Math.max(Math.abs(ret),pastRange)/5),volume:15*clamp(Math.log2(Math.max(1,volume))/3),relative:10*clamp(Math.abs(relative)/4)};
 const buildup=early?Object.values(buildupParts).reduce((s,v)=>s+v,0):null;
 const burst=Object.values(burstParts).reduce((s,v)=>s+v,0);
 return {t:x.t+STEP,price:x.c,volume,range,compression,ret,relative,breakDirection,score,direction,parts,pastRange,early,sustained,buildup,burst,buildupParts,burstParts,stage:!early?'已大幅移動':breakDirection?'突破中':buildup>=60?'蓄勢觀察':'一般監測'};
}
export function event(a,i,threshold=.05,horizon=4){if(i+horizon>=a.length||a[i+horizon].t-a[i].t!==horizon*STEP)return null;const start=a[i+1].o,fs=a.slice(i+1,i+horizon+1),up=Math.max(...fs.map(x=>x.h))/start-1,down=1-Math.min(...fs.map(x=>x.l))/start;return {up,down,hit:up>=threshold||down>=threshold,dir:up>=threshold&&down<threshold?1:down>=threshold&&up<threshold?-1:0}}
export function netSpread(buy,sell,buyFee,sellFee,slippage){return (sell*(1-sellFee-slippage)/(buy*(1+buyFee+slippage))-1)*100}
