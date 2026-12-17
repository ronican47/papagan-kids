/* Statik site + /pimg/ fotoğraf köprüsü: API'deki fotoğrafları sitenin kendi adresinden verir
   (telefonda fotoğrafların WhatsApp'a dosya olarak gönderilebilmesi için gerekli). */
const API='https://weathered-sunset-dfc2.papagankids-store.workers.dev';
export default{async fetch(req,env){
 const u=new URL(req.url);
 if(u.pathname.startsWith('/pimg/')){
  const k=u.pathname.slice(6);
  if(!/^[\w.-]{1,120}$/.test(k))return new Response('bad',{status:400});
  const r=await fetch(API+'/img/'+k,{cf:{cacheTtl:86400,cacheEverything:true}});
  const h=new Headers();h.set('Content-Type',r.headers.get('Content-Type')||'image/jpeg');h.set('Cache-Control','public, max-age=86400');h.set('Access-Control-Allow-Origin','*');
  return new Response(r.body,{status:r.status,headers:h})}
 const r=await env.ASSETS.fetch(req);
 /* Eski mağaza linkleri: büyük harfli adres küçük harfe, bilinmeyen sayfa ana sayfaya */
 if(r.status===404&&req.method==='GET'&&!/\.\w{2,5}$/.test(u.pathname)){
  const m=/^\/(iletisim|hakkimizda|gizlilik-sozlesmesi|iptal-ve-iade-kosullari)\/?$/i.exec(u.pathname);
  return Response.redirect(u.origin+(m?'/'+m[1].toLowerCase():'/'),302)}
 return r}};
