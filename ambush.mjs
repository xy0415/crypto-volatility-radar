import {clamp} from './model.mjs';
const valid=Number.isFinite;
const signed=(v,scale)=>valid(v)?clamp(v/scale,-1,1):null;
const weighted=(entries)=>{let sum=0,w=0;for(const [v,k] of entries)if(valid(v)){sum+=v*k;w+=k}return {value:w?sum/w:null,coverage:w}};
function flowSide(x){return weighted([[signed(x?.['15m']?.imbalance,20),.25],[signed(x?.['1h']?.imbalance,20),.55],[signed(x?.['4h']?.imbalance,20),.15],[signed(x?.['24h']?.imbalance,20),.05]]);}
export function ambushV5(r){
 const f=r.flow||{},oi=f.oi,spot=flowSide(f.spot),fut=flowSide(f.futures);
 const price=weighted([[signed(r.relative,3),.65],[valid(r.breakDirection)?r.breakDirection*.6:null,.35]]);
 const buildup=valid(r.buildup)?clamp(r.buildup/100):null;
 const oiPower=weighted([[valid(oi?.deltas?.['15m'])?clamp(oi.deltas['15m']/2):null,.15],[valid(oi?.deltas?.['1h'])?clamp(oi.deltas['1h']/5):null,.50],[valid(oi?.deltas?.['4h'])?clamp(oi.deltas['4h']/10):null,.15],[valid(oi?.rises)?clamp(oi.rises/4):null,.20]]);
 const readiness=weighted([[buildup,.65],[oiPower.value,.25],[valid(r.tradeRatio)?clamp(Math.log2(Math.max(1,r.tradeRatio))/2):null,.10]]);
 const flow=weighted([[spot.value,.45],[fut.value,.40],[price.value,.15]]);
 const dirCoverage=.45*spot.coverage+.40*fut.coverage+.15*price.coverage;
 const coverage=Math.round(100*(.45*(.65*(buildup!==null)+.25*oiPower.coverage+.10*valid(r.tradeRatio))+.55*dirCoverage));
 const parts={buildup,oi:oiPower.value,spot:spot.value,futures:fut.value,price:price.value,coverage};
 if(!r.early||buildup===null)return {long:null,short:null,coverage,parts,reason:'已大幅移動／不評埋伏'};
 if(!valid(flow.value)||!valid(readiness.value))return {long:null,short:null,coverage,parts,reason:'方向資料不足'};
 // Directional price evidence alone cannot produce a high-conviction rank.
 const both=spot.coverage>=.8&&fut.coverage>=.8;
 const cap=both&&oiPower.coverage>=.75?100:both?79:(spot.coverage>=.5||fut.coverage>=.5)?69:49;
 const risk=valid(r.spreadPct)?1-.25*clamp((r.spreadPct-.1)/.4):.90;
 const crowded=valid(oi?.oiFloat)?1-.12*clamp((oi.oiFloat-20)/50):1;
 function score(side){
  const direction=clamp(side*flow.value);
  // Funding only modulates supported direction; it is never evidence on its own.
  const rate=valid(f.funding)?f.funding:0;
  const fundingFactor=1-.12*clamp(side*rate/.08);
  const contradiction=both&&spot.value*side<-.1&&fut.value*side>.1||both&&fut.value*side<-.1&&spot.value*side>.1;
  const burstFactor=valid(r.burst)?1-.12*clamp((r.burst-55)/45):1; const value=100*readiness.value*(.25+.75*direction)*risk*crowded*fundingFactor*burstFactor*(contradiction?.78:1);
  return Math.round(Math.min(cap,value));
 }
 return {long:score(1),short:score(-1),coverage,parts,reason:both&&oiPower.coverage>=.75?'同窗資金與持倉已核':both?'持倉資料不足':spot.coverage||fut.coverage?'部分成交資料':'僅價格線索'};
}

export function ambush(r){
 const base=ambushV5(r);if(!r.profile)return base;
 const windows=r.profile.windows||{},rat=r.flow?.accounts,oi=r.flow?.oi,pr=r.premium;
 const late=Number.isFinite(windows['4h']?.range)&&windows['4h'].range>=15||Number.isFinite(windows['24h']?.ret)&&Math.abs(windows['24h'].ret)>=20;
 const coverage=Math.round(.9*base.coverage+2.5*[windows['4h'],windows['24h'],rat,pr].filter(Boolean).length);
 const notes=[];if(late)notes.push('近4h振幅≥15%或24h漲跌≥20%，已非原始埋伏階段，最高49分');
 if(!rat)notes.push('帳戶多空比缺資料');if(!pr)notes.push('標記／指數基差缺資料');if(!Number.isFinite(oi?.deltas?.['24h']))notes.push('24h OI缺資料');
 function scored(side,value){
  if(!Number.isFinite(value))return null;
  const crowd=rat?side===1?rat.longPct:rat.shortPct:null;
  const extreme=Number.isFinite(rat?.rank)?side===1?rat.rank>=90:rat.rank<=10:false;const accountRisk=Number.isFinite(crowd)&&extreme?1-.10*clamp((crowd-70)/20):1;
  const basisRisk=Number.isFinite(pr?.pct)?1-.10*clamp((side*pr.pct-.15)/.85):1;
  return Math.round(Math.min(late?49:100,rat&&pr?100:79,value*accountRisk*basisRisk));
 }
 if(rat&&(rat.longPct>=70&&rat.rank>=90||rat.shortPct>=70&&rat.rank<=10))notes.push('帳戶同側高占比且短期歷史極端，扣分（帳戶數非部位量）');
 if(pr&&Math.abs(pr.pct)>.15)notes.push('標記與指數偏離，對同側扣分');
 return {...base,long:scored(1,base.long),short:scored(-1,base.short),coverage,baseLong:base.long,baseShort:base.short,riskNotes:notes,reason:late?'已出現較長週期大波動':base.reason,model:'V6'};
}
