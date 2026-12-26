/* ==========================================================================
   Öz Milli Bet — Canlı Casino masası (rulet + blackjack + baccarat)
   Bakiye sunucuda tutulur: Wallet.oyunIslem() üzerinden düşer/eklenir.
   Hiçbir sonuç önceden belirlenmiş değildir; her el bağımsızdır.
   ========================================================================== */
(function () {
  "use strict";

  function bakiye() {
    return window.Wallet ? window.Wallet.balance() : 0;
  }
  function para(n) {
    return "₺" + Number(n || 0).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function toast(m, t) {
    if (window.OP && OP.ui && OP.ui.toast) OP.ui.toast(m, t || "ok");
  }
  function islem(tutar, kaynak, kod) {
    if (window.Wallet && window.Wallet.sunucuModu && window.Wallet.sunucuModu()) {
      return window.Wallet.oyunIslem(tutar, kaynak || "casino", kod);
    }
    return Promise.resolve(null);
  }
  function girisVar() {
    return !(window.Wallet && window.Wallet.sunucuModu && !window.Wallet.sunucuModu());
  }

  /* ==================== RULET ==================== */
  var AVRUPA = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
  var KIRMIZI = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];

  function ruletCevir() {
    return AVRUPA[Math.floor(Math.random() * AVRUPA.length)];
  }
  function ruletRenk(n) {
    if (n === 0) return "yesil";
    return KIRMIZI.indexOf(n) > -1 ? "kirmizi" : "siyah";
  }

  /* Bahis tipleri: katsayı = kazanınca kaç kat (bahis dahil) */
  var RULET_BAHIS = {
    kirmizi: { ad: "Kırmızı", kat: 2 },
    siyah: { ad: "Siyah", kat: 2 },
    tek: { ad: "Tek", kat: 2 },
    cift: { ad: "Çift", kat: 2 },
    dusuk: { ad: "1-18", kat: 2 },
    yuksek: { ad: "19-36", kat: 2 },
    d1: { ad: "1. Düzine", kat: 3 },
    d2: { ad: "2. Düzine", kat: 3 },
    d3: { ad: "3. Düzine", kat: 3 }
  };

  function ruletKazandiMi(tip, sayi) {
    if (sayi === 0) return false;          // sıfırda dış bahisler kaybeder
    if (tip === "kirmizi") return ruletRenk(sayi) === "kirmizi";
    if (tip === "siyah") return ruletRenk(sayi) === "siyah";
    if (tip === "tek") return sayi % 2 === 1;
    if (tip === "cift") return sayi % 2 === 0;
    if (tip === "dusuk") return sayi >= 1 && sayi <= 18;
    if (tip === "yuksek") return sayi >= 19 && sayi <= 36;
    if (tip === "d1") return sayi >= 1 && sayi <= 12;
    if (tip === "d2") return sayi >= 13 && sayi <= 24;
    if (tip === "d3") return sayi >= 25 && sayi <= 36;
    return false;
  }

  window.OP_rulet = { cevir: ruletCevir, renk: ruletRenk, kazandi: ruletKazandiMi, bahisler: RULET_BAHIS };

  /* ==================== BLACKJACK ==================== */
  var DESTE = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];

  function kartCek() {
    var k = DESTE[Math.floor(Math.random() * DESTE.length)];
    var tip = "S";
    if (Math.random() < 0.32) tip = ["♥", "♦"][Math.floor(Math.random() * 2)];
    else tip = ["♠", "♣"][Math.floor(Math.random() * 2)];
    return { k: k, tip: tip };
  }
  function elDegeri(el) {
    var toplam = 0, as = 0;
    el.forEach(function (c) {
      if (c.k === "A") { as++; toplam += 11; }
      else if (["J", "Q", "K"].indexOf(c.k) > -1) toplam += 10;
      else toplam += parseInt(c.k, 10);
    });
    while (toplam > 21 && as > 0) { toplam -= 10; as--; }
    return toplam;
  }

  window.OP_blackjack = { kartCek: kartCek, deger: elDegeri };

  /* ==================== BACCARAT ==================== */
  function baccaratDagit() {
    var oyuncu = [kartCek(), kartCek()];
    var banko = [kartCek(), kartCek()];
    var po = elDegeri(oyuncu) % 10, pb = elDegeri(banko) % 10;

    // basit üçüncü kart kuralı
    if (po < 8 && pb < 8) {
      if (po <= 5) {
        var c3 = kartCek();
        oyuncu.push(c3);
        po = elDegeri(oyuncu) % 10;
        var v3 = elDegeri([c3]) % 10;
        if (pb <= 2 || (pb === 3 && v3 !== 8) || (pb === 4 && v3 >= 2 && v3 <= 7) ||
            (pb === 5 && v3 >= 4 && v3 <= 7) || (pb === 6 && v3 >= 6 && v3 <= 7)) {
          banko.push(kartCek());
          pb = elDegeri(banko) % 10;
        }
      } else if (pb <= 5) {
        banko.push(kartCek());
        pb = elDegeri(banko) % 10;
      }
    }
    return { oyuncu: oyuncu, banko: banko, po: po, pb: pb };
  }
  window.OP_baccarat = { dagit: baccaratDagit };

  /* ==================== ARAYÜZ BAĞLAMA ==================== */
  /* casino.html "MASAYA OTUR" düğmesine basıldığında çağrılır */
  window.OP_masaAc = function (masaAdi, tip) {
    if (!girisVar()) {
      if (window.Wallet && window.Wallet.refresh) window.Wallet.refresh();
      toast("Oynamak için giriş yapman gerekiyor.", "warn");
      setTimeout(function () { location.href = "giris.html"; }, 700);
      return;
    }
    var box = document.getElementById("modalContent");
    var modal = document.getElementById("modal");
    if (!box || !modal) return;
    document.getElementById("modalTitle").textContent = masaAdi;

    if (tip === "blackjack") return blackjackKur(box);
    if (tip === "baccarat") return baccaratKur(box);
    return ruletKur(box);
  };

  /* ---------- RULET ---------- */
  function ruletKur(box) {
    var secili = "kirmizi";
    var bahis = 10;
    var donuyor = false;

    box.innerHTML =
      '<div class="oyun-bakiye"><span>Bakiye</span><b id="oyBakiye">' + para(bakiye()) + '</b></div>' +
      '<div class="rulet-cark" id="ruletCark"><span id="ruletSayi">—</span></div>' +
      '<div class="modal-label">Bahis tipi</div>' +
      '<div class="rulet-tipler" id="ruletTipler">' +
        Object.keys(RULET_BAHIS).map(function (k) {
          return '<button data-rt="' + k + '" class="' + (k === secili ? "is-on" : "") + '">' +
            RULET_BAHIS[k].ad + ' <b>×' + RULET_BAHIS[k].kat + '</b></button>';
        }).join("") +
      '</div>' +
      '<div class="modal-label" style="margin-top:12px">Bahis tutarı</div>' +
      '<div class="bet-hizli" id="ruletTutar">' +
        [10, 25, 50, 100, 250].map(function (v) {
          return '<button class="bet-chip' + (v === 10 ? " is-on" : "") + '" data-v="' + v + '">' + v + ' ₺</button>';
        }).join("") +
      '</div>' +
      '<div class="field-err" id="ruletErr"></div>' +
      '<button class="slip-btn" id="ruletCevir" style="margin-top:10px">ÇARKI ÇEVİR</button>' +
      '<p class="modal-note" style="margin-top:9px">Avrupa ruleti · 37 sayı · tek sıfır. Bahis kazanırsa ×katsayı ödenir.</p>';

    var err = box.querySelector("#ruletErr");
    var btn = box.querySelector("#ruletCevir");
    var sayiEl = box.querySelector("#ruletSayi");
    var carkEl = box.querySelector("#ruletCark");

    box.querySelector("#ruletTipler").addEventListener("click", function (e) {
      var b = e.target.closest("[data-rt]");
      if (!b || donuyor) return;
      secili = b.dataset.rt;
      Array.prototype.forEach.call(this.children, function (x) { x.classList.remove("is-on"); });
      b.classList.add("is-on");
    });
    box.querySelector("#ruletTutar").addEventListener("click", function (e) {
      var b = e.target.closest("[data-v]");
      if (!b || donuyor) return;
      bahis = parseInt(b.dataset.v, 10);
      Array.prototype.forEach.call(this.children, function (x) { x.classList.remove("is-on"); });
      b.classList.add("is-on");
    });

    btn.addEventListener("click", function () {
      if (donuyor) return;
      err.textContent = "";
      if (bakiye() < bahis) { err.textContent = "Bakiye yetersiz. Para yatırman gerek."; return; }

      donuyor = true;
      btn.disabled = true;
      btn.textContent = "ÇARK DÖNÜYOR…";
      sayiEl.textContent = "?";
      carkEl.classList.add("is-donuyor");

      islem(-bahis, "casino", "rulet");

      var sayi = ruletCevir();
      setTimeout(function () {
        carkEl.classList.remove("is-donuyor");
        sayiEl.textContent = sayi;
        carkEl.dataset.renk = ruletRenk(sayi);

        var kazandi = ruletKazandiMi(secili, sayi);
        var kat = RULET_BAHIS[secili].kat;
        var kazanc = kazandi ? bahis * kat : 0;

        if (kazanc > 0) islem(kazanc, "casino", "rulet-kazanc");

        sayiEl.className = kazandi ? "kazandi" : "kaybetti";
        err.textContent = "";
        var sonuc = box.querySelector("#ruletSonuc");
        if (!sonuc) {
          sonuc = document.createElement("div");
          sonuc.id = "ruletSonuc";
          sonuc.className = "oyun-sonuc";
          btn.parentNode.insertBefore(sonuc, btn);
        }
        sonuc.className = "oyun-sonuc " + (kazandi ? "is-kazanc" : "is-kayip");
        sonuc.innerHTML = '<b>' + sayi + '</b> ' + (ruletRenk(sayi) === "kirmizi" ? "KIRMIZI" : ruletRenk(sayi) === "siyah" ? "SİYAH" : "YEŞİL") +
          ' · ' + (kazandi ? "KAZANDIN " + para(kazanc) : "KAYBETTİN " + para(bahis));

        box.querySelector("#oyBakiye").textContent = para(bakiye());
        donuyor = false;
        btn.disabled = false;
        btn.textContent = "TEKRAR ÇEVİR";
      }, 1400);
    });
  }

  /* ---------- BLACKJACK ---------- */
  function blackjackKur(box) {
    var bahis = 25;
    var oyuncu = [], krupiye = [], bitmis = false, ikiKat = false;

    box.innerHTML =
      '<div class="oyun-bakiye"><span>Bakiye</span><b id="oyBakiye">' + para(bakiye()) + '</b></div>' +
      '<div class="bj-masa">' +
        '<div class="bj-el"><span class="bj-etiket">KRUPİYE <b id="bjKrup">—</b></span><div id="bjKrupKart" class="bj-kartlar"></div></div>' +
        '<div class="bj-el"><span class="bj-etiket">SEN <b id="bjBen">—</b></span><div id="bjBenKart" class="bj-kartlar"></div></div>' +
      '</div>' +
      '<div class="modal-label">Bahis tutarı</div>' +
      '<div class="bet-hizli" id="bjTutar">' +
        [10, 25, 50, 100, 250].map(function (v) {
          return '<button class="bet-chip' + (v === 25 ? " is-on" : "") + '" data-v="' + v + '">' + v + ' ₺</button>';
        }).join("") +
      '</div>' +
      '<div class="field-err" id="bjErr"></div>' +
      '<div class="bj-butonlar">' +
        '<button class="slip-btn" id="bjDagit">EL DAĞIT</button>' +
        '<button class="btn" id="bjKart" disabled>KART ÇEK</button>' +
        '<button class="btn" id="bjDur" disabled>DUR</button>' +
      '</div>';

    var err = box.querySelector("#bjErr");
    var dagitBtn = box.querySelector("#bjDagit");
    var kartBtn = box.querySelector("#bjKart");
    var durBtn = box.querySelector("#bjDur");

    function kartHtml(c, gizli) {
      if (gizli) return '<div class="bj-kart is-gizli">?</div>';
      var kirmizi = c.tip === "♥" || c.tip === "♦";
      return '<div class="bj-kart' + (kirmizi ? " is-kirmizi" : "") + '"><span>' + c.k + '</span><i>' + c.tip + '</i></div>';
    }
    function ciz(gizle) {
      box.querySelector("#bjBenKart").innerHTML = oyuncu.map(function (c) { return kartHtml(c); }).join("");
      box.querySelector("#bjKrupKart").innerHTML = krupiye.map(function (c, i) {
        return kartHtml(c, gizle && i === 1);
      }).join("");
      box.querySelector("#bjBen").textContent = elDegeri(oyuncu);
      box.querySelector("#bjKrup").textContent = gizle ? elDegeri([krupiye[0]]) : elDegeri(krupiye);
    }

    box.querySelector("#bjTutar").addEventListener("click", function (e) {
      var b = e.target.closest("[data-v]");
      if (!b || !dagitBtn.disabled) return;
      bahis = parseInt(b.dataset.v, 10);
      Array.prototype.forEach.call(this.children, function (x) { x.classList.remove("is-on"); });
      b.classList.add("is-on");
    });

    dagitBtn.addEventListener("click", function () {
      err.textContent = "";
      if (bakiye() < bahis) { err.textContent = "Bakiye yetersiz. Para yatırman gerek."; return; }
      islem(-bahis, "casino", "blackjack");

      oyuncu = [kartCek(), kartCek()];
      krupiye = [kartCek(), kartCek()];
      bitmis = false;
      ikiKat = false;
      ciz(true);

      dagitBtn.disabled = true;
      kartBtn.disabled = false;
      durBtn.disabled = false;

      // doğal blackjack
      if (elDegeri(oyuncu) === 21) bitir(true);
    });

    kartBtn.addEventListener("click", function () {
      if (bitmis) return;
      oyuncu.push(kartCek());
      ciz(true);
      var d = elDegeri(oyuncu);
      if (d > 21) bitir(false);
      else if (d === 21) bitir(true);
    });

    durBtn.addEventListener("click", function () { if (!bitmis) bitir(true); });

    function bitir(oyuncuDevam) {
      bitmis = true;
      kartBtn.disabled = true;
      durBtn.disabled = true;

      var ben = elDegeri(oyuncu);
      if (ben <= 21) {
        // krupiye 17'ye kadar kart çeker
        while (elDegeri(krupiye) < 17) krupiye.push(kartCek());
      }
      ciz(false);

      var krup = elDegeri(krupiye);
      var kazanc = 0, metin = "";
      if (ben > 21) { metin = "BATTIN · " + para(bahis) + " kaybettin"; }
      else if (krup > 21) { kazanc = bahis * 2; metin = "KRUPİYE BATTI · " + para(kazanc) + " kazandın"; }
      else if (ben > krup) { kazanc = bahis * 2; metin = "KAZANDIN · " + para(kazanc); }
      else if (ben === krup) { kazanc = bahis; metin = "BERABERE · " + para(bahis) + " iade"; }
      else { metin = "KAYBETTİN · " + para(bahis); }

      if (kazanc > 0) islem(kazanc, "casino", "blackjack-kazanc");

      var sonuc = box.querySelector("#bjSonuc");
      if (!sonuc) {
        sonuc = document.createElement("div");
        sonuc.id = "bjSonuc";
        sonuc.className = "oyun-sonuc";
        err.parentNode.insertBefore(sonuc, err.nextSibling);
      }
      sonuc.className = "oyun-sonuc " + (kazanc > bahis ? "is-kazanc" : kazanc === bahis ? "is-berabere" : "is-kayip");
      sonuc.textContent = metin;

      box.querySelector("#oyBakiye").textContent = para(bakiye());
      dagitBtn.disabled = false;
      dagitBtn.textContent = "YENİ EL";
    }
  }

  /* ---------- BACCARAT ---------- */
  function baccaratKur(box) {
    var bahis = 25;
    var secim = "oyuncu";

    box.innerHTML =
      '<div class="oyun-bakiye"><span>Bakiye</span><b id="oyBakiye">' + para(bakiye()) + '</b></div>' +
      '<div class="bc-masa">' +
        '<div class="bc-taraf"><span>OYUNCU <b id="bcPo">—</b></span><div id="bcPoKart" class="bj-kartlar"></div></div>' +
        '<div class="bc-taraf"><span>BANKO <b id="bcPb">—</b></span><div id="bcPbKart" class="bj-kartlar"></div></div>' +
      '</div>' +
      '<div class="modal-label">Bahis</div>' +
      '<div class="bc-secim" id="bcSecim">' +
        '<button data-bc="oyuncu" class="is-on">OYUNCU <b>×2</b></button>' +
        '<button data-bc="banko">BANKO <b>×1.95</b></button>' +
        '<button data-bc="berabere">BERABERE <b>×9</b></button>' +
      '</div>' +
      '<div class="modal-label" style="margin-top:12px">Tutar</div>' +
      '<div class="bet-hizli" id="bcTutar">' +
        [10, 25, 50, 100, 250].map(function (v) {
          return '<button class="bet-chip' + (v === 25 ? " is-on" : "") + '" data-v="' + v + '">' + v + ' ₺</button>';
        }).join("") +
      '</div>' +
      '<div class="field-err" id="bcErr"></div>' +
      '<button class="slip-btn" id="bcDagit" style="margin-top:10px">EL DAĞIT</button>';

    var err = box.querySelector("#bcErr");
    var btn = box.querySelector("#bcDagit");

    box.querySelector("#bcSecim").addEventListener("click", function (e) {
      var b = e.target.closest("[data-bc]");
      if (!b || btn.disabled) return;
      secim = b.dataset.bc;
      Array.prototype.forEach.call(this.children, function (x) { x.classList.remove("is-on"); });
      b.classList.add("is-on");
    });
    box.querySelector("#bcTutar").addEventListener("click", function (e) {
      var b = e.target.closest("[data-v]");
      if (!b || btn.disabled) return;
      bahis = parseInt(b.dataset.v, 10);
      Array.prototype.forEach.call(this.children, function (x) { x.classList.remove("is-on"); });
      b.classList.add("is-on");
    });

    function kartHtml(c) {
      var kirmizi = c.tip === "♥" || c.tip === "♦";
      return '<div class="bj-kart' + (kirmizi ? " is-kirmizi" : "") + '"><span>' + c.k + '</span><i>' + c.tip + '</i></div>';
    }

    btn.addEventListener("click", function () {
      err.textContent = "";
      if (bakiye() < bahis) { err.textContent = "Bakiye yetersiz. Para yatırman gerek."; return; }

      btn.disabled = true;
      islem(-bahis, "casino", "baccarat");

      var el = baccaratDagit();
      box.querySelector("#bcPoKart").innerHTML = el.oyuncu.map(kartHtml).join("");
      box.querySelector("#bcPbKart").innerHTML = el.banko.map(kartHtml).join("");
      box.querySelector("#bcPo").textContent = el.po;
      box.querySelector("#bcPb").textContent = el.pb;

      var kazanan = el.po > el.pb ? "oyuncu" : el.pb > el.po ? "banko" : "berabere";
      var kat = secim === "banko" ? 1.95 : secim === "berabere" ? 9 : 2;
      var kazanc = kazanan === secim ? Math.round(bahis * kat * 100) / 100 : 0;
      if (kazanc > 0) islem(kazanc, "casino", "baccarat-kazanc");

      var sonuc = box.querySelector("#bcSonuc");
      if (!sonuc) {
        sonuc = document.createElement("div");
        sonuc.id = "bcSonuc";
        sonuc.className = "oyun-sonuc";
        btn.parentNode.insertBefore(sonuc, btn);
      }
      sonuc.className = "oyun-sonuc " + (kazanc > 0 ? "is-kazanc" : "is-kayip");
      sonuc.textContent = (kazanan === "oyuncu" ? "OYUNCU kazandı" : kazanan === "banko" ? "BANKO kazandı" : "BERABERE") +
        " · " + (kazanc > 0 ? "+" + para(kazanc) : "−" + para(bahis));

      box.querySelector("#oyBakiye").textContent = para(bakiye());
      btn.disabled = false;
      btn.textContent = "TEKRAR DAĞIT";
    });
  }
})();
