/* ==========================================================================
   Öz Milli Bet — canlı oran motoru (The Odds API · Worker üzerinden)
   --------------------------------------------------------------------------
   Neden Worker üzerinden?
     API anahtarı tarayıcıya konursa herkes görür ve kotanı bitirir.
     Anahtar Cloudflare Worker'da (ODDS_API_KEY) durur, site sadece
     /oranlar ucundan hazır listeyi okur. Worker cevabı KV'de tuttuğu için
     kaç ziyaretçi olursa olsun API'ye aynı sıklıkta istek gider.

   Kullanım:
     OP.odds.on(function (veri) { ... });   // her yenilemede çağrılır
     OP.odds.start();                        // ilk çekim + zamanlayıcı
     OP.odds.latest();                       // son veri

   veri = {
     durum: "yukleniyor" | "canli" | "hata",
     maclar: [{ id, lig, baslama, ev, dep,
                enIyi: {ev, beraberlik, dep},
                bahisler: [{site, ev, beraberlik, dep}] }],
     hata: "..." | null,
     guncelleme: ms | null
   }
   ========================================================================== */
(function () {
  "use strict";

  var VARSAYILAN_API = "https://melos-telegram.ut380806.workers.dev";
  var ANAHTAR_API = "op_oran_api";      // Worker adresi (admin.html'den değiştirilebilir)
  var ANAHTAR_ARALIK = "op_oran_aralik"; // saniye
  var VARSAYILAN_ARALIK = 60;

  function apiAdresi() {
    try { return (localStorage.getItem(ANAHTAR_API) || VARSAYILAN_API).replace(/\/+$/, ""); }
    catch (e) { return VARSAYILAN_API; }
  }
  function aralik() {
    var v = 0;
    try { v = parseInt(localStorage.getItem(ANAHTAR_ARALIK) || "0", 10); } catch (e) {}
    return (v >= 30 ? v : VARSAYILAN_ARALIK) * 1000;
  }

  var state = { durum: "yukleniyor", maclar: [], hata: null, guncelleme: null, timer: null, dinleyenler: [] };
  var sonIstek = 0;

  function yayinla() {
    state.dinleyenler.forEach(function (f) { try { f(state); } catch (e) { console.warn(e); } });
  }

  function cek() {
    sonIstek = Date.now();
    state.durum = state.maclar.length ? "canli" : "yukleniyor";
    yayinla();

    var url = apiAdresi() + "/oranlar?spor=all&gun=7";
    var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var zaman = setTimeout(function () { if (ctrl) ctrl.abort(); }, 15000);

    return fetch(url, ctrl ? { signal: ctrl.signal } : {})
      .then(function (r) { clearTimeout(zaman); return r.json(); })
      .then(function (j) {
        if (!j || !j.ok) {
          state.durum = "hata";
          state.hata = (j && (j.error || j.code)) || "Oran servisi cevap vermedi";
        } else {
          state.durum = "canli";
          state.hata = null;
          state.maclar = j.maclar || [];
          state.sporSayilari = j.sporSayilari || {};
          state.gun = j.gun || 7;
          state.toplam = j.toplam || state.maclar.length;
          state.guncelleme = j.cekilme || Date.now();
          state.kota = j.kalanKota || null;
        }
        yayinla();
        return state;
      })
      .catch(function (e) {
        clearTimeout(zaman);
        state.durum = "hata";
        state.hata = "Bağlantı hatası: " + e.message;
        yayinla();
        return state;
      });
  }

  function start() {
    if (state.timer) return cek();
    cek();
    state.timer = setInterval(function () {
      // sekme arkadaysa boşuna kota harcama
      if (document.hidden) return;
      if (Date.now() - sonIstek < aralik() - 1000) return;
      cek();
    }, aralik());
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden && Date.now() - sonIstek > aralik()) cek();
    });
    return state;
  }

  function stop() { if (state.timer) { clearInterval(state.timer); state.timer = null; } }

  window.OP = window.OP || {};
  window.OP.odds = {
    start: start,
    stop: stop,
    yenile: cek,
    latest: function () { return state; },
    on: function (f) {
      state.dinleyenler.push(f);
      if (state.guncelleme || state.durum !== "yukleniyor") { try { f(state); } catch (e) {} }
    },
    apiAdresi: apiAdresi,
    aralikSaniye: function () { return aralik() / 1000; },
    ayarla: function (api, aralikSn) {
      try {
        if (api) localStorage.setItem(ANAHTAR_API, String(api).trim().replace(/\/+$/, ""));
        if (aralikSn) localStorage.setItem(ANAHTAR_ARALIK, String(parseInt(aralikSn, 10) || VARSAYILAN_ARALIK));
      } catch (e) {}
      stop();
      return start();
    }
  };
})();
