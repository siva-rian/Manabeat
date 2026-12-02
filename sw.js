const CACHE='manabeat-offline-v2';
const ROOT=new URL('./',self.location.href).href;
const PAGE=new URL('index.html',ROOT).href;
const STYLE=new URL('style.css?v=85',ROOT).href;
const STYLE_MARKER='href="./style.css?v=85"';
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const [page,style]=await Promise.all([fetch(new Request(PAGE,{cache:'reload'})),fetch(new Request(STYLE,{cache:'reload'}))]);
  if(!page.ok||!style.ok||!(await page.clone().text()).includes(STYLE_MARKER))throw Error('Incomplete app release');
  const cache=await caches.open(CACHE);
  await cache.put(STYLE,style);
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
  if(url.href===STYLE){
    event.respondWith((async()=>{const cache=await caches.open(CACHE);return await cache.match(STYLE)||await fetch(req)})());
    return;
  }
  if(req.mode!=='navigate'||![new URL(ROOT).pathname,new URL(PAGE).pathname].includes(url.pathname))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try{
      const res=await fetch(req);
      if(res.ok){try{if((await res.clone().text()).includes(STYLE_MARKER)&&await cache.match(STYLE))await cache.put(PAGE,res.clone())}catch{}}
      return res;
    }catch{return await cache.match(PAGE)||new Response('Offline page unavailable',{status:503})}
  })());
});
