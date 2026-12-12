# Sıfırdan Kurulum — Adım Adım

Worker adresin: `https://melos-telegram.ut380806.workers.dev`
Şu an: kod çalışıyor ✅ | KV yok ❌ | ADMIN_KEY yok ❌

---

## ADIM 1 — KV oluştur

1. Sol menü → **Storage & databases** → **Workers KV**
2. **Create instance** (veya **Create** / **Create a namespace**)
3. İsim: `oyunportal-talepler`
4. **Create**

> Hata verirse: 10 dk bekle, tekrar dene. Ya da 2. adımdaki yöntemle oluştur.

---

## ADIM 2 — KV'yi Worker'a bağla

1. **Workers & Pages** → **melos-telegram**
2. Üstteki sekmelerden **Settings**
3. Sayfada **Bindings** bölümünü bul → **Add a binding**
4. **KV namespace** seçeneğine **TIKLA** (üzerine gelmek değil, tıkla)
5. Form açılır:
   - **Variable name**: `TALEPLER`
   - **KV namespace**: `oyunportal-talepler` (dropdown'dan seç)
6. **Add Binding** (veya **Deploy** / **Save**)

**Kontrol:** Bindings bölümünde artık `KV namespace | TALEPLER | oyunportal-talepler` yazmalı.

---

## ADIM 3 — ADMIN_KEY ekle

Aynı **Settings** sayfasında, en üstte **Variables and secrets**:

1. **Add** butonu
2. **Type**: `Secret` seç
3. **Variable name**: `ADMIN_KEY`
4. **Value**: `melos-2026-gizli`  *(bunu not et, panele yazacaksın)*
5. **Save** / **Deploy**

---

## ADIM 4 — ALLOWED_ORIGIN ekle

1. Yine **Add**
2. **Type**: `Text`
3. **Variable name**: `ALLOWED_ORIGIN`
4. **Value**: `https://djdjdj28dm.github.io`
5. **Save** / **Deploy**

---

## ADIM 5 — Kodu yükle

1. **Workers & Pages** → **melos-telegram** → sağ üst **Edit code**
2. Kod kutusuna tıkla → **Ctrl+A** → **Delete**
3. Yeni sekmede aç: https://djdjdj28dm.github.io/site/api-worker.js
4. Orada **Ctrl+A** → **Ctrl+C**
5. Cloudflare'deki kutuya **Ctrl+V**
6. Sağ üst **Deploy** ⚠️

---

## ADIM 6 — Test

Tarayıcıda aç:
```
https://melos-telegram.ut380806.workers.dev/durum
```

**Başarılı:**
```json
{"ok":true,"hazir":true,"kontroller":{"kv":true,"adminKey":true,...}}
```

**Başarısız:** hangi değer `false` ise o adımı tekrar yap.
- `kv:false` → ADIM 2
- `adminKey:false` → ADIM 3

---

## ADIM 7 — Panele bağla

1. https://djdjdj28dm.github.io/site/admin.html
2. Şifre belirle → giriş
3. **⚙ AYARLAR**
4. **API adresi**: `https://melos-telegram.ut380806.workers.dev`
5. **Admin anahtarı**: `melos-2026-gizli`
6. **BAĞLANTIYI TEST ET** → yeşil olmalı
7. **KAYDET VE BAĞLAN**

Panelin üstünde **● CANLI** yazıyorsa tamamdır.
