# Papağan Asistan — yapay zekâ sunucusu

Sitedeki **✨ Asistan** sohbetini Claude yapay zekâsına bağlayan küçük bir Cloudflare Worker.

- Katalog her 5 dakikada bir mevcut ürün sunucusundan (`/api/products`) okunur. Asistan yalnızca bu katalogdaki modelleri önerir; fiyat, kargo ücreti ya da stok uydurmaz.
- 5 dilde cevap verir. Sepete ekleme, sepet özeti, sipariş takibi ve "haber ver" gibi işleri sitedeki mevcut düğmeler üzerinden yapar. Müşteri fotoğraf yüklerse fotoğrafa bakarak benzer modelleri bulur.
- Sunucu kapalıysa, anahtar girilmemişse ya da hata verirse site otomatik olarak eski (kural tabanlı) asistana döner. Yani sunucuyu kurmadan önce de site sorunsuz çalışır.

## Kurulum (bir kez)

### 1. Anthropic API anahtarı alın
1. https://platform.claude.com adresinde hesap açın (Claude.ai hesabından ayrıdır) ve ödeme yöntemi ekleyin.
2. **API Keys** bölümünden yeni bir anahtar oluşturun. Anahtarı kimseyle paylaşmayın ve siteye yazmayın.
3. Önerilir: **Limits** bölümünden aylık harcama sınırı koyun (örneğin 20 $).

### 2. Worker'ı Cloudflare'e yükleyin
Bilgisayarınızda Node.js kurulu olmalı. Bu klasörde:

```bash
npm install
npx wrangler login                          # tarayıcıda Cloudflare hesabınıza girin
npx wrangler deploy                         # sunucuyu yükler
npx wrangler secret put ANTHROPIC_API_KEY   # sorunca API anahtarınızı yapıştırın
```

Bilgisayar kullanmak istemezseniz: Cloudflare panelinde **Workers & Pages → Create → Import a repository** ile bu GitHub deposunu seçin ve **Root directory** olarak `ai-worker` yazın. Ardından Worker'ın **Settings → Variables and Secrets** bölümüne `ANTHROPIC_API_KEY` adıyla gizli değer (Secret) olarak anahtarınızı ekleyin.

### 3. Adresi kontrol edin
Yükleme sonunda Worker'ın adresi yazılır. Hesabınızda bu adres
`https://papagan-ai.papagankids-store.workers.dev` olmalıdır. Tarayıcıda açınca `{"ok":true,...}` görünürse sunucu çalışıyor demektir.

Adres farklıysa `index.html` ve `yonetim.html` içindeki şu satırı yeni adresle değiştirin:

```js
var AI_URL='https://papagan-ai.papagankids-store.workers.dev/chat'
```

Siteyi kendi alan adınızdan da açıyorsanız (örneğin `https://www.papagankids.com`), o adresi `wrangler.toml` içindeki `ALLOWED_ORIGINS` satırına virgülle ekleyip `npx wrangler deploy` komutunu tekrar çalıştırın. Listede olmayan sitelerden gelen istekler reddedilir.

## Ayarlar (`wrangler.toml`)

| Ayar | Ne işe yarar |
|---|---|
| `PRODUCTS_URL` | Katalog bu adresten okunur |
| `ALLOWED_ORIGINS` | Sohbeti kullanabilecek site adresleri |
| `MODEL` | Kullanılan Claude modeli (`claude-opus-5-5`) |
| `RATE_PER_10MIN` | Bir ziyaretçinin 10 dakikada gönderebileceği en fazla mesaj (varsayılan 30) |

## Maliyet
Ücret, Anthropic'e mesaj başına ödenir: Claude Opus 5.5 için milyon girdi token'ı başına 4 $, milyon çıktı token'ı başına 20 $. Katalog önbelleğe alındığı için tekrar eden kısmı çok daha ucuza okunur. Mesaj başına maliyet kataloğun büyüklüğüne ve cevabın uzunluğuna göre değişir. Gerçek harcamayı Anthropic Console'daki **Usage** sayfasından izleyin ve bir harcama sınırı koyun.

Kötüye kullanıma karşı Worker, izin verilmeyen sitelerden gelen istekleri reddeder ve ziyaretçi başına mesaj sınırı uygular. Bu sınır her sunucu örneğinde ayrı sayıldığı için yaklaşıktır. Daha sıkı koruma için Cloudflare panelinden **Security → WAF → Rate limiting rules** ile `/chat` adresine kural ekleyebilirsiniz.

## Test

```bash
npm test   # ağa çıkmadan, sahte yanıtlarla sunucuyu dener
```
