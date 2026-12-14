/* ==========================================================================
   Öz Milli Bet — bahis türleri (market) üreticisi
   --------------------------------------------------------------------------
   NE YAPAR
   Bir maçın 1/X/2 oranlarından, bahis sitelerinin sunduğu diğer türleri
   TÜRETİR. Bunlar gerçek bahisçi oranları değil, 1X2 oranlarından matematikle
   hesaplanmış "makul" oranlardır (Poisson modeli). Amaç: kupon doldurulabilir
   olsun, her maçta onlarca seçenek çıksın.

   TÜRLER
     • Maç Sonucu       : 1 / X / 2
     • Çifte Şans       : 1X / 12 / X2
     • Alt/Üst          : 0.5 / 1.5 / 2.5 / 3.5 / 4.5 gol
     • KG (Karşılıklı Gol): Var / Yok
     • İlk Yarı         : 1 / X / 2  ve  İY 0.5 / 1.5 Üst
     • Handikap         : -1, -2, +1, +2
     • Toplam Gol Aralığı: 0-1, 2-3, 4+
     • Her iki yarıda gol : Var / Yok

   KULLANIM
     OP.marketler.uret(mac)            → [{tur, secimler:[{label, oran}]}]
     OP.marketler.html(mac, ligAdi)    → açılır-kapanır HTML
   ========================================================================== */
(function () {
  "use strict";

  /* ---- Poisson yardımcıları ---- */
  function fakt(n) { var r = 1; for (var i = 2; i <= n; i++) r *= i; return r; }
  function poisson(k, lam) { return Math.exp(-lam) * Math.pow(lam, k) / fakt(k); }
  // P(X = k)
  function pK(k, lam) { return k < 0 ? 0 : poisson(k, lam); }
  // P(X <= k)
  function pAlt(k, lam) { var s = 0; for (var i = 0; i <= k; i++) s += poisson(i, lam); return s; }
  // P(X >= k)
  function pUst(k, lam) { return 1 - pAlt(k - 1, lam); }

  /* 1X2 oranlarından takım gol beklentilerini (lambda) çıkar.
     Marjı temizle, olasılığa çevir, toplam gol beklentisini lig
     ortalamasından (futbol ~2.6) al ve güç farkına böl. */
  function lambdaHesap(o) {
    var ev = o.ev, ber = o.beraberlik, dep = o.dep;
    if (!(ev > 1) || !(dep > 1)) return null;

    // Marjı temizle → gerçek olasılık
    var inv = 1 / ev + 1 / dep + (ber > 1 ? 1 / ber : 0);
    var pEv = (1 / ev) / inv;
    var pDep = (1 / dep) / inv;

    // Beraberlik yoksa (basketbol/tenis) toplam gol beklentisi daha yüksek
    var toplamGol = ber > 1 ? 2.65 : 0;

    // Güç oranı: pEv / pDep
    var oran = Math.max(0.25, Math.min(4, pEv / Math.max(0.01, pDep)));

    if (!toplamGol) {
      // Beraberliksiz spor: sadece 1/2 ve toplam sayı üst/alt üretilecek
      return { beraberliksiz: true, pEv: pEv, pDep: pDep, oran: oran };
    }

    // Ev sahibi avantajı: toplam golün %54'ü ev sahibinde
    var lamEv = toplamGol * (oran / (1 + oran));
    var lamDep = toplamGol - lamEv;
    lamEv = Math.max(0.15, Math.min(4.5, lamEv));
    lamDep = Math.max(0.15, Math.min(4.5, lamDep));
    return { beraberliksiz: false, lamEv: lamEv, lamDep: lamDep, toplam: lamEv + lamDep };
  }

  /* Olasılık → oran (pay = %5) */
  function ora(p, pay) {
    if (!(p > 0.001)) return null;
    var o = 1 / (p * (1 + (pay === undefined ? 0.05 : pay)));
    if (!isFinite(o) || o < 1.01) return null;
    if (o > 60) o = 60;
    return Math.round(o * 100) / 100;
  }

  /* Tek maçın tüm bahis türleri */
  function uret(m) {
    var en = (m && m.enIyi) || {};
    var L = lambdaHesap(en);
    if (!L) return [];
    var turler = [];

    /* --- 1. MAÇ SONUCU --- */
    var ms = [];
    if (en.ev > 1) ms.push({ label: "1", oran: en.ev });
    if (en.beraberlik > 1) ms.push({ label: "X", oran: en.beraberlik });
    if (en.dep > 1) ms.push({ label: "2", oran: en.dep });
    if (ms.length) turler.push({ tur: "Maç Sonucu", kod: "ms", secimler: ms });

    /* --- 2. ÇİFTE ŞANS (sadece beraberlik varsa) --- */
    if (!L.beraberliksiz) {
      var inv = 1 / en.ev + 1 / en.dep + 1 / en.beraberlik;
      var pEv = (1 / en.ev) / inv, pDep = (1 / en.dep) / inv, pBer = (1 / en.beraberlik) / inv;
      var cs = [
        { label: "1X", oran: ora(pEv + pBer, 0.03) },
        { label: "12", oran: ora(pEv + pDep, 0.03) },
        { label: "X2", oran: ora(pBer + pDep, 0.03) },
      ].filter(function (x) { return x.oran; });
      if (cs.length) turler.push({ tur: "Çifte Şans", kod: "cs", secimler: cs });
    }

    /* --- 3. ALT / ÜST (gol) --- */
    if (!L.beraberliksiz) {
      var cizgiler = [0.5, 1.5, 2.5, 3.5, 4.5];
      cizgiler.forEach(function (c) {
        var pAlt = pAltDahil(c, L);
        var secimler = [
          { label: c.toFixed(1) + " Alt", oran: ora(pAlt, 0.05) },
          { label: c.toFixed(1) + " Üst", oran: ora(1 - pAlt, 0.05) },
        ].filter(function (x) { return x.oran; });
        if (secimler.length === 2) turler.push({ tur: "Gol Alt/Üst " + c.toFixed(1), kod: "au" + c, secimler: secimler });
      });

      /* --- 4. KARŞILIKLI GOL (KG) --- */
      var pEvGol = 1 - poisson(0, L.lamEv);
      var pDepGol = 1 - poisson(0, L.lamDep);
      var pKG = pEvGol * pDepGol;
      var kg = [
        { label: "KG Var", oran: ora(pKG, 0.06) },
        { label: "KG Yok", oran: ora(1 - pKG, 0.06) },
      ].filter(function (x) { return x.oran; });
      if (kg.length === 2) turler.push({ tur: "Karşılıklı Gol", kod: "kg", secimler: kg });

      /* --- 5. İLK YARI --- */
      var lamEvIy = L.lamEv * 0.44, lamDepIy = L.lamDep * 0.44;
      var iyEv = 0, iyBer = 0, iyDep = 0;
      for (var a = 0; a <= 6; a++) {
        for (var b = 0; b <= 6; b++) {
          var p = poisson(a, lamEvIy) * poisson(b, lamDepIy);
          if (a > b) iyEv += p; else if (a === b) iyBer += p; else iyDep += p;
        }
      }
      var iy = [
        { label: "İY 1", oran: ora(iyEv, 0.06) },
        { label: "İY X", oran: ora(iyBer, 0.06) },
        { label: "İY 2", oran: ora(iyDep, 0.06) },
      ].filter(function (x) { return x.oran; });
      if (iy.length === 3) turler.push({ tur: "İlk Yarı Sonucu", kod: "iy", secimler: iy });

      var iyToplam = lamEvIy + lamDepIy;
      var iyAu = [
        { label: "İY 0.5 Üst", oran: ora(pUst(1, iyToplam), 0.06) },
        { label: "İY 1.5 Üst", oran: ora(pUst(2, iyToplam), 0.06) },
      ].filter(function (x) { return x.oran; });
      if (iyAu.length) turler.push({ tur: "İlk Yarı Gol", kod: "iyau", secimler: iyAu });

      /* --- 6. HANDİKAP --- */
      // Handikap çizgileri, maçın gol beklentisine göre seçilir:
      //   zayıf takıma +, güçlüye −. Çizgi beklentiden çok uzaksa atlanır.
      var hc = [];
      var favoriEv = L.lamEv >= L.lamDep;
      var fark = Math.abs(L.lamEv - L.lamDep);
      var cizgiler;                       // ev sahibine uygulanacak handikaplar
      if (fark < 0.35) cizgiler = [0, 1, -1];
      else if (fark < 0.85) cizgiler = favoriEv ? [0, -1, 1] : [0, 1, -1];
      else if (fark < 1.6) cizgiler = favoriEv ? [-1, -2, 1] : [1, 2, -1];
      else cizgiler = favoriEv ? [-1, -2] : [1, 2];

      cizgiler.forEach(function (h) {
        var pEvH = handikapOlasilik(L.lamEv, L.lamDep, h, true);
        var pDepH = 1 - pEvH;
        // 1.10 altı / 25 üstü oran kupon için anlamsız → atla
        var evO = ora(pEvH, 0.05), depO = ora(pDepH, 0.05);
        if (evO && evO >= 1.15 && evO <= 20) hc.push({ label: "Ev " + (h > 0 ? "+" + h : h === 0 ? "0" : h), oran: evO });
        if (depO && depO >= 1.15 && depO <= 20) hc.push({ label: "Dep " + (h > 0 ? "+" + h : h === 0 ? "0" : h), oran: depO });
      });
      if (hc.length) turler.push({ tur: "Handikap", kod: "hc", secimler: hc });

      /* --- 7. TOPLAM GOL ARALIĞI --- */
      var toplam = L.toplam;
      var p01 = pAltDahil(1, L), p23 = pAltDahil(3, L) - pAltDahil(1, L);
      var aralik = [
        { label: "0-1 Gol", oran: ora(p01, 0.07) },
        { label: "2-3 Gol", oran: ora(p23, 0.07) },
        { label: "4+ Gol", oran: ora(1 - pAltDahil(3, L), 0.07) },
      ].filter(function (x) { return x.oran; });
      if (aralik.length === 3) turler.push({ tur: "Toplam Gol Aralığı", kod: "aralik", secimler: aralik });

      /* --- 8. HER İKİ YARIDA GOL --- */
      var pHerIki = pEvGol * pDepGol * (1 - poisson(0, lamEvIy)) * (1 - poisson(0, lamDepIy)) * 4;
      pHerIki = Math.min(0.85, pHerIki);
      var hiy = [
        { label: "Her İki Yarıda Gol Var", oran: ora(pHerIki, 0.07) },
        { label: "Her İki Yarıda Gol Yok", oran: ora(1 - pHerIki, 0.07) },
      ].filter(function (x) { return x.oran; });
      if (hiy.length === 2) turler.push({ tur: "Her İki Yarıda Gol", kod: "hiy", secimler: hiy });

      /* --- 9. TAKIM GOL SAYISI --- */
      var tg = [];
      [
        ["Ev 0.5 Üst", 1 - poisson(0, L.lamEv)],
        ["Ev 1.5 Üst", 1 - pAltTek(1, L.lamEv)],
        ["Dep 0.5 Üst", 1 - poisson(0, L.lamDep)],
        ["Dep 1.5 Üst", 1 - pAltTek(1, L.lamDep)],
        ["Ev 1.5 Alt", pAltTek(1, L.lamEv)],
        ["Dep 1.5 Alt", pAltTek(1, L.lamDep)],
      ].forEach(function (x) {
        var o = ora(x[1], 0.07);
        if (o && o >= 1.15) tg.push({ label: x[0], oran: o });
      });
      if (tg.length) turler.push({ tur: "Takım Gol Sayısı", kod: "tg", secimler: tg });

      /* --- 10. SONUÇ + ALT/ÜST (kombine) --- */
      var komb = [];
      [["1 & 2.5 Üst", true, 2.5], ["1 & 2.5 Alt", true, -2.5],
       ["2 & 2.5 Üst", false, 2.5], ["2 & 2.5 Alt", false, -2.5]].forEach(function (k) {
        var p = kombineOlasilik(L, k[1], k[2]);
        var o = ora(p, 0.07);
        if (o) komb.push({ label: k[0], oran: o });
      });
      if (komb.length) turler.push({ tur: "Sonuç + Alt/Üst", kod: "komb", secimler: komb });
    } else {
      /* --- BERABERLİKSİZ SPOR (basketbol/tenis): toplam sayı --- */
      var pEvB = L.pEv, pDepB = L.pDep;
      var cs2 = [{ label: "1 veya 2", oran: null }];
      var handi = [];
      [3.5, 5.5, 7.5, 10.5].forEach(function (h) {
        var pE = pEvB - (h / 100);          // kaba yaklaşım
        pE = Math.max(0.08, Math.min(0.92, pE));
        handi.push({ label: "Ev +" + h, oran: ora(pE, 0.05) });
        handi.push({ label: "Dep +" + h, oran: ora(1 - pE, 0.05) });
      });
      handi = handi.filter(function (x) { return x.oran; });
      if (handi.length) turler.push({ tur: "Handikap (sayı)", kod: "hcb", secimler: handi });
    }

    return turler;
  }

  /* P(X <= k) tek takım için */
  function pAltTek(k, lam) {
    var s = 0;
    for (var i = 0; i <= k; i++) s += poisson(i, lam);
    return Math.min(1, s);
  }

  /* P(toplam gol <= c) */
  function pAltDahil(c, L) {
    var lamEv = L.lamEv === undefined ? L.lamEv : L.lamEv;
    var le = L.lamEv || 0, ld = L.lamDep || 0;
    var n = Math.floor(c);
    var s = 0;
    for (var a = 0; a <= n; a++) {
      for (var b = 0; b <= n - a; b++) {
        s += poisson(a, le) * poisson(b, ld);
      }
    }
    return Math.min(1, s);
  }

  /* Handikap: ev sahibine h ekle (h negatifse ev -1 gibi) */
  function handikapOlasilik(lamEv, lamDep, h, evIcin) {
    var s = 0;
    for (var a = 0; a <= 12; a++) {
      for (var b = 0; b <= 12; b++) {
        var p = poisson(a, lamEv) * poisson(b, lamDep);
        var fark = (a + h) - b;
        if (evIcin ? fark > 0 : fark < 0) s += p;
      }
    }
    return Math.max(0.02, Math.min(0.98, s));
  }

  /* Sonuç + Alt/Üst kombine olasılığı */
  function kombineOlasilik(L, evKazanir, cizgi) {
    var s = 0;
    for (var a = 0; a <= 12; a++) {
      for (var b = 0; b <= 12; b++) {
        var p = poisson(a, L.lamEv) * poisson(b, L.lamDep);
        var sonucOk = evKazanir ? a > b : b > a;
        var toplamOk = cizgi > 0 ? (a + b) > cizgi : (a + b) < -cizgi;
        if (sonucOk && toplamOk) s += p;
      }
    }
    return Math.max(0.01, Math.min(0.99, s));
  }

  /* ---- HTML ---- */
  function html(m, ligAdi) {
    var turler = uret(m);
    if (!turler.length) return "";
    var macAdi = m.home + " — " + m.away;
    var id = "mk_" + (ligAdi + m.home + m.away).replace(/[^a-zA-Z0-9]/g, "").slice(0, 40);

    var govde = turler.map(function (t) {
      var btn = t.secimler.map(function (s) {
        return '<button class="odd odd-alt" type="button"' +
          ' data-match="' + macAdi.replace(/"/g, "&quot;") + '"' +
          ' data-league="' + String(ligAdi).replace(/"/g, "&quot;") + '"' +
          ' data-label="' + String(s.label).replace(/"/g, "&quot;") + '"' +
          ' data-odds="' + s.oran + '">' +
          "<small>" + s.label + "</small><b>" + s.oran.toFixed(2) + "</b></button>";
      }).join("");
      return '<div class="mk-tur"><span class="mk-ad">' + t.tur + '</span><div class="mk-secim">' + btn + "</div></div>";
    }).join("");

    return '<details class="mk" data-mk="' + id + '">' +
      '<summary><span>+ ' + turler.length + ' bahis türü</span><small>Alt/Üst · KG · İY · Handikap · Çifte Şans</small></summary>' +
      '<div class="mk-govde">' + govde + "</div>" +
      "</details>";
  }

  window.OP = window.OP || {};
  window.OP.marketler = { uret: uret, html: html, lambdaHesap: lambdaHesap };
})();
