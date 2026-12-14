/* =====================================================================
   OYUN PORTAL — GİRİŞ / KAYIT  (sıfırdan yeniden yazıldı)
   ---------------------------------------------------------------------
   TEK ADIM kayıt: tüm alanlar aynı ekranda, hepsi görünür.
   Böylece "gizli adımdaki alan okunamıyor" sorunu kökten biter.

   Sunucu: api-worker.js  (Cloudflare Worker + KV)
     POST /kayit   { name, email, phone, pass }
     POST /giris   { kimlik, pass }
   ===================================================================== */
(function () {
  "use strict";

  /* ---------------- sabitler ---------------- */
  var API = "https://melos-telegram.ut380806.workers.dev";
  var KEY_USER = "op_user";   // { uid, name, email, phone, createdAt }

  /* ---------------- durum ---------------- */
  var state = {
    mode: "login",   // "login" | "register"
    user: null,
    busy: false
  };

  /* ---------------- yardımcılar ---------------- */
  function $(id) { return document.getElementById(id); }

  function val(id) {
    var el = $(id);
    return el ? String(el.value == null ? "" : el.value) : "";
  }

  function digits(v) { return String(v || "").replace(/[^0-9]/g, ""); }

  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function validEmail(v) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || "").trim());
  }

  function validPhone(v) {
    return digits(v).length >= 10;
  }

  function validPass(v) {
    return String(v || "").length >= 6;
  }

  /* ---------------- kullanıcı saklama ---------------- */
  function getUser() {
    try { return JSON.parse(localStorage.getItem(KEY_USER) || "null"); } catch (e) { return null; }
  }

  function saveUser(u) {
    try { localStorage.setItem(KEY_USER, JSON.stringify(u)); } catch (e) {}
    state.user = u;
  }

  function clearUser() {
    try {
      localStorage.removeItem(KEY_USER);
      localStorage.removeItem("op_pending");   // eski sürümden kalan artık
    } catch (e) {}
    state.user = null;
  }

  /* ---------------- toast ---------------- */
  function toast(msg, kind) {
    var t = $("toast");
    if (!t) {
      t = document.createElement("div");
      t.id = "toast";
      t.className = "toast";
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.className = "toast show" + (kind ? " " + kind : "");
    clearTimeout(t._timer);
    t._timer = setTimeout(function () { t.className = "toast"; }, 3600);
  }

  /* ---------------- alan hataları ---------------- */
  function setErr(id, msg) {
    var el = $(id);
    if (!el) return;
    el.textContent = msg || "";
  }

  function clearErrs() {
    ["liErr", "rgNameErr", "rgEmailErr", "rgPhoneErr", "rgPassErr", "rgPass2Err", "rgTermsErr"]
      .forEach(function (id) { setErr(id, ""); });
  }

  /* ---------------- HTML: giriş ---------------- */
  function htmlLogin() {
    return '' +
    '<div class="auth-card">' +
      '<div class="auth-head">' +
        '<div class="auth-brand"><em>OYUN</em>PORTAL<span>.</span></div>' +
        '<h1>Giriş yap</h1>' +
        '<p>Hesabına e-posta veya telefon numaranla gir.</p>' +
      '</div>' +

      '<div class="auth-tabs" role="tablist">' +
        '<button type="button" class="is-active" data-mode="login" role="tab" aria-selected="true">Giriş yap</button>' +
        '<button type="button" data-mode="register" role="tab" aria-selected="false">Kayıt ol</button>' +
      '</div>' +

      '<form id="loginForm" novalidate autocomplete="on">' +
        '<div class="field">' +
          '<label for="liId">E-posta veya telefon</label>' +
          '<input id="liId" type="text" inputmode="email" autocomplete="username" placeholder="ornek@gmail.com">' +
          '<span class="field-err" id="liErr"></span>' +
        '</div>' +
        '<div class="field">' +
          '<label for="liPass">Şifre</label>' +
          '<div class="pass-wrap">' +
            '<input id="liPass" type="password" autocomplete="current-password" placeholder="••••••••">' +
            '<button type="button" class="pass-toggle" data-pass="liPass" aria-label="Şifreyi göster">👁</button>' +
          '</div>' +
        '</div>' +
        '<button class="auth-submit" type="submit" id="liBtn">GİRİŞ YAP</button>' +
      '</form>' +

      '<p class="auth-note">Hesabın yok mu? Yukarıdan <b>Kayıt ol</b> sekmesine geç.</p>' +
    '</div>';
  }

  /* ---------------- HTML: kayıt (TEK ADIM) ---------------- */
  function htmlRegister() {
    return '' +
    '<div class="auth-card">' +
      '<div class="auth-head">' +
        '<div class="auth-brand"><em>OYUN</em>PORTAL<span>.</span></div>' +
        '<h1>Hesap oluştur</h1>' +
        '<p>Tüm bilgileri tek ekranda doldur, hemen başla.</p>' +
      '</div>' +

      '<div class="auth-tabs" role="tablist">' +
        '<button type="button" data-mode="login" role="tab" aria-selected="false">Giriş yap</button>' +
        '<button type="button" class="is-active" data-mode="register" role="tab" aria-selected="true">Kayıt ol</button>' +
      '</div>' +

      '<form id="registerForm" novalidate autocomplete="on">' +

        '<div class="field">' +
          '<label for="rgName">Ad Soyad</label>' +
          '<input id="rgName" type="text" autocomplete="name" placeholder="Adın Soyadın">' +
          '<span class="field-err" id="rgNameErr"></span>' +
        '</div>' +

        '<div class="field">' +
          '<label for="rgEmail">E-posta</label>' +
          '<input id="rgEmail" type="email" inputmode="email" autocomplete="email" placeholder="ornek@gmail.com">' +
          '<span class="field-err" id="rgEmailErr"></span>' +
        '</div>' +

        '<div class="field">' +
          '<label for="rgPhone">Telefon</label>' +
          '<div class="phone-wrap"><span class="cc">+90</span>' +
            '<input id="rgPhone" type="tel" inputmode="numeric" autocomplete="tel" placeholder="5XX XXX XX XX" maxlength="14">' +
          '</div>' +
          '<span class="field-err" id="rgPhoneErr"></span>' +
        '</div>' +

        '<div class="field">' +
          '<label for="rgPass">Şifre</label>' +
          '<div class="pass-wrap">' +
            '<input id="rgPass" type="password" autocomplete="new-password" placeholder="En az 6 karakter">' +
            '<button type="button" class="pass-toggle" data-pass="rgPass" aria-label="Şifreyi göster">👁</button>' +
          '</div>' +
          '<span class="field-err" id="rgPassErr"></span>' +
        '</div>' +

        '<div class="field">' +
          '<label for="rgPass2">Şifre (tekrar)</label>' +
          '<div class="pass-wrap">' +
            '<input id="rgPass2" type="password" autocomplete="new-password" placeholder="Şifreyi tekrar yaz">' +
            '<button type="button" class="pass-toggle" data-pass="rgPass2" aria-label="Şifreyi göster">👁</button>' +
          '</div>' +
          '<span class="field-err" id="rgPass2Err"></span>' +
        '</div>' +

        '<label class="check big"><input type="checkbox" id="rgTerms"> ' +
          '<span>Kullanım şartlarını ve gizlilik politikasını okudum, kabul ediyorum.</span></label>' +

        '<label class="check big"><input type="checkbox" id="rgAge"> ' +
          '<span>18 yaşından büyük olduğumu onaylıyorum.</span></label>' +

        '<span class="field-err" id="rgTermsErr"></span>' +

        '<button class="auth-submit" type="submit" id="rgBtn">HESABI OLUŞTUR</button>' +
      '</form>' +

      '<p class="auth-note">Zaten hesabın var mı? Yukarıdan <b>Giriş yap</b> sekmesine geç.</p>' +
    '</div>';
  }

  /* ---------------- HTML: giriş yapılmış ---------------- */
  function htmlLoggedIn(u) {
    var ad = String(u.name || u.email || "").trim();
    var ilk = ad ? ad.charAt(0).toUpperCase() : "?";
    var uye = u.createdAt ? new Date(u.createdAt).toLocaleDateString("tr-TR") : "—";

    return '' +
    '<div class="auth-card">' +
      '<div class="auth-head center">' +
        '<div class="avatar">' + esc(ilk) + '</div>' +
        '<h1>Merhaba, ' + esc(ad.split(" ")[0] || "oyuncu") + '</h1>' +
        '<p>Hesabına giriş yapılmış.</p>' +
      '</div>' +

      '<div class="acc-rows">' +
        '<div class="acc-row"><span>👤</span><b>' + esc(ad) + '</b></div>' +
        (u.email ? '<div class="acc-row"><span>✉</span><b>' + esc(u.email) + '</b></div>' : '') +
        (u.phone ? '<div class="acc-row"><span>📱</span><b>' + esc(u.phone) + '</b></div>' : '') +
        '<div class="acc-row"><span>📅</span><b>Üyelik: ' + esc(uye) + '</b></div>' +
      '</div>' +

      '<a class="auth-submit" href="hesap.html" style="display:block;text-align:center;text-decoration:none">HESABIMA GİT</a>' +
      '<div class="auth-btns" style="margin-top:9px">' +
        '<button class="auth-submit ghost" type="button" data-act="logout">ÇIKIŞ YAP</button>' +
        '<a class="auth-submit ghost" href="index.html" style="display:grid;place-items:center;text-decoration:none">ANA SAYFA</a>' +
      '</div>' +
    '</div>';
  }

  /* ---------------- render ---------------- */
  function render() {
    var root = $("authRoot");
    if (!root) return;

    if (state.user) { root.innerHTML = htmlLoggedIn(state.user); bindLoggedIn(); return; }
    if (state.mode === "register") { root.innerHTML = htmlRegister(); bindTabs(); bindPassToggles(); return; }
    root.innerHTML = htmlLogin();
    bindTabs();
    bindPassToggles();
  }

  /* ---------------- sekmeler ---------------- */
  function bindTabs() {
    var root = $("authRoot");
    if (!root) return;
    root.querySelectorAll("[data-mode]").forEach(function (b) {
      b.addEventListener("click", function () {
        var m = b.getAttribute("data-mode");
        if (m === state.mode) return;
        state.mode = m;
        clearErrs();
        render();
      });
    });
  }

  /* ---------------- şifre göster/gizle ---------------- */
  function bindPassToggles() {
    var root = $("authRoot");
    if (!root) return;
    root.querySelectorAll("[data-pass]").forEach(function (b) {
      b.addEventListener("click", function () {
        var el = $(b.getAttribute("data-pass"));
        if (!el) return;
        el.type = el.type === "password" ? "text" : "password";
        b.textContent = el.type === "password" ? "👁" : "🙈";
      });
    });
  }

  /* ---------------- çıkış ---------------- */
  function bindLoggedIn() {
    var root = $("authRoot");
    if (!root) return;
    var b = root.querySelector('[data-act="logout"]');
    if (b) b.addEventListener("click", function () {
      clearUser();
      state.mode = "login";
      toast("Çıkış yapıldı", "ok");
      render();
      syncHeader();
    });
  }

  /* ---------------- KAYIT ---------------- */
  function doRegister() {
    if (state.busy) return;
    clearErrs();

    /* değerleri HER ZAMAN id ile oku — gizli/adım sorunu yok */
    var name = val("rgName").trim();
    var email = val("rgEmail").trim();
    var phone = digits(val("rgPhone"));
    var pass = val("rgPass");
    var pass2 = val("rgPass2");
    var terms = $("rgTerms");
    var age = $("rgAge");

    var ok = true;
    if (!name) { setErr("rgNameErr", "Adını yaz"); ok = false; }
    if (!validEmail(email)) { setErr("rgEmailErr", "Geçerli bir e-posta yaz — örnek: ad@gmail.com"); ok = false; }
    if (!validPhone(phone)) { setErr("rgPhoneErr", "Geçerli bir telefon numarası yaz (10 hane)"); ok = false; }
    if (!validPass(pass)) { setErr("rgPassErr", "Şifre en az 6 karakter olmalı"); ok = false; }
    if (pass !== pass2) { setErr("rgPass2Err", "Şifreler birbirini tutmuyor"); ok = false; }
    if (!terms || !terms.checked || !age || !age.checked) {
      setErr("rgTermsErr", "Devam etmek için iki kutuyu da işaretle");
      ok = false;
    }
    if (!ok) return;

    var btn = $("rgBtn");
    state.busy = true;
    if (btn) { btn.disabled = true; btn.textContent = "HESAP OLUŞTURULUYOR…"; }

    fetch(API + "/kayit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name, email: email, phone: phone, pass: pass })
    })
    .then(function (r) { return r.json().catch(function () { return {}; }); })
    .then(function (j) {
      state.busy = false;
      if (btn) { btn.disabled = false; btn.textContent = "HESABI OLUŞTUR"; }

      if (!j || !j.ok) {
        var m = (j && j.error) || "Kayıt yapılamadı, tekrar dene";
        if (/posta/i.test(m)) setErr("rgEmailErr", m);
        else if (/telefon/i.test(m)) setErr("rgPhoneErr", m);
        else if (/ifre/i.test(m)) setErr("rgPassErr", m);
        else setErr("rgTermsErr", m);
        toast(m, "warn");
        return;
      }

      var k = j.kullanici || {};
      saveUser({
        uid: k.uid, name: k.name, email: k.email, phone: k.phone,
        createdAt: k.createdAt || Date.now()
      });
      toast("Hesap oluşturuldu 🎉", "ok");
      render();
      syncHeader();
    })
    .catch(function (e) {
      state.busy = false;
      if (btn) { btn.disabled = false; btn.textContent = "HESABI OLUŞTUR"; }
      setErr("rgTermsErr", "Sunucuya ulaşılamadı — internetini kontrol et");
      console.warn("kayit hatasi:", e);
    });
  }

  /* ---------------- GİRİŞ ---------------- */
  function doLogin() {
    if (state.busy) return;
    clearErrs();

    var kimlik = val("liId").trim();
    var pass = val("liPass");

    if (kimlik.length < 3) { setErr("liErr", "E-posta veya telefonunu yaz"); return; }
    if (!validPass(pass)) { setErr("liErr", "Şifre en az 6 karakter olmalı"); return; }

    var btn = $("liBtn");
    state.busy = true;
    if (btn) { btn.disabled = true; btn.textContent = "GİRİŞ YAPILIYOR…"; }

    fetch(API + "/giris", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kimlik: kimlik, pass: pass })
    })
    .then(function (r) { return r.json().catch(function () { return {}; }); })
    .then(function (j) {
      state.busy = false;
      if (btn) { btn.disabled = false; btn.textContent = "GİRİŞ YAP"; }

      if (!j || !j.ok) {
        setErr("liErr", (j && j.error) || "Giriş yapılamadı");
        return;
      }

      var k = j.kullanici || {};
      saveUser({
        uid: k.uid, name: k.name, email: k.email, phone: k.phone,
        createdAt: k.createdAt || Date.now()
      });
      toast("Hoş geldin, " + (String(k.name || "").split(" ")[0] || "oyuncu") + "!", "ok");
      render();
      syncHeader();
    })
    .catch(function (e) {
      state.busy = false;
      if (btn) { btn.disabled = false; btn.textContent = "GİRİŞ YAP"; }
      setErr("liErr", "Sunucuya ulaşılamadı — internetini kontrol et");
      console.warn("giris hatasi:", e);
    });
  }

  /* ---------------- üst bardaki GİRİŞ butonu ---------------- */
  function syncHeader() {
    var u = state.user;
    document.querySelectorAll('a.action-btn[href="giris.html"]').forEach(function (b) {
      var t = b.textContent.trim().toUpperCase();
      if (t !== "GİRİŞ" && t !== "HESABIM") return;
      if (u) {
        var nm = String(u.name || u.email || "").split(" ")[0].split("@")[0];
        b.textContent = nm ? nm.toUpperCase() : "HESABIM";
        b.setAttribute("href", "hesap.html");
      }
    });
  }

  /* ---------------- olaylar ---------------- */
  function bindSubmit() {
    document.addEventListener("submit", function (e) {
      var f = e.target;
      if (!f || !f.id) return;
      if (f.id === "loginForm") { e.preventDefault(); doLogin(); return; }
      if (f.id === "registerForm") { e.preventDefault(); doRegister(); return; }
    });

    /* Enter ile gönderim (mobil klavye) */
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Enter") return;
      var t = e.target;
      if (!t || !t.id) return;
      if (t.id === "liPass") { e.preventDefault(); doLogin(); }
      if (t.id === "rgPass2") { e.preventDefault(); doRegister(); }
    });
  }

  /* ---------------- başlat ---------------- */
  function init() {
    state.user = getUser();

    /* eski sürümden kalan yarım kayıt varsa temizle */
    try { localStorage.removeItem("op_pending"); } catch (e) {}

    var q = new URLSearchParams(location.search);
    if (q.get("kayit") === "1" && !state.user) state.mode = "register";

    render();
    syncHeader();
  }

  /* ---------------- dışa aç ---------------- */
  window.Auth = {
    getUser: getUser,
    logout: function () { clearUser(); state.mode = "login"; render(); syncHeader(); },
    toast: toast,
    render: render,
    api: API
  };

  bindSubmit();

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
