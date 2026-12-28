/* The production build fills this manifest after Vite fingerprints every chunk. */
const VERSION='__QINGYI_VERSION__';
const FILES=/*__QINGYI_FILES__*/[];
const PREFIX='qingyi-arcade-'+encodeURIComponent(self.registration.scope)+'-';
const CACHE=PREFIX+VERSION;
const root=new URL('./',self.location.href);
const assets=new Set(FILES.map(path=>new URL(path,root).href));

self.addEventListener('install',event=>{
  if(!FILES.length)return;
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    try{
      for(let i=0;i<FILES.length;i+=16){
        await cache.addAll(FILES.slice(i,i+16).map(path=>new Request(new URL(path,root),{cache:'reload'})));
      }
    }catch(error){
      await caches.delete(CACHE);
      throw error;
    }
    // Existing tabs can finish games on the previous version. A clean launch
    // gets a consistent set of HTML, CSS, lazy chunks and media.
  })());
});

self.addEventListener('activate',event=>{
  if(!FILES.length)return;
  event.waitUntil((async()=>{
    const cachesOnOrigin=await caches.keys();
    await Promise.all(cachesOnOrigin.filter(name=>name.startsWith(PREFIX)&&name!==CACHE).map(name=>caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||!FILES.length)return;
  const url=new URL(request.url);
  if(url.origin!==root.origin)return;
  const navigation=request.mode==='navigate'&&(url.pathname===root.pathname||url.pathname===root.pathname+'index.html');
  const key=navigation?new URL('./index.html',root).href:url.href;
  if(!assets.has(key))return;
  event.respondWith(caches.open(CACHE).then(cache=>cache.match(key)).then(hit=>hit||fetch(request)));
});
