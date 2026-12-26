/* ==========================================================================
   Öz Milli Bet — Cüzdan / Yatırım talebi akışı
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
  var KEY_CFG = "op_wallet_cfg";   // { endpoint, remote, holder, bank, ibanRaw }

  /* ==========================================================================
     ORTAK VERİ KATMANI
     remote tanımlıysa talep SUNUCUYA yazılır → her cihaz aynı listeyi görür.
     remote yoksa localStorage'a yazılır (tek cihaz).
     Müşteri hiçbir şey kurmaz, ekstra bilgi girmez — sadece formu doldurur.
     ========================================================================== */
  /* Sunucu adresi — her müşteride hazır, ayar gerekmez */
  var VARSAYILAN_API = "https://melos-telegram.ut380806.workers.dev";

  function remote() {
    var c = readJSON(KEY_CFG, {});
    return (c.remote || VARSAYILAN_API).replace(/\/$/, "");
  }

  function postRequest(req) {
    var base = remote();
    if (!base) return Promise.resolve({ ok: false, local: true });
    return fetch(base + "/talep", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req)
    })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (j) { return { ok: true, remote: true, json: j }; })
      .catch(function (e) { return { ok: false, error: e.message }; });
  }

  /* talebin sunucudaki durumunu sor */
  function fetchStatus(code) {
    var base = remote();
    if (!base) return Promise.resolve(null);
    return fetch(base + "/talep/" + encodeURIComponent(code))
      .then(function (r) { return r.json(); })
      .then(function (j) { return j && j.talep ? j.talep : null; })
      .catch(function () { return null; });
  }

  /* ==========================================================================
     HAVALE HESABI — buradan değiştirilir
     ibanRaw: TR + 24 hane (toplam 26 karakter, TR IBAN standardı)
     ========================================================================== */
  var DEFAULT_PAYEE = {
    holder: "Umut Turan",
    bank: "Yapı Kredi",
    ibanRaw: "TR1213123131313131"
  };

  /* ibanRaw -> "TR12 1312 3131 3131 31" biçimi */
  function fmtIban(raw) {
    var r = String(raw || "").replace(/\s+/g, "").toUpperCase();
    return r.replace(/(.{4})/g, "$1 ").trim();
  }

  function payee() {
    var c = readJSON(KEY_CFG, {});
    return {
      holder: c.holder || DEFAULT_PAYEE.holder,
      bank: c.bank || DEFAULT_PAYEE.bank,
      ibanRaw: c.ibanRaw || DEFAULT_PAYEE.ibanRaw,
      iban: fmtIban(c.ibanRaw || DEFAULT_PAYEE.ibanRaw)
    };
  }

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

  /* ---------------------------------------------------------------------
     BAKİYE
     Kaynak SUNUCUDUR (Worker /bakiye). localStorage yalnızca son bilinen
     değeri tutar; sayfa açılırken ve her 30 saniyede sunucudan tazelenir.
     Böylece konsoldan localStorage'a yazmak bakiyeyi artırmaz.
     --------------------------------------------------------------------- */
  var sunucuBakiye = null;     // { bakiye, toplam, bekleyenCekim }

  function balance() {
    if (sunucuBakiye && typeof sunucuBakiye.bakiye === "number") return sunucuBakiye.bakiye;
    var v = localStorage.getItem(KEY_BAL);
    return v === null ? 0 : parseFloat(v) || 0;
  }
  function setBalance(v) {
    var n = Math.round(v * 100) / 100;
    localStorage.setItem(KEY_BAL, String(n));
    if (sunucuBakiye) sunucuBakiye.bakiye = n;
    broadcast();
  }
  function bakiyeUygula(j) {
    if (!j || !j.ok) return false;
    /* sunucudan gelen değer geçerli sayılır */
    sunucuBakiye = {
      bakiye: Number(j.bakiye) || 0,
      toplam: Number(j.toplam) || 0,
      bekleyenCekim: Number(j.bekleyenCekim) || 0
    };
    localStorage.setItem(KEY_BAL, String(sunucuBakiye.bakiye));
    broadcast();
    return true;
  }
  function bakiyeTazele() {
    var u = aktifKullanici();
    if (!u || !u.uid) return Promise.resolve(false);
    /* Giriş yapılmış: bu tarayıcıda kalan eski (misafir) bakiye artık
       kullanılmaz — bakiye yalnızca sunucudaki hesaptan gelir. */
    if (!localStorage.getItem("op_bakiye_sunucu")) {
      localStorage.setItem("op_bakiye_sunucu", "1");
      localStorage.setItem(KEY_BAL, "0");
      sunucuBakiye = null;
    }
    return fetch(remote() + "/bakiye?uid=" + encodeURIComponent(u.uid))
      .then(function (r) { return r.json(); })
      .then(function (j) { return bakiyeUygula(j); })
      .catch(function () { return false; });
  }
  /* ---------- SUNUCU HAREKET GEÇMİŞİ ----------
     Bahis, slot, casino ve kupon hareketleri Worker'da tutulur.
     Buradan çekilip işlem geçmişine eklenir. */
  var hareketOnbellek = [];

  function hareketCek() {
    var u = aktifKullanici();
    if (!u || !u.uid) return Promise.resolve([]);
    return fetch(remote() + "/hareketler?uid=" + encodeURIComponent(u.uid))
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.ok && Array.isArray(j.hareketler)) hareketOnbellek = j.hareketler;
        return hareketOnbellek;
      })
      .catch(function () { return hareketOnbellek; });
  }

  function hareketler() { return hareketOnbellek; }

  /* ---------- BONUS KODU ---------- */
  function bonusKullan(kod) {
    var u = aktifKullanici();
    if (!u || !u.uid) return Promise.resolve({ ok: false, error: "Giriş yapman gerekiyor" });
    kod = String(kod || "").trim().toUpperCase();
    if (!kod) return Promise.resolve({ ok: false, error: "Kod gir" });
    return fetch(remote() + "/bonus", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ uid: u.uid, kod: kod })
    })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.ok) bakiyeTazele();
        return j || { ok: false, error: "Sunucu yanıt vermedi" };
      })
      .catch(function () { return { ok: false, error: "Sunucuya ulaşılamadı" }; });
  }

  function aktifKullanici() {
    try { return JSON.parse(localStorage.getItem("op_user") || "null"); } catch (e) { return null; }
  }

  /* Giriş yapılmışsa bakiye sunucudadır (misafirde yerel kalır) */
  function sunucuModu() {
    var u = aktifKullanici();
    return !!(u && u.uid);
  }

  /* ---------- BAKİYE HAREKETİ (bahis / slot / casino) ----------
     Sunucu modunda bakiye Worker'da işlenir. Yerel olarak yazılmaz.
     ekran: iyimser (optimistic) güncelleme, cevap gelince tazelenir. */
  function oyunIslem(tutar, kaynak, aciklama) {
    var u = aktifKullanici();
    if (!u || !u.uid) {
      // misafir: yerel
      setBalance(balance() + tutar);
      return Promise.resolve({ ok: true, yerel: true });
    }
    if (sunucuBakiye) sunucuBakiye.bakiye = Math.round((sunucuBakiye.bakiye + tutar) * 100) / 100;
    broadcast();
    return fetch(remote() + "/oyun-islem", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        uid: u.uid,
        amount: Math.round(tutar * 100) / 100,
        kaynak: kaynak || "oyun",
        aciklama: aciklama || ""
      })
    })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (j) {
        if (j && j.ok) bakiyeUygula(j);
        else bakiyeTazele();
        return j || { ok: false };
      })
      .catch(function (e) {
        bakiyeTazele();
        return { ok: false, error: e.message };
      });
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
  function createRequest(amount, method, extra, tur) {
    extra = extra || {};
    var req = {
      tur: tur === "cek" ? "cek" : "yatirim",
      code: requestCode(),
      amount: Math.round(amount * 100) / 100,
      method: method,
      sender: extra.sender || "",
      iban: extra.iban || "",
      ref: extra.ref || "",
      status: "pending",       // pending | approved | rejected
      createdAt: Date.now(),
      uid: (function () {
        var u = aktifKullanici();
        return u && u.uid ? u.uid : "";
      })(),
      user: (function () {
        var u = aktifKullanici();
        return u ? { name: u.name, email: u.email, phone: u.phone } : null;
      })()
    };
    var all = requests();
    all.unshift(req);
    if (all.length > 100) all.length = 100;
    saveRequests(all);
    req._remote = postRequest(req);   // sunucuya yolla (varsa)
    yonetimeBildir(req);              // Telegram'a haber ver (ayarlıysa)
    return req;
  }

  /* ---------- yönetime Telegram bildirimi ---------- */
  /* Sorumlu oyun limiti: günlük yatırım üst sınırı aşıldı mı? */
  function limitAsildi(tutar) {
    var lim = {};
    try { lim = JSON.parse(localStorage.getItem("op_limitler") || "{}") || {}; } catch (e) { lim = {}; }
    var gunluk = parseInt(lim.yatirim, 10) || 0;
    if (!gunluk) return null;                      // limitsiz
    var bugun = new Date().toISOString().slice(0, 10);
    var kayit = {};
    try { kayit = JSON.parse(localStorage.getItem("op_limit_gun") || "{}") || {}; } catch (e) { kayit = {}; }
    if (kayit.gun !== bugun) kayit = { gun: bugun, toplam: 0 };
    var yeniToplam = (Number(kayit.toplam) || 0) + (Number(tutar) || 0);
    if (yeniToplam > gunluk) {
      return "Günlük yatırım limitini aştın (₺" + gunluk.toLocaleString("tr-TR") + "). " +
             "Bugün en fazla ₺" + Math.max(0, gunluk - (Number(kayit.toplam) || 0)).toLocaleString("tr-TR") + " yatırabilirsin.";
    }
    return null;
  }

  function limitIsle(tutar) {
    var bugun = new Date().toISOString().slice(0, 10);
    var kayit = {};
    try { kayit = JSON.parse(localStorage.getItem("op_limit_gun") || "{}") || {}; } catch (e) { kayit = {}; }
    if (kayit.gun !== bugun) kayit = { gun: bugun, toplam: 0 };
    kayit.toplam = (Number(kayit.toplam) || 0) + (Number(tutar) || 0);
    try { localStorage.setItem("op_limit_gun", JSON.stringify(kayit)); } catch (e) {}
  }

  function yonetimeBildir(req) {
    if (!req) return;
    var u = req.user || {};
    var satirlar = [
      (req.tur === "cek" ? "ÇEKİM" : "YATIRIM") + " talebi",
      "Kod: " + req.code,
      "Tutar: " + money(req.amount),
      "Yöntem: " + (req.method || "—"),
      "Gönderen: " + (req.sender || u.name || "—")
    ];
    if (req.iban) satirlar.push("IBAN: " + req.iban);
    if (req.ref) satirlar.push("Referans: " + req.ref);
    if (u.email) satirlar.push("Hesap: " + u.email);
    fetch(remote() + "/bildirim", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ baslik: "💰 " + (req.tur === "cek" ? "Çekim" : "Yatırım") + " talebi", satirlar: satirlar })
    }).catch(function () { /* bildirim gitmese de talep duruyor */ });
  }

  /* Telegram'a onay bildirimi */
  function notifyTelegram(req) {
    var c = cfg();
    var u = req.user || {};
    var text =
      "💰 *YATIRIM BİLDİRİMİ*\n" +
      "━━━━━━━━━━━━━━━━\n" +
      "*Gönderen:* " + (req.sender || u.name || "—") + "\n" +
      "*Tutar:* " + money(req.amount) + "\n" +
      "*Yöntem:* " + req.method + "\n" +
      (req.ref ? "*Referans:* " + req.ref + "\n" : "") +
      "━━━━━━━━━━━━━━━━\n" +
      "*Giden hesap:*\n" +
      payee().holder + "\n" +
      payee().bank + "\n" +
      "`" + payee().ibanRaw + "`\n" +
      "━━━━━━━━━━━━━━━━\n" +
      (u.email ? "Üye: " + u.email + "\n" : "") +
      (u.phone ? "Tel: +90 " + u.phone + "\n" : "") +
      "\n*Talep kodu:* `" + req.code + "`\n\n" +
      "Parayı kontrol ettiysen:\n" +
      "✅ `/onayla " + req.code + "`\n" +
      "❌ `/reddet " + req.code + "`";

    // Talep zaten yönetim paneline düştü (localStorage). Telegram opsiyonel.
    if (!c.endpoint) {
      console.info("[cüzdan] talep panele kaydedildi; Telegram kapalı");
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

    var cekimMi = all[i].tur === "cek";

    /* Bakiye sunucuda işlenir (Worker /karar). Burada yalnızca işlem
       geçmişine satır düşülür, sonra sunucudaki bakiye tazelenir. */
    if (approved) {
      if (cekimMi) {
        addTx({
          type: "withdraw",
          ico: "⇪",
          name: "Çekim · " + (all[i].method || "Havale"),
          date: new Date().toLocaleString("tr-TR"),
          amount: "−" + money(all[i].amount),
          status: "TAMAMLANDI"
        });
      } else {
        addTx({
          type: "deposit",
          ico: "▣",
          name: "Yatırım · " + all[i].method,
          date: new Date().toLocaleString("tr-TR"),
          amount: "+" + money(all[i].amount),
          status: "TAMAMLANDI"
        });
      }
    } else if (cekimMi) {
      addTx({
        type: "deposit",
        ico: "↩",
        name: "Çekim reddi · iade",
        date: new Date().toLocaleString("tr-TR"),
        amount: "+" + money(all[i].amount),
        status: "İADE"
      });
    }
    bakiyeTazele();
    renderWallet();
    /* kullanıcıya haber ver */
    var durumMetni = approved
      ? (cekimMi ? "Çekim talebin onaylandı." : "Yatırımın onaylandı, bakiyene eklendi.")
      : (cekimMi ? "Çekim talebin reddedildi, tutar bakiyene iade edildi." : "Yatırım talebin reddedildi.");
    if (window.OP && OP.ui && OP.ui.toast) OP.ui.toast(durumMetni, approved ? "ok" : "warn");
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

  /* ---------- çekim talebi (bakiyeden düşer, sunucuya gider) ---------- */
  function createWithdraw(amount, method, extra) {
    amount = Math.round(Number(amount) * 100) / 100;
    if (!amount || amount < 1) return { ok: false, error: "Geçersiz tutar" };
    if (amount > balance()) return { ok: false, error: "Bakiyenden fazla çekemezsin" };

    var req = createRequest(amount, method || "Havale / EFT", extra || {}, "cek");
    /* Bakiye burada düşülmez: sunucu, onaylanmamış çekim tutarını
       kendisi "ayrılmış" sayar ve /bakiye'de düşük gösterir. */
    bakiyeTazele();
    addTx({
      type: "withdraw",
      ico: "⇪",
      name: "Çekim talebi · onay bekliyor",
      date: new Date().toLocaleString("tr-TR"),
      amount: "−" + money(amount),
      status: "BEKLİYOR"
    });
    renderWallet();
    return { ok: true, req: req };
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
    var base = remote();          // varsayılan API dahil
    if (!base) return Promise.resolve({ checked: 0 });
    var pend = requests().filter(function (r) { return r.status === "pending"; });
    if (!pend.length) return Promise.resolve({ checked: 0 });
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
    '<p class="modal-note" style="margin-top:0">Aşağıdaki hesaba havale/EFT yap, sonra formu doldur. ' +
      'Ödeme hesabımıza ulaştığında kontrol edilip bakiyene eklenir.</p>' +
    pendNote +
    '<div class="dep-bal"><span>Mevcut bakiye</span><b data-balance>' + money(balance()) + '</b></div>' +

    /* --- havale bilgi kartı --- */
    '<div class="pay-box">' +
      '<div class="pay-head">💳 Havale / EFT ile yatır</div>' +
      '<div class="pay-row"><span>Hesap sahibi</span><b>' + payee().holder + '</b></div>' +
      '<div class="pay-row"><span>Banka</span><b>' + payee().bank + '</b></div>' +
      '<div class="pay-row iban"><span>IBAN</span>' +
        '<b id="payIban">' + payee().iban + '</b>' +
        '<button type="button" class="pay-copy" id="copyIban">KOPYALA</button>' +
      '</div>' +
      '<p class="pay-note">⚠️ Açıklama alanına <b>kullanıcı adını / e-postanı</b> yaz, eşleştirme buna göre yapılır.</p>' +
    '</div>' +

    '<div class="modal-label">Gönderen kişinin adı soyadı</div>' +
    '<input class="dep-input" id="depSender" type="text" placeholder="Örn: Umut Turan" autocomplete="name">' +

    '<div class="modal-label">Tutar</div>' +
    '<div class="dep-quick" id="depQuick">' +
      QUICK.map(function (v) { return '<button type="button" data-amt="' + v + '">' + v.toLocaleString("tr-TR") + '</button>'; }).join("") +
    '</div>' +
    '<div class="dep-amount">' +
      '<span>₺</span>' +
      '<input id="depAmount" type="text" inputmode="numeric" placeholder="0" autocomplete="off">' +
    '</div>' +

    '<div class="modal-label">Dekont / işlem referansı <small style="font-weight:600;color:var(--muted-2)">(isteğe bağlı)</small></div>' +
    '<input class="dep-input" id="depRef" type="text" placeholder="Örn: 1234567890" autocomplete="off">' +

    '<div class="field-err" id="depErr"></div>' +

    '<button class="btn btn-primary" id="depSubmit" style="width:100%;height:46px;margin-top:14px">YATIRIM BİLDİRİMİ GÖNDER</button>' +
    '<p class="modal-note" style="margin-top:10px">Bildirim gönderince bakiyen değişmez. Ödemeni kontrol edip onayladığımızda tutar hesabına eklenir.</p>';
  }

  function bindDepositModal(root) {
    if (!root) return;
    var amountEl = root.querySelector("#depAmount");
    var senderEl = root.querySelector("#depSender");
    var refEl = root.querySelector("#depRef");
    var errEl = root.querySelector("#depErr");
    var submit = root.querySelector("#depSubmit");

    /* IBAN kopyala */
    var copyBtn = root.querySelector("#copyIban");
    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        var done = function () {
          copyBtn.textContent = "KOPYALANDI ✓";
          setTimeout(function () { copyBtn.textContent = "KOPYALA"; }, 1800);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(payee().ibanRaw).then(done).catch(done);
        } else {
          var t = document.createElement("textarea");
          t.value = payee().ibanRaw; document.body.appendChild(t); t.select();
          try { document.execCommand("copy"); } catch (e) {}
          document.body.removeChild(t); done();
        }
      });
    }

    function fmtInput() {
      var d = amountEl.value.replace(/[^\d]/g, "").slice(0, 7);
      amountEl.value = d ? Number(d).toLocaleString("tr-TR") : "";
    }
    function setErr(m) { if (errEl) errEl.textContent = m || ""; }

    root.querySelector("#depQuick").addEventListener("click", function (e) {
      var b = e.target.closest("[data-amt]");
      if (!b) return;
      amountEl.value = Number(b.dataset.amt).toLocaleString("tr-TR");
      setErr("");
    });

    amountEl.addEventListener("input", function () { fmtInput(); setErr(""); });
    senderEl.addEventListener("input", function () { setErr(""); });

    submit.addEventListener("click", function () {
      var val = parseFloat(String(amountEl.value).replace(/[^\d]/g, "")) || 0;
      var sender = (senderEl.value || "").trim();

      if (sender.length < 5 || sender.indexOf(" ") === -1) {
        setErr("Gönderen kişinin adı ve soyadını yaz");
        senderEl.focus();
        return;
      }
      if (!val) { setErr("Bir tutar gir"); amountEl.focus(); return; }

      /* sorumlu oyun: günlük yatırım limiti */
      var limitHata = limitAsildi(val);
      if (limitHata) { setErr(limitHata); return; }
      if (val < 50) { setErr("En az " + money(50)); return; }
      if (val > 100000) { setErr("En fazla " + money(100000)); return; }

      var openReq = requests().filter(function (r) { return r.status === "pending"; });
      if (openReq.length >= 3) {
        setErr("Aynı anda en fazla 3 bekleyen bildirim olabilir.");
        return;
      }

      submit.disabled = true;
      submit.textContent = "GÖNDERİLİYOR…";

      var req = createRequest(val, "Havale / EFT", {
        sender: sender,
        ref: (refEl.value || "").trim()
      });
      limitIsle(val);   // günlük limit sayacına ekle

      Promise.all([req._remote || Promise.resolve(null), notifyTelegram(req)])
        .then(function (out) {
          submit.disabled = false;
          submit.textContent = "YATIRIM BİLDİRİMİ GÖNDER";
          renderWallet();
          showRequestSent(req, out[0], out[1]);
        });
    });
  }

  function showRequestSent(req, remoteResult, tgResult) {
    var box = document.getElementById("modalContent");
    if (!box) return;
    var okMsg;
    if (remoteResult && remoteResult.ok && remoteResult.remote) {
      okMsg = '<p class="dep-ok">✅ Bildirimin yönetime ulaştı. Onaylandığında tutar hesabına eklenir.</p>';
    } else if (remoteResult && remoteResult.remote) {
      okMsg = '<p class="dep-warn">⚠️ Sunucuya iletilemedi (' + (remoteResult.error || "bağlantı yok") + '). ' +
              'Talep bu cihaza kaydedildi; kod: <b>' + req.code + '</b></p>';
    } else if (tgResult && tgResult.ok) {
      okMsg = '<p class="dep-ok">✅ Bildirim yönetime ulaştı. Onaylandığında tutar hesabına eklenir.</p>';
    } else {
      okMsg = '<p class="dep-ok">✅ Bildirimin kaydedildi. Ödemen kontrol edilip onaylanınca tutar hesabına eklenir.</p>';
    }

    box.innerHTML =
      '<div class="dep-sent">' +
        '<div class="dep-sent-ico">⏳</div>' +
        '<h3>Talebin alındı</h3>' +
        '<p>Yatırım talebin onay bekliyor. Bu sırada bakiyen değişmez.</p>' +
        '<div class="dep-code"><span>TALEP KODU</span><b>' + req.code + '</b></div>' +
        '<div class="dep-sent-row"><span>Tutar</span><b>' + money(req.amount) + '</b></div>' +
        '<div class="dep-sent-row"><span>Yöntem</span><b>' + req.method + '</b></div>' +
        (req.sender ? '<div class="dep-sent-row"><span>Gönderen</span><b>' + req.sender + '</b></div>' : '') +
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
    var p = payee();
    return '' +
      '<p class="modal-note" style="margin-top:0">Havale ile yatırımda paranın gönderileceği hesap ve Telegram gönderim adresi.</p>' +

      '<div class="modal-label">Hesap sahibi</div>' +
      '<input class="dep-input" id="walHolder" type="text" placeholder="Ad Soyad" value="' + (p.holder || "") + '">' +

      '<div class="modal-label">Banka</div>' +
      '<input class="dep-input" id="walBank" type="text" placeholder="Banka adı" value="' + (p.bank || "") + '">' +

      '<div class="modal-label">IBAN</div>' +
      '<input class="dep-input" id="walIban" type="text" placeholder="TR00 0000 0000 0000 0000 0000 00" value="' + (p.iban || "") + '">' +
      '<p class="modal-note" style="margin-top:-6px">TR ile başlayan 26 haneli IBAN. Boşluklar otomatik temizlenir.</p>' +

      '<div class="modal-label">Telegram gönderim adresi (HTTPS)</div>' +
      '<input class="dep-input" id="walEndpoint" type="url" placeholder="https://ornek.workers.dev" value="' + (c.endpoint || "") + '">' +

      '<button class="btn btn-primary" id="walSave" style="width:100%;height:42px;margin-top:6px">KAYDET</button>' +
      '<a href="api-kurulum.html" class="btn btn-ghost" style="display:flex;width:100%;height:38px;align-items:center;justify-content:center;margin-top:8px;font-size:11.5px">⚙️ Worker nasıl kurulur? (adım adım)</a>' +
      '<p class="modal-note" style="margin-top:10px">Bu bilgiler yalnızca bu tarayıcıda saklanır.</p>';
  }

  function bindSettings(root) {
    if (!root) return;
    var save = root.querySelector("#walSave");
    if (!save) return;
    save.addEventListener("click", function () {
      var holder = (root.querySelector("#walHolder").value || "").trim();
      var bank = (root.querySelector("#walBank").value || "").trim();
      var iban = (root.querySelector("#walIban").value || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
      var ep = (root.querySelector("#walEndpoint").value || "").trim();

      if (iban) {
        if (!/^TR\d{24}$/.test(iban)) {
          alert("IBAN geçersiz: TR ile başlamalı ve toplam 26 karakter olmalı (TR + 24 rakam).\n\n" +
                "Şu an: " + iban + " (" + iban.length + " karakter)");
          return;
        }
      }
      if (ep && !/^https:\/\/[^\s]+$/i.test(ep)) {
        alert("Gönderim adresi https:// ile başlamalı.");
        return;
      }

      var old = cfg();
      saveCfg({
        endpoint: ep,
        holder: holder,
        bank: bank,
        ibanRaw: iban,
        enabled: old.enabled
      });
      alert("Kaydedildi. Havale kartında yeni bilgiler görünecek.");
    });
  }

  /* ======================================================================
     DIŞA AÇILAN API
     ====================================================================== */
  window.Wallet = {
    balance: balance,
    setBalance: setBalance,
    refresh: bakiyeTazele,
    server: function () { return sunucuBakiye; },
    sunucuModu: sunucuModu,
    oyunIslem: oyunIslem,
    hareketCek: hareketCek,
    hareketler: hareketler,
    bonusKullan: bonusKullan,
    limitAsildi: limitAsildi,
    limitIsle: limitIsle,
    money: money,
    addTx: addTx,
    txList: function () { return readJSON(KEY_TX, []); },
    requests: requests,
    createRequest: createRequest,
    createWithdraw: createWithdraw,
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

    // bakiye sunucudan gelir — sayfa açılışında hemen tazele
    bakiyeTazele().then(renderWallet);

    // bekleyen talep varsa 20 saniyede bir sunucuya sor
    pollDecisions();
    setInterval(function () {
      var pend = requests().filter(function (r) { return r.status === "pending"; });
      if (pend.length) pollDecisions();
      bakiyeTazele();
    }, 20000);

    // sekme öne gelince de tazele
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) bakiyeTazele();
    });
  });
})();
