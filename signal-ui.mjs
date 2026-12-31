import {technical,sevenDayFunding,fear,stableSupply,pegQuote} from './signals.mjs';
const $=x=>document.getElementById(x),valid=Number.isFinite;
const fmt=(x,d=2)=>valid(x)?x.toFixed(d):'—',pct=(x,d=2)=>valid(x)?(x>0?'+':'')+fmt(x,d)+'%':'—';
const time=t=>valid(t)?new Date(t).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false}):'—';
const el=(tag,txt,cl)=>{const x=document.createElement(tag);if(txt!==undefined)x.textContent=txt;if(cl)x.className=cl;return x};
export function renderSignals(r,root){
 const short=r.technical,daily=r.deep?.daily,oi=r.deep?.oiWeek,funding=sevenDayFunding(r.deep?.funding,Date.now()),rows=[];
 const info=x=>x?[fmt(x.bbw)+'%',fmt(x.bbwRank,1)+'%（'+x.rankN+'樣本）',fmt(x.atrRatio),fmt(x.rvol)+'×',x.nr7?'是':'否',x.squeeze?'是':'否',x.streak+' 根',x.breakout?(x.breakout===1?'上破':'下破')+' '+fmt(x.atrDistance)+' ATR':'未出現收盤突破']:[...Array(8)].map(()=> '—');
 const t=el('table',undefined,'depth-table'),head=el('thead'),hr=el('tr'),tb=el('tbody'),labels=['週期','布林帶寬','自身歷史百分位','ATR14／50','RVOL20','NR7','Squeeze','低位持續','區間突破'];
 labels.forEach(x=>hr.append(el('th',x)));head.append(hr);
 for(const row of [['15m（短樣本）',...info(short)],['日線（UTC）',...info(daily)]]){const tr=el('tr');row.forEach((x,i)=>{const td=el('td',x);td.dataset.label=labels[i];tr.append(td)});tb.append(tr)}t.append(head,tb);root.append(el('h2','波動壓縮與觸發器'),t,el('p','BBW＝4倍20根收盤價標準差／均值；ATR為真實波幅簡單均值；Squeeze使用20根均值±1.5×ATR14的簡化定義，非平台原版TTM。連續壓縮：BBW歷史百分位<10且ATR14/50<0.8。百分位排除當前根，日線至少90筆歷史，15m只代表短樣本。壓縮不代表必然擴張或方向。','foot'));
 const mid=el('div',undefined,'flow-cards');for(const [name,val,detail] of [
 ['7日 OI 變化',pct(oi?.change),oi?'約 '+fmt(oi.days,1)+' 日4h歷史，7日OI變化百分位 '+fmt(oi.rank,1)+'%｜'+oi.n+' 重疊樣本':'未取得；API最多30天，非90日'],
 ['7日資金費率',pct(funding?.mean8h,4),funding?'實際結算涵蓋 '+fmt(funding.hours,0)+' 小時｜'+funding.n+' 次，按實際時距標準化':'未取得或不足160小時'],
 ['24h量／估計市值',r.flow?.oi?.cap>0&&r.spotTurnover>0?pct(100*r.spotTurnover/r.flow.oi.cap):'—','單所現貨，不等於全市場真實量']
 ]){const card=el('article');card.append(el('span',name,'tiny'),el('strong',val),el('span',detail,'tiny'));mid.append(card)}root.append(mid,el('p','以上圍繞波動燃料、擁擠及觸發，不將壓縮、資金費率極端或單次掛單直接當成漲跌訊號。','foot'));
}
let running=false,last=0;
export async function renderBackground(get,force=false){
 if(running||(!force&&Date.now()-last<10*60000))return;running=true;const root=$('market-background'),btn=$('refresh-background');if(!root)return;btn.disabled=true;root.textContent='取得市場背景…';
 try{const [a,b,c]=await Promise.allSettled([get('https://api.alternative.me/fng/?limit=1'),get('https://stablecoins.llama.fi/stablecoincharts/all'),get('https://api.kraken.com/0/public/Ticker?pair=USDTUSD,USDCUSD')]);const now=Date.now(),f=a.status==='fulfilled'?fear(a.value,now):null,s=b.status==='fulfilled'?stableSupply(b.value,now):null,p=c.status==='fulfilled'?pegQuote(c.value,now):null;
 root.replaceChildren();
 const line=(name,text,url)=>{const row=el('div',undefined,'background-row'),link=el('a',name);link.href=url;link.target='_blank';link.rel='noopener noreferrer';row.append(link,el('span',text));root.append(row)};
 line('Alternative.me BTC 恐懼貪婪',f?f.value+'/100 · '+time(f.ts):'未取得','https://alternative.me/crypto/fear-and-greed-index/');
 line('DefiLlama 美元穩定幣流通供給',s?fmt(s.q/1e9,2)+'B U｜7日 '+pct(s.week)+'／30日 '+pct(s.month)+'｜'+time(s.ts):'未取得','https://defillama.com/stablecoins');
 line('Kraken USD 報價快照',p?['USDT','USDC'].map(x=>x+' '+(p.a[x]?fmt(p.a[x].mid,5)+'（'+pct(p.a[x].dev,3)+'）':'—')).join('｜')+'｜'+time(now)+' 接收':'未取得','https://www.kraken.com/prices');
 root.append(el('p','僅背景：供給不等於交易所流入，情緒含價格因素，單一交易所價差不表示全球持續脫鉤；不計入埋伏分數。','foot'));last=now;
 }finally{running=false;btn.disabled=false}
}

export async function renderCompressionStudy(get){
 const root=$('compression-research');if(!root)return;
 try{const x=await get('./compression-pilot.json'),p=el('div',undefined,'panel prose');p.append(el('h2','日線壓縮獨立驗證 · 固定 Muse 門檻'),el('p','119／120 幣有有效樣本，'+time(x.start)+' 至 '+time(x.end)+'（不含末日；台灣時間）。連續≥5根已收日線、BBW自身百分位<10且ATR14/50<0.8；延遲一整根日線後，觀察7日內是否出現任一方向20%波動。'));
 const t=el('table',undefined,'research-table'),head=el('thead'),hr=el('tr'),body=el('tbody'),labels=['分組','樣本','命中','平均7日實現波動（非年化）'];labels.forEach(k=>hr.append(el('th',k)));head.append(hr);
 for(const [name,y] of [['一般樣本',x.rawBaseline],['符合壓縮',x.rawCompression],['壓縮去重',x.dedup],['同日相近波動對照',x.matched]]){const tr=el('tr');[name,String(y.n),y.hit+'/'+y.n+'（'+(y.n?fmt(100*y.hit/y.n,2)+'%':'—')+'）',pct(y.meanRV)].forEach((v,i)=>{const td=el('td',v);td.dataset.label=labels[i];tr.append(td)});body.append(tr)}t.append(head,body);
 p.append(t,el('p','結果不支持「壓縮必然暴漲」：去重與相近波動對照均為2/7，原始樣本平均波動反而較低。樣本小、只含現存合資格幣、事件群聚，無獲利或方向結論；不依結果回頭調參。','foot'));root.replaceChildren(p);
 }catch{root.textContent='日線壓縮研究摘要未取得。'}
}
