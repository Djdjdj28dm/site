# Telegram bildirimlerini siteye bağlama

Siteden Telegram'a bildirim göndermek için küçük bir aracı sunucu gerekiyor.
Sebep: bot token'ı HTML/JS içine yazılırsa herkes görebilir ve botu ele geçirir.
Token sunucuda durur, site sadece sunucuya "şu bildirimi gönder" der.

Hazır dosya: `telegram-worker.js` (Cloudflare Worker — ücretsiz plan yeterli)

---

## 1. Telegram botu oluştur

1. Telegram'da **@BotFather**'a yaz
2. `/newbot` → bota bir isim ver (örn. `OyunPortal Bildirim`)
3. Kullanıcı adı ver (sonu `bot` ile bitmeli, örn. `oyunportal_bildirim_bot`)
4. BotFather sana bir **token** verir: `123456789:AAH...` — bunu kimseyle paylaşma

## 2. Kendi chat id'ni öğren

1. Oluşturduğun bota git ve **/start** yaz (önce botla konuşman gerek)
2. Tarayıcıda aç: `https://api.telegram.org/bot<TOKEN>/getUpdates`
3. Çıkan JSON'da şunu ara: `"chat":{"id":123456789,...}`
4. O **id** senin chat id'n

> Grup/kanala göndermek istersen: botu gruba ekle, gruba bir mesaj at,
> `getUpdates`'te grubun id'si `-100...` ile başlar.

## 3. Cloudflare Worker'ı kur

1. https://dash.cloudflare.com/sign-up → ücretsiz hesap aç
2. Sol menü: **Workers & Pages** → **Create** → **Worker**
3. Bir isim ver (örn. `oyunportal-tg`) → **Deploy**
4. **Edit code** → `telegram-worker.js` dosyasının içeriğini tamamen yapıştır → **Deploy**
5. **Settings** → **Variables and Secrets** → üç değişken ekle:

| Değişken | Değer | Tür |
|---|---|---|
| `TELEGRAM_TOKEN` | BotFather'ın verdiği token | **Secret** (şifrele) |
| `CHAT_ID` | 2. adımda bulduğun id | Text |
| `ALLOWED_ORIGIN` | `https://djdjdj28dm.github.io` | Text |
| `DECISIONS` | KV binding (3b adımı) | **KV Namespace** |

6. Worker'ın adresi şöyle olur: `https://oyunportal-tg.<hesap-adın>.workers.dev`

## 3b. Yatırım onayı için KV + webhook

Yatırım taleplerini Telegram'dan **onaylamak** için iki ek adım var:

### a) KV namespace oluştur
1. Cloudflare → **Workers & Pages** → **KV** → **Create namespace**
2. İsim: `oyunportal-decisions`
3. Worker → **Settings** → **Bindings** → **Add** → **KV namespace**
   - Variable name: `DECISIONS`
   - KV namespace: `oyunportal-decisions`

### b) Telegram webhook'unu bağla
Tarayıcıda şu adresi aç (token ve worker adresini kendininkiyle değiştir):

```
https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://<worker-adresin>/webhook
```

`{"ok":true,"result":true,"description":"Webhook was set"}` dönerse tamam.

### c) Komutlar
Telegram'da botuna yaz:

| Komut | İşlev |
|---|---|
| `/onayla 123-456` | Talebi onayla, tutar bakiyeye eklenir |
| `/reddet 123-456` | Talebi reddet |

Kurallar:
- Sadece **senin chat id'nden** gelen komutlar çalışır (başkası kullanamaz)
- Her kod **tek kullanımlık** — onaylanan kod bir daha çalışmaz
- Kod **15 dakika** geçerli, sonra düşer
- Site her 20 saniyede sunucuya "onaylandı mı?" diye sorar

---

## 4. Siteye bağla

1. https://djdjdj28dm.github.io/site/giris.html sayfasını aç
2. Sol taraftaki **Telegram bildirimleri** kartında anahtarı aç
3. **Gönderim adresi** alanına Worker adresini yaz
4. **Telegram sohbet kimliği** alanına chat id'ni yaz (boş bırakırsan sunucudaki `CHAT_ID` kullanılır)
5. **KAYDET** → **TEST BİLDİRİMİ**

Test bildirimi Telegram'ına düşerse kurulum tamam.

---

## Neler bildirilir

| Olay | Bildirim |
|---|---|
| Kayıt formu gönderildi | 🆕 Yeni üyelik talebi (ad, e-posta, telefon, doğrulama kanalı) |
| Doğrulama tamamlandı | ✅ Doğrulama tamamlandı |
| Giriş yapıldı | 🔑 Giriş yapıldı |
| Kupon oluşturuldu | 🎯 Kupon oluşturuldu (seçim sayısı, toplam oran) |

---

## Güvenlik notları

- Token **asla** siteye, GitHub'a veya sohbete yazılmaz — sadece Cloudflare'in Secret alanına
- Worker yalnızca `ALLOWED_ORIGIN`'deki siteden gelen istekleri kabul eder
- Aynı IP'den dakikada en fazla 10 istek (spam koruması)
- Bildirim metinleri Telegram Markdown olarak kaçırılır (escape), bozuk mesaj gitmez

## Sorun giderme

| Belirti | Sebep |
|---|---|
| `Sunucu ayarları eksik` | `TELEGRAM_TOKEN` veya `CHAT_ID` eklenmemiş |
| `Telegram gönderemedi: chat not found` | Chat id yanlış, ya da bota hiç `/start` yazılmamış |
| `Telegram gönderemedi: Unauthorized` | Token yanlış veya iptal edilmiş |
| `Kaynak izinli değil` | `ALLOWED_ORIGIN` yanlış yazılmış |
| `Çok fazla istek` | Dakikada 10 sınırı aşıldı, bir dakika bekle |
| `KV tanımlı değil` | `DECISIONS` binding'i eklenmemiş |
| Telegram'da komut cevapsız | Webhook kurulmamış (`setWebhook`) |

---

## Alternatif: Cloudflare istemiyorsan

Aynı dosya **Vercel**, **Netlify Functions** veya kendi sunucunda da çalışır.
Tek fark: `export default { fetch }` yerine platformun istediği handler biçimi
(örn. Vercel'de `export default async function handler(req, res)`).
İstersen o sürümü de yazabilirim.
