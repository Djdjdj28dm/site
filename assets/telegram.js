/* ==========================================================================
   Öz Milli Bet — Telegram bildirim köprüsü
   Ayar ve durum yalnızca bu tarayıcıda (localStorage) tutulur.
   Bot token'ı GÜVENLİK gereği sayfaya yazılmaz: gönderim sunucu tarafında yapılır.
   ========================================================================== */
(function () {
  "use strict";

  var KEY = "op_wallet_cfg";    // ORTAK ayar: { enabled, chatId, endpoint, holder, bank, ibanRaw }
  var QUEUE = "op_tg_queue";    // gönderilemeyen bildirimler

  var OLD_KEY = "op_tg_settings";

  function read() {
    var cfg = null;
    try { cfg = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { cfg = null; }
    if (!cfg) {
      // eski ayardan bir kerelik taşı
      try {
        var old = JSON.parse(localStorage.getItem(OLD_KEY) || "null");
        if (old) { cfg = old; localStorage.setItem(KEY, JSON.stringify(old)); }
      } catch (e) {}
    }
    if (!cfg) cfg = { enabled: false, chatId: "", endpoint: "" };
    if (cfg.enabled === undefined) cfg.enabled = false;
    if (!cfg.chatId) cfg.chatId = "";
    if (!cfg.endpoint) cfg.endpoint = "";
    return cfg;
  }
  function save(patch) {
    var cur = read();
    Object.keys(patch).forEach(function (k) { cur[k] = patch[k]; });
    try { localStorage.setItem(KEY, JSON.stringify(cur)); } catch (e) {}
  }
  function queue() {
    try { return JSON.parse(localStorage.getItem(QUEUE) || "[]"); } catch (e) { return []; }
  }
  function pushQueue(item) {
    var q = queue();
    q.push(item);
    if (q.length > 50) q.shift();
    try { localStorage.setItem(QUEUE, JSON.stringify(q)); } catch (e) {}
  }

  /* ---------- mesaj biçimlendirme ---------- */
  function fmt(kind, data) {
    var d = data || {};
    var lines = [];
    var head = {
      register: "🆕 YENİ ÜYELİK TALEBİ",
      login: "🔑 GİRİŞ YAPILDI",
      verify: "✅ DOĞRULAMA TAMAMLANDI",
      bet: "🎯 KUPON OLUŞTURULDU"
    }[kind] || "ℹ️ BİLDİRİM";

    lines.push("*" + head + "*");
    lines.push("");
    if (d.name) lines.push("👤 Ad: " + d.name);
    if (d.email) lines.push("✉️ E-posta: " + d.email);
    if (d.phone) lines.push("📱 Telefon: +90 " + d.phone);
    if (d.channel) lines.push("📨 Doğrulama: " + (d.channel === "phone" ? "Telefon" : "E-posta"));
    if (d.count) lines.push("🧾 Seçim: " + d.count + " · Oran: " + (d.odds || "-"));
    if (d.amount) lines.push("💰 Tutar: " + d.amount);
    lines.push("");
    lines.push("🕒 " + new Date().toLocaleString("tr-TR"));
    lines.push("_Kaynak: Öz Milli Bet taslağı_");
    return lines.join("\n");
  }

  /* ---------- gönderim ---------- */
  function send(kind, data) {
    var cfg = read();
    var text = fmt(kind, data);

    // 1) Uç nokta tanımlıysa oraya gönder (sunucu tarafı bot token'ı kullanır)
    if (cfg.enabled && cfg.endpoint) {
      return fetch(cfg.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: kind, data: data || {}, chatId: cfg.chatId || undefined })
      })
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (j) {
            if (!r.ok || j.ok === false) {
              throw new Error(j.error || ("HTTP " + r.status));
            }
            return { ok: true, via: "endpoint" };
          });
        })
        .catch(function (e) {
          pushQueue({ kind: kind, data: data, at: Date.now(), err: e.message });
          console.warn("[telegram] gönderilemedi:", e.message);
          return { ok: false, error: e.message };
        });
    }

    // 2) Uç nokta tanımlı değilse: sessizce atla (kuyruk şişmesin)
    console.info("[telegram] ayar yok, bildirim atlandı:", kind);
    return Promise.resolve({ ok: false, skipped: true, text: text });
  }

  /* ---------- ayar arayüzü ---------- */
  function renderSettings(host) {
    if (!host) return;
    var cfg = read();
    host.innerHTML =
      '<div class="tg-box">' +
        '<div class="tg-head">' +
          '<span class="tg-ico">✈️</span>' +
          '<div><b>Telegram bildirimleri</b><small>Üyelik ve giriş hareketlerini Telegram\'a ilet</small></div>' +
          '<label class="tg-switch"><input type="checkbox" id="tgEnabled"' + (cfg.enabled ? " checked" : "") + '><span></span></label>' +
        '</div>' +
        '<div class="tg-body' + (cfg.enabled ? "" : " hidden") + '" id="tgBody">' +
          '<div class="tg-field"><label for="tgEndpoint">Gönderim adresi (HTTPS)</label>' +
            '<input id="tgEndpoint" type="url" placeholder="https://ornek.com/api/telegram" value="' + (cfg.endpoint || "") + '">' +
          '</div>' +
          '<div class="tg-field"><label for="tgChat">Telegram sohbet kimliği (chat id)</label>' +
            '<input id="tgChat" type="text" placeholder="123456789" value="' + (cfg.chatId || "") + '">' +
          '</div>' +
          '<p class="tg-note">Bot token\'ı buraya yazılmaz: sayfaya gömülen token herkes tarafından görülebilir. ' +
            'Token, gönderim adresinin çalıştığı sunucuda saklanır. ' +
            '<a href="TELEGRAM-KURULUM.md" target="_blank" style="color:#229ED9;font-weight:700">Kurulum rehberi →</a></p>' +
          '<div class="tg-btns">' +
            '<button class="tg-btn primary" id="tgSave">KAYDET</button>' +
            '<button class="tg-btn" id="tgTest">TEST BİLDİRİMİ</button>' +
          '</div>' +
        '</div>' +
        '<div class="tg-queue" id="tgQueue"></div>' +
      '</div>';

    var sw = host.querySelector("#tgEnabled");
    var body = host.querySelector("#tgBody");
    sw.addEventListener("change", function () {
      body.classList.toggle("hidden", !sw.checked);
    });

    host.querySelector("#tgSave").addEventListener("click", function () {
      var ep = host.querySelector("#tgEndpoint").value.trim();
      var chat = host.querySelector("#tgChat").value.trim();
      if (ep && !/^https:\/\/[^\s]+$/i.test(ep)) {
        alert("Gönderim adresi geçerli bir https:// adresi olmalı.");
        return;
      }
      if (sw.checked && !ep) {
        alert("Bildirimleri açtıysan gönderim adresini de yazmalısın.");
        return;
      }
      save({ enabled: sw.checked, endpoint: ep, chatId: chat });
      alert("Telegram ayarları bu tarayıcıya kaydedildi.");
      renderQueue(host.querySelector("#tgQueue"));
    });

    host.querySelector("#tgTest").addEventListener("click", function () {
      var btn = this;
      btn.disabled = true;
      btn.textContent = "GÖNDERİLİYOR…";
      send("test", { name: "Test Bildirimi", email: "test@ornek.com", phone: "5550000000" }).then(function (r) {
        btn.disabled = false;
        btn.textContent = "TEST BİLDİRİMİ";
        if (r.ok) alert("Test bildirimi gönderildi ✅");
        else if (r.skipped) {
          navigator.clipboard && navigator.clipboard.writeText(r.text);
          alert("Gönderim adresi tanımlı değil. Bildirim metni panoya kopyalandı.\n\n" + r.text);
        } else {
          alert("Gönderilemedi: " + (r.error || "bilinmeyen hata"));
        }
        renderQueue(host.querySelector("#tgQueue"));
      });
    });

    renderQueue(host.querySelector("#tgQueue"));
  }

  function renderQueue(host) {
    if (!host) return;
    var q = queue();
    if (!q.length) { host.innerHTML = ""; return; }
    host.innerHTML =
      '<div class="tg-q-head">Bekleyen bildirim: ' + q.length + '</div>' +
      '<div class="tg-q-list">' +
        q.slice(-5).reverse().map(function (it) {
          var d = it.data || {};
          return '<div class="tg-q-item"><b>' + (it.kind || "bildirim") + '</b> · ' +
                 (d.name || d.email || "—") + '<span>' +
                 new Date(it.at).toLocaleString("tr-TR") + '</span></div>';
        }).join("") +
      '</div>' +
      '<button class="tg-btn" id="tgClear">KUYRUĞU TEMİZLE</button>';
    host.querySelector("#tgClear").addEventListener("click", function () {
      try { localStorage.removeItem(QUEUE); } catch (e) {}
      renderQueue(host);
    });
  }

  /* ---------- hazır stil enjekte (yalnızca gerekliyse) ---------- */
  function injectStyle() {
    if (document.getElementById("tgStyle")) return;
    var st = document.createElement("style");
    st.id = "tgStyle";
    st.textContent = `
      .tg-box{border:1px solid var(--line);border-radius:12px;background:var(--panel);overflow:hidden}
      .tg-head{display:flex;align-items:center;gap:11px;padding:14px}
      .tg-head .tg-ico{width:34px;height:34px;border-radius:9px;background:#229ED9;display:grid;place-items:center;font-size:16px;flex:0 0 auto}
      .tg-head b{display:block;font-size:13px;margin-bottom:2px}
      .tg-head small{display:block;font-size:10.5px;color:var(--muted-2);line-height:1.4}
      .tg-switch{margin-left:auto;position:relative;width:40px;height:22px;flex:0 0 auto;cursor:pointer}
      .tg-switch input{position:absolute;opacity:0;width:100%;height:100%;margin:0;cursor:pointer}
      .tg-switch span{position:absolute;inset:0;border-radius:11px;background:var(--panel-3);transition:.18s}
      .tg-switch span:after{content:"";position:absolute;width:16px;height:16px;border-radius:50%;background:#fff;top:3px;left:3px;transition:.18s}
      .tg-switch input:checked + span{background:var(--green)}
      .tg-switch input:checked + span:after{transform:translateX(18px)}
      .tg-body{padding:0 14px 14px;border-top:1px solid var(--line);display:grid;gap:11px}
      .tg-body.hidden{display:none}
      .tg-field label{display:block;font-size:11px;font-weight:700;color:var(--muted);margin:10px 0 5px}
      .tg-field input{width:100%;padding:10px 11px;border:1px solid var(--line-2);background:#111216;color:var(--text);border-radius:7px;font-size:12.5px}
      .tg-field input:focus{outline:0;border-color:#229ED9}
      .tg-note{font-size:10.5px;color:var(--muted-2);line-height:1.55;margin:2px 0 0}
      .tg-btns{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-top:2px}
      .tg-btn{padding:10px;border-radius:8px;border:1px solid var(--line-2);background:#16171c;color:#e6e7ea;font-size:11.5px;font-weight:800;transition:.15s}
      .tg-btn:hover{background:var(--panel-2)}
      .tg-btn.primary{background:#229ED9;border-color:#229ED9;color:#fff}
      .tg-btn.primary:hover{background:#2baee8}
      .tg-btn:disabled{opacity:.6}
      .tg-queue{padding:0 14px 14px}
      .tg-q-head{font-size:10.5px;font-weight:800;color:var(--amber);margin-bottom:7px}
      .tg-q-list{display:grid;gap:5px;margin-bottom:8px}
      .tg-q-item{font-size:10.5px;color:var(--muted);padding:7px 9px;border-radius:6px;background:#121319;border:1px solid var(--line)}
      .tg-q-item b{color:#e6e7ea;text-transform:uppercase;font-size:9.5px;letter-spacing:.04em}
      .tg-q-item span{display:block;font-size:9.5px;color:var(--muted-2);margin-top:2px}
      @media(max-width:900px){.tg-btns{grid-template-columns:1fr}.tg-head{padding:12px}.tg-body{padding:0 12px 12px}}
    `;
    document.head.appendChild(st);
  }

  var _origSettings = renderSettings;
  renderSettings = function (host) { injectStyle(); _origSettings(host); };

  window.Telegram = { send: send, format: fmt, settings: renderSettings, config: read };
})();
