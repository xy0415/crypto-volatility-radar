import {ambush} from './ambush.mjs';
import {evidence,horizons} from './flow.mjs';
import {WINDOWS,GROUPS,summarize} from './ledger.mjs';
const $=id=>document.getElementById(id), valid=Number.isFinite;
const num=(x,d=1)=>valid(x)?x.toLocaleString('zh-TW',{maximumFractionDigits:d,minimumFractionDigits:d}):'—';
const pct=(x,d=1)=>valid(x)?(x>0?'+':'')+num(x,d)+'%':'—';
const amount=x=>!valid(x)?'—':Math.abs(x)>=1e9?num(x/1e9,2)+'B':Math.abs(x)>=1e6?num(x/1e6,2)+'M':Math.abs(x)>=1e3?num(x/1e3,1)+'K':num(x,0);
const time=x=>valid(x)?new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(x):'—';
const node=(tag,txt,cl)=>{const x=document.createElement(tag);if(txt!==undefined)x.textContent=txt;if(cl)x.className=cl;return x};
function td(tr,label,value){const c=node('td');c.dataset.label=label;if(value instanceof Node)c.append(value);else c.textContent=value;tr.append(c);return c}
function lines(main,sub){const d=node('div',main);if(sub)d.append(node('span',sub,'tiny'));return d}
function empty(tb,cols,msg){const tr=node('tr'),c=node('td',msg,'empty');c.colSpan=cols;tr.append(c);tb.replaceChildren(tr)}
const labels={early:'蓄勢 ≥60',capital:'增倉累積候選',burst:'爆發 ≥60',volume:'早期量比榜',mover:'已動漲跌榜',matched:'蓄勢・相近波動',cap_volume:'增倉・量比榜',cap_mover:'增倉・漲跌榜',cap_matched:'增倉・相近波動',ambush_long:'V5 埋伏多頭 ≥60',ambush_short:'V5 埋伏空頭 ≥60',ambush_v6_long:'V6 埋伏多頭 ≥60',ambush_v6_short:'V6 埋伏空頭 ≥60',compression:'15m 波動壓縮',compression_match:'壓縮・相近波動對照',trigger_up:'收盤上破確認',trigger_down:'收盤下破確認'};
function accumulation(r,e){return e.accumulation===true?'增倉累積候選':e.accumulation===null?'資料不足':'未符合條件'}
function direction(r,e){const d=e.direction===1?'突破偏上':e.direction===-1?'突破偏下':'未確認一致突破';if(e.agree===null)return d+'／現貨未核';if(e.agree===0)return d+'／買賣力道分歧或弱';return d+'／'+(e.agree===1?'現貨及永續同向淨買':'現貨及永續同向淨賣')+(e.flowAligned?'，與突破一致':'，突破未一致')}
function windowLine(x,k){return x?.[k]?pct(x[k].imbalance):'—'}
export function renderFlow(rows,onSelect){
 const tb=$('flow-rows');if(!tb)return;const filter=$('flow-filter').value,q=$('flow-search').value.trim().toUpperCase();
 const all=rows.map(r=>({r,e:evidence(r)}));
 $('flow-count').textContent='掃描 '+rows.length+' 檔｜有可比較 1h OI '+all.filter(x=>valid(x.r.flow?.oi?.deltas['1h'])).length+'｜累積候選 '+all.filter(x=>x.e.accumulation===true).length+'｜有 OI／流通量 '+all.filter(x=>valid(x.e.oiFloat)).length+'｜有現貨／永續同窗 '+all.filter(x=>x.e.agree!==null).length+'｜24h OI '+rows.filter(r=>valid(r.flow?.oi?.deltas?.['24h'])).length+'｜帳戶多空比 '+rows.filter(r=>r.flow?.accounts).length;
 const xs=all.filter(x=>(!q||x.r.sym.includes(q))&&(filter!=='capital'||x.e.accumulation===true)).sort((a,b)=>filter==='crowd'?(b.e.oiFloat??-1)-(a.e.oiFloat??-1):Number(b.e.accumulation===true)-Number(a.e.accumulation===true)||(b.r.buildup??-1)-(a.r.buildup??-1)||b.r.burst-a.r.burst);
 if(!xs.length){empty(tb,7,rows.length?'沒有符合條件的幣種':'等待實際掃描，無示範數值');return}
 const frag=document.createDocumentFragment();
 for(const {r,e} of xs){
  const tr=node('tr'),coin=node('button',r.sym,'coin-btn');coin.addEventListener('click',()=>onSelect(r.sym));td(tr,'幣種',coin);
  const oi=r.flow?.oi;
  td(tr,'累積狀態',lines(accumulation(r,e),'蓄勢 '+num(r.buildup,0)+'／量比 '+num(r.volume,1)+'×'));
  td(tr,'OI 15m／1h／4h',lines(['15m','1h','4h'].map(k=>pct(oi?.deltas[k])).join(' / '),oi?oi.source+' · '+time(oi.ts)+' · 1h增倉段 '+(valid(oi.rises)?oi.rises+'/4':'—'):'未取得'));
  td(tr,'擁擠程度',lines(valid(e.oiFloat)?'OI／流通量 '+num(e.oiFloat,2)+'%':'OI／流通量 —','OI／24h合約量 '+(valid(e.oiTurnover)?num(e.oiTurnover,2)+'%':'—')+'；非市值替代'));
  td(tr,'資金費率／8h',lines(pct(e.funding,3),valid(r.flow?.fundingChange1h)?'約1h變化 '+pct(r.flow.fundingChange1h,3)+'（百分點）':'約1h變化 —'));
  td(tr,'永續 15m／1h／4h／24h',lines(horizons.map(([k])=>windowLine(r.flow?.futures,k)).join(' / '),'主動成交額失衡'));
  td(tr,'方向證據',lines(direction(r,e),'現貨 1h '+windowLine(r.flow?.spot,'1h')+'｜永續 1h '+windowLine(r.flow?.futures,'1h')));
  frag.append(tr);
 }tb.replaceChildren(frag)
}
export function renderFlowDetail(r){
 const root=$('flow-detail');if(!root)return;
 const e=evidence(r),oi=r.flow?.oi;
 root.replaceChildren();
 const score=ambush(r);root.append(node('p','埋伏多頭 '+num(score.long,0)+' ／ 埋伏空頭 '+num(score.short,0)+'｜覆蓋 '+score.coverage+'%｜'+score.reason,'flow-head'));root.append(node('p',accumulation(r,e)+' · '+direction(r,e),'flow-head'));
 const box=node('div',undefined,'flow-cards');
 for(const [title,main,sub] of [
 ['持倉變動',['15m','1h','4h'].map(k=>pct(oi?.deltas[k])).join(' / '),oi?oi.source+' · '+time(oi.ts)+' · 1h增倉段 '+(valid(oi.rises)?oi.rises+'/4':'—'):'未取得'],
 ['擁擠程度',valid(e.oiFloat)?num(e.oiFloat,2)+'%':'—','單所 OI／CMC 流通量；估計市值 '+amount(oi?.cap)+' USDT'],
 ['資金費率／8h',pct(e.funding,3),'約1h變化 '+(valid(r.flow?.fundingChange1h)?pct(r.flow.fundingChange1h,3)+'（百分點）':'—')+'；OI／24h合約成交額 '+(valid(e.oiTurnover)?num(e.oiTurnover,2)+'%':'—')+'（非市值）']]){
  const a=node('article');a.append(node('span',title,'tiny'),node('strong',main),node('span',sub,'tiny'));box.append(a)
 }root.append(box);
 const table=node('table',undefined,'flow-window'),thead=node('thead'),th=node('tr'),tb=node('tbody');
 for(const h of ['週期','永續淨成交','永續失衡','現貨淨成交','現貨失衡'])th.append(node('th',h));thead.append(th);
 for(const [k] of horizons){const tr=node('tr'),f=r.flow?.futures?.[k],s=r.flow?.spot?.[k];td(tr,'週期',k);td(tr,'永續淨額',amount(f?.net));td(tr,'永續失衡',pct(f?.imbalance));td(tr,'現貨淨額',amount(s?.net));td(tr,'現貨失衡',pct(s?.imbalance));tb.append(tr)}
 table.append(thead,tb);root.append(table,node('p','同一交易所同一已收盤時間窗。主動成交額不是淨入金，也無法識別莊家。已納入探索性埋伏評分；非交易機率。','foot'));
 $('detail-spot').hidden=r.venue!=='binance';
 $('detail-spot-state').textContent=r.venue==='binance'?(r.flow?.spot?'已取得同窗現貨':'可按需查詢 Binance 同窗現貨'):'OKX 現貨主動成交歷史未接入';
}
export function renderLedger(ledger,error){
 const tb=$('ledger-rows'),summary=$('ledger-summary');if(!tb||!summary)return;
 const venue=$('ledger-venue').value,group=$('ledger-group').value,h=$('ledger-window').value;
 const threshold=WINDOWS.find(x=>x[0]===h)?.[2];
 $('ledger-status').textContent=(error?error+'｜':'')+'本機共 '+ledger.records.length+' 筆；累計容量略過 '+ledger.skipped+' 筆。'+(ledger.batches.length?' 最近凍結 '+time(ledger.batches.at(-1).observedAt)+'，同收線組 '+ledger.batches.at(-1).sampled+' 檔／掃描目標 '+ledger.batches.at(-1).target+'。':' 尚未產生真實訊號。');
 summary.replaceChildren();for(const v of summarize(ledger,venue,h)){const tr=node('tr');td(tr,'紀錄類別',labels[v.g]);td(tr,'樣本',String(v.n));td(tr,'有結果',String(v.done));td(tr,'上行／下行',v.up+' / '+v.down);td(tr,'目標方向命中',v.done?v.hit+'/'+v.done+' ('+num(100*v.hit/v.done,1)+'%)':'—');td(tr,'待完成／缺資料',v.pending+' / '+v.missing);summary.append(tr)}
 $('ledger-definition').textContent=h+' 觀察任一方向達 '+threshold+'%（盤中最高／最低相對紙上進場）；埋伏多／空及突破方向分組只計相應方向達門檻，其餘計任一方向；兩向可重疊，不是勝率。';
 const all=ledger.records.filter(r=>(venue==='all'||r.venue===venue)&&(group==='all'||r.groups.includes(group))).sort((a,b)=>b.observedAt-a.observedAt||a.id.localeCompare(b.id));
 if(!all.length){$('ledger-visible').textContent='0 筆';empty(tb,7,'目前沒有紀錄。掃描後才會凍結觀察，絕不回填舊訊號。');return}
 const frag=document.createDocumentFragment();for(const r of all.slice(0,150)){const tr=node('tr'),o=r.outcomes[h];td(tr,'幣種',lines(r.sym,r.venue==='okx'?'OKX':'Binance'));td(tr,'首次觀測／基準價',lines(time(r.observedAt),num(r.price,6)+' U'));td(tr,'紀錄原因',lines(r.groups.map(g=>labels[g]).join('、'),'多／空 '+num(r.ambushLong,0)+'／'+num(r.ambushShort,0)+'｜蓄勢 '+num(r.buildup,0)+'／爆發 '+num(r.burst,0)+'｜OI 1h '+pct(r.oi1h)+(r.latestCondition?'｜後續 '+r.latestCondition+'（'+time(r.latestAt)+'）':'')));td(tr,'紙上進場',lines(time(r.entry),o?.state==='done'?num(o.entryPrice,6)+' U':'尚無完整結果'));td(tr,'最高／最低變化',o?.state==='done'?pct(o.up,2)+' / '+pct(-o.down,2):'—');td(tr,'期末變化',o?.state==='done'?pct(o.close,2):'—');td(tr,'狀態',o?.state==='done'?(o.upHit||o.downHit?'達門檻'+(valid(o.firstHitBarEnd)?' · 首次 '+time(o.firstHitBarEnd):''):'未達門檻'):o?.state==='missing'?'缺資料':'等待觀察');frag.append(tr)}tb.replaceChildren(frag);$('ledger-visible').textContent='顯示最新 '+Math.min(150,all.length)+'／'+all.length+' 筆（完整紀錄可匯出到本機）。';
}
