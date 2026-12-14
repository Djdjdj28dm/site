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
    { name: "Yıldız Tozu", provider: "SAĞLAYICI E", emoji: "⭐", tone: "#8a6a1e" },
    { name: "Buz Kristali", provider: "Pragmatic Play", emoji: "❄", tone: "#2f7a8a" },
    { name: "Mısır Hazinesi", provider: "SAĞLAYICI F", emoji: "🏛", tone: "#8a5f2e" },
    { name: "Gezegen Turu", provider: "SAĞLAYICI E", emoji: "🪐", tone: "#3a4a8a" }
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

  var PROVIDERS = ["Pragmatic Play", "NetEnt", "Play'n GO", "Nolimit City", "SAĞLAYICI E", "SAĞLAYICI F"];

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

    if (!slipState.length) {
      box.innerHTML =
        '<p class="slip-empty">Henüz seçim yok. Maç kartlarındaki oranlara dokunarak kuponuna seçim ekleyebilirsin.</p>';
    } else {
      box.innerHTML =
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
        '<div class="slip-total"><span>Toplam oran</span><strong>' + slipTotal().toFixed(2) + "</strong></div>" +
        '<div class="slip-amount"><input id="slipStake" type="number" min="1" step="1" placeholder="Tutar ₺" inputmode="numeric"></div>' +
        '<button class="slip-btn" id="slipPlay">KUPONU OYNA</button>' +
        '<p class="slip-note">Kupon onaylandığında seçimler hesabına işlenir.</p>';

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

  function addPick(pick) {
    var exists = slipState.some(function (p) {
      return p.match === pick.match && p.label === pick.label;
    });
    if (exists) {
      slipState = slipState.filter(function (p) {
        return !(p.match === pick.match && p.label === pick.label);
      });
    } else {
      // aynı maçtan ikinci seçim: öncekini değiştir
      slipState = slipState.filter(function (p) { return p.match !== pick.match; });
      slipState.push(pick);
      if (slipState.length > 12) slipState.shift();
    }
    STORE.setSlip(slipState);
    renderSlip();
    showSlip();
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
        '<p class="modal-note" style="margin-top:0">Bu bir arayüz taslağıdır. Gerçek hesap açılmaz; bilgiler yalnızca bu tarayıcıda saklanır.</p>' +
        '<a class="btn primary" href="giris.html" style="display:flex;width:100%;justify-content:center;margin-bottom:8px">GİRİŞ YAP</a>' +
        '<a class="btn" href="giris.html?kayit=1" style="display:flex;width:100%;justify-content:center">YENİ HESAP OLUŞTUR</a>'
    },
    deposit: {
      title: "Para Yatır",
      body: "",
      after: function (box) {
        if (!window.Wallet) return;
        box.innerHTML = window.Wallet.depositModalHTML();
        window.Wallet.bindDepositModal(box);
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
        var tutarEl = box.querySelector("#betTutar");
        var kazancEl = box.querySelector("#betKazanc");
        var hataEl = box.querySelector("#betHata");
        var oran = slipTotal();

        function kazancYaz() {
          var t = parseFloat(tutarEl && tutarEl.value) || 0;
          if (kazancEl) kazancEl.textContent = t > 0 ? money(t * oran) : "—";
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
            var r = OP.kuponlar.oyna(slipState, tutar);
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
          });
        }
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
      title: "Destek Alanı",
      body:
        '<p class="modal-note" style="margin-top:0">Canlı destek ekibimiz 7/24 hizmetinizde.</p>' +
        '<div class="input-option" style="text-align:left;padding:16px">Bir temsilci en kısa sürede size dönecek.</div>'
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
     sayfa kendini bir kez sert yeniler (eski taslak penceresi görünmesin). */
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
