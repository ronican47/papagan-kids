/* Ana ekrana eklenebilmesi için basit servis çalışanı (önbellek yok) + yeni model bildirimi */
self.addEventListener('install',function(){self.skipWaiting()});
self.addEventListener('activate',function(e){e.waitUntil(self.clients.claim())});
self.addEventListener('fetch',function(e){e.respondWith(fetch(e.request))});
var MSG={tr:'Yeni modeller eklendi! 🎉',en:'New models just arrived! 🎉',ru:'Появились новые модели! 🎉',ar:'وصلت موديلات جديدة! 🎉',fr:'De nouveaux modèles sont arrivés ! 🎉'};
self.addEventListener('push',function(e){
 var l=String((self.navigator&&self.navigator.language)||'en').slice(0,2).toLowerCase();
 e.waitUntil(self.registration.showNotification('Papağan Kids Wear',{body:MSG[l]||MSG.en,icon:'icon-192.png',badge:'favicon-32.png',tag:'new-models',renotify:true}))});
self.addEventListener('notificationclick',function(e){e.notification.close();
 e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(function(cs){
  for(var i=0;i<cs.length;i++){if('focus' in cs[i])return cs[i].focus()}
  return self.clients.openWindow('./')}))});
