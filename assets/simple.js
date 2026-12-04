/* =========================================================
   HPLC Sparepart Dashboard - simple view
   ---------------------------------------------------------
   The default screen. Three things only:
     - sparepart
     - which HPLC
     - how many
   plus a history tab. Everything else lives behind
   "Tampilan lengkap".
   ========================================================= */
(function (global) {
  "use strict";

  var App = global.HPLCApp;
  var P = global.HPLC;
  var V = App.views;
  var H = App.helpers;
  var esc = H.esc;
  var icon = H.icon;

  App.partials = App.partials || {};
  App.state.simple = App.state.simple || { q: "", category: "all", tab: "stock", open: {} };

  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

  function shortDate(iso) {
    var d = new Date(String(iso) + "T00:00:00");
    if (isNaN(d.getTime())) return { day: String(iso), year: "" };
    return { day: String(d.getDate()).padStart(2, "0") + " " + MONTHS[d.getMonth()], year: String(d.getFullYear()) };
  }

  // Within a category a part number can belong to two modules of the same
  // instrument family (e.g. LC-20AD pump vs LC-20AT pump). Show the module
  // only for those lines so identical names stay distinguishable.
  function variantMap(parts) {
    var counts = {};
    parts.forEach(function (p) {
      var k = p.categoryId + "|" + p.partNumber;
      counts[k] = (counts[k] || 0) + 1;
    });
    var map = {};
    parts.forEach(function (p) {
      if (counts[p.categoryId + "|" + p.partNumber] > 1) {
        map[p.id] = String(p.equipment || "").replace(/^Pump\s+/i, "");
      }
    });
    return map;
  }

  function matchPart(part, cat, q) {
    if (!q) return true;
    var hay = (part.name + " " + part.partNumber + " " + (cat ? cat.shortName : "") + " " + part.equipment).toLowerCase();
    return hay.indexOf(q) > -1;
  }

  function emptyState(title, note) {
    return '<div class="simple-empty">' +
      '<strong>' + esc(title) + "</strong>" +
      "<span>" + esc(note) + "</span>" +
      "</div>";
  }

  /* ---------------- stock tab ---------------- */
  function stockHTML(db, s) {
    var stock = P.stockMap(db);
    var q = String(s.q || "").trim().toLowerCase();
    var order = {};
    db.categories.forEach(function (c, i) { order[c.id] = i; });
    var variants = variantMap(db.spareparts);
    var usage = P.usageMap(db);
    var lastByPart = {};
    db.transactions.forEach(function (t) {
      var prev = lastByPart[t.partId];
      if (!prev || t.date > prev.date || (t.date === prev.date && String(t.id) > String(prev.id))) lastByPart[t.partId] = t;
    });

    var rows = db.spareparts.filter(function (p) {
      if (s.category !== "all" && p.categoryId !== s.category) return false;
      return matchPart(p, P.categoryOf(db, p.categoryId), q);
    }).sort(function (a, b) {
      var d = (order[a.categoryId] || 0) - (order[b.categoryId] || 0);
      return d !== 0 ? d : a.name.localeCompare(b.name);
    });

    if (!rows.length) {
      return emptyState("Tidak ada sparepart yang cocok", "Coba kata kunci lain, atau pilih Semua.");
    }

    var body = rows.map(function (p) {
      var cat = P.categoryOf(db, p.categoryId) || {};
      var qty = stock[p.id] || 0;
      var status = P.statusOf(qty, p.minStock);
      var flag = status === "out" ? '<small class="simple-flag out">Habis</small>'
        : status === "low" ? '<small class="simple-flag low">Menipis</small>'
        : "";
      var open = !!s.open[p.id];
      var last = lastByPart[p.id];
      var detailId = "simpleDetail-" + p.id;
      var cells = "<tr class=\"simple-row\" data-simple-row=\"" + esc(p.id) + "\" tabindex=\"0\" role=\"button\" " +
        'aria-expanded="' + (open ? "true" : "false") + '" aria-controls="' + esc(detailId) + '">' +
        '<td><span class="simple-name">' + esc(p.name) +
        (variants[p.id] ? ' <span class="simple-variant">' + esc(variants[p.id]) + "</span>" : "") +
        '</span><span class="simple-caret" aria-hidden="true">&#8250;</span>' +
        '<span class="simple-pn">' + esc(p.partNumber) + "</span></td>" +
        '<td><span class="simple-cat">' + esc(cat.shortName || "-") + "</span></td>" +
        '<td class="num"><span class="simple-qty ' + status + '">' + P.fmtNumber(qty) + "</span>" +
        '<span class="simple-unit">' + esc(p.unit) + "</span>" + flag + "</td>" +
        "</tr>";
      if (open) {
        var d = last ? shortDate(last.date) : null;
        cells += '<tr class="simple-detail-row" id="' + esc(detailId) + '"><td colspan="3">' +
          '<div class="simple-detail"><div class="simple-detail-grid">' +
            '<div><span>Nomor part</span><strong class="mono">' + esc(p.partNumber) + "</strong></div>" +
            '<div><span>HPLC</span><strong>' + esc(cat.shortName || "-") + "</strong></div>" +
            '<div><span>Lokasi</span><strong>' + esc(p.equipment) + " &middot; " + esc(p.location) + "</strong></div>" +
            '<div><span>Min / maks</span><strong>' + P.fmtNumber(p.minStock) + " / " + P.fmtNumber(p.maxStock) + " " + esc(p.unit) + "</strong></div>" +
            '<div><span>Terakhir dipakai/diterima</span><strong>' + (d ? esc(d.day + " " + d.year) + " &middot; " + (last.type === "IN" ? "+" : "\u2212") + P.fmtNumber(last.qty) : "Belum ada") + "</strong></div>" +
            '<div><span>Total terpakai</span><strong>' + P.fmtNumber(usage[p.id] || 0) + " " + esc(p.unit) + "</strong></div>" +
          "</div>" +
          '<div class="simple-detail-actions">' +
            '<a href="#/history?part=' + esc(p.id) + '">Lihat riwayat</a>' +
            '<a href="#/stock-out?part=' + esc(p.id) + '">Catat pemakaian</a>' +
            '<a href="#/stock-in?part=' + esc(p.id) + '">Terima stok</a>' +
          "</div></div></td></tr>";
      }
      return cells;
    }).join("");

    return '<div class="simple-card">' +
      '<table class="simple-table"><thead><tr>' +
        "<th>Sparepart</th><th>HPLC</th><th class=\"num\">Jumlah</th>" +
      "</tr></thead><tbody>" + body + "</tbody></table></div>" +
      '<p class="simple-count">' + rows.length + " sparepart</p>";
  }

  /* ---------------- history tab ---------------- */
  function historyHTML(db, s) {
    var q = String(s.q || "").trim().toLowerCase();
    var rows = db.transactions.filter(function (t) {
      if (s.category !== "all" && t.categoryId !== s.category) return false;
      if (!q) return true;
      var part = P.partOf(db, t.partId);
      if (!part) return false;
      return matchPart(part, P.categoryOf(db, part.categoryId), q);
    }).sort(function (a, b) {
      if (a.date === b.date) return a.id < b.id ? 1 : -1;
      return a.date < b.date ? 1 : -1;
    }).slice(0, 60);

    if (!rows.length) {
      return emptyState("Belum ada riwayat", "Riwayat muncul setelah ada penerimaan atau pemakaian.");
    }

    var body = rows.map(function (t) {
      var part = P.partOf(db, t.partId) || { name: t.partId, partNumber: "" };
      var cat = P.categoryOf(db, t.categoryId) || {};
      var d = shortDate(t.date);
      var sign = t.type === "IN" ? "+" : "-";
      return "<tr>" +
        '<td><span class="simple-date">' + esc(d.day) + "</span>" +
        '<span class="simple-year">' + esc(d.year) + "</span></td>" +
        '<td><span class="simple-name">' + esc(part.name) + "</span>" +
        '<span class="simple-pn">' + esc(part.partNumber) + " &middot; " + esc(cat.shortName || "-") + "</span></td>" +
        '<td class="num"><span class="simple-delta ' + (t.type === "IN" ? "in" : "out") + '">' +
        sign + P.fmtNumber(t.qty) + "</span></td>" +
        "</tr>";
    }).join("");

    return '<div class="simple-card">' +
      '<table class="simple-table"><thead><tr>' +
        "<th>Tanggal</th><th>Sparepart</th><th class=\"num\">Jumlah</th>" +
      "</tr></thead><tbody>" + body + "</tbody></table></div>" +
      '<p class="simple-count">' + rows.length + ' riwayat terbaru &middot; <a href="#/history">lihat semua</a></p>';
  }

  function panelHTML() {
    var db = App.getDB();
    var s = App.state.simple;
    return s.tab === "history" ? historyHTML(db, s) : stockHTML(db, s);
  }

  App.partials.simplePanel = panelHTML;

  /* ---------------- view ---------------- */
  V.simple = function () {
    var db = App.getDB();
    var s = App.state.simple;
    var cats = db.categories;

    var tabs = [["stock", "Stok"], ["history", "Riwayat"]].map(function (pair) {
      var active = s.tab === pair[0];
      return '<button type="button" role="tab" aria-selected="' + (active ? "true" : "false") +
        '" class="simple-tab' + (active ? " active" : "") + '" data-simple-tab="' + pair[0] + '">' +
        pair[1] + "</button>";
    }).join("");

    var chips = "";
    if (s.tab === "stock") {
      var list = [{ id: "all", label: "Semua" }].concat(cats.map(function (c) {
        return { id: c.id, label: c.shortName };
      }));
      chips = '<div class="simple-chips" role="group" aria-label="Filter HPLC">' + list.map(function (c) {
        var active = s.category === c.id;
        return '<button type="button" class="simple-chip' + (active ? " active" : "") +
          '" data-simple-category="' + esc(c.id) + '" aria-pressed="' + (active ? "true" : "false") + '">' +
          esc(c.label) + "</button>";
      }).join("") + "</div>";
    }

    return '<div class="simple-page">' +
      '<header class="simple-head">' +
        "<div>" +
          "<h1>Sparepart HPLC</h1>" +
          "<p>" + db.spareparts.length + " sparepart &middot; " + cats.length + " jenis HPLC</p>" +
        "</div>" +
        '<a class="simple-more" href="#/dashboard">Tampilan lengkap</a>' +
      "</header>" +

      '<div class="simple-search">' + icon("search") +
        '<input type="search" id="simpleSearch" data-simple-search value="' + esc(s.q) +
        '" placeholder="Cari sparepart atau nomor part" aria-label="Cari sparepart" autocomplete="off">' +
      "</div>" +

      '<div class="simple-tabs" role="tablist" aria-label="Tampilan">' + tabs + "</div>" +
      chips +
      '<div id="simplePanel">' + panelHTML() + "</div>" +
    "</div>";
  };

  /* ---------------- interactions ---------------- */
  var refresh = P.debounce(function () {
    var host = document.getElementById("simplePanel");
    if (host) {
      host.innerHTML = panelHTML();
      host.classList.remove("is-filtering");
      host.removeAttribute("aria-busy");
    }
  }, 120);

  document.addEventListener("input", function (e) {
    var t = e.target;
    if (!t.matches || !t.matches("[data-simple-search]")) return;
    App.state.simple.q = t.value;
    var host = document.getElementById("simplePanel");
    if (host) {
      host.classList.add("is-filtering");
      host.setAttribute("aria-busy", "true");
    }
    refresh();
  });

  document.addEventListener("click", function (e) {
    var row = e.target.closest("[data-simple-row]");
    if (row && !e.target.closest("a, button, input, select")) {
      var id = row.getAttribute("data-simple-row");
      App.state.simple.open[id] = !App.state.simple.open[id];
      var host = document.getElementById("simplePanel");
      if (host) {
        host.innerHTML = panelHTML();
        var again = host.querySelector('[data-simple-row="' + id + '"]');
        if (again) again.focus();
      }
      return;
    }
    var tab = e.target.closest("[data-simple-tab]");
    if (tab) {
      App.state.simple.tab = tab.getAttribute("data-simple-tab");
      App.render();
      return;
    }
    var chip = e.target.closest("[data-simple-category]");
    if (chip) {
      App.state.simple.category = chip.getAttribute("data-simple-category");
      App.render();
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    var row = e.target.closest && e.target.closest("[data-simple-row]");
    if (!row) return;
    e.preventDefault();
    row.click();
  });
})(window);
