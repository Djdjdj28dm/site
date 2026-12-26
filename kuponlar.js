/* ==========================================================================
   ÖZ MİLLİ BET — KUPONLAR (bahis defteri)
   --------------------------------------------------------------------------
   Kuponu oynayınca buraya düşer. Üç sekme:
     bekleyen  → oynandı, maç(lar) devam ediyor
     kazanan   → tüm seçimler tuttu, para hesaba eklendi
     kaybeden  → en az bir seçim tutmadı

   Veri: localStorage "op_kuponlar" (en fazla 100 kupon)
   Bakiye: OP.wallet / window.Wallet (op_balance) — aynı anahtar.
   ========================================================================== */
(function () {
  "use strict";

  var ANAHTAR = "op_kuponlar";
  var EN_FAZLA = 100;

  /* ---------- yardımcılar ---------- */
  function oku() {
    try {
      var v = JSON.parse(localStorage.getItem(ANAHTAR) || "[]");
      return Array.isArray(v) ? v : [];
    } catch (e) { return []; }
  }
  function yaz(liste) {
    if (liste.length > EN_FAZLA) liste = liste.slice(0, EN_FAZLA);
    try { localStorage.setItem(ANAHTAR, JSON.stringify(liste)); } catch (e) {}
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function para(n) {
    return (Math.round((parseFloat(n) || 0) * 100) / 100)
      .toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₺";
  }
  function bakiye() {
    if (window.Wallet && window.Wallet.balance) return window.Wallet.balance();
    var v = localStorage.getItem("op_balance");
    return v === null ? 0 : parseFloat(v) || 0;
  }
  function bakiyeYaz(v) {
    if (window.Wallet && window.Wallet.setBalance) { window.Wallet.setBalance(v); return; }
    localStorage.setItem("op_balance", String(Math.round(v * 100) / 100));
  }
  function kod() {
    var h = "KPN-" + Math.floor(100000 + Math.random() * 900000);
    var var_ = oku().some(function (k) { return k.kod === h; });
    return var_ ? kod() : h;
  }
  function toplamOran(secimler) {
    return secimler.reduce(function (a, p) { return a * (parseFloat(p.odds) || 0); }, 1);
  }

  /* ---------- oynanan kuponlar ---------- */
  /* n'li tüm kombinasyonlar */
  function kombinasyonlar(arr, n) {
    var sonuc = [], idx = [];
    (function sec(bas) {
      if (idx.length === n) { sonuc.push(idx.map(function (i) { return arr[i]; })); return; }
      for (var i = bas; i < arr.length; i++) { idx.push(i); sec(i + 1); idx.pop(); }
    })(0);
    return sonuc;
  }

  function oynananlar() { return oku(); }

  function bekleyenler() {
    return oku().filter(function (k) { return k.durum === "bekliyor"; });
  }

  /**
   * Kuponu oyna: bahsi bakiyeden düşer, kupon "bekliyor" olarak kaydedilir.
   * @returns {{ok:boolean, hata?:string, kupon?:object}}
   */
  function oyna(secimler, tutar, sistem) {
    secimler = secimler || [];
    tutar = Math.round(parseFloat(tutar) || 0);

    if (!secimler.length) return { ok: false, hata: "Kuponda seçim yok." };
    if (tutar < 1) return { ok: false, hata: "Geçerli bir tutar gir (en az 1 ₺)." };
    if (bakiye() < tutar) return { ok: false, hata: "Bakiye yetersiz. Para yatırman gerek." };

    /* SİSTEM kuponu: n'li kombinasyonların her biri ayrı kupon sayılır.
       Tutar kombinasyon sayısına bölünür; ör. 4 seçim × 3'lü = 4 kupon,
       100 ₺ → her kombinasyona 25 ₺. */
    if (sistem && sistem.n >= 2 && sistem.n < secimler.length) {
      var kombinler = kombinasyonlar(secimler, sistem.n);
      if (!kombinler.length) return { ok: false, hata: "Sistem kuponu kurulamadı." };
      var birim = Math.floor(tutar / kombinler.length);
      if (birim < 1) return { ok: false, hata: "Tutar " + kombinler.length + " kupon için çok küçük." };
      var gercek = birim * kombinler.length;

      var anaKod = kod();
      var listeS = [];
      kombinler.forEach(function (komb, i) {
        var o = toplamOran(komb);
        listeS.push({
          kod: anaKod + "-" + (i + 1),
          anaKod: anaKod,
          sistem: sistem.n + "/" + secimler.length,
          secimler: komb.map(function (p) {
            return { match: p.match || "", label: p.label || "", odds: p.odds || "", league: p.league || "" };
          }),
          oran: Math.round(o * 100) / 100,
          tutar: birim,
          kazanc: Math.round(birim * o * 100) / 100,
          durum: "bekliyor",
          tarih: Date.now()
        });
      });

      if (window.Wallet && window.Wallet.sunucuModu && window.Wallet.sunucuModu()) {
        window.Wallet.oyunIslem(-gercek, "bahis", anaKod);
      } else {
        bakiyeYaz(bakiye() - gercek);
      }

      var ls = oku();
      listeS.reverse().forEach(function (k) { ls.unshift(k); });
      yaz(ls);
      try { window.dispatchEvent(new CustomEvent("op:kuponlar")); } catch (e) {}
      return { ok: true, kupon: listeS[0], sistem: true, adet: kombinler.length, birim: birim, toplam: gercek };
    }

    var kupon = {
      kod: kod(),
      secimler: secimler.map(function (p) {
        return {
          match: p.match || "",
          label: p.label || "",
          odds: p.odds || "",
          league: p.league || ""
        };
      }),
      oran: Math.round(toplamOran(secimler) * 100) / 100,
      tutar: tutar,
      kazanc: Math.round(tutar * toplamOran(secimler) * 100) / 100,
      durum: "bekliyor",
      tarih: Date.now()
    };

    /* Bakiye sunucu modundaysa sunucuya yazılır, yerelde değil */
    if (window.Wallet && window.Wallet.sunucuModu && window.Wallet.sunucuModu()) {
      window.Wallet.oyunIslem(-tutar, "bahis", kupon.kod);
    } else {
      bakiyeYaz(bakiye() - tutar);     // misafir: bahis hemen düşer
    }

    var liste = oku();
    liste.unshift(kupon);
    yaz(liste);

    try {
      window.dispatchEvent(new CustomEvent("op:kuponlar"));
    } catch (e) {}
    return { ok: true, kupon: kupon };
  }

  /**
   * Sonucu yaz: "kazandi" → kazanç hesaba eklenir, "kaybetti" → para gitmişti.
   */
  function sonucla(kuponKod, sonuc) {
    var liste = oku();
    var k = null, i;
    for (i = 0; i < liste.length; i++) {
      if (liste[i].kod === kuponKod) { k = liste[i]; break; }
    }
    if (!k || k.durum !== "bekliyor") return { ok: false, hata: "Kupon bulunamadı ya da zaten sonuçlanmış." };

    if (sonuc === "kazandi") {
      k.durum = "kazandi";
      if (window.Wallet && window.Wallet.sunucuModu && window.Wallet.sunucuModu()) {
        window.Wallet.oyunIslem(k.kazanc, "kupon-kazanc", k.kod);
      } else {
        bakiyeYaz(bakiye() + k.kazanc);  // para eklenir
      }
    } else if (sonuc === "kaybetti") {
      k.durum = "kaybetti";
      k.kazanc = 0;
    } else {
      return { ok: false, hata: "Geçersiz sonuç." };
    }
    k.sonucTarih = Date.now();
    yaz(liste);
    try { window.dispatchEvent(new CustomEvent("op:kuponlar")); } catch (e) {}
    return { ok: true, kupon: k };
  }

  /* ---------- HTML ---------- */
  function kuponHTML(k) {
    var secimler = (k.secimler || []).map(function (p) {
      return '<div class="kp-secim">' +
        '<span class="kp-mac">' + esc(p.match) + "</span>" +
        '<span class="kp-etiket">' + esc(p.label) + "</span>" +
        '<strong class="kp-oran">' + esc(p.odds) + "</strong>" +
      "</div>";
    }).join("");

    var durumMetni = { bekliyor: "BEKLİYOR", kazandi: "KAZANDI", kaybetti: "KAYBETTİ" }[k.durum] || k.durum;
    var d = new Date(k.tarih || Date.now());
    var tarih = d.toLocaleDateString("tr-TR") + " " +
      d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });

    return '<article class="kp-kart kp-' + esc(k.durum) + '">' +
      '<header class="kp-ust">' +
        '<span class="kp-kod">' + esc(k.kod) + "</span>" +
        '<span class="kp-durum">' + durumMetni + "</span>" +
      "</header>" +
      '<div class="kp-secimler">' + secimler + "</div>" +
      '<footer class="kp-alt">' +
        '<div class="kp-veri"><span>Oran</span><b>' + (parseFloat(k.oran) || 0).toFixed(2) + "</b></div>" +
        '<div class="kp-veri"><span>Bahis</span><b>' + para(k.tutar) + "</b></div>" +
        '<div class="kp-veri"><span>' + (k.durum === "bekliyor" ? "Mümkün kazanç" : "Kazanç") + "</span><b>" +
          para(k.durum === "bekliyor" ? k.kazanc : (k.kazanc || 0)) + "</b></div>" +
        '<div class="kp-tarih">' + tarih + "</div>" +
      "</footer>" +
      (k.durum === "bekliyor"
        ? '<div class="kp-islem">' +
            '<button class="kp-btn kp-kazandi" data-kp-kazandi="' + esc(k.kod) + '">Kazandı olarak işaretle</button>' +
            '<button class="kp-btn kp-kaybetti" data-kp-kaybetti="' + esc(k.kod) + '">Kaybetti olarak işaretle</button>' +
          "</div>"
        : "") +
    "</article>";
  }

  function listeHTML(liste, bosMetin) {
    if (!liste.length) {
      return '<p class="kp-bos">' + esc(bosMetin) + "</p>";
    }
    return '<div class="kp-liste">' + liste.map(kuponHTML).join("") + "</div>";
  }

  /* ---------- sayfa: kuponya bagla ---------- */
  function bagla(kap) {
    if (!kap) return;
    kap.addEventListener("click", function (e) {
      var kz = e.target.closest("[data-kp-kazandi]");
      var ky = e.target.closest("[data-kp-kaybetti]");
      if (!kz && !ky) return;
      var b = kz || ky;
      var sonuc = kz ? "kazandi" : "kaybetti";
      var r = sonucla(b.dataset.kpKazandi || b.dataset.kpKaybetti, sonuc);
      if (!r.ok) { alert(r.hata); return; }
      ciz(kap);
    });
    ciz(kap);
  }

  var aktifSekme = "bekliyor";

  function ciz(kap) {
    var hepsi = oku();
    var b = hepsi.filter(function (k) { return k.durum === "bekliyor"; });
    var kz = hepsi.filter(function (k) { return k.durum === "kazandi"; });
    var ky = hepsi.filter(function (k) { return k.durum === "kaybetti"; });

    // bekleyenlerdeki toplam risk
    var risk = b.reduce(function (a, k) { return a + (parseFloat(k.tutar) || 0); }, 0);

    kap.innerHTML =
      '<div class="kp-sekmeler">' +
        '<button class="kp-sekme' + (aktifSekme === "bekliyor" ? " is-on" : "") + '" data-kp-sekme="bekliyor">' +
          "Bekleyen <b>" + b.length + "</b></button>" +
        '<button class="kp-sekme' + (aktifSekme === "kazandi" ? " is-on" : "") + '" data-kp-sekme="kazandi">' +
          "Kazanan <b>" + kz.length + "</b></button>" +
        '<button class="kp-sekme' + (aktifSekme === "kaybetti" ? " is-on" : "") + '" data-kp-sekme="kaybetti">' +
          "Kaybeden <b>" + ky.length + "</b></button>" +
      "</div>" +
      (b.length && aktifSekme === "bekliyor"
        ? '<div class="kp-risk"><span>Oynanan tutar</span><strong>' + para(risk) + "</strong></div>"
        : "") +
      (aktifSekme === "bekliyor" ? listeHTML(b, "Bekleyen kupon yok. Kupon yapıp KUPONU OYNA'ya bas.") : "") +
      (aktifSekme === "kazandi" ? listeHTML(kz, "Henüz kazanan kupon yok.") : "") +
      (aktifSekme === "kaybetti" ? listeHTML(ky, "Kaybeden kupon yok.") : "");

    kap.querySelectorAll("[data-kp-sekme]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        aktifSekme = btn.dataset.kpSekme;
        ciz(kap);
      });
    });
  }

  /* ---------- dışa aç ---------- */
  window.OP = window.OP || {};
  window.OP.kuponlar = {
    oynananlar: oynananlar,
    bekleyenler: bekleyenler,
    oyna: oyna,
    sonucla: sonucla,
    kuponHTML: kuponHTML,
    listeHTML: listeHTML,
    bagla: bagla,
    ciz: ciz,
    para: para
  };
})();
