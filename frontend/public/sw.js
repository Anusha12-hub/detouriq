const version='detour-shell-v1'
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(version)
 await cache.addAll(['/','/mark.svg','/hills.jpg','/forest.jpg'])
 const html=await (await cache.match('/')).text()
 const assets=Array.from(html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g),m=>m[1])
 await cache.addAll(assets)
})()))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url)
 if(event.request.method!=='GET'||url.origin!==location.origin||url.pathname.startsWith('/api/'))return
 const navigation=event.request.mode==='navigate'
 if(!navigation&&!url.pathname.startsWith('/assets/')&&!['/mark.svg','/hills.jpg','/forest.jpg'].includes(url.pathname))return
 event.respondWith((async()=>{
 const cache=await caches.open(version)
 const key=navigation?'/':event.request
 try{
 const res=await fetch(event.request)
 if(res.ok&&res.type==='basic')await cache.put(key,res.clone())
 return res
 }catch{return await cache.match(key)||Response.error()}
 })())
})
