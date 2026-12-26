/* ==========================================================================
   Öz Milli Bet — kupon oran doğrulayıcı
   --------------------------------------------------------------------------
   NE YAPAR
   Kullanıcı bir maça oran eklemek istediğinde, o maçın oranını BAŞKA
   sitelerden toplayıp karşılaştırır:
     • En iyi oran (sitelerin en yükseği)
     • Ortalama oran (tüm geçerli sitelerin ortalaması) → "adil değer"
     • En düşük paylı siteler (Pinnacle gibi keskin siteler) → referans
   Sitenin verdiği oran adil değerin altındaysa uyarır; "yine de ekle"
   derse kupona eklenir. Maç başlamamış olsa da eklenebilir.

   KULLANIM
     OP.oranKontrol.ac({mac, label, odds, site}) → Promise<sonuç>
   ========================================================================== */
(function () {
  "use strict";

  function norm(s) {
    return String(s || "").toLowerCase()
      .replace(/ı/g, "i").replace(/ş/g, "s").replace(/ğ/g, "g")
      .replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c")
      .replace(/[^a-z0-9]/g, "");
  }

  function macBul(maclar, ev, dep) {
    var hedefEv = norm(ev), hedefDep = norm(dep);
    if (!hedefEv || !hedefDep) return null;
    var bulunan = (maclar || []).filter(function (m) {
      var e = norm(m.ev), d = norm(m.dep);
      if (!e || !d) return false;
      // tam eşleşme
      if (e === hedefEv && d === hedefDep) return true;
      // biri diğerini içeriyor (ör. "Al Fateh" / "Al-Fateh")
      var evOk = e === hedefEv || (hedefEv.length > 3 && (e.indexOf(hedefEv) > -1 || hedefEv.indexOf(e) > -1));
      var depOk = d === hedefDep || (hedefDep.length > 3 && (d.indexOf(hedefDep) > -1 || hedefDep.indexOf(d) > -1));
      return evOk && depOk;
    });
    return bulunan[0] || null;
  }

  function alanAdi(label) {
    if (label === "1") return "ev";
    if (label === "X") return "beraberlik";
    if (label === "2") return "dep";
    return null;
  }

  /* Açıklamalı etiket → hangi piyasa alanıyla karşılaştırılacak */
  function marketAlani(label) {
    var l = String(label || "");
    if (l === "1" || l === "X" || l === "2") return alanAdi(l);
    return null;   // Alt/Üst, KG, İY, Handikap → piyasa verisi yok, sadece ekle
  }

  function ac(secim) {
    var macAdi = String(secim.mac || "");
    var parcalar = macAdi.split("—").map(function (s) { return s.trim(); });
    var ev = parcalar[0] || "";
    var dep = parcalar[1] || "";
    var alan = marketAlani(secim.label);
    var siteOran = parseFloat(String(secim.odds).replace(",", "."));
    var site = secim.site || "Sitemiz";

    var odds = window.OP && window.OP.odds;
    var veri = (odds && odds.latest) ? odds.latest() : null;
    if (!veri || !veri.maclar || !veri.maclar.length) {
      return Promise.resolve({ durum: "veri-yok", siteOran: siteOran,
        mesaj: "Canlı oran verisi henüz gelmedi. Birkaç saniye sonra tekrar dene." });
    }
    var mac = macBul(veri.maclar, ev, dep);
    if (!mac) {
      return Promise.resolve({ durum: "veri-yok", siteOran: siteOran,
        mesaj: "Bu maç oran kaynağında bulunamadı. Karşılaştırma yapılamıyor, oran olduğu gibi eklenecek." });
    }
    if (!alan) {
      return Promise.resolve({ durum: "veri-yok", siteOran: siteOran, mac: mac,
        mesaj: "Bu bahis türü karşılaştırılamıyor." });
    }

    var enIyi = mac.enIyi ? mac.enIyi[alan] : null;
    var ortalama = mac.ortalama ? mac.ortalama[alan] : null;

    if (!ortalama) {
      return Promise.resolve({ durum: "veri-yok", siteOran: siteOran, mac: mac, alan: alan,
        mesaj: "Bu seçim için diğer sitelerde oran yok." });
    }

    /* Piyasa "adil değeri" = marjsız (vig'siz) gerçek olasılık.
       Ortalama oran marj içerdiği için adil değerden düşük çıkar;
       kullanıcıya "şu kadar düşük" derken bunu hesaba katıyoruz. */
    var adil = ortalama;
    try {
      var toplamPay = (1 / (mac.enIyi.ev || 0)) + (1 / (mac.enIyi.beraberlik || 0)) + (1 / (mac.enIyi.dep || 0));
      if (toplamPay > 0 && isFinite(toplamPay)) {
        var alanPay = 1 / ortalama;
        adil = 1 / (alanPay / toplamPay);
      }
    } catch (e) { adil = ortalama; }
    if (!adil || !isFinite(adil)) adil = ortalama;

    var fark = siteOran - adil;
    var farkYuzde = Math.round((fark / adil) * 1000) / 10;
    var durum, mesaj;

    if (siteOran >= enIyi - 0.001) {
      durum = "yuksek";
      mesaj = "Bu oran piyasadaki en iyi oran (" + enIyi.toFixed(2) + "). Ekle.";
    } else if (farkYuzde >= -2) {
      durum = "uygun";
      mesaj = "Oran piyasa adil değerine çok yakın (" + adil.toFixed(2) + "). Kabul edilebilir.";
    } else {
      durum = "dusuk";
      mesaj = "DİKKAT: Piyasa adil değeri " + adil.toFixed(2) +
              ", en iyi oran " + (enIyi ? enIyi.toFixed(2) : "—") + ". " +
              "Bu oran adil değerin %" + Math.abs(farkYuzde).toFixed(1) + " altında.";
    }

    return Promise.resolve({
      durum: durum, mesaj: mesaj, siteOran: siteOran, enIyi: enIyi, ortalama: adil,
      fark: Math.round(fark * 100) / 100, farkYuzde: farkYuzde,
      keskin: mac.keskin || [], mac: mac, alan: alan, site: site
    });
  }

  /* --- ekrana onay penceresi --- */
  function kutuGoster(sonuc, ekle) {
    var eski = document.getElementById("oranOnayKutu");
    if (eski) eski.remove();

    var renk = sonuc.durum === "dusuk" ? "#c0392b"
             : sonuc.durum === "yuksek" ? "#1e7a5f"
             : sonuc.durum === "uygun" ? "#2f5fbd" : "#6b7280";

    var satirlar = "";
    if (sonuc.mac) {
      satirlar +=
        '<div class="ok-row"><span>Bizim oran</span><b>' + sonuc.siteOran.toFixed(2) + '</b></div>' +
        '<div class="ok-row"><span>Piyasa ortalaması</span><b>' + (sonuc.ortalama ? sonuc.ortalama.toFixed(2) : "—") + '</b></div>' +
        '<div class="ok-row"><span>En iyi oran</span><b>' + (sonuc.enIyi ? sonuc.enIyi.toFixed(2) : "—") + '</b></div>';
      if (sonuc.keskin && sonuc.keskin.length) {
        satirlar += '<div class="ok-row"><span>Referans siteler</span><b>' +
          sonuc.keskin.map(function (k) { return k.site; }).join(", ") + '</b></div>';
      }
      if (sonuc.siteSayisi) {
        satirlar += '<div class="ok-row"><span>Karşılaştırılan site</span><b>' + sonuc.siteSayisi + '</b></div>';
      }
    }

    var kutu = document.createElement("div");
    kutu.id = "oranOnayKutu";
    kutu.innerHTML =
      '<div class="ok-baslik" style="border-color:' + renk + '">' +
        '<span style="color:' + renk + '">' + (sonuc.durum === "dusuk" ? "⚠ Oran düşük" : sonuc.durum === "yuksek" ? "✓ En iyi oran" : sonuc.durum === "uygun" ? "✓ Uygun oran" : "ℹ Karşılaştırma yok") + '</span>' +
      '</div>' +
      '<p class="ok-mesaj">' + (sonuc.mesaj || "") + '</p>' +
      satirlar +
      '<div class="ok-butonlar">' +
        '<button type="button" class="ok-ekle" style="background:' + renk + '">KUPONA EKLE</button>' +
        '<button type="button" class="ok-vazgec">VAZGEÇ</button>' +
      '</div>';

    document.body.appendChild(kutu);
    kutu.querySelector(".ok-ekle").addEventListener("click", function () { kutu.remove(); ekle(); });
    kutu.querySelector(".ok-vazgec").addEventListener("click", function () { kutu.remove(); });
    setTimeout(function () { if (kutu.parentNode) kutu.remove(); }, 20000);
  }

  /* --- sessiz bilgi notu: kupon satirinin altinda kucuk yazi ---
     Onay penceresi cikarmaz. Sadece "bu oran piyasada su kadar" der. */
  function notYaz(sonuc, label) {
    var eski = document.getElementById("oranNot");
    if (eski) eski.remove();
    if (!sonuc || !sonuc.mac) return;
    if (sonuc.durum === "veri-yok") return;

    var renk = sonuc.durum === "dusuk" ? "#c0392b"
             : sonuc.durum === "yuksek" ? "#1e7a5f" : "#2f5fbd";
    var metin;
    if (sonuc.durum === "yuksek") metin = "En iyi oran (" + sonuc.enIyi.toFixed(2) + ")";
    else if (sonuc.durum === "uygun") metin = "Piyasa ortalamasi " + sonuc.ortalama.toFixed(2) + " — uygun";
    else metin = "Dusuk: piyasa " + sonuc.ortalama.toFixed(2) + " (en iyi " + (sonuc.enIyi || 0).toFixed(2) + ")";

    var n = document.createElement("div");
    n.id = "oranNot";
    n.style.cssText = "position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:9998;" +
      "background:#15181d;border:1px solid " + renk + ";border-left:4px solid " + renk + ";" +
      "color:#e8eaed;border-radius:10px;padding:9px 14px;font-size:12px;" +
      "box-shadow:0 10px 30px rgba(0,0,0,.5);max-width:calc(100vw - 32px)";
    n.innerHTML = '<b style="color:' + renk + '">' + (label || "") + " eklendi</b> · " + metin;
    document.body.appendChild(n);
    setTimeout(function () { if (n.parentNode) n.remove(); }, 4000);
  }

  /* --- stiller --- */
  var stil = document.createElement("style");
  stil.textContent =
    '#oranOnayKutu{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:9999;' +
    'width:min(420px,calc(100vw - 32px));background:#15181d;color:#e8eaed;border:1px solid #2a2f38;' +
    'border-radius:14px;padding:16px;box-shadow:0 18px 50px rgba(0,0,0,.55);font-size:13px}' +
    '#oranOnayKutu .ok-baslik{border-bottom:2px solid;padding-bottom:8px;margin-bottom:10px;font-weight:700;font-size:14px}' +
    '#oranOnayKutu .ok-mesaj{margin:0 0 10px;line-height:1.5;color:#c7ccd4}' +
    '#oranOnayKutu .ok-row{display:flex;justify-content:space-between;gap:12px;padding:4px 0;border-bottom:1px dashed #23282f}' +
    '#oranOnayKutu .ok-row span{color:#8b94a3}' +
    '#oranOnayKutu .ok-butonlar{display:flex;gap:8px;margin-top:14px}' +
    '#oranOnayKutu button{flex:1;padding:10px;border-radius:10px;border:0;font-weight:700;font-size:13px;cursor:pointer}' +
    '#oranOnayKutu .ok-vazgec{background:#252a32;color:#c7ccd4}';
  document.head.appendChild(stil);

  window.OP = window.OP || {};
  window.OP.oranKontrol = { ac: ac, macBul: macBul, kutuGoster: kutuGoster, notYaz: notYaz };
})();
