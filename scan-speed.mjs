// Independent paced queues. No IP rotation, no bypass after API throttling.
export const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export function pacer(interval,limit=Infinity,windowMs=300000){
 let chain=Promise.resolve(),last=-Infinity,starts=[],blocked=false;
 return {stop(){blocked=true},reset(){blocked=false},async wait(){
  const job=chain.then(async()=>{if(blocked)throw Object.assign(Error('endpoint paused'),{status:429});
   const now=performance.now();starts=starts.filter(t=>now-t<windowMs);
   if(starts.length>=limit)throw Object.assign(Error('local request budget exhausted'),{status:429});
   const delay=Math.max(0,last+interval-now);if(delay)await sleep(delay);
   if(blocked)throw Object.assign(Error('endpoint paused'),{status:429});
   last=performance.now();starts.push(last);
  });chain=job.catch(()=>{});return job;
 }};
}
export const blocked=e=>[403,418,429,451].includes(e?.status);
export async function cachedClosed(cache,key,cutoff,load,extract){
 const old=cache.get(key);if(old?.cutoff===cutoff)return old.value;
 const value=await load();if(extract(value)===cutoff){if(cache.size>=800)cache.clear();cache.set(key,{cutoff,value})}
 return value;
}
export async function pool(list,concurrency,work,shouldStop=()=>false){let idx=0;async function worker(){while(!shouldStop()&&idx<list.length){const item=list[idx++];await work(item)}}await Promise.all(Array.from({length:Math.min(list.length,concurrency)},worker))}
