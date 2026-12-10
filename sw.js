'use strict';
const prefix='laye-static-';
const cacheName=prefix+'dijan-theme-1';
const shell=[
 './','./style.css?v=mobile-2','./app-shell.css?v=dijan-1','./catalog.css?v=dijan-theme-1','./studio.css?v=dijan-theme-1',
 './core.js?v=live-price-1','./render-spool.js?v=glass-2','./model-shelf.js?v=dijan-1',
 './model-view.js?v=inventory-1','./sync-config.js?v=sync-1','./sync.js?v=dijan-1',
 './storefront.js?v=live-price-1','./catalog-view.js?v=dijan-1','./print-files.js?v=dijan-1','./app.js?v=dijan-1',
 './gcode-info.js?v=ops-1','./install.js?v=app-1','./manifest.webmanifest?v=dijan-theme-1','./icons/dijan-32.png','./icons/dijan-192.png',
 './icons/dijan-512.png','./icons/dijan-180.png'
];
const scope=new URL(self.registration.scope);
const staticURLs=new Set(shell.slice(1).map(s=>new URL(s,scope).href));
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(shell.map(s=>new Request(new URL(s,scope),{cache:'reload'})))));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const req=event.request,u=new URL(req.url);
  if(req.method!=='GET'||u.origin!==scope.origin)return;
  const navigation=req.mode==='navigate'&&(u.pathname===scope.pathname||u.pathname===scope.pathname+'index.html');
  if(!navigation&&!staticURLs.has(u.href))return;
  event.respondWith((async()=>{
    try{return await fetch(req);}
    catch{
      const cached=await caches.match(navigation?new URL('./',scope).href:req.url,{cacheName});
      return cached||Response.error();
    }
  })());
});
