/* ==========================================================================
   Oyun Portal — canlı skor motoru
   Kaynak: TheSportsDB (https://www.thesportsdb.com) — ücretsiz, API anahtarı gerekmez.
   Veri 30 saniyede bir yenilenir. Kaynak erişilemezse örnek veriye düşer.
   ========================================================================== */
(function () {
  "use strict";

  var API = "https://www.thesportsdb.com/api/v1/json/123";
  var REFRESH_MS = 30000; // 30 sn
  var STORAGE_KEY = "op_live_cache";

  /* ---------- durum ---------- */
  var state = {
    status: "loading",   // loading | live | fallback
    updatedAt: null,
    matches: [],
    error: null,
    timer: null,
    listeners: []
  };

  /* ---------- yardımcılar ---------- */
  function pad(n) { return n < 10 ? "0" + n : String(n); }

  function trTime(iso) {
    if (!iso) return "--:--";
    var d = new Date(iso.endsWith("Z") || iso.indexOf("+") > -1 ? iso : iso + "Z");
    if (isNaN(d.getTime())) return "--:--";
    return pad(d.getHours()) + ":" + pad(d.getMinutes());
  }

  function relTime(iso) {
    if (!iso) return "";
    var d = new Date(iso.endsWith("Z") || iso.indexOf("+") > -1 ? iso : iso + "Z");
    if (isNaN(d.getTime())) return "";
    var s = Math.max(0, Math.round((Date.now() - d.getTime()) / 1000));
    if (s < 60) return "az önce";
    if (s < 3600) return Math.floor(s / 60) + " dk önce";
    return Math.floor(s / 3600) + " sa önce";
  }

  /* TheSportsDB durum kodlarını okunur metne çevir */
  function statusText(m) {
    var st = (m.strStatus || "").toUpperCase();
    var prog = m.strProgress || "";
    var map = {
      "1H": "1. Yarı",
      "2H": "2. Yarı",
      "HT": "İlk yarı",
      "FT": "Bitti",
      "ET": "Uzatma",
      "PEN": "Penaltı",
      "LIVE": "Canlı",
      "NS": "Başlamadı",
      "Q1": "1. Periyot",
      "Q2": "2. Periyot",
      "Q3": "3. Periyot",
      "Q4": "4. Periyot",
      "OT": "Uzatma"
    };
    var label = map[st] || (st ? st : "Canlı");
    if (prog && st !== "FT" && st !== "NS") {
      // futbol: dakika, basketbol: periyot içi süre
      if (m.strSport === "Soccer" && /^\d+$/.test(prog)) label += " · " + prog + "'";
      else label += " · " + prog;
    }
    return label;
  }

  /* ---------- veriyi normalize et ---------- */
  function normalize(row, sport) {
    return {
      id: row.idLiveScore || (row.strHomeTeam + "-" + row.strAwayTeam),
      sport: sport,
      league: row.strLeague || "Bilinmeyen lig",
      home: row.strHomeTeam || "Ev",
      away: row.strAwayTeam || "Deplasman",
      homeBadge: row.strHomeTeamBadge || "",
      awayBadge: row.strAwayTeamBadge || "",
      homeScore: row.intHomeScore === null || row.intHomeScore === "" ? null : row.intHomeScore,
      awayScore: row.intAwayScore === null || row.intAwayScore === "" ? null : row.intAwayScore,
      status: row.strStatus || "",
      statusText: statusText(row),
      progress: row.strProgress || "",
      time: trTime(row.strTimestamp || (row.dateEvent ? row.dateEvent + "T" + (row.strEventTime || "00:00:00") : null)),
      updated: row.updated || "",
      updatedRel: relTime(row.updated)
    };
  }

  /* ---------- önbellek (sayfa açılışında eski veriyi hemen göster) ---------- */
  function saveCache(matches) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        at: Date.now(),
        matches: matches
      }));
    } catch (e) { /* kota dolu olabilir, sorun değil */ }
  }

  function loadCache() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var d = JSON.parse(raw);
      if (!d || !d.matches || !d.matches.length) return null;
      return d;
    } catch (e) { return null; }
  }

  /* ---------- yedek veri (API çökerse) ---------- */
  var FALLBACK = [
    { sport: "Soccer", league: "Süper Lig", home: "Takım A", away: "Takım B", homeScore: "1", awayScore: "0", status: "2H", progress: "63", time: "20:45" },
    { sport: "Soccer", league: "Premier Lig", home: "Takım C", away: "Takım D", homeScore: "2", awayScore: "2", status: "1H", progress: "38", time: "20:00" },
    { sport: "Basketball", league: "EuroLeague", home: "Takım E", away: "Takım F", homeScore: "54", awayScore: "51", status: "Q3", progress: "04:12", time: "21:15" },
    { sport: "Soccer", league: "La Liga", home: "Takım G", away: "Takım H", homeScore: "0", awayScore: "0", status: "HT", progress: "", time: "21:00" }
  ].map(function (r) {
    return normalize({
      strLeague: r.league, strHomeTeam: r.home, strAwayTeam: r.away,
      intHomeScore: r.homeScore, intAwayScore: r.awayScore,
      strStatus: r.status, strProgress: r.progress,
      strTimestamp: null, dateEvent: null, strEventTime: r.time,
      updated: null
    }, r.sport);
  });

  /* ---------- istek ---------- */
  function fetchSport(sport) {
    var url = API + "/livescore.php?s=" + encodeURIComponent(sport);
    var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 12000);

    return fetch(url, ctrl ? { signal: ctrl.signal } : {})
      .then(function (r) {
        clearTimeout(timer);
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (json) {
        var rows = json.livescore || [];
        return rows.map(function (row) { return normalize(row, sport); });
      });
  }

  function refresh() {
    var sports = ["Soccer", "Basketball"];
    return Promise.all(sports.map(function (s) {
      return fetchSport(s).catch(function (e) {
        console.warn("[canlı skor] " + s + " alınamadı:", e.message);
        return [];
      });
    })).then(function (lists) {
      var all = lists[0].concat(lists[1]);

      // aynı maçı iki kez göstermeyelim
      var seen = {};
      all = all.filter(function (m) {
        if (seen[m.id]) return false;
        seen[m.id] = 1;
        return true;
      });

      // canlı olanlar önce, sonra lig adına göre
      all.sort(function (a, b) {
        var aLive = a.statusText !== "Bitti" ? 0 : 1;
        var bLive = b.statusText !== "Bitti" ? 0 : 1;
        if (aLive !== bLive) return aLive - bLive;
        return a.league.localeCompare(b.league, "tr");
      });

      if (!all.length) throw new Error("Boş yanıt");

      state.matches = all;
      state.status = "live";
      state.error = null;
      state.updatedAt = new Date();
      saveCache(all);
      emit();
      return all;
    }).catch(function (e) {
      // canlı veri alınamadı: önbellek, o da yoksa yedek veri
      var cached = loadCache();
      if (cached && !state.matches.length) {
        state.matches = cached.matches;
        state.updatedAt = new Date(cached.at);
      }
      if (!state.matches.length) state.matches = FALLBACK;
      state.status = "fallback";
      state.error = e.message;
      emit();
      return state.matches;
    });
  }

  function emit() {
    state.listeners.forEach(function (fn) {
      try { fn(state); } catch (e) { console.error(e); }
    });
  }

  function start() {
    if (state.timer) return;
    refresh();
    state.timer = setInterval(function () {
      if (document.hidden) return; // sekme arkada ise boşuna istek atma
      refresh();
    }, REFRESH_MS);
  }

  function stop() {
    if (state.timer) { clearInterval(state.timer); state.timer = null; }
  }

  function onChange(fn) {
    state.listeners.push(fn);
    fn(state);
    return function () {
      state.listeners = state.listeners.filter(function (f) { return f !== fn; });
    };
  }

  /* ---------- hazır kart üretici ---------- */
  function scoreCard(m) {
    var home = m.homeScore === null ? "-" : m.homeScore;
    var away = m.awayScore === null ? "-" : m.awayScore;
    var isLive = m.statusText !== "Bitti" && m.statusText !== "Başlamadı";

    var badges =
      (m.homeBadge ? '<img src="' + m.homeBadge + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">' : "") +
      (m.awayBadge ? '<img src="' + m.awayBadge + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">' : "");

    return '<article class="live-score-card' + (isLive ? " is-live" : "") + '">' +
      '<div class="lsc-top">' +
        '<span class="lsc-league" title="' + m.league + '">' + m.league + '</span>' +
        '<span class="lsc-status">' + (isLive ? '<i></i>' : '') + m.statusText + '</span>' +
      '</div>' +
      '<div class="lsc-body">' +
        '<div class="lsc-team"><span class="lsc-name">' + m.home + '</span></div>' +
        '<div class="lsc-score">' +
          '<b>' + home + '</b><span>:</span><b>' + away + '</b>' +
        '</div>' +
        '<div class="lsc-team lsc-team-right"><span class="lsc-name">' + m.away + '</span></div>' +
      '</div>' +
      '<div class="lsc-foot">' +
        '<span>' + (m.sport === "Basketball" ? "🏀" : "⚽") + " " + m.time + '</span>' +
        '<span>' + (m.updatedRel || "—") + '</span>' +
      '</div>' +
      (badges ? '<div class="lsc-badges" aria-hidden="true">' + badges + '</div>' : '') +
    '</article>';
  }

  /* ---------- dışa aç ---------- */
  window.LiveScores = {
    start: start,
    stop: stop,
    refresh: refresh,
    onChange: onChange,
    card: scoreCard,
    getState: function () { return state; },
    REFRESH_MS: REFRESH_MS,
    statusText: statusText,
    trTime: trTime
  };
})();
