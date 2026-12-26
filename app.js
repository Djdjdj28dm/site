/* ==========================================================================
   Öz Milli Bet — ortak veri + arayüz motoru
   Tüm sayfalar bu dosyayı kullanır: veri, kart üretimi, kupon, modal, menü.
   ========================================================================== */
(function () {
  "use strict";

  /* ======================================================================
     1. VERİ — site içeriği
     ====================================================================== */
  var SITE = {
    name: "Öz Milli Bet",
    demo: false
  };

  var SPORTS = [
    { key: "futbol", name: "Futbol", icon: "⚽", count: 128, page: "spor.html?s=futbol" },
    { key: "basketbol", name: "Basketbol", icon: "🏀", count: 54, page: "spor.html?s=basketbol" },
    { key: "tenis", name: "Tenis", icon: "🎾", count: 67, page: "spor.html?s=tenis" },
    { key: "voleybol", name: "Voleybol", icon: "🏐", count: 12, page: "spor.html?s=voleybol" },
    { key: "hokey", name: "Buz Hokeyi", icon: "🏒", count: 18, page: "spor.html?s=hokey" },
    { key: "masatenisi", name: "Masa Tenisi", icon: "🏓", count: 105, page: "spor.html?s=masatenisi" }
  ];

  var NAV = [
    { href: "index.html", label: "Ana Sayfa", icon: "⌂" },
    { href: "canli.html", label: "Canlı Bahis", icon: "⚡", badge: "CANLI", hot: true },
    { href: "spor.html", label: "Spor Bahisleri", icon: "⚽" },
    { href: "casino.html", label: "Canlı Casino", icon: "◎" },
    { href: "slot.html", label: "Slot Oyunları", icon: "🎰" },
    { href: "promosyonlar.html", label: "Promosyonlar", icon: "🎁", badge: "YENİ", hot: true },
    { href: "hesap.html", label: "Hesabım", icon: "👤" },
    { href: "hesap.html?sekme=islem", label: "İşlem Geçmişi", icon: "▤" },
    { href: "promosyonlar.html#turnuvalar", label: "Turnuvalar", icon: "🏆" },
    { href: "sorumlu-oyun.html", label: "Sorumlu Oyun", icon: "✚" }
  ];

  var CATEGORIES = [
    { label: "Futbol", href: "spor.html?s=futbol", icon: "⚽", active: true },
    { label: "Basketbol", href: "spor.html?s=basketbol", icon: "🏀" },
    { label: "Tenis", href: "spor.html?s=tenis", icon: "🎾" },
    { label: "Voleybol", href: "spor.html?s=voleybol", icon: "🏐" },
    { label: "Buz Hokeyi", href: "spor.html?s=hokey", icon: "🏒" },
    { label: "Masa Tenisi", href: "spor.html?s=masatenisi", icon: "🏓" },
    { divider: true },
    { label: "Canlı Bahis", href: "canli.html", icon: "⚡" },
    { label: "Canlı Casino", href: "casino.html", icon: "◎" },
    { label: "Slot", href: "slot.html", icon: "🎰" },
    { label: "eSpor", href: "spor.html?s=espor", icon: "🎮" }
  ];

  /* ---------- ligler ve maçlar ---------- */
  var LEAGUES = [
    {
      id: "superlig", name: "Süper Lig", country: "TR", icon: "🇹🇷", count: 9,
      matches: [
        { time: "20:00", day: "Bugün", home: "Takım A", away: "Takım B", odds: ["2.10", "3.40", "3.05"] },
        { time: "20:45", day: "Bugün", home: "Takım C", away: "Takım D", odds: ["1.75", "3.60", "4.20"], live: true, score: "1 - 0", minute: "63'" },
        { time: "22:00", day: "Bugün", home: "Takım E", away: "Takım F", odds: ["2.55", "3.20", "2.60"] }
      ]
    },
    {
      id: "premier", name: "Premier Lig", country: "EN", icon: "🏴", count: 10,
      matches: [
        { time: "19:30", day: "Bugün", home: "Takım G", away: "Takım H", odds: ["1.95", "3.50", "3.70"] },
        { time: "22:00", day: "Bugün", home: "Takım I", away: "Takım J", odds: ["2.30", "3.30", "2.85"] }
      ]
    },
    {
      id: "laliga", name: "La Liga", country: "ES", icon: "🇪🇸", count: 8,
      matches: [
        { time: "21:00", day: "Bugün", home: "Takım K", away: "Takım L", odds: ["1.60", "3.90", "5.10"] },
        { time: "23:00", day: "Bugün", home: "Takım M", away: "Takım N", odds: ["2.80", "3.15", "2.40"], live: true, score: "0 - 0", minute: "12'" }
      ]
    },
    {
      id: "seriea", name: "Serie A", country: "IT", icon: "🇮🇹", count: 7,
      matches: [
        { time: "20:45", day: "Bugün", home: "Takım O", away: "Takım P", odds: ["2.05", "3.25", "3.45"] }
      ]
    },
    {
      id: "basket", name: "Basketbol · EuroLeague", country: "EU", icon: "🏀", count: 6,
      matches: [
        { time: "20:30", day: "Bugün", home: "Takım Q", away: "Takım R", odds: ["1.90", "—", "1.95"] },
        { time: "21:15", day: "Bugün", home: "Takım S", away: "Takım T", odds: ["2.20", "—", "1.70"], live: true, score: "54 - 51", minute: "3. çeyrek" }
      ]
    },
    {
      id: "tenis", name: "Tenis · ATP", country: "INT", icon: "🎾", count: 5,
      matches: [
        { time: "15:00", day: "Bugün", home: "Takım U", away: "Takım V", odds: ["1.55", "—", "2.45"] }
      ]
    }
  ];

  /* ---------- oyunlar ---------- */
  var SLOTS = [
    { name: "Meyve Fırtınası", provider: "Pragmatic Play", emoji: "🍒", tone: "#b0343f" },
    { name: "Elmas Avı", provider: "NetEnt", emoji: "💎", tone: "#2f5fbd" },
    { name: "Altın Vadi", provider: "Play'n GO", emoji: "🏺", tone: "#8a5a1e" },
    { name: "Gizemli Kule", provider: "Pragmatic Play", emoji: "🔮", tone: "#5c3aa8" },
    { name: "Ejder Kapısı", provider: "Nolimit City", emoji: "🐉", tone: "#1e7a5f" },
    { name: "Ateş Hattı", provider: "NetEnt", emoji: "🔥", tone: "#a33b2a" },
    { name: "Derin Sular", provider: "Play'n GO", emoji: "⚓", tone: "#2b6a9c" },
    { name: "Kraliyet", provider: "Nolimit City", emoji: "👑", tone: "#7a2e8f" },
    { name: "Yıldız Tozu", provider: "Pragmatic Play", emoji: "⭐", tone: "#8a6a1e" },
    { name: "Buz Kristali", provider: "Pragmatic Play", emoji: "❄", tone: "#2f7a8a" },
    { name: "Mısır Hazinesi", provider: "NetEnt", emoji: "🏛", tone: "#8a5f2e" },
    { name: "Gezegen Turu", provider: "Pragmatic Play", emoji: "🪐", tone: "#3a4a8a" }
  ];

  var LIVE_GAMES = [
    { name: "Blackjack", sub: "Masa 1", emoji: "🃏", tone: "#8a2f3a" },
    { name: "Rulet", sub: "Masa 2", emoji: "🎡", tone: "#2f5f8a" },
    { name: "Baccarat", sub: "Masa 3", emoji: "🎴", tone: "#7a4a1e" },
    { name: "Poker", sub: "Masa 4", emoji: "♠", tone: "#3a7a4f" },
    { name: "Craps", sub: "Masa 5", emoji: "🎲", tone: "#6a2f8a" },
    { name: "Sic Bo", sub: "Masa 6", emoji: "💺", tone: "#8a2f5f" },
    { name: "Rulet VIP", sub: "Masa 7", emoji: "💠", tone: "#2a5a7a" },
    { name: "Blackjack VIP", sub: "Masa 8", emoji: "🂡", tone: "#7a2f4a" }
  ];

  var TOURNAMENTS = [
    { tag: "HAFTALIK", title: "Haftalık Ödül Havuzu", emoji: "🏆", tone: "#173d94" },
    { tag: "SLOT", title: "Slot Yarışı", emoji: "🎰", tone: "#8a1f5c" },
    { tag: "CANLI", title: "Canlı Casino Ligi", emoji: "🃏", tone: "#1e6b4f" },
    { tag: "YENİ", title: "Hızlı Oyun Serisi", emoji: "⚡", tone: "#7a4a12" },
    { tag: "VIP", title: "VIP Turnuvası", emoji: "👑", tone: "#3a2a8a" }
  ];

  var PROVIDERS = ["Pragmatic Play", "NetEnt", "Play'n GO", "Nolimit City"];

  /* ======================================================================
     2. YARDIMCILAR
     ====================================================================== */
  function el(html) {
    var t = document.createElement("template");
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }
  /* küçük bildirim balonu */
  function toast(mesaj, tur) {
    var t = document.getElementById("opToast");
    if (!t) {
      t = document.createElement("div");
      t.id = "opToast";
      t.className = "op-toast";
      document.body.appendChild(t);
    }
    t.textContent = mesaj || "";
    t.className = "op-toast is-on" + (tur ? " is-" + tur : "");
    clearTimeout(t._zaman);
    t._zaman = setTimeout(function () {
      t.className = "op-toast";
    }, 2800);
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  /* Canlı destek kanalı (Telegram). Kanal adresi hazır olduğunda url doldurulur,
     o zamana kadar destek formu kullanılır. */
  function destekKanali() {
    return {
      ad: "Telegram",
      url: "https://t.me/ozmillibet",
      acik: false
    };
  }

  function qs(sel, root) { return (root || document).querySelector(sel); }
  function qsa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  /* ---------- para birimi ---------- */
  function money(n) {
    return "₺" + Number(n).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  /* ---------- bakiye (localStorage) ---------- */
  var STORE = {
    balance: function () {
      var v = localStorage.getItem("op_balance");
      return v === null ? 0 : (parseFloat(v) || 0);
    },
    setBalance: function (v) {
      localStorage.setItem("op_balance", String(v));
      renderBalance();
    },
    slip: function () {
      try { return JSON.parse(localStorage.getItem("op_slip") || "[]"); } catch (e) { return []; }
    },
    get: function (k, varsayilan) {
      try {
        var v = localStorage.getItem(k);
        return v === null ? varsayilan : v;
      } catch (e) { return varsayilan; }
    },
    set: function (k, v) {
      try { localStorage.setItem(k, String(v)); } catch (e) {}
    },
    setSlip: function (arr) {
      localStorage.setItem("op_slip", JSON.stringify(arr));
      // ÖNEMLİ: app.js kendi slipState kopyasını tutuyor.
      // Dışarıdan (spor.html) setSlip çağrılınca bu kopya eskide kalıyordu
      // → kupon kutusu boş görünüyordu. Artık senkronlanıyor.
      try { slipState = JSON.parse(JSON.stringify(arr)) || []; } catch (e) { slipState = []; }
    }
  };

  /* ======================================================================
     3. KUPON (slip)
     ====================================================================== */
  var slipState = STORE.slip();

  function slipTotal() {
    return slipState.reduce(function (a, p) { return a * parseFloat(p.odds); }, 1);
  }

  function renderSlip() {
    // Dışarıdan (spor.html, slot.html) değişmiş olabilir → tazele
    var diskte = STORE.slip();
    if (JSON.stringify(diskte) !== JSON.stringify(slipState)) slipState = diskte;

    var box = qs("#slipBody");
    var cnt = qs("#slipCount");
    var mini = qs("#slipMini");
    if (!box) return;

    if (cnt) {
      cnt.textContent = slipState.length;
      cnt.classList.toggle("hidden", !slipState.length);
    }
    if (mini) {
      mini.classList.toggle("show", !slipState.length);
      var mc = qs(".cnt", mini);
      if (mc) mc.textContent = slipState.length;
    }

    /* Kupon modu: AKÜMÜLATÖR (tümü tutmalı) | SİSTEM (2-3-4 ... tutmalı) */
    var kuponModu = (STORE.get ? STORE.get("op_kupon_modu", "akumulator") : "akumulator") || "akumulator";
    var sistemN = (STORE.get ? parseInt(STORE.get("op_kupon_sistem", "0"), 10) : 0) || 0;

    function sistemKombin(secimSayisi, n) {
      // C(secimSayisi, n)
      if (!n || n < 2 || n > secimSayisi) return 0;
      var sonuc = 1, i;
      for (i = 0; i < n; i++) sonuc = sonuc * (secimSayisi - i) / (i + 1);
      return Math.round(sonuc);
    }

    function sistemOranlari() {
      // n'li kombinasyonların oranları
      var list = [], n = sistemN;
      if (!n || n < 2 || n > slipState.length) return list;
      var idx = [];
      (function sec(bas) {
        if (idx.length === n) {
          var o = 1;
          idx.forEach(function (i) { o *= parseFloat(slipState[i].odds) || 0; });
          list.push(o);
          return;
        }
        for (var i = bas; i < slipState.length; i++) {
          idx.push(i); sec(i + 1); idx.pop();
        }
      })(0);
      return list;
    }

    if (!slipState.length) {
      box.innerHTML =
        '<p class="slip-empty">Henüz seçim yok. Maç kartlarındaki oranlara dokunarak kuponuna seçim ekleyebilirsin.</p>';
    } else {
      var modHtml =
        '<div class="slip-mod">' +
          '<button class="slip-mod-btn' + (kuponModu === "akumulator" ? " is-on" : "") + '" data-mod="akumulator">AKÜMÜLATÖR</button>' +
          '<button class="slip-mod-btn' + (kuponModu === "sistem" ? " is-on" : "") + '" data-mod="sistem"' +
            (slipState.length < 3 ? ' disabled title="Sistem için en az 3 seçim gerekir"' : "") + '>SİSTEM</button>' +
        '</div>';

      var sistemHtml = "";
      if (kuponModu === "sistem" && slipState.length >= 3) {
        var secenekler = [];
        for (var n = 2; n < slipState.length; n++) secenekler.push(n);
        if (!sistemN || sistemN >= slipState.length) sistemN = slipState.length - 1;
        sistemHtml =
          '<div class="slip-sistem">' +
            '<span>Sistem:</span>' +
            secenekler.map(function (n) {
              var adet = sistemKombin(slipState.length, n);
              return '<button class="slip-sis-btn' + (sistemN === n ? " is-on" : "") + '" data-sis="' + n + '">' + n + '</button>';
            }).join("") +
            '<span class="slip-sis-bilgi">' + sistemKombin(slipState.length, sistemN) + ' kupon</span>' +
          '</div>';
      }

      var oranlar = kuponModu === "sistem" ? sistemOranlari() : [];
      var oranHtml;
      if (kuponModu === "sistem" && oranlar.length) {
        var enIyi = Math.max.apply(null, oranlar);
        oranHtml = '<div class="slip-total"><span>Sistem (' + sistemN + '/' + slipState.length + ')</span><strong>' +
          enIyi.toFixed(2) + ' maks.</strong></div>';
      } else {
        oranHtml = '<div class="slip-total"><span>Toplam oran</span><strong>' + slipTotal().toFixed(2) + "</strong></div>";
      }

      box.innerHTML =
        modHtml + sistemHtml +
        slipState.map(function (p, i) {
          return (
            '<div class="slip-pick">' +
              '<span class="slip-pick-main">' +
                '<span class="slip-pick-match">' + esc(p.match) + "</span>" +
                '<span class="slip-pick-label">' + esc(p.label) + "</span>" +
              "</span>" +
              '<span class="slip-pick-right">' +
                "<strong>" + esc(p.odds) + "</strong>" +
                '<button class="rm" data-rm="' + i + '" aria-label="Seçimi kaldır">×</button>' +
              "</span>" +
            "</div>"
          );
        }).join("") +
        oranHtml +
        '<div class="slip-total"><span>Toplam oran</span><strong>' + slipTotal().toFixed(2) + "</strong></div>" +
        '<button class="slip-temizle" id="slipTemizle" type="button">KUPONU TEMİZLE</button>' +
        '<div class="slip-amount"><input id="slipStake" type="number" min="1" step="1" placeholder="Tutar ₺" inputmode="numeric"></div>' +
        '<button class="slip-btn" id="slipPlay">KUPONU OYNA</button>' +
        '<p class="slip-note">Kupon onaylandığında seçimler hesabına işlenir.</p>';

      // kupon modu düğmeleri
      qsa("[data-mod]").forEach(function (b) {
        b.addEventListener("click", function () {
          if (b.disabled) return;
          STORE.set("op_kupon_modu", b.dataset.mod);
          renderSlip();
        });
      });
      qsa("[data-sis]").forEach(function (b) {
        b.addEventListener("click", function () {
          STORE.set("op_kupon_sistem", b.dataset.sis);
          renderSlip();
        });
      });

      var play = qs("#slipPlay");
      if (play) {
        play.addEventListener("click", function () {
          openModal("bet");
        });
      }
    }

    // oran butonlarının seçili görünümü
    // Ek bahis türlerinde (Alt/Üst, KG, İY...) app.js'in yazdığı etiket
    // "2.5 Üst · Lig" biçiminde; kuponda ise sadece "2.5 Üst" durur.
    // İkisini de doğru eşleştirmek için baştaki seçim adını karşılaştır.
    function ilkParca(x) { return String(x || "").split(" · ")[0].trim(); }
    qsa(".odd").forEach(function (b) {
      var picked = slipState.some(function (p) {
        return p.match === b.dataset.match && ilkParca(p.label) === ilkParca(b.dataset.label);
      });
      b.classList.toggle("is-picked", picked);
    });
  }

  /* ======================================================================
     KUPON KURAL MOTORU
     Bir kuponda:
       • aynı maçtan yalnızca BİR seçim (çift şans, alt/üst dahil)
       • zıt seçimler birlikte oynanamaz (1 ile 2, Alt ile Üst, KG Var/Yok)
       • "1" ile "1X" gibi aynı sonuca bağlı seçimler birlikte oynanamaz
     Kural ihlalinde kullanıcıya sebep söylenir.
     ====================================================================== */
  function secimNorm(x) {
    return String(x || "").split(" · ")[0].trim().toLowerCase();
  }

  /* Seçim etiketinden "sonuç kümesi" çıkar: {1}, {X}, {2}, {ust}, {alt}, ... */
  function sonucKumesi(label) {
    var l = secimNorm(label);
    if (!l) return [];
    // Maç sonucu / çifte şans
    if (l === "1") return ["1"];
    if (l === "x") return ["x"];
    if (l === "2") return ["2"];
    if (l === "1x") return ["1", "x"];
    if (l === "x2") return ["x", "2"];
    if (l === "12") return ["1", "2"];
    // Alt / Üst (ör. "2.5 Üst")
    if (/üst|ust/.test(l)) return ["ust:" + (l.match(/[\d.]+/) || [""])[0]];
    if (/alt/.test(l)) return ["alt:" + (l.match(/[\d.]+/) || [""])[0]];
    // KG
    if (/kg.*var|karşılıklı gol var/.test(l)) return ["kgvar"];
    if (/kg.*yok|karşılıklı gol yok/.test(l)) return ["kgyok"];
    return [l];
  }

  /* İki seçim çelişiyor mu? */
  function celisir(a, b) {
    var A = sonucKumesi(a), B = sonucKumesi(b);
    if (!A.length || !B.length) return false;
    var i, j;
    for (i = 0; i < A.length; i++) {
      for (j = 0; j < B.length; j++) {
        var x = A[i], y = B[j];
        // aynı sonuç → çelişmez (aynısı zaten değiştirme sayılır)
        if (x === y) return false;
        // 1 / X / 2 birbirini dışlar
        if (["1", "x", "2"].indexOf(x) > -1 && ["1", "x", "2"].indexOf(y) > -1) return true;
        // aynı çizgide alt ↔ üst
        var mx = x.match(/^(alt|ust):([\d.]+)$/), my = y.match(/^(alt|ust):([\d.]+)$/);
        if (mx && my && mx[2] === my[2] && mx[1] !== my[1]) return true;
        // KG var ↔ yok
        if ((x === "kgvar" && y === "kgyok") || (x === "kgyok" && y === "kgvar")) return true;
      }
    }
    return false;
  }

  /* Yeni seçim kupona eklenebilir mi? {ok, hata, cikarilacak} */
  function kuponKontrol(slip, yeni) {
    var i;
    for (i = 0; i < slip.length; i++) {
      var p = slip[i];
      if (p.match !== yeni.match) {
        continue;
      }
      // aynı maç: aynı seçim → geri al, farklı seçim → değiştir
      if (secimNorm(p.label) === secimNorm(yeni.label)) {
        return { ok: false, ayni: true, hata: "" };
      }
      return { ok: true, degistir: i };
    }
    return { ok: true };
  }

  function addPick(pick) {
    var exists = slipState.some(function (p) {
      return p.match === pick.match && secimNorm(p.label) === secimNorm(pick.label);
    });
    if (exists) {
      // aynı seçime tekrar basıldı → kupondan çıkar
      slipState = slipState.filter(function (p) {
        return !(p.match === pick.match && secimNorm(p.label) === secimNorm(pick.label));
      });
      STORE.setSlip(slipState);
      renderSlip();
      return { ok: true, cikarildi: true };
    }

    // aynı maçtan başka bir seçim varsa: değiştir
    var ayniMac = slipState.some(function (p) { return p.match === pick.match; });
    if (ayniMac) {
      slipState = slipState.filter(function (p) { return p.match !== pick.match; });
    } else {
      // farklı maç: çelişen seçim var mı? (1 ile 2, Alt ile Üst, KG Var/Yok)
      var cakisan = null;
      slipState.forEach(function (p) {
        if (!cakisan && celisir(p.label, pick.label)) cakisan = p;
      });
      if (cakisan) {
        toast("Bu seçim kupondaki \"" + secimNorm(cakisan.label) + "\" ile çelişiyor.", "warn");
        return { ok: false, hata: "celiski" };
      }
    }

    slipState.push(pick);
    if (slipState.length > 12) slipState.shift();
    STORE.setSlip(slipState);
    renderSlip();
    showSlip();
    return { ok: true };
  }

  function showSlip() {
    var s = qs("#slip");
    if (s) {
      s.classList.remove("hidden");
      s.style.display = "";        // mobil/masaüstü CSS'i ezmesin
      s.setAttribute("aria-hidden", "false");
    }
    var mini = qs("#slipMini");
    if (mini) mini.classList.remove("show");
  }
  function hideSlip() {
    var s = qs("#slip");
    if (s) {
      s.classList.add("hidden");
      s.setAttribute("aria-hidden", "true");
    }
  }

  /* ======================================================================
     4. KART ÜRETİCİLERİ
     ====================================================================== */
  function gameCard(g) {
    return (
      '<div class="game-card" role="button" tabindex="0" data-slot="' + esc(g.name) + '">' +
        '<div class="game-art" style="--tone:' + g.tone + '">' +
          '<div class="provider-tag">' + esc(g.provider) + "</div>" +
          "<span>" + g.emoji + "</span>" +
          '<div class="gc-oyna"><span>OYNA</span></div>' +
          '<div class="gc-rtp">RTP %96</div>' +
        "</div>" +
        "<h3>" + esc(g.name) + "</h3>" +
      "</div>"
    );
  }

  function liveCard(g) {
    return (
      '<a class="live-card" href="casino.html" style="--tone:' + g.tone + '">' +
        '<div class="live-badge"><i></i>CANLI</div>' +
        "<span>" + g.emoji + "</span>" +
        "<strong>" + esc(g.name) + "</strong>" +
        "<small>" + esc(g.sub) + "</small>" +
      "</a>"
    );
  }

  function tourneyCard(t) {
    return (
      '<a class="tourney" href="promosyonlar.html" style="--tone:' + t.tone + '">' +
        '<span class="tag">' + esc(t.tag) + "</span>" +
        "<span>" + t.emoji + "</span>" +
        "<strong>" + esc(t.title).replace(/ /g, "<br>") + "</strong>" +
      "</a>"
    );
  }

  function matchRow(m, leagueName) {
    var labels = ["1", "X", "2"];
    var matchId = leagueName + "|" + m.home + "|" + m.away;
    var odds = m.odds.map(function (o, i) {
      var disabled = o === "—" ? " disabled" : "";
      return (
        '<button class="odd" type="button"' + disabled +
          ' data-match="' + esc(m.home + " — " + m.away) + '"' +
          ' data-league="' + esc(leagueName) + '"' +
          ' data-label="' + labels[i] + '"' +
          ' data-odds="' + esc(o) + '">' +
          "<small>" + labels[i] + "</small><b>" + esc(o) + "</b>" +
        "</button>"
      );
    }).join("");

    var timeCell = m.live
      ? '<span class="match-time"><b class="live-tag"><i></i>' + esc(m.minute || "CANLI") + "</b><small>Canlı</small></span>"
      : '<span class="match-time"><b>' + esc(m.time) + "</b><small>" + esc(m.day || "Bugün") + "</small></span>";

    return (
      '<div class="match-row">' +
        timeCell +
        '<div class="match-teams">' +
          '<span class="match-team"><span class="crest">' + esc(m.home.charAt(m.home.length - 1)) + "</span>" +
            '<span class="name">' + esc(m.home) + "</span>" +
            (m.live ? '<span class="score">' + esc(m.score || "") + "</span>" : "") +
          "</span>" +
          '<span class="match-team"><span class="crest">' + esc(m.away.charAt(m.away.length - 1)) + "</span>" +
            '<span class="name">' + esc(m.away) + "</span>" +
            (m.live ? '<span class="score">' + esc(m.score || "") + "</span>" : "") +
          "</span>" +
        "</div>" +
        '<div class="odds-grid">' + odds + "</div>" +
      "</div>"
    );
  }

  function leagueBlock(league) {
    return (
      '<section class="match-list" data-league="' + esc(league.id) + '">' +
        '<div class="league-head">' +
          '<span class="flag">' + league.icon + "</span>" +
          "<span>" + esc(league.name) + "</span>" +
          '<span class="count">' + league.matches.length + " maç</span>" +
          '<span class="chev">⌄</span>' +
        "</div>" +
        league.matches.map(function (m) { return matchRow(m, league.name); }).join("") +
      "</section>"
    );
  }

  /* ======================================================================
     5. MODAL
     ====================================================================== */
  var MODALS = {
    login: {
      title: "Giriş / Kayıt",
      body:
        '<p class="modal-note" style="margin-top:0">Hesabına e-posta veya telefon numaranla gir. Bilgilerin güvenli biçimde saklanır.</p>' +
        '<a class="btn primary" href="giris.html" style="display:flex;width:100%;justify-content:center;margin-bottom:8px">GİRİŞ YAP</a>' +
        '<a class="btn" href="giris.html?kayit=1" style="display:flex;width:100%;justify-content:center">YENİ HESAP OLUŞTUR</a>'
    },
    deposit: {
      title: "Para Yatır",
      body: "",
      after: function (box) {
        if (!window.Wallet) return;
        /* Giriş yapılmadan yatırım talebi gönderilemez (bakiye sunucuda,
           hesap yoksa nereye işleneceği belli olmaz). */
        if (window.Wallet.sunucuModu && !window.Wallet.sunucuModu()) {
          box.innerHTML =
            '<p class="modal-note" style="margin-top:0">Yatırım yapabilmek için önce giriş yapman ya da hesap açman gerekiyor.</p>' +
            '<a class="btn primary" href="giris.html" style="display:flex;width:100%;justify-content:center;margin-bottom:8px">GİRİŞ YAP</a>' +
            '<a class="btn" href="giris.html?kayit=1" style="display:flex;width:100%;justify-content:center">YENİ HESAP OLUŞTUR</a>';
          return;
        }
        box.innerHTML = window.Wallet.depositModalHTML();
        window.Wallet.bindDepositModal(box);
        if (window.Wallet.refresh) window.Wallet.refresh();
      }
    },
    bet: {
      title: "Kuponu Oyna",
      body:
        '<div class="bet-ozet">' +
          '<div class="bet-satir"><span>Seçim</span><b>' + slipState.length + '</b></div>' +
          '<div class="bet-satir"><span>Toplam oran</span><b>' + (slipState.length ? slipTotal().toFixed(2) : "—") + '</b></div>' +
          '<div class="bet-satir"><span>Bakiye</span><b id="betBakiye">' + money(STORE.balance()) + '</b></div>' +
        '</div>' +
        '<div class="modal-label">Bahis tutarı (₺)</div>' +
        '<input class="input-field" id="betTutar" type="number" min="1" step="1" inputmode="numeric" placeholder="Örn. 50">' +
        '<div class="bet-hizli">' +
          '<button class="bet-chip" data-bet="10">10 ₺</button>' +
          '<button class="bet-chip" data-bet="25">25 ₺</button>' +
          '<button class="bet-chip" data-bet="50">50 ₺</button>' +
          '<button class="bet-chip" data-bet="100">100 ₺</button>' +
          '<button class="bet-chip" data-bet="250">250 ₺</button>' +
        '</div>' +
        '<div class="bet-satir bet-kazanc"><span>Mümkün kazanç</span><b id="betKazanc">—</b></div>' +
        '<p class="bet-hata" id="betHata"></p>' +
        '<button class="slip-btn" id="betOnayla">KUPONU OYNA</button>',
      after: function (box) {
        /* Giriş yapılmadan kupon oynanamaz */
        if (window.Wallet && window.Wallet.sunucuModu && !window.Wallet.sunucuModu()) {
          box.innerHTML =
            '<p class="modal-note" style="margin-top:0">Kupon oynamak için giriş yapman gerekiyor.</p>' +
            '<a class="btn primary" href="giris.html" style="display:flex;width:100%;justify-content:center;margin-bottom:8px">GİRİŞ YAP</a>' +
            '<a class="btn" href="giris.html?kayit=1" style="display:flex;width:100%;justify-content:center">HESAP OLUŞTUR</a>';
          return;
        }
        var tutarEl = box.querySelector("#betTutar");
        var kazancEl = box.querySelector("#betKazanc");
        var hataEl = box.querySelector("#betHata");
        /* kupon modu: akümülatör mü sistem mi? */
        var kModu = (STORE.get ? STORE.get("op_kupon_modu", "akumulator") : "akumulator") || "akumulator";
        var kN = (STORE.get ? parseInt(STORE.get("op_kupon_sistem", "0"), 10) : 0) || 0;
        var sistemVar = kModu === "sistem" && kN >= 2 && kN < slipState.length;

        /* sistem kuponunda toplam oran = kombinasyon sayısı × ortalama oran.
           Kullanıcıya "maksimum kazanç" gösterilir (tüm kombinasyonlar tutarsa). */
        var oran = slipTotal();
        var kombSayisi = 1;
        if (sistemVar) {
          kombSayisi = 1;
          for (var ci = 0; ci < kN; ci++) kombSayisi = kombSayisi * (slipState.length - ci) / (ci + 1);
          kombSayisi = Math.round(kombSayisi);
        }

        function kazancYaz() {
          var t = parseFloat(tutarEl && tutarEl.value) || 0;
          if (!kazancEl) return;
          if (t <= 0) { kazancEl.textContent = "—"; return; }
          if (sistemVar) {
            var birim = Math.floor(t / kombSayisi);
            kazancEl.textContent = money(birim * oran * kombSayisi) + " maks.";
          } else {
            kazancEl.textContent = money(t * oran);
          }
        }
        if (tutarEl) {
          tutarEl.addEventListener("input", kazancYaz);
          setTimeout(function () { tutarEl.focus(); }, 60);
        }
        box.querySelectorAll("[data-bet]").forEach(function (b) {
          b.addEventListener("click", function () {
            if (tutarEl) tutarEl.value = b.dataset.bet;
            kazancYaz();
          });
        });

        var onay = box.querySelector("#betOnayla");
        if (onay) {
          onay.addEventListener("click", function () {
            var tutar = parseFloat(tutarEl && tutarEl.value) || 0;
            if (hataEl) hataEl.textContent = "";

            if (!window.OP || !OP.kuponlar) {
              if (hataEl) hataEl.textContent = "Kupon modülü yüklenmedi (assets/kuponlar.js).";
              return;
            }
            // bakiye sunucudan gelmiş olabilir → tazele, sonra kontrol et
            var devam = function () {
              var r = OP.kuponlar.oyna(slipState, tutar, sistemVar ? { n: kN } : null);
              if (!r.ok) {
                if (hataEl) hataEl.textContent = r.hata;
                return;
              }
              // kupon oynandı → kupon kutusunu boşalt
              STORE.setSlip([]);
              renderSlip();
              renderBalance();
              closeModal();
              toast("Kupon oynandı · " + r.kupon.kod + " · " + money(r.kupon.tutar), "ok");
            };
            if (window.Wallet && window.Wallet.refresh) {
              window.Wallet.refresh().then(devam);
            } else {
              devam();
            }
          });
        }
      }
    },
    bonus: {
      title: "Bonus Kodu Kullan",
      body: "",
      after: function (box) {
        if (!window.Wallet || !window.Wallet.sunucuModu || !window.Wallet.sunucuModu()) {
          box.innerHTML =
            '<p class="modal-note" style="margin-top:0">Bonus kodu kullanmak için giriş yapman gerekiyor.</p>' +
            '<a class="btn primary" href="giris.html" style="display:flex;width:100%;justify-content:center">GİRİŞ YAP</a>';
          return;
        }
        box.innerHTML =
          '<p class="modal-note" style="margin-top:0">Kampanya kodunu buraya yaz. Her kod hesap başına bir kez geçerlidir.</p>' +
          '<div class="modal-label">Bonus kodu</div>' +
          '<input class="input-field" id="bonusKod" type="text" placeholder="Örn. HOSGELDIN100" ' +
            'style="text-transform:uppercase;letter-spacing:.06em;font-weight:800" maxlength="30">' +
          '<div class="field-err" id="bonusErr"></div>' +
          '<button class="btn btn-primary" id="bonusAl" style="width:100%;height:44px;margin-top:10px">KODU KULLAN</button>' +
          '<p class="modal-note" style="margin-top:10px">Geçerli kodlar ve şartları: <a href="promosyonlar.html" ' +
            'style="color:#ffb8bc;font-weight:800">Promosyonlar</a></p>';

        var inp = box.querySelector("#bonusKod");
        var err = box.querySelector("#bonusErr");
        var btn = box.querySelector("#bonusAl");
        if (inp) setTimeout(function () { inp.focus(); }, 60);

        btn.addEventListener("click", function () {
          err.textContent = "";
          var kod = String(inp.value || "").trim().toUpperCase();
          if (!kod) { err.textContent = "Bir kod yaz"; return; }
          btn.disabled = true; btn.textContent = "KONTROL EDİLİYOR…";
          window.Wallet.bonusKullan(kod).then(function (j) {
            btn.disabled = false; btn.textContent = "KODU KULLAN";
            if (j && j.ok) {
              err.style.color = "#5fd08a";
              err.textContent = "✓ " + (j.ad || "Bonus") + " hesabına eklendi: " + money(j.tutar);
              inp.value = "";
              if (window.Wallet.refresh) window.Wallet.refresh();
              toast("Bonus eklendi: " + money(j.tutar), "ok");
            } else {
              err.style.color = "";
              err.textContent = (j && j.error) || "Kod kullanılamadı";
            }
          });
        });
      }
    },
    settings: {
      title: "Havale Hesabı ve Bildirim Ayarları",
      body: "",
      after: function (box) {
        if (!window.Wallet) return;
        box.innerHTML = window.Wallet.settingsHTML();
        window.Wallet.bindSettings(box);
      }
    },
    support: {
      title: "Canlı Destek",
      body: "",
      after: function (box) {
        var u = {};
        try { u = JSON.parse(localStorage.getItem("op_user") || "null") || {}; } catch (e) { u = {}; }

        if (!u.uid) {
          box.innerHTML =
            '<p class="modal-note" style="margin-top:0">Destek talebi açabilmek için giriş yapman gerekiyor.</p>' +
            '<a class="btn primary" href="giris.html" style="display:flex;width:100%;justify-content:center">GİRİŞ YAP</a>';
          return;
        }

        var KONULAR = ["Para yatırma", "Para çekme", "Kupon / bahis", "Hesap bilgileri", "Bonus", "Diğer"];

        box.innerHTML =
          (function () {
            var kanal = destekKanali();
            return '<div class="destek-kanal' + (kanal.acik ? "" : " is-kapali") + '">' +
              '<span class="destek-kanal-ico">✈️</span>' +
              '<div><b>' + kanal.ad + ' canlı destek</b>' +
                '<small>' + (kanal.acik ? "Temsilciye doğrudan yaz" : "Şu an form ile çalışıyor") + '</small></div>' +
              (kanal.acik
                ? '<a class="destek-kanal-btn" href="' + kanal.url + '" target="_blank" rel="noopener">AÇ</a>'
                : '<span class="destek-kanal-btn is-off">YAKINDA</span>') +
            '</div>';
          })() +
          '<div class="destek-durum" id="destekDurum"></div>' +
          '<div class="modal-label">Konu</div>' +
          '<select class="input-field" id="destekKonu">' +
            KONULAR.map(function (k) { return '<option>' + k + '</option>'; }).join("") +
          '</select>' +
          '<div class="modal-label" style="margin-top:12px">Mesajın</div>' +
          '<textarea class="input-field" id="destekMesaj" rows="4" maxlength="600" ' +
            'placeholder="Sorununu kısaca yaz…" style="resize:vertical;min-height:90px"></textarea>' +
          '<div class="field-err" id="destekErr"></div>' +
          '<button class="btn btn-primary" id="destekGonder" style="width:100%;height:44px;margin-top:10px">TALEBİ GÖNDER</button>' +
          '<p class="modal-note" style="margin-top:10px">Ortalama yanıt süresi: 10 dakika. Yanıtlar hesabındaki e-postaya ve bu pencereye düşer.</p>';

        var gecmis = [];
        try { gecmis = JSON.parse(localStorage.getItem("op_destek") || "[]"); } catch (e) { gecmis = []; }
        function gecmisCiz() {
          var k = box.querySelector("#destekDurum");
          if (!k) return;
          var benim = gecmis.filter(function (t) { return t.uid === u.uid; });
          if (!benim.length) { k.innerHTML = ""; return; }
          k.innerHTML = '<div class="destek-baslik">Önceki taleplerin</div>' +
            benim.slice(0, 5).map(function (t) {
              return '<div class="destek-satir"><span>' + esc(t.konu) + '</span>' +
                '<b>' + esc(t.kod) + '</b></div>';
            }).join("");
        }
        gecmisCiz();

        var btn = box.querySelector("#destekGonder");
        btn.addEventListener("click", function () {
          var konu = box.querySelector("#destekKonu").value;
          var mesaj = String(box.querySelector("#destekMesaj").value || "").trim();
          var err = box.querySelector("#destekErr");
          err.textContent = "";
          if (mesaj.length < 10) { err.textContent = "En az 10 karakter yaz."; return; }

          var kod = "DST-" + Math.random().toString(36).slice(2, 7).toUpperCase();
          gecmis.unshift({ kod: kod, uid: u.uid, konu: konu, mesaj: mesaj, at: Date.now(), durum: "acik" });
          if (gecmis.length > 200) gecmis.length = 200;
          try { localStorage.setItem("op_destek", JSON.stringify(gecmis)); } catch (e) {}

          /* yönetime Telegram bildirimi (ayarlıysa) */
          if (window.Wallet && window.Wallet.yonetimeBildir) {
            window.Wallet.yonetimeBildir({ tur: "destek", code: kod, amount: 0,
              method: konu, sender: u.name || u.email || "Oyuncu" });
          }

          btn.disabled = true; btn.textContent = "GÖNDERİLDİ ✓";
          box.querySelector("#destekMesaj").value = "";
          gecmisCiz();
          toast("Destek talebin açıldı: " + kod, "ok");
        });
      }
    }
  };

  var lastFocused = null;

  function openModal(key) {
    var modal = qs("#modal");
    if (!modal) return;
    var d = MODALS[key] || MODALS.settings;
    qs("#modalTitle").textContent = d.title;
    var content = qs("#modalContent");
    content.innerHTML = d.body;
    if (typeof d.after === "function") {
      try { d.after(content); } catch (e) { console.warn("modal init:", e); }
    }
    lastFocused = document.activeElement;
    modal.classList.add("open");
    document.body.style.overflow = "hidden";
    var c = qs("#modalClose");
    if (c) c.focus();
  }
  function closeModal() {
    var modal = qs("#modal");
    if (!modal) return;
    modal.classList.remove("open");
    document.body.style.overflow = "";
    if (lastFocused && lastFocused.focus) lastFocused.focus();
  }

  /* ======================================================================
     6. BAŞLIK / MENÜ / BAKİYE
     ====================================================================== */
  /* Ana sayfadaki hero sayaçları: canlı veriyle doldur */
  function heroSayacGuncelle(adet, sporSayisi) {
    var els = document.querySelectorAll(".hero-stat b");
    if (els.length >= 3) {
      if (adet) els[0].textContent = adet + "+";
      if (sporSayisi) els[1].textContent = sporSayisi;
      els[2].textContent = "7/24";
    }
  }
  window.OP_heroSayac = heroSayacGuncelle;

  function renderBalance() {
    var v = qs("#balanceValue");
    if (v) v.textContent = money(STORE.balance());
  }

  function buildChrome() {

    // sidebar boşsa doldur
    var sideNav = qs("#sideNav");
    if (sideNav && !sideNav.children.length) {
      sideNav.innerHTML = NAV.map(function (n) {
        var active = location.pathname.split("/").pop() === n.href.split("?")[0] ? " is-active" : "";
        return (
          '<a class="side-link' + active + '" href="' + n.href + '">' +
            '<span class="ico">' + n.icon + "</span>" + esc(n.label) +
            (n.badge ? '<span class="badge' + (n.hot ? " hot" : "") + '">' + n.badge + "</span>" : "") +
          "</a>"
        );
      }).join("");
    }

    var sportsGrid = qs("#sportsGrid");
    if (sportsGrid && !sportsGrid.children.length) {
      sportsGrid.innerHTML = SPORTS.map(function (s) {
        return (
          '<a class="sport-tile" href="' + s.page + '" title="' + esc(s.name) + '">' +
            "<b>" + s.count + "</b>" + s.icon + "<small>" + esc(s.name.split(" ")[0].toUpperCase()) + "</small>" +
          "</a>"
        );
      }).join("");
    }

    var catBar = qs("#categoryBar");
    if (catBar && !catBar.children.length) {
      catBar.innerHTML = CATEGORIES.map(function (c) {
        if (c.divider) return '<span class="divider"></span>';
        return (
          '<a href="' + c.href + '"' + (c.active ? ' class="is-active"' : "") + ">" +
            (c.icon ? c.icon + " " : "") + esc(c.label) +
          "</a>"
        );
      }).join("");
    }

    renderBalance();
  }

  /* ======================================================================
     7. OLAYLAR
     ====================================================================== */
  function bindGlobal() {
    // modal açanlar
    document.addEventListener("click", function (e) {
      var m = e.target.closest("[data-modal]");
      if (m) {
        e.preventDefault();
        openModal(m.dataset.modal);
        return;
      }

      // oran seçimi
      var odd = e.target.closest(".odd");
      // spor.html kendi kupon mantığını yürütüyor → çift eklemeyi önle
      if (odd && odd._kuponIslendi) return;

      if (odd && !odd.disabled) {
        addPick({
          match: odd.dataset.match,
          label: odd.dataset.label + " · " + odd.dataset.league,
          odds: odd.dataset.odds
        });
        return;
      }

        // kupon: seçim sil
      var rm = e.target.closest("[data-rm]");
      if (rm) {
        slipState.splice(parseInt(rm.dataset.rm, 10), 1);
        STORE.setSlip(slipState);
        renderSlip();
        return;
      }

      // kupon: tümünü temizle
      var tmc = e.target.closest("#slipTemizle");
      if (tmc) {
        STORE.setSlip([]);
        renderSlip();
        toast("Kupon temizlendi", "ok");
        return;
      }

      // kupon kapat/aç
      if (e.target.closest("#slipClose")) { hideSlip(); return; }
      if (e.target.closest("#slipMini")) { showSlip(); return; }
      if (e.target.closest("#slipOpen")) { showSlip(); return; }

      // modal kapat
      if (e.target.id === "modal" || e.target.closest("#modalClose")) { closeModal(); return; }

      // menü
      if (e.target.closest("#menuBtn")) {
        var sb = qs("#sidebar");
        var mb = qs("#menuBtn");
        if (sb) {
          var open = sb.classList.toggle("open");
          if (mb) mb.setAttribute("aria-expanded", open ? "true" : "false");
        }
        return;
      }

      // yatay satır okları
      var nudge = e.target.closest("[data-nudge]");
      if (nudge) {
        var row = qs("#" + nudge.dataset.nudge);
        if (row) {
          var dir = parseInt(nudge.dataset.dir, 10) || 1;
          row.scrollBy({ left: dir * Math.max(220, row.clientWidth * 0.7), behavior: "smooth" });
        }
        return;
      }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        closeModal();
        var sb = qs("#sidebar");
        if (sb) sb.classList.remove("open");
      }
    });
  }

  /* ======================================================================
     8. DIŞA AÇ
     ====================================================================== */
  window.OP = {
    data: { SITE: SITE, SPORTS: SPORTS, NAV: NAV, CATEGORIES: CATEGORIES, LEAGUES: LEAGUES, SLOTS: SLOTS, LIVE_GAMES: LIVE_GAMES, TOURNAMENTS: TOURNAMENTS, PROVIDERS: PROVIDERS },
    ui: {
      gameCard: gameCard, liveCard: liveCard, tourneyCard: tourneyCard,
      matchRow: matchRow, leagueBlock: leagueBlock,
      celisir: celisir, sonucKumesi: sonucKumesi,
      heroSayac: heroSayacGuncelle,
      openModal: openModal, closeModal: closeModal, toast: toast,
      renderSlip: renderSlip, renderBalance: renderBalance, showSlip: showSlip, hideSlip: hideSlip,
      money: money, esc: esc
    },
    store: STORE
  };

  /* ======================================================================
     9. BAŞLAT
     ====================================================================== */
  /* Sürüm damgası: tarayıcı ESKİ app.js'i önbellekten okuyorsa
     sayfa kendini bir kez sert yeniler (eski önbellek görünmesin). */
  var OP_SURUM = "2026-03-kupon2";
  window.OP_SURUM = OP_SURUM;
  (function surumKontrol() {
    try {
      var gel = localStorage.getItem("op_surum");
      if (gel === OP_SURUM) return;
      localStorage.setItem("op_surum", OP_SURUM);
      // sürüm değişti → sayfayı bir kez tazele (eski önbellek temizlensin)
      if (gel !== null) {
        var u = new URL(location.href);
        u.searchParams.set("v", OP_SURUM);
        location.replace(u.toString());
      }
    } catch (e) {}
  })();
  function init() {
    buildChrome();
    bindGlobal();
    renderSlip();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
