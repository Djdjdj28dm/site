/**
 * Oyun Portal — Yatırım Talebi API'si (Cloudflare Worker + KV)
 * ============================================================
 * NE İŞE YARAR
 * Müşteri telefonundan formu doldurur → talep buraya yazılır →
 * sen paneli açtığında aynı listeyi görürsün → onaylarsın.
 * Müşteri hiçbir şey kurmaz, uygulama indirmez, ekstra bilgi girmez.
 *
 * NEDEN GEREKLİ
 * Site statik (GitHub Pages). Tarayıcının kendi hafızası her cihazda ayrı.
 * Ortak bir yer olmadan senin telefonun müşterinin talebini göremez.
 * Bu Worker o ortak yerdir. Ücretsiz plan yeterli, kart istemez.
 *
 * KURULUM (5 dakika)
 * 1) dash.cloudflare.com → ücretsiz kayıt
 * 2) Workers & Pages → Create → Worker → isim: oyunportal-api → Deploy
 * 3) Edit code → bu dosyanın tamamını yapıştır → Deploy
 * 4) KV → Create namespace → isim: oyunportal-talepler
 * 5) Worker → Settings → Bindings → Add → KV namespace
 *      Variable name: TALEPLER
 *      KV namespace : oyunportal-talepler
 * 6) Settings → Variables and Secrets → Add:
 *      ADMIN_KEY     = <kendi belirlediğin uzun şifre>   [Secret]
 *      ALLOWED_ORIGIN= https://djdjdj28dm.github.io
 * 7) Deploy. Worker adresin: https://oyunportal-api.<hesap>.workers.dev
 * 8) admin.html → Ayarlar → API adresi + Admin anahtarı gir
 *
 * UÇ NOKTALAR
 *   POST /talep              → müşteri talep gönderir (herkese açık)
 *   GET  /talep/:kod         → müşteri kendi talebinin durumunu görür
 *   GET  /talepler           → panel: tüm talepler        (X-Admin-Key)
 *   POST /karar              → panel: onayla / reddet     (X-Admin-Key)
 *   GET  /bakiye?uid=        → hesabın sunucudaki bakiyesi (herkese açık, sadece okuma)
 */

const TTL = 60 * 60 * 24 * 90; // 90 gün

function cors(env, origin) {
  // ALLOWED_ORIGIN boşsa herkese açık çalış (site çalışsın diye)
  const allowed = (env.ALLOWED_ORIGIN || "").trim();
  const herkes = !allowed || allowed === "*";
  const ok = herkes || (origin && origin.startsWith(allowed));
  return {
    "Access-Control-Allow-Origin": ok ? (origin || "*") : allowed,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Admin-Key",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function json(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: { ...(headers || {}), "Content-Type": "application/json; charset=utf-8" },
  });
}

/** KV indeksi güvenli oku — bozuk/eksik olsa da çökmesin */
async function readIndex(env, anahtar) {
  const k = anahtar || "index";
  try {
    const raw = await env.TALEPLER.get(k);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];   // bozuk indeks → boş kabul et, 500 verme
  }
}

async function sha256(txt) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(txt));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

function publicUser(k) {
  return { uid: k.uid, name: k.name, email: k.email, phone: k.phone,
           createdAt: k.createdAt, bakiye: k.bakiye || 0,
           toplamYatirim: k.toplamYatirim || 0,
           bonuslar: Array.isArray(k.bonuslar) ? k.bonuslar : [] };
}

/** Hesap kaydını oku (yoksa null) */
async function kullaniciOku(env, uid) {
  if (!uid) return null;
  try {
    const raw = await env.TALEPLER.get("kullanici:" + uid);
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}

/** Hesabın talep kod listesine ekle (çekimde bakiye buna göre ayrılır) */
async function kullaniciTalepEkle(env, uid, kod) {
  try {
    const anahtar = "kullaniciTalepler:" + uid;
    const raw = await env.TALEPLER.get(anahtar);
    const arr = raw ? JSON.parse(raw) : [];
    const liste = Array.isArray(arr) ? arr : [];
    if (liste.indexOf(kod) === -1) liste.unshift(kod);
    await env.TALEPLER.put(anahtar, JSON.stringify(liste.slice(0, 200)), { expirationTtl: TTL });
  } catch (e) { /* sessiz geç — talep yine de duruyor */ }
}

function isAdmin(request, env) {
  const key = request.headers.get("X-Admin-Key") || "";
  return !!env.ADMIN_KEY && key === env.ADMIN_KEY;
}

/** Metni kırp (modül seviyesinde — her yerde kullanılabilir) */
const s = (v, n) => String(v == null ? "" : v).slice(0, n || 200);

/** Yalnızca beklenen alanları al, boyutları sınırla */
function clean(body) {
  const num = (v) => {
    const n = Number(v);
    return isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
  };
  return {
    tur: body.tur === "cek" ? "cek" : "yatirim",   // yatirim | cek
    code: s(body.code, 16).trim(),
    amount: num(body.amount),
    method: s(body.method, 40),
    sender: s(body.sender, 80),
    iban: s(body.iban, 34).replace(/[^A-Za-z0-9]/g, "").toUpperCase(),
    ref: s(body.ref, 40),
    createdAt: Number(body.createdAt) || Date.now(),
    uid: s(body.uid, 40).trim(),                    // hesap kimliği (bakiye bunun altında tutulur)
    user: {
      name: s(body.user && body.user.name, 80),
      email: s(body.user && body.user.email, 120),
      phone: s(body.user && body.user.phone, 20),
    },
  };
}

export default {
  async fetch(request, env) {
    try {
      return await handle(request, env);
    } catch (e) {
      return json({ ok: false, error: "Sunucu hatası: " + (e && e.message || e) }, 500, {
        "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN || "*",
        "Access-Control-Allow-Headers": "Content-Type, X-Admin-Key",
      });
    }
  },
};

async function handle(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    const headers = cors(env, origin);

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });

    /* ---------- GET /durum?kod=KOD — müşteri kararı sorar ---------- */
    if (url.pathname === "/durum" && request.method === "GET" && url.searchParams.get("kod")) {
      const kod = url.searchParams.get("kod");
      try {
        const raw = await env.TALEPLER.get("talep:" + kod);
        if (!raw) return json({ ok: true, decided: false }, 200, headers);
        const t = JSON.parse(raw);
        const bitti = t.status === "approved" || t.status === "rejected";
        return json({
          ok: true,
          decided: bitti,
          decision: bitti ? { approved: t.status === "approved" } : null,
          status: t.status,
          tur: t.tur || "yatirim"
        }, 200, headers);
      } catch (e) {
        return json({ ok: true, decided: false }, 200, headers);
      }
    }

    /* ---------- GET /durum — kurulum kontrolü ---------- */
    if (url.pathname === "/durum" && request.method === "GET") {
      if (!env.TALEPLER) {
        for (const aday of ["KV", "OYUNPORTAL", "TALEPLER_KV", "TALEPLERI"]) {
          if (env[aday] && typeof env[aday].get === "function") { env.TALEPLER = env[aday]; break; }
        }
      }
      const checks = {
        kv: !!env.TALEPLER && typeof env.TALEPLER.get === "function",
        adminKey: !!env.ADMIN_KEY,
        origin: env.ALLOWED_ORIGIN || "(ayarlanmamış)",
        kvIsimleri: Object.keys(env).filter(k => env[k] && typeof env[k].get === "function"),
        tumBindingler: Object.keys(env),
        kodSurumu: "v8-hesap",
      };
      // origin opsiyonel: eksikse herkese açık çalışır, sadece uyarı
      const ready = checks.kv && checks.adminKey;
      checks.originUyari = checks.origin === "(ayarlanmamış)"
        ? "ALLOWED_ORIGIN yok — site yine çalışır, sadece güvenlik sıkı değil"
        : null;
      return json({ ok: ready, hazir: ready, kontroller: checks }, ready ? 200 : 503, headers);
    }

    // Hangi isimle bağlanmış olursa olsun bul: TALEPLER → KV → OYUNPORTAL
    if (!env.TALEPLER) {
      for (const aday of ["KV", "OYUNPORTAL", "TALEPLER_KV", "TALEPLERI"]) {
        if (env[aday] && typeof env[aday].get === "function") { env.TALEPLER = env[aday]; break; }
      }
    }
    if (!env.TALEPLER) {
      const mevcut = Object.keys(env).filter(k => env[k] && typeof env[k].get === "function");
      return json({
        ok: false,
        error: "KV bağlı değil. Bindings'te Variable name kutusunu bul: adı TALEPLER olsun.",
        code: "KV_MISSING",
        bulunan_kv_isimleri: mevcut
      }, 500, headers);
    }
    if (typeof env.TALEPLER.get !== "function") {
      return json({
        ok: false,
        error: "TALEPLER bir metin (Text) olarak tanımlanmış. Bindings'te sil, yerine KV namespace ekle.",
        code: "KV_WRONG_TYPE"
      }, 500, headers);
    }

    /* ---------- POST /talep — müşteri gönderir ---------- */
    if (url.pathname === "/talep" && request.method === "POST") {
      let body;
      try { body = await request.json(); }
      catch (e) { return json({ ok: false, error: "Geçersiz JSON" }, 400, headers); }

      const t = clean(body);
      if (!t.code) return json({ ok: false, error: "Talep kodu gerekli" }, 400, headers);
      if (!t.amount || t.amount < 1) return json({ ok: false, error: "Geçersiz tutar" }, 400, headers);
      if (!t.sender) return json({ ok: false, error: "Gönderen adı gerekli" }, 400, headers);

      const key = "talep:" + t.code;
      const exists = await env.TALEPLER.get(key);
      if (exists) return json({ ok: false, error: "Bu kod zaten kullanılmış" }, 409, headers);

      const record = { ...t, status: "pending", decidedAt: 0 };
      await env.TALEPLER.put(key, JSON.stringify(record), { expirationTtl: TTL });

      // hesabın bekleyen talep listesine kodu ekle (çekimde bakiye buna göre ayrılır)
      if (t.uid) await kullaniciTalepEkle(env, t.uid, t.code);

      // indeks listesi (panel hızlı okusun)
      const idx = await readIndex(env);
      idx.unshift(t.code);
      await env.TALEPLER.put("index", JSON.stringify(idx.slice(0, 1000)), { expirationTtl: TTL });

      return json({ ok: true, code: t.code }, 200, headers);
    }

    /* ---------- GET /talep/:kod — müşteri durum sorar ---------- */
    if (url.pathname.startsWith("/talep/") && request.method === "GET") {
      const code = decodeURIComponent(url.pathname.slice("/talep/".length));
      const raw = await env.TALEPLER.get("talep:" + code);
      if (!raw) return json({ ok: false, error: "Talep bulunamadı" }, 404, headers);
      const t = JSON.parse(raw);
      // müşteriye sadece durum bilgisi ver
      return json({ ok: true, talep: { code: t.code, amount: t.amount, status: t.status } }, 200, headers);
    }

    /* ---------- GET /talepler — panel (admin) ---------- */
    if (url.pathname === "/talepler" && request.method === "GET") {
      if (!isAdmin(request, env)) return json({ ok: false, error: "Yetkisiz" }, 401, headers);

      const idx = await readIndex(env);
      const rows = [];
      for (const code of idx) {
        try {
          const raw = await env.TALEPLER.get("talep:" + code);
          if (raw) rows.push(JSON.parse(raw));
        } catch (e) { /* bozuk kayıt → atla */ }
      }
      rows.sort((a, b) => b.createdAt - a.createdAt);
      return json({ ok: true, talepler: rows }, 200, headers);
    }


    /* ================= KULLANICI HESAPLARI ================= */

    /* ---------- POST /kayit — yeni hesap ---------- */
    if (url.pathname === "/kayit" && request.method === "POST") {
      try {
        const b = await request.json();
        const email = s(b.email, 120).toLowerCase().trim();
        const phone = s(b.phone, 20).replace(/[^0-9]/g, "");
        const pass = s(b.pass, 100);
        const name = s(b.name, 60).trim();

        if (!email || email.indexOf("@") < 1) return json({ ok:false, error:"E-posta geçersiz" }, 400, headers);
        if (phone.length < 10) return json({ ok:false, error:"Telefon geçersiz" }, 400, headers);
        if (pass.length < 6) return json({ ok:false, error:"Şifre en az 6 karakter olmalı" }, 400, headers);

        // aynı e-posta veya telefon var mı?
        const mevcutE = await env.TALEPLER.get("eposta:" + email);
        if (mevcutE) return json({ ok:false, error:"Bu e-posta ile zaten hesap var. Giriş yap." }, 409, headers);
        const mevcutT = await env.TALEPLER.get("telefon:" + phone);
        if (mevcutT) return json({ ok:false, error:"Bu telefon numarası ile zaten hesap var. Giriş yap." }, 409, headers);

        const uid = "u" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
        const hash = await sha256(pass + "|" + email);

        const kullanici = { uid, name, email, phone, hash, createdAt: Date.now(), bakiye: 0 };
        await env.TALEPLER.put("kullanici:" + uid, JSON.stringify(kullanici));
        await env.TALEPLER.put("eposta:" + email, uid);
        await env.TALEPLER.put("telefon:" + phone, uid);

        // dizine ekle
        const uidx = await readIndex(env, "kullanicilar");
        uidx.push(uid);
        await env.TALEPLER.put("kullanicilar", JSON.stringify(uidx));

        return json({ ok:true, kullanici: publicUser(kullanici) }, 200, headers);
      } catch (e) {
        return json({ ok:false, error:"Kayıt yapılamadı: " + e.message }, 500, headers);
      }
    }

    /* ---------- POST /giris — e-posta/telefon + şifre ---------- */
    if (url.pathname === "/giris" && request.method === "POST") {
      try {
        const b = await request.json();
        const kimlik = s(b.kimlik, 120).toLowerCase().trim();
        const pass = s(b.pass, 100);
        if (!kimlik || !pass) return json({ ok:false, error:"E-posta/telefon ve şifre gerekli" }, 400, headers);

        let uid = null;
        if (kimlik.indexOf("@") > -1) {
          uid = await env.TALEPLER.get("eposta:" + kimlik);
        } else {
          uid = await env.TALEPLER.get("telefon:" + kimlik.replace(/[^0-9]/g, ""));
        }
        if (!uid) return json({ ok:false, error:"Bu bilgilerle hesap bulunamadı" }, 404, headers);

        const raw = await env.TALEPLER.get("kullanici:" + uid);
        if (!raw) return json({ ok:false, error:"Hesap bulunamadı" }, 404, headers);
        const k = JSON.parse(raw);

        const hash = await sha256(pass + "|" + k.email);
        if (hash !== k.hash) return json({ ok:false, error:"Şifre hatalı" }, 401, headers);

        return json({ ok:true, kullanici: publicUser(k) }, 200, headers);
      } catch (e) {
        return json({ ok:false, error:"Giriş yapılamadı: " + e.message }, 500, headers);
      }
    }

    /* ---------- GET /kullanicilar — panel (admin) ---------- */
    if (url.pathname === "/kullanicilar" && request.method === "GET") {
      if (!isAdmin(request, env)) return json({ ok:false, error:"Yetkisiz" }, 401, headers);
      const uidx = await readIndex(env, "kullanicilar");
      const rows = [];
      for (const uid of uidx) {
        try {
          const raw = await env.TALEPLER.get("kullanici:" + uid);
          if (raw) rows.push(publicUser(JSON.parse(raw)));
        } catch (e) { /* bozuk → atla */ }
      }
      rows.sort((a, b) => b.createdAt - a.createdAt);
      return json({ ok:true, kullanicilar: rows }, 200, headers);
    }

    /* ---------- POST /sil — talebi sil (admin) ---------- */
    if (url.pathname === "/sil" && request.method === "POST") {
      if (!isAdmin(request, env)) return json({ ok: false, error: "Yetkisiz" }, 401, headers);
      try {
        const body = await request.json();
        const kod = String(body.code || "").trim();
        if (!kod) return json({ ok: false, error: "Kod gerekli" }, 400, headers);

        await env.TALEPLER.delete("talep:" + kod);

        const idx = await readIndex(env);
        const yeni = idx.filter(function (k) { return k !== kod; });
        if (yeni.length !== idx.length) {
          await env.TALEPLER.put("dizin", JSON.stringify(yeni));
        }
        return json({ ok: true, silindi: kod, kalan: yeni.length }, 200, headers);
      } catch (e) {
        return json({ ok: false, error: "Silinemedi: " + e.message }, 500, headers);
      }
    }

    /* ---------- POST /karar — panel onay/red ---------- */
    if (url.pathname === "/karar" && request.method === "POST") {
      if (!isAdmin(request, env)) return json({ ok: false, error: "Yetkisiz" }, 401, headers);

      let body;
      try { body = await request.json(); }
      catch (e) { return json({ ok: false, error: "Geçersiz JSON" }, 400, headers); }

      const code = String(body.code || "").slice(0, 16);
      const approve = !!body.approve;
      const key = "talep:" + code;

      const raw = await env.TALEPLER.get(key);
      if (!raw) return json({ ok: false, error: "Talep bulunamadı" }, 404, headers);

      const t = JSON.parse(raw);
      if (t.status !== "pending") {
        return json({ ok: false, error: "Bu talep zaten işlenmiş", talep: t }, 409, headers);
      }

      t.status = approve ? "approved" : "rejected";
      t.decidedAt = Date.now();

      /* Bakiye SUNUCUDA işlenir — tarayıcıdaki değere güvenilmez.
         yatırım onaylandı → bakiyeye ekle
         çekim onaylandı   → bakiye zaten düşülmüştü, dokunma
         çekim reddedildi  → tutarı geri ver                        */
      let yeniBakiye = null;
      if (t.uid) {
        const k = await kullaniciOku(env, t.uid);
        if (k) {
          const mevcut = Number(k.bakiye) || 0;
          if (t.tur !== "cek" && approve) yeniBakiye = mevcut + t.amount;
          else if (t.tur === "cek" && !approve) yeniBakiye = mevcut + t.amount;
          if (yeniBakiye !== null) {
            k.bakiye = Math.round(yeniBakiye * 100) / 100;
            /* onaylanan yatırımlar toplamı — bonus şartı için */
            if (t.tur !== "cek" && approve) {
              k.toplamYatirim = Math.round(((Number(k.toplamYatirim) || 0) + t.amount) * 100) / 100;
            }
            await env.TALEPLER.put("kullanici:" + k.uid, JSON.stringify(k));
          }
        }
      }

      await env.TALEPLER.put(key, JSON.stringify(t), { expirationTtl: TTL });

      return json({ ok: true, talep: t, bakiye: yeniBakiye }, 200, headers);
    }

    /* ================= BAKİYE ================= */

    /* ---------- POST /bonus — bonus kodu kullan ----------
       Her kod hesap başına yalnızca bir kez. Yatırım yapmış olmak şart. */
    if (url.pathname === "/bonus" && request.method === "POST") {
      let body;
      try { body = await request.json(); }
      catch (e) { return json({ ok: false, error: "Geçersiz JSON" }, 400, headers); }

      const uid = s(body.uid, 40);
      const kod = (s(body.kod, 30) || "").toUpperCase();
      if (!uid || !kod) return json({ ok: false, error: "uid ve kod gerekli" }, 400, headers);

      const KODLAR = {
        HOSGELDIN100: { tutar: 100, ad: "Hoş geldin bonusu", min: 100, oran: 1, max: 2500 },
        HAFTASONU: { tutar: 50, ad: "Hafta sonu oran avantajı", min: 50, oran: 0.1, max: 500 },
        CASINOIADE: { tutar: 100, ad: "Canlı casino iadesi", min: 200, oran: 0.1, max: 1000 },
        FREESPIN50: { tutar: 25, ad: "50 ücretsiz dönüş", min: 150, oran: 1, max: 25 },
        VIPDAVET: { tutar: 500, ad: "VIP hoş geldin", min: 10000, oran: 1, max: 500 },
        ARKADASIN: { tutar: 100, ad: "Arkadaşını davet et", min: 100, oran: 1, max: 100 }
      };
      const kural = KODLAR[kod];
      if (!kural) return json({ ok: false, error: "Geçersiz bonus kodu" }, 400, headers);

      const k = await kullaniciOku(env, uid);
      if (!k) return json({ ok: false, error: "Hesap bulunamadı" }, 404, headers);

      const kullanilan = Array.isArray(k.bonuslar) ? k.bonuslar : [];
      if (kullanilan.indexOf(kod) > -1) {
        return json({ ok: false, error: "Bu kodu zaten kullandın" }, 409, headers);
      }
      const toplamYatirim = Number(k.toplamYatirim) || 0;
      if (toplamYatirim < kural.min) {
        return json({ ok: false, error: "Bu bonus için en az ₺" + kural.min + " yatırım yapmalısın" }, 402, headers);
      }

      let tutar = Math.round((kural.tutar + toplamYatirim * kural.oran) * 100) / 100;
      if (tutar > kural.max) tutar = kural.max;

      k.bakiye = Math.round(((Number(k.bakiye) || 0) + tutar) * 100) / 100;
      kullanilan.push(kod);
      k.bonuslar = kullanilan;
      await env.TALEPLER.put("kullanici:" + uid, JSON.stringify(k));

      try {
        const anahtar = "hareket:" + uid;
        const raw = await env.TALEPLER.get(anahtar);
        const arr = raw ? JSON.parse(raw) : [];
        const liste = Array.isArray(arr) ? arr : [];
        liste.unshift({ tutar, kaynak: "bonus", kod, bakiye: k.bakiye, at: Date.now() });
        await env.TALEPLER.put(anahtar, JSON.stringify(liste.slice(0, 200)), { expirationTtl: TTL });
      } catch (e) {}

      return json({ ok: true, tutar, ad: kural.ad, bakiye: k.bakiye }, 200, headers);
    }

    /* ---------- POST /bildirim — Telegram'a yönetim bildirimi ----------
       Yatırım / çekim talebi geldiğinde panelin haberi olsun diye.
       Bot token sunucuda (TELEGRAM_BOT_TOKEN) durur, sayfaya yazılmaz. */
    if (url.pathname === "/bildirim" && request.method === "POST") {
      let body;
      try { body = await request.json(); }
      catch (e) { return json({ ok: false, error: "Geçersiz JSON" }, 400, headers); }

      const token = env.TELEGRAM_BOT_TOKEN;
      const chat = env.TELEGRAM_CHAT_ID;
      if (!token || !chat) return json({ ok: false, error: "Telegram ayarı yok" }, 503, headers);

      const baslik = s(body.baslik, 60) || "Bildirim";
      const satirlar = Array.isArray(body.satirlar) ? body.satirlar.slice(0, 20) : [];
      const metin = "*" + baslik.replace(/[*_`\[]/g, "") + "*\n" +
        satirlar.map(function (x) { return "• " + s(x, 200); }).join("\n");

      const r = await fetch("https://api.telegram.org/bot" + token + "/sendMessage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chat, text: metin, parse_mode: "Markdown" })
      });
      const j = await r.json().catch(function () { return {}; });
      return json({ ok: !!(j && j.ok), telegram: j }, 200, headers);
    }

    /* ---------- GET /hareketler?uid= — hesabın bakiye hareketleri ---------- */
    if (url.pathname === "/hareketler" && request.method === "GET") {
      const uid = s(url.searchParams.get("uid"), 40);
      if (!uid) return json({ ok: false, error: "uid gerekli" }, 400, headers);
      let liste = [];
      try {
        const raw = await env.TALEPLER.get("hareket:" + uid);
        const arr = raw ? JSON.parse(raw) : [];
        liste = Array.isArray(arr) ? arr : [];
      } catch (e) { liste = []; }
      return json({ ok: true, hareketler: liste.slice(0, 100) }, 200, headers);
    }

    /* ---------- POST /oyun-islem — bahis / slot / casino bakiye hareketi ----------
       amount negatifse bakiyeden düşer (bahis), pozitifse ekler (kazanç).
       Bakiye eksiye düşemez. Bütün hareketler KV'de kayıt altına alınır. */
    if (url.pathname === "/oyun-islem" && request.method === "POST") {
      let body;
      try { body = await request.json(); }
      catch (e) { return json({ ok: false, error: "Geçersiz JSON" }, 400, headers); }

      const uid = s(body.uid, 40);
      const tutar = Math.round((Number(body.amount) || 0) * 100) / 100;
      const kaynak = s(body.kaynak, 30) || "oyun";
      if (!uid) return json({ ok: false, error: "uid gerekli" }, 400, headers);
      if (!tutar || Math.abs(tutar) > 1000000) {
        return json({ ok: false, error: "Geçersiz tutar" }, 400, headers);
      }

      const k = await kullaniciOku(env, uid);
      if (!k) return json({ ok: false, error: "Hesap bulunamadı" }, 404, headers);

      const mevcut = Number(k.bakiye) || 0;
      if (tutar < 0 && mevcut + tutar < 0) {
        return json({ ok: false, error: "Bakiye yetersiz", bakiye: mevcut }, 402, headers);
      }

      k.bakiye = Math.round((mevcut + tutar) * 100) / 100;
      await env.TALEPLER.put("kullanici:" + uid, JSON.stringify(k));

      // hareket geçmişi (son 200)
      try {
        const anahtar = "hareket:" + uid;
        const raw = await env.TALEPLER.get(anahtar);
        const arr = raw ? JSON.parse(raw) : [];
        const liste = Array.isArray(arr) ? arr : [];
        liste.unshift({ tutar, kaynak, bakiye: k.bakiye, at: Date.now() });
        await env.TALEPLER.put(anahtar, JSON.stringify(liste.slice(0, 200)), { expirationTtl: TTL });
      } catch (e) { /* geçmiş yazılamazsa bakiye yine de işlendi */ }

      return json({ ok: true, bakiye: k.bakiye, toplam: k.bakiye, bekleyenCekim: 0 }, 200, headers);
    }

    /* ---------- GET /bakiye?uid=... — hesabın sunucudaki bakiyesi ----------
       Bakiye tarayıcıda tutulmaz. Yatırım onaylanınca sunucu artırır,
       çekim talebinde sunucu ayırır, çekim onaylanınca düşer. */
    if (url.pathname === "/bakiye" && request.method === "GET") {
      const uid = s(url.searchParams.get("uid"), 40);
      if (!uid) return json({ ok: false, error: "uid gerekli" }, 400, headers);

      const k = await kullaniciOku(env, uid);
      if (!k) return json({ ok: false, error: "Hesap bulunamadı" }, 404, headers);

      // hesabın talepleri: bekleyen çekim tutarı bakiyeden ayrılmış sayılır
      let kodlar = [];
      try {
        const raw = await env.TALEPLER.get("kullaniciTalepler:" + uid);
        const arr = raw ? JSON.parse(raw) : [];
        kodlar = Array.isArray(arr) ? arr : [];
      } catch (e) { kodlar = []; }

      let bekleyenCekim = 0;
      for (const kod of kodlar) {
        try {
          const raw = await env.TALEPLER.get("talep:" + kod);
          if (!raw) continue;
          const t = JSON.parse(raw);
          if (t.status === "pending" && t.tur === "cek") bekleyenCekim += Number(t.amount) || 0;
        } catch (e) { /* bozuk kayıt → atla */ }
      }
      bekleyenCekim = Math.round(bekleyenCekim * 100) / 100;

      const toplam = Math.round((Number(k.bakiye) || 0) * 100) / 100;
      return json({
        ok: true,
        uid: k.uid,
        bakiye: Math.round((toplam - bekleyenCekim) * 100) / 100,
        toplam: toplam,
        bekleyenCekim: bekleyenCekim
      }, 200, headers);
    }

    return json({ ok: false, error: "Bilinmeyen uç nokta" }, 404, headers);
}
