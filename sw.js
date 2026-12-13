const CACHE='manabeat-offline-v25';
const ROOT=new URL('./',self.location.href).href;
const PAGE=new URL('index.html',ROOT).href;
const STYLE=new URL('style.css?v=104',ROOT).href;
const SCRIPT=new URL('app.js?v=107',ROOT).href;
const QUIZ=new URL('quiz.js?v=97',ROOT).href;
const ANALYSIS=new URL('analysis.js?v=88',ROOT).href;
const HOMEWORK=new URL('homework.js?v=3',ROOT).href;
const STORAGE=new URL('storage.js?v=90',ROOT).href;
const SHARING=new URL('sharing.js?v=105',ROOT).href;
const ASSETS=[STYLE,QUIZ,ANALYSIS,HOMEWORK,STORAGE,SHARING,SCRIPT];
const MARKERS=['href="./style.css?v=104"','src="./quiz.js?v=97"','src="./analysis.js?v=88"','src="./homework.js?v=3"','src="./storage.js?v=90"','src="./sharing.js?v=105"','src="./app.js?v=107"'];
const completePage=async response=>{const html=await response.clone().text();return MARKERS.every(marker=>html.includes(marker))};
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const [page,...assets]=await Promise.all([PAGE,...ASSETS].map(url=>fetch(new Request(url,{cache:'reload'}))));
  if(!page.ok||assets.some(response=>!response.ok)||!(await completePage(page)))throw Error('Incomplete app release');
  const cache=await caches.open(CACHE);
  await Promise.all(ASSETS.map((url,i)=>cache.put(url,assets[i])));
  await cache.put(PAGE,page);
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith('manabeat-offline-')&&key!==CACHE)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==self.location.origin)return;
  if(ASSETS.includes(url.href)){
    event.respondWith((async()=>{const cache=await caches.open(CACHE);return await cache.match(url.href)||await fetch(req)})());
    return;
  }
  if(req.mode!=='navigate'||![new URL(ROOT).pathname,new URL(PAGE).pathname].includes(url.pathname))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try{
      const res=await fetch(req);
      if(res.status>=500&&res.status<=599){const fallback=await cache.match(PAGE);if(fallback)return fallback}
      if(res.ok){try{if(await completePage(res)&&(await Promise.all(ASSETS.map(url=>cache.match(url)))).every(Boolean))await cache.put(PAGE,res.clone())}catch{}}
      return res;
    }catch{return await cache.match(PAGE)||new Response('Offline page unavailable',{status:503})}
  })());
});
