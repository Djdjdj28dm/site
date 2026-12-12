/* ==========================================================================
   Oyun Portal — Cüzdan / Yatırım talebi akışı
   --------------------------------------------------------------------------
   MANTIK (gerçek sitelerdeki gibi):
   1) Kullanıcı tutar + yöntem seçer, "Yatırım Talebi Gönder" der
   2) Talep "BEKLİYOR" durumunda oluşur — bakiye DEĞİŞMEZ
   3) Telegram'a onay bildirimi gider
   4) Onaylanınca tutar bakiyeye eklenir, işlem geçmişine düşer

   ÖNEMLİ — GÜVENLİK:
   Onay kararı ASLA tarayıcıda verilmez. Site statik olduğu için onay
   sunucu tarafında (Cloudflare Worker) yapılır: Telegram'dan gelen
   /onayla <kod> komutunu Worker doğrular, sonucu siteye yazar.
   Tarayıcıya "onayla" yetkisi verilirse herkes konsoldan bakiye basar.
   ========================================================================== */
(function () {
  "use strict";

  var KEY_BAL = "op_balance";
  var KEY_TX = "op_tx";
  var KEY_REQ = "op_requests";     // bekleyen + tamamlanan talepler
  var KEY_CFG = "op_wallet_cfg";   // { endpoint }

  /* ---------- yardımcılar ---------- */
  function money(n) {
    return "₺" + Number(n || 0).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function readJSON(k, fb) {
    try { var v = JSON.parse(localStorage.getItem(k) || "null"); return v === null ? fb : v; }
    catch (e) { return fb; }
  }
  function writeJSON(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
  }

  function balance() {
    var v = localStorage.getItem(KEY_BAL);
    return v === null ? 0 : parseFloat(v) || 0;
  }
  function setBalance(v) {
    localStorage.setItem(KEY_BAL, String(Math.round(v * 100) / 100));
    broadcast();
  }
  function addTx(tx) {
    var list = readJSON(KEY_TX, []);
    list.unshift(tx);
    if (list.length > 200) list.length = 200;
    writeJSON(KEY_TX, list);
  }
  function requests() { return readJSON(KEY_REQ, []); }
  function saveRequests(r) { writeJSON(KEY_REQ, r); }

  /* sayfalar arası bakiye güncellemesi */
  function broadcast() {
    try {
      window.dispatchEvent(new CustomEvent("op:balance"));
    } catch (e) {}
    document.querySelectorAll("#balanceValue, #walletValue, [data-balance]").forEach(function (el) {
      el.textContent = money(balance());
    });
  }

  function cfg() { return readJSON(KEY_CFG, { endpoint: "" }); }
  function saveCfg(c) { writeJSON(KEY_CFG, c); }

  /* 6 haneli talep kodu */
  function requestCode() {
    var n = String(Math.floor(100000 + Math.random() * 900000));
    return n.slice(0, 3) + "-" + n.slice(3);
  }

  /* ---------- yatırım talebi ---------- */
  function createRequest(amount, method) {
    var req = {
      code: requestCode(),
      amount: Math.round(amount * 100) / 100,
      method: method,
      status: "pending",       // pending | approved | rejected
      createdAt: Date.now(),
      user: (function () {
        try {
          var u = JSON.parse(localStorage.getItem("op_user") || "null");
          return u ? { name: u.name, email: u.email, phone: u.phone } : null;
        } catch (e) { return null; }
      })()
    };
    var all = requests();
    all.unshift(req);
    if (all.length > 100) all.length = 100;
    saveRequests(all);
    return req;
  }

  /* Telegram'a onay bildirimi */
  function notifyTelegram(req) {
    var c = cfg();
    var text =
      "*💰 YATIRIM ONAY TALEBİ*\n\n" +
      "Tutar: *" + money(req.amount) + "*\n" +
      "Yöntem: " + req.method + "\n" +
      (req.user && req.user.name ? "Üye: " + req.user.name + "\n" : "") +
      (req.user && req.user.email ? "E-posta: " + req.user.email + "\n" : "") +
      "\nTalep kodu: `" + req.code + "`\n\n" +
      "✅ Onaylamak için: `/onayla " + req.code + "`\n" +
      "❌ Reddetmek için: `/reddet " + req.code + "`";

    if (!c.endpoint) {
      console.info("[cüzdan] gönderim adresi yok, Telegram bildirimi atlandı");
      return Promise.resolve({ ok: false, skipped: true, text: text });
    }
    return fetch(c.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "deposit", data: req, code: req.code, text: text })
    })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (j) { return j.ok === false ? { ok: false, error: j.error } : { ok: true }; })
      .catch(function (e) { return { ok: false, error: e.message }; });
  }

  /* ---------- onay işleme (sunucudan gelen) ---------- */
  var EXPIRY_MS = 15 * 60 * 1000;   // talep 15 dakika geçerli

  function applyDecision(code, approved) {
    var all = requests();
    var i = all.findIndex(function (r) { return r.code === code; });
    if (i === -1) return { ok: false, error: "Talep bulunamadı" };
    if (all[i].status !== "pending") return { ok: false, error: "Bu talep zaten işlenmiş" };
    if (Date.now() - all[i].createdAt > EXPIRY_MS) {
      all[i].status = "expired";
      saveRequests(all);
      return { ok: false, error: "Talebin süresi doldu" };
    }

    all[i].status = approved ? "approved" : "rejected";
    all[i].decidedAt = Date.now();
    saveRequests(all);

    if (approved) {
      setBalance(balance() + all[i].amount);
      addTx({
        type: "deposit",
        ico: "▣",
        name: "Yatırım · " + all[i].method,
        date: new Date().toLocaleString("tr-TR"),
        amount: "+" + money(all[i].amount),
        status: "TAMAMLANDI"
      });
    }
    renderWallet();
    return { ok: true, status: all[i].status };
  }

  /* ---------- bekleyen talebi iptal et ---------- */
  function cancelRequest(code) {
    var all = requests();
    var i = all.findIndex(function (r) { return r.code === code; });
    if (i === -1) return { ok: false, error: "Talep bulunamadı" };
    if (all[i].status !== "pending") return { ok: false, error: "Bu talep zaten işlenmiş" };
    all[i].status = "cancelled";
    all[i].decidedAt = Date.now();
    saveRequests(all);
    renderWallet();
    return { ok: true };
  }

  /* ---------- süresi dolan talepleri temizle ---------- */
  function expireOld() {
    var all = requests(), changed = false;
    all.forEach(function (r) {
      if (r.status === "pending" && Date.now() - r.createdAt > EXPIRY_MS) {
        r.status = "expired"; changed = true;
      }
    });
    if (changed) saveRequests(all);
  }

  /* ---------- sunucudaki kararı çek ---------- */
  function pollDecisions() {
    var c = cfg();
    if (!c.endpoint) return Promise.resolve({ checked: 0 });
    var pend = requests().filter(function (r) { return r.status === "pending"; });
    if (!pend.length) return Promise.resolve({ checked: 0 });

    var base = c.endpoint.replace(/\/$/, "");
    var jobs = pend.map(function (r) {
      return fetch(base + "/durum?kod=" + encodeURIComponent(r.code), { method: "GET" })
        .then(function (res) { return res.json(); })
        .then(function (j) {
          if (j && j.ok && j.decided && j.decision) {
            applyDecision(r.code, !!j.decision.approved);
            return true;
          }
          return false;
        })
        .catch(function () { return false; });
    });
    return Promise.all(jobs).then(function (arr) {
      return { checked: arr.length, applied: arr.filter(Boolean).length };
    });
  }

  /* ======================================================================
     ARAYÜZ — yatırım modalı
     ====================================================================== */
  var METHODS = [
    { id: "kart", label: "Kredi / Banka Kartı", ico: "▣", min: 50, max: 20000 },
    { id: "havale", label: "Havale / EFT", ico: "↔", min: 100, max: 50000 },
    { id: "kripto", label: "Dijital Varlık", ico: "◉", min: 200, max: 100000 }
  ];
  var QUICK = [100, 250, 500, 1000, 2500, 5000];

  function depositModalHTML() {
    var pending = requests().filter(function (r) { return r.status === "pending"; });
    var pendNote = pending.length
      ? '<div class="dep-pending">⏳ Onay bekleyen ' + pending.length + ' talebin var. Yeni talep göndermeden önce onaylanmasını bekle.</div>'
      : "";

    return '' +
    '<p class="modal-note" style="margin-top:0">Yatırım talebi oluştur. Tutar, Telegram\'dan onaylandıktan sonra bakiyene eklenir.</p>' +
    pendNote +
    '<div class="dep-bal"><span>Mevcut bakiye</span><b data-balance>' + money(balance()) + '</b></div>' +

    '<div class="modal-label">Yöntem</div>' +
    '<div class="dep-methods" id="depMethods">' +
      METHODS.map(function (m, i) {
        return '<button type="button" class="dep-m' + (i === 0 ? " is-active" : "") + '" data-m="' + m.id + '">' +
                 '<i>' + m.ico + '</i><span>' + m.label + '</span>' +
                 '<small>' + money(m.min) + ' – ' + money(m.max) + '</small></button>';
      }).join("") +
    '</div>' +

    '<div class="modal-label">Tutar</div>' +
    '<div class="dep-quick" id="depQuick">' +
      QUICK.map(function (v) { return '<button type="button" data-amt="' + v + '">' + v.toLocaleString("tr-TR") + '</button>'; }).join("") +
    '</div>' +
    '<div class="dep-amount">' +
      '<span>₺</span>' +
      '<input id="depAmount" type="text" inputmode="numeric" placeholder="0" autocomplete="off">' +
    '</div>' +
    '<div class="field-err" id="depErr"></div>' +

    '<button class="btn btn-primary" id="depSubmit" style="width:100%;height:46px;margin-top:14px">YATIRIM TALEBİ GÖNDER</button>' +
    '<p class="modal-note" style="margin-top:10px">Talep gönderildiğinde bakiyen değişmez. Onay bildirimi Telegram\'a düşer; ' +
      'onaylanınca tutar hesabına eklenir.</p>';
  }

  function bindDepositModal(root) {
    if (!root) return;
    var method = METHODS[0].id;
    var amountEl = root.querySelector("#depAmount");
    var errEl = root.querySelector("#depErr");
    var submit = root.querySelector("#depSubmit");

    function fmtInput() {
      var d = amountEl.value.replace(/[^\d]/g, "").slice(0, 7);
      amountEl.value = d ? Number(d).toLocaleString("tr-TR") : "";
    }
    function setErr(m) { if (errEl) errEl.textContent = m || ""; }

    root.querySelector("#depMethods").addEventListener("click", function (e) {
      var b = e.target.closest("[data-m]");
      if (!b) return;
      method = b.dataset.m;
      root.querySelectorAll(".dep-m").forEach(function (x) { x.classList.toggle("is-active", x === b); });
      setErr("");
    });

    root.querySelector("#depQuick").addEventListener("click", function (e) {
      var b = e.target.closest("[data-amt]");
      if (!b) return;
      amountEl.value = Number(b.dataset.amt).toLocaleString("tr-TR");
      setErr("");
    });

    amountEl.addEventListener("input", function () { fmtInput(); setErr(""); });

    submit.addEventListener("click", function () {
      var val = parseFloat(String(amountEl.value).replace(/[^\d]/g, "")) || 0;
      var m = METHODS.filter(function (x) { return x.id === method; })[0];

      var openReq = requests().filter(function (r) { return r.status === "pending"; });
      if (openReq.length >= 3) {
        setErr("Aynı anda en fazla 3 bekleyen talep olabilir. Öncekilerin onaylanmasını bekle.");
        return;
      }
      if (!val) { setErr("Bir tutar gir"); return; }
      if (val < m.min) { setErr("Bu yöntem için en az " + money(m.min)); return; }
      if (val > m.max) { setErr("Bu yöntem için en fazla " + money(m.max)); return; }

      submit.disabled = true;
      submit.textContent = "GÖNDERİLİYOR…";

      var req = createRequest(val, m.label);
      notifyTelegram(req).then(function (r) {
        submit.disabled = false;
        submit.textContent = "YATIRIM TALEBİ GÖNDER";
        renderWallet();
        renderRequests();
        showRequestSent(req, r);
      });
    });
  }

  function showRequestSent(req, result) {
    var box = document.getElementById("modalContent");
    if (!box) return;
    var okMsg = result && result.ok
      ? '<p class="dep-ok">✅ Onay bildirimi Telegram\'a gönderildi. Onaylanınca tutar hesabına eklenecek.</p>'
      : '<p class="dep-warn">⚠️ Telegram bildirimi gönderilemedi (gönderim adresi tanımlı değil). ' +
        'Talep yine de oluşturuldu; onay için aşağıdaki kodu kullan.</p>';

    box.innerHTML =
      '<div class="dep-sent">' +
        '<div class="dep-sent-ico">⏳</div>' +
        '<h3>Talebin alındı</h3>' +
        '<p>Yatırım talebin onay bekliyor. Bu sırada bakiyen değişmez.</p>' +
        '<div class="dep-code"><span>TALEP KODU</span><b>' + req.code + '</b></div>' +
        '<div class="dep-sent-row"><span>Tutar</span><b>' + money(req.amount) + '</b></div>' +
        '<div class="dep-sent-row"><span>Yöntem</span><b>' + req.method + '</b></div>' +
        okMsg +
      '</div>' +
      '<button class="btn" id="depDone" style="width:100%;height:42px;margin-top:12px">KAPAT</button>';
    var d = box.querySelector("#depDone");
    if (d) d.addEventListener("click", function () {
      var m = document.getElementById("modal");
      if (m) m.classList.remove("open");
    });
  }

  /* ======================================================================
     ARAYÜZ — cüzdan ve talep listesi
     ====================================================================== */
  function renderWallet() {
    document.querySelectorAll("#walletValue, [data-balance]").forEach(function (el) {
      el.textContent = money(balance());
    });
    var pend = requests().filter(function (r) { return r.status === "pending"; });
    var host = document.getElementById("pendingBox");
    if (!host) return;
    if (!pend.length) { host.innerHTML = ""; host.style.display = "none"; return; }
    host.style.display = "block";
    host.innerHTML =
      '<div class="pend-head">⏳ Onay bekleyen talepler (' + pend.length + ')</div>' +
      pend.map(function (r) {
        return '<div class="pend-row">' +
          '<span class="pend-code">' + r.code + '</span>' +
          '<span class="pend-amt">' + money(r.amount) + '</span>' +
          '<span class="pend-m">' + r.method + '</span>' +
          '<span class="pend-st">ONAY BEKLİYOR</span>' +
        '</div>';
      }).join("");
  }

  function renderRequests() {
    renderWallet();
    var host = document.getElementById("txList");
    if (!host || !document.getElementById("txFromWallet")) return;
    /* hesap.html'in kendi listesi varsa oraya karışmayız */
  }

  /* ======================================================================
     ARAYÜZ — cüzdan ayarları (gönderim adresi)
     ====================================================================== */
  function settingsHTML() {
    var c = cfg();
    return '' +
      '<p class="modal-note" style="margin-top:0">Telegram onay bildirimlerinin gönderileceği adres. ' +
        'Aynı adres giriş/kayıt bildirimleri için de kullanılır.</p>' +
      '<div class="modal-label">Gönderim adresi (HTTPS)</div>' +
      '<input class="demo-field" id="walEndpoint" type="url" placeholder="https://ornek.workers.dev" value="' + (c.endpoint || "") + '">' +
      '<p class="modal-note">Adres tanımlı değilse talepler yine oluşur ama Telegram bildirimi gitmez. ' +
        'Kurulum için giris.html sayfasındaki Telegram kartına bak.</p>' +
      '<button class="btn btn-primary" id="walSave" style="width:100%;height:42px;margin-top:10px">KAYDET</button>';
  }

  function bindSettings(root) {
    if (!root) return;
    var save = root.querySelector("#walSave");
    if (!save) return;
    save.addEventListener("click", function () {
      var ep = (root.querySelector("#walEndpoint").value || "").trim();
      if (ep && !/^https:\/\/[^\s]+$/i.test(ep)) { alert("https:// ile başlayan geçerli bir adres yaz."); return; }
      saveCfg({ endpoint: ep });
      alert("Kaydedildi.");
    });
  }

  /* ======================================================================
     DIŞA AÇILAN API
     ====================================================================== */
  window.Wallet = {
    balance: balance,
    setBalance: setBalance,
    money: money,
    addTx: addTx,
    txList: function () { return readJSON(KEY_TX, []); },
    requests: requests,
    createRequest: createRequest,
    applyDecision: applyDecision,
    cancelRequest: cancelRequest,
    pollDecisions: pollDecisions,
    expireOld: expireOld,
    depositModalHTML: depositModalHTML,
    bindDepositModal: bindDepositModal,
    settingsHTML: settingsHTML,
    bindSettings: bindSettings,
    renderWallet: renderWallet,
    config: cfg,
    saveConfig: saveCfg
  };

  document.addEventListener("DOMContentLoaded", function () {
    expireOld();
    broadcast();
    renderWallet();
    // bekleyen talep varsa 20 saniyede bir sunucuya sor
    pollDecisions();
    setInterval(function () {
      var pend = requests().filter(function (r) { return r.status === "pending"; });
      if (pend.length) pollDecisions();
    }, 20000);
  });
})();
