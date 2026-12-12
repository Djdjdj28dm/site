/**
 * Oyun Portal — Telegram bildirim köprüsü (Cloudflare Worker)
 * ------------------------------------------------------------
 * Site buraya POST atar, Worker bot token'ıyla Telegram'a mesaj yollar.
 * Token burada (sunucuda) durur, sitede asla görünmez.
 *
 * KURULUM
 * 1) Cloudflare hesabı aç (ücretsiz): https://dash.cloudflare.com/sign-up
 * 2) Telegram'da @BotFather → /newbot → token al
 * 3) Kendi chat id'ni öğren: botuna bir mesaj at, sonra
 *    https://api.telegram.org/bot<TOKEN>/getUpdates adresini aç, "chat":{"id":...} değerini al
 * 4) Cloudflare Dashboard → Workers & Pages → Create → Worker → bu kodu yapıştır → Deploy
 * 5) Settings → Variables → Add:
 *      TELEGRAM_TOKEN  = <bot token>   (Encrypt / Secret olarak işaretle)
 *      CHAT_ID         = <chat id>
 *      ALLOWED_ORIGIN  = https://djdjdj28dm.github.io
 * 6) Worker'ın adresi çıkar: https://<ad>.<hesap>.workers.dev
 *    Bu adresi sitedeki "Gönderim adresi" alanına yaz.
 *
 * GÜVENLİK: ALLOWED_ORIGIN dışındaki sitelerden gelen istekler reddedilir.
 * Basit hız sınırı vardır (aynı IP'den dakikada 10 istek).
 */

const RATE_LIMIT = 10;          // dakikada en fazla istek
const RATE_WINDOW = 60 * 1000;  // 1 dakika
const hits = new Map();         // IP -> [zaman damgaları]

function rateLimited(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < RATE_WINDOW);
  arr.push(now);
  hits.set(ip, arr);
  // bellek şişmesin
  if (hits.size > 500) {
    for (const [k, v] of hits) if (!v.some((t) => now - t < RATE_WINDOW)) hits.delete(k);
  }
  return arr.length > RATE_LIMIT;
}

function corsHeaders(origin, allowed) {
  const ok = origin && allowed && origin.startsWith(allowed);
  return {
    "Access-Control-Allow-Origin": ok ? origin : allowed || "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function escapeMd(s) {
  return String(s == null ? "" : s).replace(/([_*`\[\]])/g, "\\$1");
}

/** Gelen JSON'dan Telegram mesajı üretir. */
function buildMessage(body) {
  const kind = String(body.kind || "notify");
  const d = body.data || {};
  const head =
    {
      register: "🆕 YENİ ÜYELİK TALEBİ",
      login: "🔑 GİRİŞ YAPILDI",
      verify: "✅ DOĞRULAMA TAMAMLANDI",
      bet: "🎯 KUPON OLUŞTURULDU",
      test: "🧪 TEST BİLDİRİMİ",
    }[kind] || "ℹ️ BİLDİRİM";

  const L = ["*" + escapeMd(head) + "*", ""];
  if (d.name) L.push("👤 Ad: " + escapeMd(d.name));
  if (d.email) L.push("✉️ E-posta: " + escapeMd(d.email));
  if (d.phone) L.push("📱 Telefon: +90 " + escapeMd(d.phone));
  if (d.channel) L.push("📨 Doğrulama: " + (d.channel === "phone" ? "Telefon" : "E-posta"));
  if (d.count) L.push("🧾 Seçim: " + escapeMd(d.count) + (d.odds ? " · Oran: " + escapeMd(d.odds) : ""));
  if (d.amount) L.push("💰 Tutar: " + escapeMd(d.amount));

  L.push("");
  L.push("🕒 " + new Date().toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" }));
  L.push("_Kaynak: Oyun Portal_");
  return L.join("\n");
}

/* ==========================================================================
   TELEGRAM WEBHOOK — /onayla KOD  ·  /reddet KOD
   Sadece env.CHAT_ID'den gelen komutlar kabul edilir (başkası kullanamaz).
   Onay sonucu siteye yazılmaz; site durumu kendi sorgular (poll).
   Worker, onaylanan talepleri KV'de tutar; site /durum?kod=XXX ile okur.
   ========================================================================== */
async function handleWebhook(request, env) {
  const update = await request.json().catch(() => null);
  if (!update || !update.message) return new Response("ok");

  const msg = update.message;
  const fromId = String((msg.from && msg.from.id) || "");
  const chatId = String((msg.chat && msg.chat.id) || "");
  const text = String(msg.text || "").trim();

  // YETKİ: sadece tanımlı chat id
  if (env.CHAT_ID && chatId !== String(env.CHAT_ID) && fromId !== String(env.CHAT_ID)) {
    await tgSend(env, chatId, "⛔ Bu komutu kullanma yetkin yok.");
    return new Response("ok");
  }

  const m = text.match(/^\/(onayla|reddet)\s+([0-9]{3}-?[0-9]{3})$/i);
  if (!m) {
    if (text.startsWith("/")) {
      await tgSend(env, chatId,
        "Kullanılabilir komutlar:\n" +
        "`/onayla 123-456` — yatırım talebini onayla\n" +
        "`/reddet 123-456` — yatırım talebini reddet");
    }
    return new Response("ok");
  }

  const action = m[1].toLowerCase();
  const code = m[2].includes("-") ? m[2] : m[2].slice(0, 3) + "-" + m[2].slice(3);
  const approved = action === "onayla";

  // KV'de işaretle (tek kullanımlık)
  if (env.DECISIONS) {
    const key = "req:" + code;
    const prev = await env.DECISIONS.get(key);
    if (prev) {
      await tgSend(env, chatId, "⚠️ `" + code + "` kodu zaten kullanılmış.");
      return new Response("ok");
    }
    await env.DECISIONS.put(key, JSON.stringify({
      approved: approved, at: Date.now(), by: fromId
    }), { expirationTtl: 86400 });
  }

  await tgSend(env, chatId, approved
    ? "✅ `" + code + "` onaylandı. Tutar siteye işlenecek."
    : "❌ `" + code + "` reddedildi.");

  return new Response("ok");
}

async function tgSend(env, chatId, text) {
  return fetch(`https://api.telegram.org/bot${env.TELEGRAM_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text: text, parse_mode: "Markdown" }),
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    /* --- webhook yolu --- */
    if (url.pathname === "/webhook") {
      return handleWebhook(request, env);
    }

    /* --- site onay durumunu sorar --- */
    if (url.pathname === "/durum" && request.method === "GET") {
      const code = url.searchParams.get("kod") || "";
      const cors = corsHeaders(request.headers.get("Origin") || "", env.ALLOWED_ORIGIN);
      if (!env.DECISIONS) {
        return new Response(JSON.stringify({ ok: false, error: "KV tanımlı değil" }),
          { status: 500, headers: { ...cors, "Content-Type": "application/json" } });
      }
      const raw = await env.DECISIONS.get("req:" + code);
      return new Response(JSON.stringify({ ok: true, decided: !!raw, decision: raw ? JSON.parse(raw) : null }),
        { headers: { ...cors, "Content-Type": "application/json" } });
    }

    const origin = request.headers.get("Origin") || "";
    const cors = corsHeaders(origin, env.ALLOWED_ORIGIN);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }
    if (request.method !== "POST") {
      return new Response(JSON.stringify({ ok: false, error: "Sadece POST" }), {
        status: 405,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    // kaynak kontrolü
    if (env.ALLOWED_ORIGIN && origin && !origin.startsWith(env.ALLOWED_ORIGIN)) {
      return new Response(JSON.stringify({ ok: false, error: "Kaynak izinli değil" }), {
        status: 403,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    // hız sınırı
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    if (rateLimited(ip)) {
      return new Response(JSON.stringify({ ok: false, error: "Çok fazla istek, biraz bekle" }), {
        status: 429,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    if (!env.TELEGRAM_TOKEN || !env.CHAT_ID) {
      return new Response(
        JSON.stringify({ ok: false, error: "Sunucu ayarları eksik (TELEGRAM_TOKEN / CHAT_ID)" }),
        { status: 500, headers: { ...cors, "Content-Type": "application/json" } }
      );
    }

    let body;
    try {
      body = await request.json();
    } catch (e) {
      return new Response(JSON.stringify({ ok: false, error: "Geçersiz JSON" }), {
        status: 400,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    const text = buildMessage(body);
    const chatId = body.chatId || env.CHAT_ID;

    const tgRes = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: text,
        parse_mode: "Markdown",
        disable_web_page_preview: true,
      }),
    });

    const tgJson = await tgRes.json().catch(() => ({}));

    if (!tgRes.ok || !tgJson.ok) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: "Telegram gönderemedi",
          detail: tgJson.description || "bilinmeyen",
        }),
        { status: 502, headers: { ...cors, "Content-Type": "application/json" } }
      );
    }

    return new Response(JSON.stringify({ ok: true, messageId: tgJson.result && tgJson.result.message_id }), {
      status: 200,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  },
};
