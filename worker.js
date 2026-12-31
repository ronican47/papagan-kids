/* Statik site + /pimg/ fotoğraf köprüsü: API'deki fotoğrafları sitenin kendi adresinden verir
   (telefonda fotoğrafların WhatsApp'a dosya olarak gönderilebilmesi için gerekli). */
const API='https://weathered-sunset-dfc2.papagankids-store.workers.dev';
/* Yeni sipariş bildirimi (Telegram). Cloudflare'de iki gizli ayar gerekir: TG_TOKEN ve TG_CHAT (birden çok kişi virgülle). */
const tg=(env,m,b)=>fetch('https://api.telegram.org/bot'+env.TG_TOKEN+'/'+m,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b||{})}).then(r=>r.json());
/* Bildirim gidecek Telegram numaraları (gizli değil). Cloudflare'de TG_CHAT eklenirse o kullanılır. */
const SOHBET=env=>env.TG_CHAT||'257480040';
const kis=(v,n)=>String(v==null?'':v).replace(/[\u0000-\u001f]+/g,' ').trim().slice(0,n);
async function birKez(k,sn){const c=caches.default,r=new Request('https://www.papagankids.com/__bir/'+encodeURIComponent(k));
 if(await c.match(r))return false;
 await c.put(r,new Response('1',{headers:{'Cache-Control':'public, max-age='+sn}}));return true}
/* Kalıcı kayıt (Durable Object): ödenen ve bildirilen siparişler önbellek silinse de unutulmaz.
   İlk yazan {ilk:true} alır; sonrakiler ilk yazılan değeri görür. Aynı anda gelen istekler sırayla işlenir. */
export class Kayit{
 constructor(ctx){this.s=ctx.storage}
 async fetch(req){const {is,v}=await req.json();
  if(is==='bak')return Response.json({v:await this.s.get('v')??null});
  if(is==='say'){const n=(await this.s.get('n')||0)+1;await this.s.put('n',n);return Response.json({n})}
  const e=await this.s.get('v');if(e!=null)return Response.json({ilk:false,v:e});
  await this.s.put('v',String(v));return Response.json({ilk:true,v:String(v)})}}
const kayit=(env,k,is,v)=>env.KAYIT.get(env.KAYIT.idFromName(k)).fetch('https://k/',{method:'POST',body:JSON.stringify({is,v})}).then(r=>r.json());
async function bildir(req,env){
 if(!env.TG_TOKEN)return new Response('kapali',{status:503});
 const ham=await req.text();if(ham.length>30000)return new Response('buyuk',{status:413});
 let b;try{b=JSON.parse(ham)}catch(e){return new Response('bozuk',{status:400})}
 const no=kis(b&&b.no,20),n=kis(b&&b.n,80);
 if(!/^PK-?\d{3,8}$/i.test(no))return new Response('no',{status:400});
 /* sipariş gerçekten kayıtlı mı */
 const r=await fetch(API+'/api/track?no='+encodeURIComponent(no)+'&n='+encodeURIComponent(n));
 /* Ad boş bırakılan siparişler sistemde ada göre bulunamaz; yine de bildirilir ama "kontrol edin" uyarısıyla */
 if(!r.ok&&n)return new Response('yok',{status:404});
 const dog=r.ok,s=dog?await r.json():{};
 if(!dog&&!await birKez('adsiz-'+(req.headers.get('CF-Connecting-IP')||'x'),30))return new Response('yavas',{status:429});
 /* Doğrulanamayan (adsız) bildirimler ayrı tutulur: gerçek siparişin bildirimini engelleyemez, günde en çok 30 tane gelir */
 if(!dog&&(await kayit(env,'adsiz-gun-'+new Date().toISOString().slice(0,10),'say')).n>30)return new Response('sinir',{status:429});
 if(!(await kayit(env,(dog?'siparis-':'adsiz-')+no.toUpperCase(),'yaz',Date.now())).ilk)return new Response('tekrar');
 if(!dog){
  const t='🛒 '+no+' numaralı, adsız sipariş bildirimi\n\n⚠️ Ad yazılmadığı için doğrulanamadı. Yönetim → 📦 Siparişler\'de bu numara yoksa dikkate almayın.';
  const R=await Promise.all(String(SOHBET(env)).split(',').map(x=>x.trim()).filter(Boolean).map(c=>tg(env,'sendMessage',{chat_id:c,text:t}).catch(()=>({ok:false}))));
  return new Response(R.some(x=>x.ok)?'tamam':'gitmedi',{status:R.some(x=>x.ok)?200:502})}
 const L=(Array.isArray(b.lines)?b.lines:[]).slice(0,40).map(x=>'• '+kis(x&&x.c,30)+': '+(+(x&&x.k)||0)+' paket ('+(+(x&&x.q)||0)+' adet)'+(x&&x.col?' '+kis(x.col,20):''));
 const tel=kis(b.ph,30).replace(/[^\d+]/g,'');
 const t='🛒 YENİ SİPARİŞ '+no+'\n\n👤 '+n+(b.c?'\n🌍 '+kis(b.c,60):'')+(tel?'\n📞 '+tel:'')+'\n\n'+L.join('\n')+'\n\n💵 Toplam: '+(Math.round((+s.total||0)*100)/100)+' $'+'\n\nMüşterinin WhatsApp mesajı gelmediyse siz yazın. Durum: yönetim → 📦 Siparişler';
 const R=await Promise.all(String(SOHBET(env)).split(',').map(x=>x.trim()).filter(Boolean).map(c=>tg(env,'sendMessage',{chat_id:c,text:t.slice(0,4000)}).catch(()=>({ok:false}))));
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
/* ===== iyzico ile kartla ödeme =====
   Cloudflare'de iki gizli ayar gerekir: IYZICO_API_KEY ve IYZICO_SECRET_KEY. Kart bilgisi bu siteye hiç gelmez,
   müşteri iyzico'nun kendi ödeme sayfasında öder. Ödenen tutar her zaman sunucudaki sipariş kaydından alınır. */
const IYZ=env=>env.IYZICO_BASE||'https://api.iyzipay.com';
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
async function iyzi(env,yol,veri){
 const govde=JSON.stringify(veri),rnd=Date.now()+''+crypto.getRandomValues(new Uint32Array(1))[0];
 const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.IYZICO_SECRET_KEY),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const imza=hex(await crypto.subtle.sign('HMAC',k,new TextEncoder().encode(rnd+yol+govde)));
 const yetki=btoa(unescape(encodeURIComponent('apiKey:'+env.IYZICO_API_KEY+'&randomKey:'+rnd+'&signature:'+imza)));
 const r=await fetch(IYZ(env)+yol,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json','Authorization':'IYZWSv2 '+yetki,'x-iyzi-rnd':rnd},body:govde});
 return r.json()}
const js=(o,k)=>new Response(JSON.stringify(o),{status:k||200,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
const DIL=['tr','en','fr','ar','ru'];
async function odemeBaslat(req,env,u){
 if(!env.IYZICO_API_KEY||!env.IYZICO_SECRET_KEY)return js({err:'kapali'},503);
 let b;try{b=await req.json()}catch(e){return js({err:'bozuk'},400)}
 const no=kis(b.no,20).toUpperCase(),n=kis(b.n,60),em=kis(b.em,90),c=kis(b.c,50)||'Turkey',ph=kis(b.ph,24).replace(/[^\d+]/g,''),l=DIL.includes(b.l)?b.l:'en';
 if(!/^PK-?\d{3,8}$/.test(no))return js({err:'no'},400);
 if(!/^[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}$/i.test(em))return js({err:'email'},400);
 if(!await birKez('odeme-dene-'+(req.headers.get('CF-Connecting-IP')||'x'),5))return js({err:'yavas'},429);
 const r=await fetch(API+'/api/track?no='+encodeURIComponent(no)+'&n='+encodeURIComponent(n));
 if(!r.ok)return js({err:'siparis'},404);
 const s=await r.json(),t=Math.round((+s.total||0)*100)/100;
 /* kart:false = sunucu tutarı ürün fiyatlarından doğrulayamadı; kartla ödeme açılmaz */
 if(s.kart===false)return js({err:'tutar'},409);
 /* iyzico hesabında dolar POS'u açık değil: dolar tutarı sitenin güncel kuruyla TL'ye çevrilip TL olarak çekilir */
 const kr=await fetch(API+'/api/rates').then(x=>x.json()).catch(()=>({})),kur=+kr.usdtry;
 if(!(kur>10&&kur<500))return js({err:'kur'},503);
 const fy=(Math.round(t*kur*100)/100).toFixed(2);
 if(!(t>0))return js({err:'tutar'},400);
 if((await kayit(env,'odendi-'+no,'bak')).v!=null)return js({err:'odendi'},409);
 /* Ad boş bırakıldıysa iyzico'ya genel bir ad gider; sipariş yine sunucudaki kayıtla doğrulanır */
 const an=n.length>=2?n:'Papagan Musteri',ad=an.split(/\s+/),soy=ad.length>1?ad.pop():an,adr={contactName:an,city:c,country:c,address:c};
 const j=await iyzi(env,'/payment/iyzipos/checkoutform/initialize/auth/ecom',{locale:l==='tr'?'tr':'en',conversationId:no,price:fy,paidPrice:fy,currency:'TRY',basketId:no,paymentGroup:'PRODUCT',
  callbackUrl:u.origin+'/odeme/sonuc?no='+encodeURIComponent(no)+'&l='+l,
  buyer:{id:no,name:ad.join(' ')||an,surname:soy,...(ph.length>7?{gsmNumber:ph[0]==='+'?ph:'+'+ph}:{}),email:em,identityNumber:'11111111111',registrationAddress:c,ip:req.headers.get('CF-Connecting-IP')||'85.34.78.112',city:c,country:c},
  shippingAddress:adr,billingAddress:adr,
  basketItems:[{id:no,name:'Toptan çocuk giyim siparişi '+no,category1:'Çocuk giyim',itemType:'PHYSICAL',price:fy}]});
 if(j.status!=='success'||!j.paymentPageUrl)return js({err:'iyzico',m:kis(j.errorMessage,200),k:kis(j.errorCode,20)},502);
 return js({url:j.paymentPageUrl})}
const SY={
 ok:{tr:'Ödemeniz alındı ✓',en:'Payment received ✓',fr:'Paiement reçu ✓',ar:'تم استلام الدفع ✓',ru:'Оплата получена ✓'},
 no:{tr:'Ödeme tamamlanamadı',en:'Payment was not completed',fr:'Le paiement n’a pas abouti',ar:'لم يكتمل الدفع',ru:'Оплата не завершена'},
 okt:{tr:'Sipariş numaranız',en:'Your order number',fr:'Votre numéro de commande',ar:'رقم طلبك',ru:'Номер заказа'},
 not:{tr:'Kartınızdan para çekilmedi. Tekrar deneyebilir veya WhatsApp’tan yazabilirsiniz.',en:'Your card was not charged. You can try again or write to us on WhatsApp.',fr:'Votre carte n’a pas été débitée. Réessayez ou écrivez-nous sur WhatsApp.',ar:'لم يتم خصم أي مبلغ من بطاقتك. يمكنك المحاولة مرة أخرى أو مراسلتنا عبر واتساب.',ru:'Деньги не списаны. Попробуйте снова или напишите нам в WhatsApp.'},
 wa:{tr:'WhatsApp’tan bize yazın',en:'Message us on WhatsApp',fr:'Écrivez-nous sur WhatsApp',ar:'راسلنا عبر واتساب',ru:'Написать в WhatsApp'},
 don:{tr:'Siteye dön',en:'Back to the store',fr:'Retour à la boutique',ar:'العودة إلى المتجر',ru:'Вернуться в магазин'}};
const he=x=>String(x).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
function sonucSayfa(l,ok,no,tut){const y=k=>SY[k][l]||SY[k].en,wa='https://wa.me/905324851605?text='+encodeURIComponent((ok?'Merhaba, '+no+' numaralı siparişimi kartla ödedim.':'Merhaba, '+no+' numaralı siparişi kartla ödeyemedim.'));
 return new Response('<!doctype html><html lang="'+l+'"'+(l==='ar'?' dir="rtl"':'')+'><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Papağan Kids Wear</title><style>body{margin:0;font:16px system-ui,sans-serif;background:#fbf7f2;color:#2a2420;display:grid;place-items:center;min-height:100vh}main{max-width:420px;margin:20px;padding:26px 22px;background:#fff;border-radius:18px;box-shadow:0 4px 20px rgba(0,0,0,.08);text-align:center}h1{font-size:1.4rem;margin:0 0 12px}.n{font-size:1.25rem;font-weight:800;margin:4px 0 14px}a{display:block;margin-top:10px;padding:13px;border-radius:12px;text-decoration:none;font-weight:700}.w{background:#25d366;color:#fff}.d{background:#c2410c;color:#fff}</style></head><body><main><div style="font-size:3rem">'+(ok?'✅':'⚠️')+'</div><h1>'+he(y(ok?'ok':'no'))+'</h1>'+(ok?'<div>'+he(y('okt'))+'</div><div class="n" dir="ltr">'+he(no)+(tut?' · '+he(tut):'')+'</div>':'<p>'+he(y('not'))+'</p>')+'<a class="w" href="'+he(wa)+'">'+he(y('wa'))+'</a><a class="d" href="/">'+he(y('don'))+'</a></main></body></html>',{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})}
async function odemeSonuc(req,env,u){
 const no=kis(u.searchParams.get('no'),20).toUpperCase(),l=DIL.includes(u.searchParams.get('l'))?u.searchParams.get('l'):'en';
 let tok='';try{if(req.method==='POST')tok=kis((await req.formData()).get('token'),200)}catch(e){}
 if(!tok||!/^PK-?\d{3,8}$/.test(no)||!env.IYZICO_API_KEY)return sonucSayfa(l,false,no);
 const j=await iyzi(env,'/payment/iyzipos/checkoutform/auth/ecom/detail',{locale:'tr',conversationId:no,token:tok}).catch(()=>({}));
 const ok=j.status==='success'&&j.paymentStatus==='SUCCESS'&&String(j.basketId).toUpperCase()===no;
 const tut=ok?(+j.paidPrice).toLocaleString('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:2})+' '+(j.currency==='TRY'?'TL':j.currency==='USD'?'$':j.currency||''):'';
 let haber=false,iki=false;
 if(ok){const pid=kis(j.paymentId,40)||tok,k=await kayit(env,'odendi-'+no,'yaz',pid);
  haber=k.ilk;
  /* iki ödeme sayfası aynı anda açılıp ikisi de ödendiyse haber ver */
  if(!k.ilk&&k.v!==pid)haber=iki=(await kayit(env,'odendi2-'+pid,'yaz',no)).ilk}
 if(haber&&env.TG_TOKEN){
  const t=(iki?'⚠️ İKİNCİ KEZ ÖDENDİ, iyzico panelinden iade edin: ':'💳 KARTLA ÖDENDİ: ')+no+'\n\n💵 '+tut+((+j.installment||1)>1?' ('+j.installment+' taksit)':'')+'\n\niyzico işlem no: '+kis(j.paymentId,30)+'\nTutarı siparişle karşılaştırıp kargolayın.';
  await Promise.all(String(SOHBET(env)).split(',').map(x=>x.trim()).filter(Boolean).map(c=>tg(env,'sendMessage',{chat_id:c,text:t}).catch(()=>0)))}
 return sonucSayfa(l,ok,no,tut)}
/* Her yanıta güvenlik başlıkları: başka sitede gizlice gömülemez, hep https, tarayıcı türü tahmin etmez */
const GUV={'X-Frame-Options':'SAMEORIGIN','Content-Security-Policy':"frame-ancestors 'self'; object-src 'none'; base-uri 'self'; upgrade-insecure-requests",'Cross-Origin-Opener-Policy':'same-origin-allow-popups','X-Permitted-Cross-Domain-Policies':'none','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','Strict-Transport-Security':'max-age=31536000','Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=()'};
/* ===== Küçük fotoğraf: /t/<genişlik>/<foto> =====
   Sayfadaki kartlar asıl fotoğrafın (500 KB - 2 MB) küçültülmüş WebP kopyasını gösterir; asıl fotoğraf değişmez,
   büyütme, indirme ve WhatsApp paylaşımı yine asıl dosyayı kullanır. Küçültme Cloudflare Images (IMAGES) ile yapılır;
   ücretsiz planda ayda 5.000 farklı küçültme vardır, aşılırsa ya da bir hata olursa asıl fotoğraf gönderilir. */
const GEN=[160,640,1280];
async function kucuk(u,env){
 const m=/^\/t\/(\d{2,4})\/([\w.-]{1,120})$/.exec(u.pathname);
 if(!m||!GEN.includes(+m[1]))return new Response('bad',{status:400});
 const w=+m[1],id=m[2],c=caches.default,key=new Request('https://www.papagankids.com/t/'+w+'/'+id);
 const hit=await c.match(key);if(hit)return hit;
 const asil=()=>fetch(API+'/img/'+id,{cf:{cacheTtl:86400,cacheEverything:true}});
 let r=await asil();if(!r.ok)return new Response('yok',{status:r.status});
 let out=null;
 if(env.IMAGES){try{out=(await env.IMAGES.input(r.body).transform({width:w,fit:'scale-down'}).output({format:'image/webp',quality:80})).response()}catch(e){out=null}}
 if(out&&out.ok){
  const h=new Headers({'Content-Type':'image/webp','Cache-Control':'public, max-age=604800','Access-Control-Allow-Origin':'*'});
  const res=new Response(out.body,{headers:h});await c.put(key,res.clone());return res}
 if(out||env.IMAGES)r=await asil();
 return new Response(r.body,{status:r.status,headers:{'Content-Type':r.headers.get('Content-Type')||'image/jpeg','Cache-Control':'public, max-age=3600','Access-Control-Allow-Origin':'*'}})}
export default{async fetch(req,env){
 const r=await yanit(req,env),h=new Headers(r.headers);
 for(const k in GUV)if(!h.has(k))h.set(k,GUV[k]);
 if(/^\/yonetim(\.html)?\/?$/i.test(new URL(req.url).pathname)){h.set('X-Robots-Tag','noindex, nofollow');h.set('Cache-Control','no-store')}
 return new Response(r.body,{status:r.status,statusText:r.statusText,headers:h})}};
/* Hız sınırı: aynı internet adresinden dakikada en çok 20 ödeme/sipariş/kurulum isteği (bot ve kötüye kullanıma karşı).
   Cloudflare'in ücretsiz Rate Limiting özelliği (HIZ); yoksa ya da hata verirse istek normal işlenir. */
const SINIRLI=/^\/(odeme|bildir|bildirim-kur)$/;
async function hizAsildi(req,env,u){
 if(!env.HIZ||!SINIRLI.test(u.pathname))return false;
 try{const {success}=await env.HIZ.limit({key:(req.headers.get('CF-Connecting-IP')||'x')+':'+u.pathname});return !success}catch(e){return false}}
async function yanit(req,env){
 const u=new URL(req.url);
 if(await hizAsildi(req,env,u))return new Response('Çok fazla istek. Bir dakika sonra tekrar deneyin.',{status:429,headers:{'Content-Type':'text/plain; charset=utf-8','Retry-After':'60'}});
 /* Gizli/iç dosyalar asla verilmez */
 if(/(^|\/)(\.git|\.env|\.wrangler|node_modules|ai-worker)(\/|$)|\.(md|toml|jsonc|bak|log)$/i.test(u.pathname))return new Response('Bulunamadı',{status:404});
 if(u.pathname==='/odeme/acik')return js({acik:!!(env.IYZICO_API_KEY&&env.IYZICO_SECRET_KEY)});
 if(u.pathname==='/odeme'&&req.method==='POST')return odemeBaslat(req,env,u).catch(()=>js({err:'hata'},500));
 if(u.pathname==='/odeme/sonuc')return odemeSonuc(req,env,u).catch(()=>sonucSayfa('en',false,''));
 if(u.pathname==='/bildir'&&req.method==='POST')return bildir(req,env).catch(()=>new Response('hata',{status:500}));
 if(u.pathname==='/bildirim-kur')return kur(env).catch(()=>new Response('hata',{status:500}));
 if(u.pathname.startsWith('/t/'))return kucuk(u,env).catch(()=>new Response('hata',{status:502}));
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
 return r}
