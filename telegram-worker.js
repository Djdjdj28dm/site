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

export default {
  async fetch(request, env) {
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
