# Papağan Kids – Yapılacaklar ve notlar (20 Aralık 2026)

## Site (papagankids.com)
- Yayındaki site = `main` dalı. `main`'e kaydedilen her değişiklik Cloudflare'de kendiliğinden yayına çıkar.
- Bu dal (`claude/wonderful-fermat-0f9qfo`) 12 Aralık'taki eski sürümün üstüne kurulu. **Olduğu gibi yayına alınmaz**, yoksa iyzico, maskot, sesler, afiş ve kurumsal sayfalar silinir. Burada yalnızca arşiv olarak duruyor.
- Karar bekleyen: güncel `main`'in üstüne hangisi eklensin?
  - (a) Yapay zekâ sohbet asistanı. Ayrı robot olmayacak, papağan maskotuna dokununca açılacak. Ücretsiz Cloudflare Workers AI sunucusunun (`ai-worker/`) kurulması gerekiyor, bunun için Cloudflare API anahtarı lazım.
  - (b) Fiyatların yanında yaklaşık yerel para karşılığı. Kur kutuları gizli kalacak.
  - (c) Hiçbiri. Son cevap "Ç" oldu (c olarak anlaşıldı), ama sonra "güncel siteye nasıl ekleriz" diye soruldu. Yarın netleştirilecek.
- İş akışı: güncel `main`'i temel al → özelliği ekle → 5 dilde, telefon ve bilgisayarda test et → önizleme gönder → onay gelirse `main`'e kaydet.
- iyzico güvenlik anahtarı yenilendi. Cloudflare'deki `IYZICO_SECRET_KEY` değerinin yeni anahtarla aynı olduğu bir deneme ödemesiyle kontrol edilmeli.
- DÜZELTME (26.12.2026): Kullanıcının App Store'da (Apple) uygulaması VAR. Bunu unutma. App Store: "papagan kids wear", https://apps.apple.com/app/id6813002448, geliştirici MEHMET HUSEYIN CEBE, Alışveriş kategorisi, 6 MB, iOS 17.6+, Copyright Papagankids.com. Kullanıcıya göre uygulama web sayfasına bağlı, yani siteyi içinde açıyor. Bu yüzden siteye yapılan her değişiklik (tatil modu dahil) uygulamaya da yansır. App Store Connect e-postaları ustunkereste Gmail'inde yok; başka hesapta olabilir.
- Ayrıca site "Ana Ekrana Ekle" ile de kurulabiliyor (sw.js önbellek tutmaz, her açılışta canlı siteyi yükler).

## Facebook sayfası (KİDS WEAR, 4 takipçi)
Yapılanlar:
- Facebook'un kendiliğinden oluşturduğu "YES boutique" paylaşımı silindi.
- 4 dilde tanıtım paylaşımı yayınlandı (20.12).
- 21.12 saat 09:00 (TR): uygulamayı telefona ekleme paylaşımı planlandı.
- 21–27.12 her akşam saat 19:00 (TR) ürün paylaşımı planlandı: B 0143, K 027, B 0142, K012, 415, B 0117, T 384. Model biterse ya da fiyatı değişirse ilgili paylaşım iptal edilmeli.
- 28.12–4.1 arası kalan 8 model de planlandı (B 0120, 412, B0119, T 433, 2029, T400, B0118, B0113). 1.1 saat 10:00 (TR) yeni yıl kutlaması.
- Kapak fotoğrafı hazırlandı (1640×624) ve kullanıcıya gönderildi.
- Kullanıcı Facebook işlerini arka planda yapmamı, bildirmeme gerek olmadığını söyledi. Haftalık görev kuruldu: "Papağan Facebook haftalık plan" (trig_0136wGbyxRNCiEM5NnfP1AEy), her pazar 21:13 (TR). Ürün listesine göre planı günceller, 14 gün ileriyi doldurur, yorumları yanıtlar.

Kullanıcının yapacakları (Facebook'ta Sayfayı düzenle):
1. Kapak fotoğrafını yükle.
2. Ad: `Papağan Kids Wear – Toptan Çocuk Giyim`
3. Tanıtım: `Türkiye'den toptan çocuk giyim 👕 0-16 yaş · Seri satış · Dünyaya gönderim · papagankids.com`
4. Web sitesi: `https://www.papagankids.com`
5. Düğme: WhatsApp gönder, +90 532 485 16 05
6. Tanıtım paylaşımını sabitle.

Kısıtlar:
- Windsor.ai bağlantısı sayfa ayarlarını değiştiremez ve Messenger mesajlarını okuyamaz.
- Eski paylaşımların yazısı değiştirilemez.
- Deneme sürümü yalnızca son 30 günün verilerini okur.
- Bilgisayar bu oturuma bağlanırsa sayfa ayarları ekrandan yapılabilir.

## Ortam
- "Papağan Kids" ortamına `www.papagankids.com` ve ürün sunucusu (`weathered-sunset-dfc2…`) adresleri eklendi.

## Ticimax – alan adı transferi (23.12)
- 12.12: Ticimax'a (info@ticimax.com) e-postayla papagankids.com için EPP kodu ve transfer kilidinin kaldırılması istendi. E-postaya cevap gelmedi.
- İadeli taahhütlü mektup gönderildi. PTT alma haberi kartı geldi: gönderi no RR05314605227 (son rakamlar silik), Ticimax Bilişim Teknolojileri A.Ş., Ataşehir, teslim tarihi 18.12.2026. Kartın aslı saklanmalı.
- Yapılacak: Ticimax'a hatırlatma maili, Gmail'de taslak olarak. Mektubun teslim tarihi ve gönderi numarası belirtilecek, EPP kodu ve kilidin kaldırılması yeniden istenecek. Kullanıcı kontrol edip kendisi gönderecek.

## 26.12.2026 – Sayfa hızı (canlıda, main 94c9bb1)
- Kartlar /t/640 küçük WebP kopya gösterir (Cloudflare Images, ücretsiz 5.000/ay); model sayfası /t/1280, şerit /t/160. Asıl fotoğraflar değişmedi.
- Açılış: 111 foto / ~35 MB yerine ~20 foto / ~1,7 MB (canlı ölçüm, iPhone).
- Galerideki diğer fotoğraflar kaydırıldıkça yüklenir; büyütme asıl fotoğrafı açar.

## 26.12.2026 – Tatil modu (canlıda, main 51a7933)
- Yönetim > 🌴 Tatil modu: siteyi kapat / şimdi aç, isteğe bağlı açılış günü (İstanbul 00:00'da kendiliğinden açılır), müşteriye not.
- Ayar /api/cfg içinde tatil ve about.tatil olarak saklanır; panel kaydettikten sonra doğrular. API sunucusunun bu alanı sakladığı henüz gerçek hesapla denenmedi.
- Ana Ekrana Ekle uygulamasında da geçerli. App Store uygulaması siteyi içinde açtığı için orada da geçerli (kullanıcı teyit etti).
- Bekleyen (kullanıcı "şu an için kalsın" dedi): App Store uygulama logosu/ekran görüntüleri değişikliği. Yeni sürüm + Apple incelemesi gerekir; uygulamayı kimin yaptığı (firma/Ticimax?) henüz bilinmiyor. Hazırlanabilir: 1024x1024 PNG simge, tanıtım görselleri.

## 26.12.2026 – Ticimax / alan adı durumu (RDAP ile kontrol edildi)
- papagankids.com: kayıt firması Namecheap, kayıt 06.07.2026, bitiş 06.07.2028. Durum: client transfer prohibited (transfer kilidi). DNS zaten Cloudflare (elliot/kara.ns.cloudflare.com); site Ticimaxa bağlı değil. Son değişiklik 17.12.2026.
- Ticimaxtan 18.12 tebligatından sonra yanıt yok. Gmailde Ticimax faturası/yenileme e-postası bulunamadı. Paket büyük ihtimalle Temmuz 2026da başladı; yıllıksa yenileme ~Temmuz 2027 (sözleşmeden teyit edilmeli).
- Yarınki takip e-postasına eklenecek: otomatik yenileme yapılmaması, kayıtlı kartın silinmesi, fesih teyidinin yazılı verilmesi, EPP kodu + kilidin kaldırılması.
- Kullanıcıya önerildi: Ticimax panelinde kayıtlı kartı silmek / bankadan Ticimax düzenli ödeme talimatını kapattırmak.

## 27.12.2026 – Haftalık Facebook kontrolü
- API: 16 model. Yeni: K 042 (ilk kez paylaşılıyor). Listeden çıkan yok; planlı 9 paylaşım (28.12–4.1) geçerli, fiyat içermedikleri için değişiklik gerekmedi.
- Yeni planlanan (16:00 UTC, fiyat + site bağlantısıyla): 5.1 K 042, 6.1 B 0143, 7.1 K 027, 8.1 B 0142, 9.1 K012, 10.1 415. Plan 10.01.2027ye kadar dolu.
- Son 7 gün yorum: yok. Kullanıcının yapması gereken bir şey yok.

## 28.12.2026 Facebook planı düzeltildi
- 5–10 Ocak'taki 6 planlı paylaşımdan fiyat, beden ve site adresi çıkarıldı; her birinde tam 3 hashtag (kullanıcı kuralı 24 ve 28 Aralık).
- Haftalık Facebook görevi (trig_0136wGby...) bu kurallara göre güncellendi; artık fiyat/site eklemeyecek.

## Güvenlik (28.12.2026, canlıda: main c47c51e)
- Hız sınırı (HIZ, dakikada 20): /odeme, /bildir, /bildirim-kur. Gizli dosya engeli (.md, .toml, .jsonc, ai-worker, .git). Ek CSP (object-src none, base-uri self, upgrade-insecure-requests), COOP. Yönetim sayfası no-store.
- Yapılamayan: Cloudflare alan adı ayarları (bağlantının zone izni yok); yönetici girişine kilit (API worker kodu depoda yok).
- Kullanıcının yapacağı: iki adımlı doğrulama (Cloudflare, GitHub, Namecheap, Gmail, Facebook, Instagram), güçlü panel şifresi.

## Güvenlik listesi (eski not)
- Liste başka sohbette (Papağan katalog sitesi projesi) "Bilgisayarda güvenlik listesini uygula" görevi olarak duruyor; içeriği bu oturumdan okunamadı.
- Kullanıcı 28.12'de "Papağan sayfasının güvenliği için" dedi; bilgisayar başında adım adım yapılacak.
