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
async function readIndex(env) {
  try {
    const raw = await env.TALEPLER.get("index");
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];   // bozuk indeks → boş kabul et, 500 verme
  }
}

function isAdmin(request, env) {
  const key = request.headers.get("X-Admin-Key") || "";
  return !!env.ADMIN_KEY && key === env.ADMIN_KEY;
}

/** Yalnızca beklenen alanları al, boyutları sınırla */
function clean(body) {
  const s = (v, n) => String(v == null ? "" : v).slice(0, n);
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
        kodSurumu: "v4-esnek",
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
      await env.TALEPLER.put(key, JSON.stringify(t), { expirationTtl: TTL });

      return json({ ok: true, talep: t }, 200, headers);
    }

    return json({ ok: false, error: "Bilinmeyen uç nokta" }, 404, headers);
}
