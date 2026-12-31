const $=x=>document.getElementById(x),fmt=(x,d=2)=>x===null||x===undefined||!Number.isFinite(x)?'—':Number(x).toLocaleString('zh-TW',{minimumFractionDigits:d,maximumFractionDigits:d}),pct=x=>x===null||x===undefined||!Number.isFinite(x)?'—':fmt(100*x)+'%',int=x=>Number.isFinite(x)?x.toLocaleString('zh-TW'):'—';
function e(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n}
function cell(tr,t,v){const td=e('td',v);td.dataset.label=t;tr.append(td)}
function link(label,url){const a=e('a',label);a.href=url;return a}
async function load(){let root=$('extended-research');if(!root)return;try{const response=await fetch('./research-v2.json',{cache:'no-store'});if(!response.ok)throw new Error('HTTP '+response.status);const data=await response.json();if(!data.providers?.length)return;
 const block=e('div',undefined,'panel'),head=e('div',undefined,'panel-head'),lead=e('div');lead.append(e('h1','夜間擴大研究'),e('p','不同交易所、時間週期與衍生品因子 · '+int(data.distinct_symbol_codes)+' 個不同代號（非鏈上身份認證）'));head.append(lead);const controls=e('div',undefined,'filter'),pl=e('label','資料來源'),pv=e('select'),hl=e('label','預測窗'),hv=e('select');for(const p of data.providers){const o=e('option',p.label);o.value=p.provider;pv.append(o)}for(const [k,v] of [['1h','下一小時 ≥5%'],['4h','未來四小時 ≥10%']]){const o=e('option',v);o.value=k;hv.append(o)}pl.append(pv);hl.append(hv);controls.append(pl,hl);head.append(controls);block.append(head);
 const content=e('div'),warn=e('p','僅非商業個人／教育研究。固定門檻、時間分割與保守資料滯後，沒有實際成交，也無法保證預測方向。','foot');
 block.append(content,warn);root.replaceChildren(block);
 function render(){const p=data.providers.find(x=>x.provider===pv.value),h=p?.rule_results?.[hv.value],t=h?.splits?.test,v=h?.splits?.validation;if(!p||!t){content.replaceChildren(e('p','無可用測試樣本','foot'));return}
 const rules=t.rules,early=rules['高分≥60且嚴格未異動'],hi=rules['高分≥60'],base=t.baseline,diag=t.diagnostics||{},d=diag.strict_early_dedup||{},cards=e('div',undefined,'research-grid');
 const entries=[['已分析標的',int(p.tested_symbols)+' 種',int(p.bars_total)+' 根15m K線（含BTC基準）'],['後段全樣本事件率',pct(base.precision),int(base.hits)+' / '+int(t.n)+' 觀察'],['高分事件率',pct(hi?.precision),int(hi?.hits)+' / '+int(hi?.n)+'（可能已開始移動）'],['嚴格未異動，且去重',pct(d.precision),int(d.hits)+' / '+int(d.n)+'（同幣每預測窗僅一次）']];
 for(const [title,val,desc] of entries){const a=e('article');a.append(e('div',title,'research-label'),e('strong',val),e('p',desc));cards.append(a)}
 const meta=e('div',undefined,'research-summary');meta.append(e('h2','早期訊號檢驗'),e('p','嚴格未異動：近四根的高低區間及1小時絕對報酬均低於5%。後段高分早期：'+int(early?.hits)+' / '+int(early?.n)+'，命中 '+pct(early?.precision)+'；召回率 '+pct(early?.recall)+'；沒有達到該波動門檻 '+pct(Number.isFinite(early?.precision)?1-early.precision:null)+'。'));
 const earlyBase=rules['嚴格未異動母體（補充比較）'];if(earlyBase)meta.append(e('p','同樣未大幅移動的所有樣本：'+int(earlyBase.hits)+' / '+int(earlyBase.n)+'（'+pct(earlyBase.precision)+'）；比較高分須以此為較接近的基準。'));if(diag.strict_early_block_ci)meta.append(e('p','UTC日為群組的自助法事件率範圍：'+pct(diag.strict_early_block_ci[0])+' ～ '+pct(diag.strict_early_block_ci[2])+'；不是實盤勝率。'));
 if(diag.without_top3)meta.append(e('p','移除命中最集中的三幣後：'+int(diag.without_top3.hits)+' / '+int(diag.without_top3.n)+'（'+pct(diag.without_top3.precision)+'）。上行／下行單側事件 '+int(early?.up_only)+'／'+int(early?.down_only)+'；雙向 '+int(early?.dual)+'。'));
 const wrap=e('div',undefined,'table-wrap'),table=e('table',undefined,'research-table'),thead=e('thead'),tr=e('tr'),tb=e('tbody');
 for(const h of ['因子（固定規則）','測試覆蓋','訊號數','事件率','基準事件率','召回率'])tr.append(e('th',h));thead.append(tr);table.append(thead,tb);wrap.append(table);
 for(const [name,r] of Object.entries(rules)){let x=e('tr');cell(x,'因子',name);cell(x,'測試覆蓋',int(r.coverage));cell(x,'訊號數',int(r.n));cell(x,'事件率',pct(r.precision));cell(x,'基準事件率',pct(r.base));cell(x,'召回率',pct(r.recall));tb.append(x)}
 const more=e('div',undefined,'research-summary');more.append(e('h2','樣本外模型與紙上成本試算'));const models=p.models?.[hv.value];if(models){for(const [key,m] of Object.entries(models)){more.append(e('p',(key==='common'?'共同量價模型':'含主動成交、筆數及費率模型')+': '+(m.status==='evaluated'?'驗證段固定最高1%分位門檻後，測試 '+int(m.test_hits)+' / '+int(m.test_signal_n)+'（'+pct(m.precision)+'），基準 '+pct(m.base_rate)+'，PR-AUC '+fmt(m.average_precision,4)+'，去重 '+int(m.dedup_hits)+' / '+int(m.dedup_n)+'。':m.status||'資料不足')))} }else more.append(e('p','此交易所僅以固定共同規則交叉核對，未擬合或部署模型。'));
 const paper=diag.paper;if(paper){more.append(e('p','一致突破且嚴格未異動，非重疊紙上方向試算：'+int(paper.n)+' 次。固定往後持有，成本分三階，尚不含實際資金費率、借幣、訂單簿、持倉重疊及清算風險。'));for(const x of paper.cost_tiers||[]){more.append(e('p','來回成本 '+fmt(x.round_trip_cost_pct)+'%：平均 '+fmt(x.mean_pct,3)+'%，延遲15m '+fmt(x.delay_15m_mean_pct,3)+'%。'))}}
 if(data.cross_venue){const x=data.cross_venue;more.append(e('h2','跨交易所共同異動'),e('p','11月 UTC、'+int(x.symbols)+' 同名永續、'+int(x.samples)+' 對齊觀測；OKX 單所嚴格早期事件率 '+pct(x.single.stat.precision)+'（'+int(x.single.stat.hits)+' / '+int(x.single.stat.n)+'）；雙所同時高分 '+pct(x.both.stat.precision)+'（'+int(x.both.stat.hits)+' / '+int(x.both.stat.n)+'）；Binance 保守滯後15分鐘 '+pct(x.lagged_cross.stat.precision)+'（'+int(x.lagged_cross.stat.hits)+' / '+int(x.lagged_cross.stat.n)+'）。同名及價格倍數核對非鏈上身份認證，不是同時可成交價差。'))}if(data.quote_watch){const q=data.quote_watch;more.append(e('h2','跨所價差紙上觀測'),e('p','實際記錄 '+int(q.snapshots)+' / '+int(q.planned_snapshots??19)+' 次；有效 '+int(q.valid_snapshots??q.snapshots)+' 批，整批排除 '+int(q.excluded_snapshots??0)+' 批；有效同名配對觀測 '+int(q.valid_pairs_observations)+'，雙向分開計 '+int(q.valid_direction_observations)+'；未計成本為正 '+int(q.gross_positive)+'，扣假設成本為正 '+int(q.fee_net_positive)+'（'+int(q.snapshots_with_positive_net)+' 批）。每方向至少 100U 最佳買賣檔估算，雙邊費率各0.1%、滑價各0.05%、再平衡0.05個百分點，Binance 現貨無報價時間戳，無身份、充提及成交驗證。'))}if(data.prospective){const z=data.prospective,rows=(z.results||[]).filter(r=>r.provider===p.provider);more.append(e('h2','前瞻紙上觀測'),e('p','全程不下單，分數於進場前凍結，延遲15分鐘才計算進場基準。完成 '+rows.length+' / '+z.planned_cohorts_per_provider+' 批；小樣本，4小時觀測有重疊。'));for(const r of rows){const x=r.horizons?.[hv.value==='1h'?'4':'16'];if(!x)continue;const label=new Date(r.cutoff).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false,month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});more.append(e('p',label+' 收線：凍結 '+int(r.frozen)+' / '+int(r.expected)+'；有效 '+int(r.complete)+'，全樣本 '+int(x.baseline.hits)+' / '+int(x.baseline.n)+'；早期高分 '+int(x.strict_early.hits)+' / '+int(x.strict_early.n)+'（'+pct(x.strict_early.event_rate)+'）。'));}}const details=e('div',undefined,'foot');details.append(e('p',p.period+'；後段 '+int(t.symbols)+' 個有有效樣本之非基準標的。資金費率有效觀測 '+int(p.funding_rows)+'；OI '+int(p.oi_rows)+'。現存標的篩選帶有存活偏誤，尚缺過往退市幣點時名單；不把目前成交額當歷史市場條件。未見月份是回溯測試，不是前瞻交易證據。'),e('p','資料：'));details.append(link('Binance Vision','https://github.com/binance/binance-public-data'),document.createTextNode(' · '),link('OKX 官方 API','https://www.okx.com/docs-v5/en/'),document.createTextNode(' · '),link('CC BY-NC-SA 4.0（Binance 聚合教育研究摘要）','https://creativecommons.org/licenses/by-nc-sa/4.0/'));
 content.replaceChildren(cards,meta,wrap,more,details);
 }
 pv.addEventListener('change',render);hv.addEventListener('change',render);render();
 }catch(err){root.replaceChildren(e('div','擴大研究尚未可用，不顯示未驗證數字。','notice'))}}
load();

// New model evaluation kept visibly separate from legacy research.
(async()=>{
 const root=$('dual-research');if(!root)return;
 try{
  const res=await fetch('./dual-research.json',{cache:'no-store'});if(!res.ok)throw Error();
  const d=await res.json(),panel=e('div',undefined,'panel'),head=e('div',undefined,'panel-head'),h=e('div');
  h.append(e('h1','雙分數獨立研究'),e('p','固定 60／70 分門檻 · 非新的盲測，不是勝率'));head.append(h);panel.append(head);
  const body=e('div',undefined,'research-summary');body.append(e('p',d.note));
  for(const p of d.providers){
   body.append(e('h2',(p.provider==='okx'?'OKX':'Binance')+' · '+int(p.symbols)+' 個非BTC代號'));
   for(const [lab,val] of Object.entries(p.horizons)){
    const r=val.results,b=r.early_base,old=r.old_60_early,s=r.buildup_60,z=r.buildup_70,burst=r.burst_60,fmtResult=x=>int(x.hits)+'/'+int(x.n)+'（'+pct(x.precision)+'）';
    body.append(e('p',(lab==='1h'?'1 小時 5%':'4 小時 10%')+'：未異動基準 '+fmtResult(b)+'；舊分高分早期 '+fmtResult(old)+'；蓄勢≥60 '+fmtResult(s)+'，去重 '+fmtResult(s.dedup)+'；蓄勢≥70 '+fmtResult(z)+'；爆發≥60 '+fmtResult(burst)+'（含已異動）。'));
   }
  }
  body.append(e('p','雙分數主要改善訊號語意與排序。蓄勢分數的門檻不是校準機率，較高分不一定有較高命中率；不把爆發樣本當提前預測成果。新增衍生品資料未參與訓練或評分。'));
  panel.append(body);root.replaceChildren(panel);
 }catch{root.replaceChildren(e('div','雙分數研究暫不可用；不顯示虛構結果。','notice'))}
})();


// Preliminary capital-event retrospective. Separate from forward ledger and V3 ranks.
(async()=>{
 const root=$('capital-research');if(!root)return;
 try{
  const res=await fetch('./capital-pilot.json',{cache:'no-store'});if(!res.ok)throw Error();
  const d=await res.json(),panel=e('div',undefined,'panel'),head=e('div',undefined,'panel-head'),h=e('div');
  h.append(e('h1','增倉候選・初步事件研究'),e('p','固定規則 · 120檔現存 Binance 合資格合約分層樣本 · 非盲測'));head.append(h);panel.append(head);
  const body=e('div',undefined,'research-summary');
  const tw=t=>new Date(t).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false,month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
  body.append(e('p','訊號時間（台北） '+tw(d.first)+' ～ '+tw(d.last)+'，有效標的 '+int(d.validSymbols)+'／'+int(d.planned)+'；嚴格未異動 '+int(d.observed)+' 筆，OI 與完整24h標籤 '+int(d.aligned)+' 筆。共同資料母體，每個訊號以收線後兩根15m才進入紙上觀察；24h 去重仍非獨立市場樣本。'));
  const tbl=e('table',undefined,'research-table'),thead=e('thead'),tr=e('tr'),tb=e('tbody');
  for(const name of ['規則','1h ≥5%','4h ≥10%','24h ≥20%','24h去重命中率'])tr.append(e('th',name));thead.append(tr);
  for(const [k,name] of [['early','未異動全部'],['volume','量比≥2'],['buildup','蓄勢≥60'],['capital','增倉累積候選']]){
   const p=d.stats[k],row=e('tr');cell(row,'規則',name);for(const q of ['1h','4h','24h'])cell(row,q,int(p[q].hit)+'/'+int(p[q].n)+'（'+pct(p[q].hit/p[q].n)+'）');cell(row,'24h去重命中',int(p['24h'].dedupHit)+'/'+int(p['24h'].dedupN)+'（'+pct(p['24h'].dedupHit/p['24h'].dedupN)+'）');tb.append(row)
  }tbl.append(thead,tb);const wrap=e('div',undefined,'table-wrap');wrap.append(tbl);
  const g=d.stats.capital;body.append(e('p','增倉候選去重後：1h '+int(g['1h'].dedupHit)+'/'+int(g['1h'].dedupN)+'；4h '+int(g['4h'].dedupHit)+'/'+int(g['4h'].dedupN)+'；24h '+int(g['24h'].dedupHit)+'/'+int(g['24h'].dedupN)+'。表中未去重事件可能高度重疊；小樣本、只涵蓋目前合資格幣，既有研究亦曾查看相近日期。此結果只支持繼續觀察，不能當作勝率、獲利或方向預測證據。未做成本、實際成交、穩健性及樣本外交易策略檢定。'));
  panel.append(body,wrap);root.replaceChildren(panel);
 }catch{root.replaceChildren(e('div','增倉研究暫不可用；不顯示虛構結果。','notice'))}
})();
