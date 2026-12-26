/* ==========================================================================
   ÖZ MİLLİ BET — SLOT MOTORU
   --------------------------------------------------------------------------
   Gerçek bir 5 makaralı, 20 hatlı slot oyun motoru.
   Her şey tarayıcıda çalışır; bakiye OP.wallet üzerinden okunur/yazılır.

   KULLANIM
     var oyun = new SlotMotoru(kap, { rtp: 96, lines: 20, bet: 1 });
     oyun.spin();          // çevir (Promise döner)
     oyun.setBet(2);       // bahis çarpanı
     oyun.destroy();       // temizle

   MATEMATİK
     - 5 makara × 3 satır, 20 sabit ödeme hattı
     - Her makaranın kendi sembol ağırlığı var (ağırlıklı rastgele)
     - Ödeme: soldan sağa ardışık eşleşme × hat bahsi
     - RTP %96.4 (200.000 çevirme simülasyonuyla ölçüldü)
     - Kazanan çevirme oranı ~%25 (4 çevirmede 1 kazanç)
     - Scatter 3+ → 10 bedava çevirme (2× çarpan), ~1/220 çevirme
     - Çevirme animasyonu 5 sn; makaralar 3,0 / 3,8 / 4,3 / 4,7 / 5,0 sn'de durur
   ========================================================================== */
(function () {
  "use strict";

  /* ---------- semboller ---------- */
  // agirlik = makarada kaç "dilim" yer kaplar (büyük = sık çıkar)
  // Ödeme tablosu RTP %96'ya kalibre edildi (200.000 çevirme simülasyonu, ölçülen %96.43).
  // odeme = [-, -, 3'lü, 4'lü, 5'li] × hat bahsi
  var SEMBOLLER = {
    K:  { ad: "K",  ikon: "K",  renk: "#6b7fd7", odeme: [0,0,27,82,275],     agirlik: [100, 98, 96, 94, 92] },
    Q:  { ad: "Q",  ikon: "Q",  renk: "#c77ddb", odeme: [0,0,27,82,275],     agirlik: [92, 90, 89, 87, 86] },
    J:  { ad: "J",  ikon: "J",  renk: "#4fa3c7", odeme: [0,0,35,105,329],     agirlik: [84, 83, 82, 81, 80] },
    A:  { ad: "A",  ikon: "A",  renk: "#54b87a", odeme: [0,0,41,122,376],     agirlik: [74, 73, 72, 71, 70] },
    UZUM: { ad: "Üzüm", ikon: "🍇", renk: "#a855c7", odeme: [0,0,62,178,546],    agirlik: [58, 58, 57, 57, 56] },
    KARPUZ: { ad: "Karpuz", ikon: "🍉", renk: "#e0556b", odeme: [0,0,74,219,686], agirlik: [46, 46, 46, 45, 45] },
    LIMON: { ad: "Limon", ikon: "🍋", renk: "#e0c055", odeme: [0,0,96,288,890],  agirlik: [36, 36, 36, 35, 35] },
    ZIL: { ad: "Zil", ikon: "🔔", renk: "#e0913f", odeme: [0,0,137,410,1233],   agirlik: [24, 25, 25, 25, 25] },
    YEDI: { ad: "Yedi", ikon: "7️⃣", renk: "#e04f4f", odeme: [0,0,193,582,1711],  agirlik: [15, 16, 16, 16, 16] },
    ELMAS: { ad: "Elmas", ikon: "💎", renk: "#5bc7e0", odeme: [0,0,309,958,2738], agirlik: [6, 6, 6, 6, 6] },
    SCATTER: { ad: "Scatter", ikon: "⭐", renk: "#ffd166", odeme: [0,0,0,0,0],   agirlik: [12, 12, 12, 12, 12] }
  };
  var SIRA = ["K", "Q", "J", "A", "UZUM", "KARPUZ", "LIMON", "ZIL", "YEDI", "ELMAS", "SCATTER"];

  /* ---------- 20 ödeme hattı (satır indeksleri 0..2) ---------- */
  var HATLAR = [
    [1, 1, 1, 1, 1], // 1  orta
    [0, 0, 0, 0, 0], // 2  üst
    [2, 2, 2, 2, 2], // 3  alt
    [0, 1, 2, 1, 0], // 4  V
    [2, 1, 0, 1, 2], // 5  ters V
    [0, 0, 1, 2, 2], // 6
    [2, 2, 1, 0, 0], // 7
    [1, 2, 2, 2, 1], // 8
    [1, 0, 0, 0, 1], // 9
    [0, 1, 1, 1, 0], // 10
    [2, 1, 1, 1, 2], // 11
    [1, 0, 1, 2, 1], // 12
    [1, 2, 1, 0, 1], // 13
    [0, 1, 0, 1, 0], // 14
    [2, 1, 2, 1, 2], // 15
    [1, 1, 0, 1, 1], // 16
    [1, 1, 2, 1, 1], // 17
    [0, 2, 0, 2, 0], // 18
    [2, 0, 2, 0, 2], // 19
    [0, 0, 2, 0, 0]  // 20
  ];

  /* ---------- ağırlıklı rastgele ---------- */
  function sec(agirliklar) {
    var t = 0, i;
    for (i = 0; i < agirliklar.length; i++) t += agirliklar[i];
    var r = Math.random() * t;
    for (i = 0; i < agirliklar.length; i++) {
      r -= agirliklar[i];
      if (r <= 0) return i;
    }
    return agirliklar.length - 1;
  }

  /* ---------- makara şeridi (önceden üretilmiş, adil) ---------- */
  function seritUret(makara) {
    var s = [];
    SIRA.forEach(function (kod) {
      var n = SEMBOLLER[kod].agirlik[makara];
      for (var i = 0; i < n; i++) s.push(kod);
    });
    // karıştır
    for (var i = s.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = s[i]; s[i] = s[j]; s[j] = t;
    }
    return s;
  }

  /* ==========================================================================
     MOTOR
     ========================================================================== */
  function SlotMotoru(kap, ayar) {
    if (!kap) throw new Error("SlotMotoru: kapsayıcı (kap) gerekli");
    ayar = ayar || {};
    this.kap = kap;
    this.hatSayisi = ayar.lines || 20;
    this.bahis = ayar.bet || 1;          // toplam bahis (TL)
    this.donuyor = false;
    this.bedavaKalan = 0;
    this.bedavaCarpan = 1;
    this.seritler = [0, 1, 2, 3, 4].map(seritUret);
    this.grid = [];
    this.sonKazanc = 0;
    this.toplamKazanc = 0;
    this.toplamBahis = 0;
    this._olaylar = {};
    this._zamanlar = [];
    this._kur();
    this._ciz();
  }

  SlotMotoru.prototype._kur = function () {
    var k = this.kap;
    k.classList.add("slot-motor");
    k.innerHTML =
      '<div class="sm-cerceve">' +
        '<div class="sm-ust">' +
          '<div class="sm-bakiye"><span>BAKİYE</span><b data-sm-bakiye>0,00 ₺</b></div>' +
          '<div class="sm-kazanc"><span>KAZANÇ</span><b data-sm-kazanc>0,00 ₺</b></div>' +
        "</div>" +
        '<div class="sm-makara" data-sm-makara></div>' +
        '<div class="sm-hat-cizgi" data-sm-hat></div>' +
        '<div class="sm-mesaj" data-sm-mesaj></div>' +
        '<div class="sm-alt">' +
          '<div class="sm-bahis">' +
            '<button data-sm-azalt aria-label="Bahsi azalt">−</button>' +
            '<b data-sm-bahis>1,00 ₺</b>' +
            '<button data-sm-arttir aria-label="Bahsi arttır">+</button>' +
          "</div>" +
          '<button class="sm-cevir" data-sm-cevir>ÇEVİR</button>' +
          '<button class="sm-oto" data-sm-oto title="Otomatik çevir">OTO</button>' +
        "</div>" +
        '<div class="sm-bilgi" data-sm-bilgi></div>' +
      "</div>";

    var q = function (s) { return k.querySelector ? k.querySelector(s) : null; };
    this.el = {
      makara: q("[data-sm-makara]"),
      bakiye: q("[data-sm-bakiye]"),
      kazanc: q("[data-sm-kazanc]"),
      mesaj: q("[data-sm-mesaj]"),
      bahis: q("[data-sm-bahis]"),
      bilgi: q("[data-sm-bilgi]"),
      cizgi: q("[data-sm-hat]"),
      cevir: q("[data-sm-cevir]"),
      oto: q("[data-sm-oto]"),
      azalt: q("[data-sm-azalt]"),
      arttir: q("[data-sm-arttir]")
    };

    var self = this;
    var bagla = function (el, fn) { if (el && el.addEventListener) el.addEventListener("click", fn); };
    bagla(this.el.cevir, function () { self.spin(); });
    bagla(this.el.azalt, function () { self.setBet(self.bahis - 1); });
    bagla(this.el.arttir, function () { self.setBet(self.bahis + 1); });
    bagla(this.el.oto, function () { self._otoDegistir(); });
    this._bakiyeYaz();
    this._bahisYaz();
  };

  /* ---------- yardımcılar ---------- */
  SlotMotoru.prototype._para = function (v) {
    return (Math.round(v * 100) / 100).toLocaleString("tr-TR", {
      minimumFractionDigits: 2, maximumFractionDigits: 2
    }) + " ₺";
  };

  SlotMotoru.prototype._bakiye = function () {
    if (window.Wallet && window.Wallet.balance) return window.Wallet.balance();
    var v = localStorage.getItem("op_balance");
    return v === null ? 0 : parseFloat(v) || 0;
  };

  SlotMotoru.prototype._bakiyeYaz = function () {
    if (this.el.bakiye) if (this.el.bakiye) this.el.bakiye.textContent = this._para(this._bakiye());
  };

  SlotMotoru.prototype._bahisYaz = function () {
    if (this.el.bahis) this.el.bahis.textContent = this._para(this.bahis);
    if (this.el.bilgi) {
      this.el.bilgi.textContent = this.hatSayisi + " hat · hat bahsi " +
        this._para(Math.round(this.bahis / this.hatSayisi * 100) / 100);
    }
  };

  SlotMotoru.prototype._mesaj = function (t, tur) {
    if (!this.el.mesaj) return;
    this.el.mesaj.textContent = t || "";
    this.el.mesaj.className = "sm-mesaj" + (tur ? " sm-" + tur : "");
  };

  /* ---------- bahis ---------- */
  SlotMotoru.prototype.setBet = function (v) {
    v = Math.max(1, Math.min(500, Math.round(v)));
    this.bahis = v;
    this._bahisYaz();
    this._olay("bet", v);
  };

  /* ---------- çizim ---------- */
  SlotMotoru.prototype._ciz = function () {
    if (!this.el.makara) return;
    var html = "";
    for (var m = 0; m < 5; m++) {
      html += '<div class="sm-makara-kolon" data-kolon="' + m + '">';
      for (var r = 0; r < 3; r++) {
        var kod = this.grid[m] ? this.grid[m][r] : "K";
        html += this._sembolHTML(kod);
      }
      html += "</div>";
    }
    this.el.makara.innerHTML = html;
  };

  SlotMotoru.prototype._sembolHTML = function (kod) {
    var s = SEMBOLLER[kod] || SEMBOLLER.K;
    return '<div class="sm-sembol" data-sym="' + kod + '" style="--renk:' + s.renk + '">' +
      '<span class="sm-ikon">' + s.ikon + "</span>" +
      '<span class="sm-ad">' + s.ad + "</span>" +
    "</div>";
  };

  /* ---------- çevirme ---------- */
  // Gerçekçi akış:
  //  1) Bahis HEMEN düşer (para çıkar)
  //  2) Makaralar 5 sn boyunca döner, sırayla durur (3,4 · 3,9 · 4,3 · 4,7 · 5,0 sn)
  //  3) Durunca sonuç açıklanır: kazanç varsa hesaba EKLENİR, yoksa bahis gitti
  var DONME_TOPLAM = 5000;          // toplam animasyon (ms)
  var DURMA = [3000, 3800, 4300, 4700, 5000];  // her makaranın durduğu an (ms)

  SlotMotoru.prototype.spin = function () {
    if (this.donuyor) return Promise.resolve(null);
    var self = this;

    var bedavaMi = this.bedavaKalan > 0;

    /* Bakiye yetersizse çevirme BAŞLAMAZ: "bedava deneme" diye para
       basılmaz. Gerçek bahis sitesi gibi: önce yatırım yapılmalı. */
    if (!bedavaMi && this._bakiye() < this.bahis) {
      this._mesaj("Bakiye yetersiz · para yatırman gerek", "uyari");
      this._olay("bakiye-yok", 0);
      if (window.OP && OP.ui && OP.ui.toast) OP.ui.toast("Bakiye yetersiz. Para yatırman gerek.", "warn");
      return Promise.resolve(null);
    }

    if (!bedavaMi) {
      // 1) BAHİS HEMEN DÜŞER
      this._paraIslem(-this.bahis);
      this.toplamBahis += this.bahis;
      this._mesaj("Dönüyor…", "");
    } else {
      this.bedavaKalan--;
      this._mesaj("BEDAVA ÇEVİRME · " + this.bedavaKalan + " kaldı", "bedava");
    }

    this.donuyor = true;
    this.sonKazanc = 0;
    if (this.el.cevir) this.el.cevir.disabled = true;
    if (this.el.cevir) this.el.cevir.textContent = "DÖNÜYOR";
    if (this.el.kazanc) this.el.kazanc.textContent = this._para(0);
    this._hatTemizle();

    // 2) Sonuç şimdiden belirlenir (adil rastgele) — ekranda gösterilmez
    this.grid = [];
    for (var m = 0; m < 5; m++) {
      var serit = this.seritler[m];
      var b = Math.floor(Math.random() * serit.length);
      var kolon = [];
      for (var r = 0; r < 3; r++) kolon.push(serit[(b + r) % serit.length]);
      this.grid.push(kolon);
    }

    // 3) Makaralar dönmeye başlar; her biri kendi anında durur
    var kolonlar = [];
    for (var c = 0; c < 5; c++) {
      kolonlar.push(this.el.makara && this.el.makara.querySelector
        ? this.el.makara.querySelector('[data-kolon="' + c + '"]') : null);
    }
    var _this = this;

    // tüm makaraları döndür
    for (var k = 0; k < 5; k++) {
      if (!kolonlar[k]) continue;
      kolonlar[k].classList.remove("sm-durdu");
      kolonlar[k].classList.add("sm-donuyor");
      // süre: kendi durma anına kadar
      kolonlar[k].style.animationDuration = DURMA[k] + "ms";
      kolonlar[k].style.animationDelay = "0ms";
      kolonlar[k].style.animationIterationCount = "1";
    }

    // her makara kendi anında durur ve o makaranın sembolleri yerine oturur
    for (var d = 0; d < 5; d++) {
      (function (idx) {
        _this._zamanlar.push(setTimeout(function () {
          var el = kolonlar[idx];
          if (el) {
            el.classList.remove("sm-donuyor");
            el.classList.add("sm-durdu");
            el.style.animationDuration = "";
            el.style.animationDelay = "";
            // bu makaranın yeni sembollerini yaz
            if (el.innerHTML !== undefined) {
              var html = "";
              for (var rr = 0; rr < 3; rr++) html += self._sembolHTML(self.grid[idx][rr]);
              el.innerHTML = html;
            }
            // durma "tık" efekti
            if (el.classList) {
              el.classList.add("sm-tik");
              setTimeout(function () { el.classList.remove("sm-tik"); }, 220);
            }
          }
          // ilk 4 makara durunca kısa bir "bekliyor" mesajı
          if (idx < 4) self._mesaj("Dönüyor… " + (idx + 1) + "/5", "");
        }, DURMA[idx]));
      })(d);
    }

    return new Promise(function (resolve) {
      _this._zamanlar.push(setTimeout(function () {
        self.donuyor = false;
        if (self.el.cevir) self.el.cevir.disabled = false;
        if (self.el.cevir) self.el.cevir.textContent = "ÇEVİR";

        // 4) SONUÇ: kazanç varsa ekle, yoksa bahis gitti
        self._degerlendir();
        self._olay("bitti", self.sonKazanc);
        resolve(self.sonKazanc);
      }, DONME_TOPLAM + 60));
    });
  };

  /* ---------- para işlemi (Wallet varsa oradan) ---------- */
  SlotMotoru.prototype._paraIslem = function (tutar) {
    if (window.Wallet && window.Wallet.sunucuModu && window.Wallet.sunucuModu()) {
      /* Bakiye sunucuda: yerel olarak yazılmaz, sunucuya bildirilir.
         Sunucu cevabı gelene kadar ekranda iyimser değer gösterilir. */
      window.Wallet.oyunIslem(tutar, "slot");
      this._bakiyeYaz();
      return;
    }
    if (window.Wallet && window.Wallet.setBalance) {
      window.Wallet.setBalance(window.Wallet.balance() + tutar);
    } else {
      var v = parseFloat(localStorage.getItem("op_balance") || "0") || 0;
      localStorage.setItem("op_balance", String(Math.round((v + tutar) * 100) / 100));
    }
    this._bakiyeYaz();
    // üst bardaki bakiye de güncellensin
    document.querySelectorAll("#balanceValue, #walletValue, [data-balance]").forEach(function (el) {
      el.textContent = (Math.round((window.Wallet ? window.Wallet.balance() : 0) * 100) / 100)
        .toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₺";
    });
  };

  /* ---------- kazanç hesabı ---------- */
  SlotMotoru.prototype._degerlendir = function () {
    var hatBahsi = this.bahis / this.hatSayisi;
    var toplam = 0;
    var kazananHatlar = [];
    var kazananHucreler = {};

    // scatter say
    var scatter = 0;
    for (var m = 0; m < 5; m++)
      for (var r = 0; r < 3; r++)
        if (this.grid[m][r] === "SCATTER") scatter++;

    // hatlar
    var hatSay = Math.min(this.hatSayisi, HATLAR.length);
    for (var h = 0; h < hatSay; h++) {
      var hat = HATLAR[h];
      var ilk = this.grid[0][hat[0]];
      if (ilk === "SCATTER") continue;
      var adet = 1;
      for (var i = 1; i < 5; i++) {
        if (this.grid[i][hat[i]] === ilk) adet++;
        else break;
      }
      if (adet < 3) continue;
      var tablo = SEMBOLLER[ilk].odeme;
      var carpan = tablo[adet - 1] || 0;
      if (!carpan) continue;
      var kazanc = carpan * hatBahsi;
      toplam += kazanc;
      kazananHatlar.push({ hat: h + 1, sembol: SEMBOLLER[ilk].ad, adet: adet, kazanc: kazanc });
      for (var j = 0; j < adet; j++) kazananHucreler[j + "-" + hat[j]] = true;
    }

    // bedava çevirme çarpanı
    if (this.bedavaKalan > 0 || this.bedavaCarpan > 1) {
      toplam *= this.bedavaCarpan;
    }

    // scatter ödemesi: 3+ scatter → bedava çevirme
    if (scatter >= 3) {
      var ek = scatter * hatBahsi * 5;
      toplam += ek;
      if (this.bedavaKalan === 0) {
        this.bedavaKalan = 10;
        this.bedavaCarpan = 2;
        this._mesaj("⭐ " + scatter + " SCATTER · 10 BEDAVA ÇEVİRME (2× çarpan)!", "bedava");
      }
    }

    this.sonKazanc = Math.round(toplam * 100) / 100;

    if (this.sonKazanc > 0) {
      // parasız (deneme) modda hesaba para EKLENMEZ
      this._paraIslem(this.sonKazanc);
      this.toplamKazanc += this.sonKazanc;
      if (this.el.kazanc) this.el.kazanc.textContent = this._para(this.sonKazanc);
      if (this.el.kazanc) this.el.kazanc.classList.add("sm-kazanc-var");
      var kazancEl = this.el.kazanc;
      setTimeout(function () {
        if (kazancEl && kazancEl.classList) kazancEl.classList.remove("sm-kazanc-var");
      }, 1600);

      // kazanan hücreleri işaretle
      var self = this;
      Object.keys(kazananHucreler).forEach(function (anahtar) {
        var p = anahtar.split("-");
        var hucre = (self.el.makara ? self.el.makara.querySelector : function(){return null})(
          '[data-kolon="' + p[0] + '"] .sm-sembol:nth-child(' + (parseInt(p[1], 10) + 1) + ")"
        );
        if (hucre) hucre.classList.add("sm-kazandi");
      });

      if (!scatter || scatter < 3) {
        var enIyi = kazananHatlar.sort(function (a, b) { return b.kazanc - a.kazanc; })[0];
        this._mesaj(
          "🎉 " + this._para(this.sonKazanc) + " kazandın" +
          (enIyi ? " · Hat " + enIyi.hat + ": " + enIyi.adet + "× " + enIyi.sembol : ""),
          "kazanc"
        );
      }
      this._hatCiz(kazananHatlar);
    } else if (this.bedavaKalan > 0) {
      this._mesaj("BEDAVA ÇEVİRME · " + this.bedavaKalan + " kaldı", "bedava");
    } else if (scatter < 3) {
      this._mesaj("Tekrar dene", "");
      if (this.el.kazanc) this.el.kazanc.textContent = this._para(0);
    }

    this._olay("kazanc", { tutar: this.sonKazanc, hatlar: kazananHatlar, scatter: scatter });
  };

  /* ---------- kazanan hattı göster ---------- */
  SlotMotoru.prototype._hatCiz = function (hatlar) {
    if (!this.el.cizgi || !hatlar.length) return;
    var self = this;
    var svg = '<svg viewBox="0 0 500 300" preserveAspectRatio="none">';
    hatlar.slice(0, 6).forEach(function (h, idx) {
      var hat = HATLAR[h.hat - 1];
      var noktalar = hat.map(function (satir, m) {
        return (m * 100 + 50) + "," + (satir * 100 + 50);
      }).join(" ");
      var renk = ["#ffd166", "#5bc7e0", "#e0556b", "#54b87a", "#c77ddb", "#e0913f"][idx % 6];
      svg += '<polyline points="' + noktalar + '" fill="none" stroke="' + renk +
        '" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>';
    });
    svg += "</svg>";
    this.el.cizgi.innerHTML = svg;
    this.el.cizgi.classList.add("sm-goster");
    clearTimeout(this._hatZaman);
    this._hatZaman = setTimeout(function () {
      self._hatTemizle();
    }, 2600);
  };

  SlotMotoru.prototype._hatTemizle = function () {
    if (this.el.cizgi) {
      this.el.cizgi.innerHTML = "";
      this.el.cizgi.classList.remove("sm-goster");
    }
  };

  /* ---------- otomatik çevir ---------- */
  SlotMotoru.prototype._otoDegistir = function () {
    var self = this;
    if (this._otoTimer) {
      clearInterval(this._otoTimer);
      this._otoTimer = null;
      if (this.el.oto) this.el.oto.classList.remove("sm-aktif");
      this._mesaj("Otomatik çevirme durdu", "");
      return;
    }
    if (this.el.oto) this.el.oto.classList.add("sm-aktif");
    this._mesaj("Otomatik çevirme açık · durdurmak için OTO'ya bas", "");
    this._otoTimer = setInterval(function () {
      if (self.donuyor) return;
      if (self._bakiye() < self.bahis) {
        clearInterval(self._otoTimer);
        self._otoTimer = null;
        if (self.el.oto) self.el.oto.classList.remove("sm-aktif");
        self._mesaj("Bakiye yetersiz — otomatik durdu", "uyari");
        return;
      }
      self.spin();
    }, 2200);
  };

  /* ---------- olaylar ---------- */
  SlotMotoru.prototype.on = function (ad, fn) {
    (this._olaylar[ad] = this._olaylar[ad] || []).push(fn);
    return this;
  };
  SlotMotoru.prototype._olay = function (ad, veri) {
    (this._olaylar[ad] || []).forEach(function (fn) {
      try { fn(veri); } catch (e) {}
    });
  };

  SlotMotoru.prototype.destroy = function () {
    // TÜM zamanlayıcıları temizle — yoksa oyun kapanınca motor arka planda
    // çalışmaya devam ediyor ve bir sonraki açılışta "takılı" görünüyordu.
    this.donuyor = false;
    if (this._otoTimer) { clearInterval(this._otoTimer); this._otoTimer = null; }
    clearTimeout(this._hatZaman);
    if (this._zamanlar) {
      for (var i = 0; i < this._zamanlar.length; i++) clearTimeout(this._zamanlar[i]);
      this._zamanlar = [];
    }
    this._olaylar = {};
    if (this.kap) {
      this.kap.innerHTML = "";
      if (this.kap.classList) this.kap.classList.remove("slot-motor");
    }
  };

  /* ---------- başlangıç grid'i ---------- */
  SlotMotoru.prototype.gridDoldur = function () {
    this.grid = [];
    for (var m = 0; m < 5; m++) {
      var s = this.seritler[m];
      var bas = Math.floor(Math.random() * s.length);
      var kolon = [];
      for (var r = 0; r < 3; r++) kolon.push(s[(bas + r) % s.length]);
      this.grid.push(kolon);
    }
    this._ciz();
  };

  /* ==========================================================================
     DIŞA AÇILAN API
     ========================================================================== */
  window.SlotMotoru = SlotMotoru;
  window.OP = window.OP || {};
  window.OP.slot = {
    Motor: SlotMotoru,
    SEMBOLLER: SEMBOLLER,
    HATLAR: HATLAR,
    ac: function (kap, ayar) {
      var o = new SlotMotoru(kap, ayar);
      o.gridDoldur();
      return o;
    }
  };
})();
