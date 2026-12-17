/* Statik site + /pimg/ fotoğraf köprüsü: API'deki fotoğrafları sitenin kendi adresinden verir
   (telefonda fotoğrafların WhatsApp'a dosya olarak gönderilebilmesi için gerekli). */
const API='https://weathered-sunset-dfc2.papagankids-store.workers.dev';
/* Yeni sipariş bildirimi (Telegram). Cloudflare'de iki gizli ayar gerekir: TG_TOKEN ve TG_CHAT (birden çok kişi virgülle). */
const tg=(env,m,b)=>fetch('https://api.telegram.org/bot'+env.TG_TOKEN+'/'+m,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b||{})}).then(r=>r.json());
const kis=(v,n)=>String(v==null?'':v).replace(/[\u0000-\u001f]+/g,' ').trim().slice(0,n);
async function birKez(k,sn){const c=caches.default,r=new Request('https://www.papagankids.com/__bir/'+encodeURIComponent(k));
 if(await c.match(r))return false;
 await c.put(r,new Response('1',{headers:{'Cache-Control':'public, max-age='+sn}}));return true}
async function bildir(req,env){
 if(!env.TG_TOKEN||!env.TG_CHAT)return new Response('kapali',{status:503});
 const ham=await req.text();if(ham.length>30000)return new Response('buyuk',{status:413});
 let b;try{b=JSON.parse(ham)}catch(e){return new Response('bozuk',{status:400})}
 const no=kis(b&&b.no,20),n=kis(b&&b.n,80);
 if(!/^PK-?\d{3,8}$/i.test(no))return new Response('no',{status:400});
 /* sipariş gerçekten kayıtlı mı */
 const r=await fetch(API+'/api/track?no='+encodeURIComponent(no)+'&n='+encodeURIComponent(n));
 if(!r.ok)return new Response('yok',{status:404});
 const s=await r.json();
 if(!await birKez('siparis-'+no.toUpperCase(),86400))return new Response('tekrar');
 const L=(Array.isArray(b.lines)?b.lines:[]).slice(0,40).map(x=>'• '+kis(x&&x.c,30)+': '+(+(x&&x.k)||0)+' paket ('+(+(x&&x.q)||0)+' adet)'+(x&&x.col?' '+kis(x.col,20):''));
 const tel=kis(b.ph,30).replace(/[^\d+]/g,'');
 const t='🛒 YENİ SİPARİŞ '+no+'\n\n👤 '+(n||'Ad yazılmamış')+(b.c?'\n🌍 '+kis(b.c,60):'')+(tel?'\n📞 '+tel:'')+'\n\n'+L.join('\n')+'\n\n💵 Toplam: '+(+s.total||0)+' $'+'\n\nMüşterinin WhatsApp mesajı gelmediyse siz yazın. Durum: yönetim → 📦 Siparişler';
 const R=await Promise.all(String(env.TG_CHAT).split(',').map(x=>x.trim()).filter(Boolean).map(c=>tg(env,'sendMessage',{chat_id:c,text:t.slice(0,4000)}).catch(()=>({ok:false}))));
 return new Response(R.some(x=>x.ok)?'tamam':'gitmedi',{status:R.some(x=>x.ok)?200:502})}
/* Kurulum: bota /start yazan kişiye kendi numarasını bot üzerinden gönderir; sayfada numara göstermez. */
async function kur(env){
 const y=(t,k)=>new Response(t,{status:k||200,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}});
 if(!env.TG_TOKEN)return y('TG_TOKEN henüz eklenmemiş.',503);
 if(!await birKez('kur',15))return y('15 saniye bekleyip sayfayı yenileyin.',429);
 const j=await tg(env,'getUpdates',{limit:100});
 if(!j.ok)return y('Bot anahtarı (TG_TOKEN) çalışmıyor. Kontrol edin.',502);
 const C=[...new Set((j.result||[]).map(x=>x.message&&x.message.chat).filter(c=>c&&c.type==='private').map(c=>c.id))].slice(0,10);
 await Promise.all(C.map(c=>tg(env,'sendMessage',{chat_id:c,text:'Bildirim numaranız: '+c})));
 return y(C.length?'Tamam. Numaranız Telegram’da bottan geldi.':'Önce Telegram’da bota /start yazın, sonra bu sayfayı yenileyin.')}
export default{async fetch(req,env){
 const u=new URL(req.url);
 if(u.pathname==='/bildir'&&req.method==='POST')return bildir(req,env).catch(()=>new Response('hata',{status:500}));
 if(u.pathname==='/bildirim-kur')return kur(env).catch(()=>new Response('hata',{status:500}));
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
