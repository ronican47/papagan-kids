# Papağan Asistan — ücretsiz yapay zekâ sunucusu

Sitedeki **Asistan** robotunun serbest sorulara yapay zekâyla cevap vermesini sağlayan küçük bir Cloudflare Worker. Ücretli bir yapay zekâ servisi kullanmaz: **Cloudflare Workers AI**'ın günlük ücretsiz kotasıyla çalışır, API anahtarı gerekmez.

- Katalog her 5 dakikada bir mevcut ürün sunucusundan (`/api/products`) okunur. Asistan yalnızca bu katalogdaki modelleri önerir; cevapta geçen model kodları sitede kart olarak gösterilir.
- Sepete ekleme, sepet özeti, sipariş takibi, beden önerisi, kombin, benzer model ve fotoğrafla arama tarayıcıda yapılır, kota harcamaz. Yapay zekâya yalnızca bunların dışındaki serbest sorular gider.
- Sunucu kurulmamışsa, kota dolmuşsa ya da hata verirse site kendi kural tabanlı asistanına döner. Yani sunucuyu kurmadan önce de site sorunsuz çalışır.

## Ücret

- Workers AI'da günde **10.000 nöron ücretsizdir** (sayaç her gün 00:00 UTC'de, yani Türkiye saatiyle 03:00'te sıfırlanır).
- Hesabınız **Workers Free** (ücretsiz) plandaysa kota dolunca ücret alınmaz; istekler hata verir ve asistan o gün kural tabanlı çalışır.
- Hesabınız **Workers Paid** (aylık ücretli) plandaysa kotanın üstü 1.000 nöron başına 0,011 $ olarak ücretlendirilir. Bu durumda bana haber verin, günlük kullanım sınırı ekleyelim.
- Kullanılan model `@cf/google/gemma-4-26b-a4b-it` (çok dilli). Bir mesajın harcadığı nöron, kataloğun büyüklüğüne bağlıdır. Günlük tüketimi Cloudflare panelinde **AI → Workers AI** sayfasından görebilirsiniz.

## Kurulum (bir kez)

Bilgisayarınızda Node.js kurulu olmalı. Bu klasörde:

```bash
npm install
npx wrangler login     # tarayıcıda Cloudflare hesabınıza girin
npx wrangler deploy    # sunucuyu yükler
```

Bilgisayar kullanmak istemezseniz: Cloudflare panelinde **Workers & Pages → Create → Import a repository** ile bu GitHub deposunu seçin ve **Root directory** olarak `ai-worker` yazın. Workers AI bağlantısı `wrangler.toml` içinde tanımlı, ayrıca bir şey eklemeniz gerekmez.

Yükleme sonunda Worker'ın adresi yazılır; hesabınızda bu adres `https://papagan-ai.papagankids-store.workers.dev` olmalıdır. Tarayıcıda açınca `{"ok":true,...}` görünürse sunucu çalışıyor demektir. Adres farklıysa `index.html` ve `yonetim.html` içindeki şu satırı yeni adresle değiştirin:

```js
var AI_URL='https://papagan-ai.papagankids-store.workers.dev/chat'
```

Siteyi kendi alan adınızdan da açıyorsanız, o adresi `wrangler.toml` içindeki `ALLOWED_ORIGINS` satırına virgülle ekleyip `npx wrangler deploy` komutunu tekrar çalıştırın. Listede olmayan sitelerden gelen istekler reddedilir.

## Ayarlar (`wrangler.toml`)

| Ayar | Ne işe yarar |
|---|---|
| `PRODUCTS_URL` | Katalog bu adresten okunur |
| `ALLOWED_ORIGINS` | Sohbeti kullanabilecek site adresleri |
| `MODEL` | Workers AI modeli |
| `RATE_PER_10MIN` | Bir ziyaretçinin 10 dakikada gönderebileceği en fazla mesaj (varsayılan 20; her sunucu örneğinde ayrı sayıldığı için yaklaşıktır) |

## Test

```bash
npm test   # ağa çıkmadan, sahte yanıtlarla sunucuyu dener
```
