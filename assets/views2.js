/* =========================================================
   HPLC Sparepart Dashboard - inventory, history, categories,
   reports and settings views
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

  /* ---------------- inventory monitoring ---------------- */
  function inventoryTableHTML() {
    var rows = App.filtering.inventoryRows();
    var s = App.state.inventory;
    var size = 20;
    var page = Math.min(Math.max(1, s.page || 1), Math.max(1, Math.ceil(rows.length / size)));
    s.page = page;
    var slice = rows.slice((page - 1) * size, page * size);

    var body = slice.length ? slice.map(function (r) {
      var cover = r.cover === null ? "-" : r.cover >= 24 ? "24+ mo" : r.cover.toFixed(1) + " mo";
      return "<tr>" +
        "<td>" + H.partCell(r.part) + "</td>" +
        "<td>" + H.categoryChip(r.category) + "</td>" +
        '<td><div class="cell-equipment">' + esc(r.part.equipment) + "<small>" + esc(r.part.location) + "</small></div></td>" +
        "<td>" + H.stockCell(r.part, r.stock) + '<div style="font-size:8.5px;color:var(--muted);text-align:right;margin-top:2px">min ' + r.part.minStock + " &middot; max " + r.part.maxStock + "</div></td>" +
        "<td>" + H.statusPill(r.status) + "</td>" +
        '<td class="num">' + (r.avg ? r.avg.toFixed(1) : "0.0") + "</td>" +
        '<td class="num">' + esc(cover) + "</td>" +
        '<td class="num">' + (r.reorder ? '<strong style="color:' + (r.status === "out" ? "#b91c1c" : "#b45309") + '">' + P.fmtNumber(r.reorder) + "</strong>" : '<span style="color:var(--muted-2)">-</span>') + "</td>" +
        '<td><div style="display:flex;gap:4px;justify-content:flex-end">' +
          (r.stock > 0 ? '<button class="btn btn-ghost btn-sm" type="button" data-action="go" data-href="#/stock-out?part=' + esc(r.part.id) + '">Use</button>' : '') +
          '<button class="btn btn-secondary btn-sm" type="button" data-action="go" data-href="#/stock-in?part=' + esc(r.part.id) + '">Receive</button>' +
          '<button class="btn btn-ghost btn-sm" type="button" data-action="open-part" data-id="' + esc(r.part.id) + '" aria-label="View ' + esc(r.part.name) + '">' + icon("eye") + "</button>" +
        "</div></td>" +
      "</tr>";
    }).join("") : '<tr><td colspan="9">' + H.emptyBlock("No items match this view", "Reset the status, category or search filters to see the full inventory.", "filter") + "</td></tr>";

    return '<div class="table-scroll"><table class="data-table" style="min-width:1060px"><thead><tr>' +
      "<th>Sparepart</th><th>Category</th><th>Equipment / location</th><th>Current stock</th><th>Status</th>" +
      '<th class="num">Avg use / mo</th><th class="num">Cover</th><th class="num">Reorder qty</th><th></th>' +
      "</tr></thead><tbody>" + body + "</tbody></table></div>" +
      H.pagination(rows.length, page, size, "inventory");
  }

  App.partials.inventoryTable = inventoryTableHTML;

  V.inventory = function (route) {
    var db = App.getDB();
    var m = P.metrics(db);
    var s = App.state.inventory;
    if (route.query.status) s.status = route.query.status;
    if (route.query.category) s.category = route.query.category;
    var attention = m.low + m.out;
    var catOptions = db.categories.map(function (c) {
      return '<option value="' + c.id + '"' + (s.category === c.id ? " selected" : "") + ">" + esc(c.shortName) + "</option>";
    }).join("");

    return H.pageHead({
      title: "Inventory monitoring",
      eyebrow: "Stock control",
      icon: "activity",
      sub: "Automatic status and reorder guidance. LOW means stock is at or below minimum; OUT means no stock is available.",
      actions: '<button class="btn btn-secondary" type="button" data-action="open-report" data-report="low-stock">' + icon("download") + 'Reorder report</button><a class="btn btn-primary" href="#/stock-in">' + icon("in") + "Receive stock</a>"
    }) +
    '<div class="summary-strip">' +
      '<div class="summary-tile"><span class="summary-tile-icon" style="background:#ecfdf5;color:#047857">' + icon("check-circle") + '</span><div class="summary-tile-text"><span>Normal</span><strong>' + m.normal + "<small>items</small></strong></div></div>" +
      '<div class="summary-tile"><span class="summary-tile-icon" style="background:#fffbeb;color:#b45309">' + icon("alert") + '</span><div class="summary-tile-text"><span>Low stock</span><strong>' + m.low + "<small>items</small></strong></div></div>" +
      '<div class="summary-tile"><span class="summary-tile-icon" style="background:#fef2f2;color:#b91c1c">' + icon("alert") + '</span><div class="summary-tile-text"><span>Out of stock</span><strong>' + m.out + "<small>items</small></strong></div></div>" +
      '<div class="summary-tile"><span class="summary-tile-icon" style="background:#f5f3ff;color:#7c3aed">' + icon("coins") + '</span><div class="summary-tile-text"><span>Reorder value</span><strong>' + esc(P.fmtCompactCurrency(m.reorderValue)) + "<small>to maximum</small></strong></div></div>" +
    "</div>" +
    '<div class="panel">' +
      '<div class="toolbar">' +
        '<div class="search-field">' + icon("search") + '<input class="input" type="search" placeholder="Search spareparts..." value="' + esc(s.q) + '" data-inventory-search aria-label="Search inventory"></div>' +
        '<select class="select filter-select" data-inventory-filter="category" aria-label="Filter by category"><option value="all">All categories</option>' + catOptions + "</select>" +
        '<div class="toolbar-end"><div class="segmented" role="group" aria-label="Stock status filter">' +
          '<button type="button" class="' + (s.status === "all" ? "active" : "") + '" data-inventory-status="all">All <span class="count">' + m.items + "</span></button>" +
          '<button type="button" class="' + (s.status === "attention" ? "active" : "") + '" data-inventory-status="attention">Attention <span class="count">' + attention + "</span></button>" +
          '<button type="button" class="' + (s.status === "normal" ? "active" : "") + '" data-inventory-status="normal">Normal <span class="count">' + m.normal + "</span></button>" +
          '<button type="button" class="' + (s.status === "low" ? "active" : "") + '" data-inventory-status="low">Low <span class="count">' + m.low + "</span></button>" +
          '<button type="button" class="' + (s.status === "out" ? "active" : "") + '" data-inventory-status="out">Out <span class="count">' + m.out + "</span></button>" +
        "</div></div>" +
      "</div>" +
      '<div id="inventoryTable">' + inventoryTableHTML() + "</div>" +
    "</div>" +
    '<div class="banner-note" style="margin-top:12px">' + icon("info") + "<span><strong>Reorder recommendation:</strong> for any item at or below minimum stock, suggested quantity restores stock to its maximum level. Average monthly use is calculated from the last 6 months of outbound transactions.</span></div>";
  };

  /* ---------------- transaction history ---------------- */
  function historyTableHTML() {
    var db = App.getDB();
    var rows = App.filtering.historyRows();
    var s = App.state.history;
    var size = 20;
    var page = Math.min(Math.max(1, s.page || 1), Math.max(1, Math.ceil(rows.length / size)));
    s.page = page;
    var slice = rows.slice((page - 1) * size, page * size);

    var body = slice.length ? slice.map(function (t) {
      var part = P.partOf(db, t.partId);
      var cat = P.categoryOf(db, t.categoryId);
      return '<tr class="clickable" tabindex="0" data-action="open-txn" data-id="' + esc(t.id) + '">' +
        '<td class="mono"><span class="copy-wrap"><span>' + esc(t.id) + '</span><button class="copy-btn" type="button" data-action="copy" data-copy-text="' + esc(t.id) + '" aria-label="Copy transaction ID" title="Copy transaction ID">' + icon("copy") + '</button></span></td>' +
        "<td>" + esc(P.fmtDate(t.date)) + "</td>" +
        "<td>" + H.txnType(t) + "</td>" +
        "<td>" + H.partCell(part) + "</td>" +
        "<td>" + H.categoryChip(cat) + "</td>" +
        '<td class="num strong">' + (t.type === "IN" ? "+" : "-") + P.fmtNumber(t.qty) + "</td>" +
        '<td class="num">' + P.fmtNumber(t.previousStock) + "</td>" +
        '<td class="num strong">' + P.fmtNumber(t.remainingStock) + "</td>" +
        "<td>" + esc(t.user || "-") + "</td>" +
        '<td style="max-width:210px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="' + esc(t.remarks || "") + '">' + esc(t.remarks || "-") + "</td>" +
      "</tr>";
    }).join("") : '<tr><td colspan="10">' + H.emptyBlock("No transactions match these filters", "Adjust the date range, type, category or search term.", "history") + "</td></tr>";

    return '<div class="table-scroll"><table class="data-table" style="min-width:1040px"><thead><tr>' +
      "<th>Transaction ID</th>" +
      '<th class="sortable" data-action="sort-history" data-sort="date">Date' + H.sortIcon("history", "date") + "</th>" +
      "<th>Type</th>" +
      '<th class="sortable" data-action="sort-history" data-sort="part">Sparepart' + H.sortIcon("history", "part") + "</th>" +
      "<th>Category</th>" +
      '<th class="sortable num" data-action="sort-history" data-sort="qty">Qty' + H.sortIcon("history", "qty") + "</th>" +
      '<th class="num">Previous</th><th class="num">Remaining</th><th>Technician / user</th><th>Remarks</th>' +
      "</tr></thead><tbody>" + body + "</tbody></table></div>" +
      H.pagination(rows.length, page, size, "history");
  }

  App.partials.historyTable = historyTableHTML;

  V.history = function (route) {
    var db = App.getDB();
    var s = App.state.history;
    if (route.query.type) s.type = route.query.type;
    if (route.query.category) s.category = route.query.category;
    if (route.query.part) {
      s.part = route.query.part;
      s.type = "all";
      s.category = "all";
    }
    if (route.query.reset) s.part = "";
    var rows = App.filtering.historyRows();
    var partFocus = s.part ? P.partOf(db, s.part) : null;
    var totalIn = 0;
    var totalOut = 0;
    rows.forEach(function (t) { if (t.type === "IN") totalIn += Number(t.qty); else totalOut += Number(t.qty); });
    var catOptions = db.categories.map(function (c) {
      return '<option value="' + c.id + '"' + (s.category === c.id ? " selected" : "") + ">" + esc(c.shortName) + "</option>";
    }).join("");

    return H.pageHead({
      title: "Transaction history",
      eyebrow: "Audit trail",
      icon: "history",
      sub: "Every stock movement is recorded with previous and remaining stock. Entries cannot be edited or deleted.",
      actions: '<button class="btn btn-secondary" type="button" data-action="export-history">' + icon("download") + 'Export CSV</button><a class="btn btn-primary" href="#/reports">' + icon("file") + "Build report</a>"
    }) +
    '<div class="panel">' +
      '<div class="toolbar">' +
        '<div class="search-field">' + icon("search") + '<input class="input" type="search" placeholder="Search transaction, part, user..." value="' + esc(s.q) + '" data-history-search aria-label="Search transactions"></div>' +
        '<div class="segmented" role="group" aria-label="Transaction type">' +
          '<button type="button" class="' + (s.type === "all" ? "active" : "") + '" data-history-type="all">All</button>' +
          '<button type="button" class="' + (s.type === "IN" ? "active" : "") + '" data-history-type="IN">IN</button>' +
          '<button type="button" class="' + (s.type === "OUT" ? "active" : "") + '" data-history-type="OUT">OUT</button>' +
        "</div>" +
        '<select class="select filter-select" data-history-filter="category" aria-label="Filter by category"><option value="all">All categories</option>' + catOptions + "</select>" +
        '<div class="toolbar-end" style="gap:6px">' +
          '<input class="input" style="width:133px" type="date" value="' + esc(s.from) + '" data-history-date="from" aria-label="From date">' +
          '<span style="font-size:10px;color:var(--muted)">to</span>' +
          '<input class="input" style="width:133px" type="date" value="' + esc(s.to) + '" data-history-date="to" aria-label="To date">' +
          '<button class="btn btn-ghost btn-sm" type="button" data-action="reset-history">' + icon("refresh") + "Reset</button>" +
        "</div>" +
      "</div>" +
      (partFocus ? '<div class="history-focus"><span>' + icon("box") + "Showing history for <strong>" + esc(partFocus.name) + '</strong> <span class="mono" style="font-size:10px;color:var(--muted)">' + esc(partFocus.partNumber) + '</span></span><a class="btn btn-ghost btn-sm" href="#/history?reset=1">Clear filter</a></div>' : '') +
      '<div id="historyTable">' + historyTableHTML() + "</div>" +
    "</div>" +
    '<div class="summary-strip" style="margin-top:12px">' +
      '<div class="summary-tile"><span class="summary-tile-icon" style="background:#eff6ff;color:#2563eb">' + icon("list") + '</span><div class="summary-tile-text"><span>Filtered rows</span><strong>' + P.fmtNumber(rows.length) + "<small>transactions</small></strong></div></div>" +
      '<div class="summary-tile"><span class="summary-tile-icon" style="background:#ecfdf5;color:#047857">' + icon("in") + '</span><div class="summary-tile-text"><span>Units received</span><strong>' + P.fmtNumber(totalIn) + "<small>units</small></strong></div></div>" +
      '<div class="summary-tile"><span class="summary-tile-icon" style="background:#fffbeb;color:#b45309">' + icon("out") + '</span><div class="summary-tile-text"><span>Units used</span><strong>' + P.fmtNumber(totalOut) + "<small>units</small></strong></div></div>" +
      '<div class="summary-tile"><span class="summary-tile-icon" style="background:#f5f3ff;color:#7c3aed">' + icon("shield") + '</span><div class="summary-tile-text"><span>Audit completeness</span><strong>100%<small>recorded</small></strong></div></div>' +
    "</div>";
  };

  /* ---------------- categories overview ---------------- */
  V.categories = function (route) {
    if (route.param) return categoryDetail(route);
    var db = App.getDB();
    var rows = H.categoryStats();
    var charts = '<div class="dash-grid">' +
      '<section class="panel span-6"><div class="panel-head"><div class="panel-head-copy"><h2 class="panel-title">Usage by HPLC category</h2><p class="panel-sub">Units consumed &middot; last 12 months</p></div></div><div class="panel-body"><div class="chart-wrap" id="chartCategory"></div></div></section>' +
      '<section class="panel span-6"><div class="panel-head"><div class="panel-head-copy"><h2 class="panel-title">Monthly replacement trend</h2><p class="panel-sub">Stacked units by HPLC category &middot; last 6 months</p></div></div><div class="panel-body"><div class="chart-wrap" id="chartTrend"></div></div></section>' +
      "</div>";

    var cards = rows.map(function (row) {
      var cat = row.category;
      var top = P.topParts(db, 1, cat.id)[0];
      var alert = row.low + row.out;
      return '<a class="category-card" href="#/categories/' + cat.id + '" style="--cat:' + cat.accent + ";--cat-soft:" + cat.soft + '">' +
        '<div class="category-card-top"><div class="category-card-id"><span class="category-icon">' + icon(cat.icon === "pump" ? "pump" : cat.icon === "system" ? "system" : "legacy") + '</span><div><h3>' + esc(cat.name) + '</h3><span class="cat-code">' + esc(cat.code) + "</span></div></div>" + icon("arrow-right", "arrow") + "</div>" +
        '<div class="category-stats">' +
          '<div class="category-stat"><span>Spareparts</span><strong>' + row.parts + "</strong></div>" +
          '<div class="category-stat"><span>Usage 12M</span><strong>' + P.fmtNumber(row.qty) + " <small>u</small></strong></div>" +
          '<div class="category-stat"><span>Stock</span><strong>' + P.fmtNumber(row.stock) + " <small>u</small></strong></div>" +
        "</div>" +
        '<div class="category-card-alert' + (alert ? "" : " clear") + '">' + icon(alert ? "alert" : "check-circle") +
          (alert ? alert + " item" + (alert === 1 ? "" : "s") + " need attention &middot; top part: " + esc(top ? top.part.name : "-") : "All stock levels normal") +
        "</div>" +
      "</a>";
    }).join("");

    var table = '<div class="table-scroll"><table class="data-table" style="min-width:980px"><thead><tr><th>HPLC category</th><th class="num">Part lines</th><th class="num">Current stock</th><th class="num">Usage (12M)</th><th class="num">Low</th><th class="num">Out</th><th class="num">Inventory value</th><th>Most replaced part</th><th></th></tr></thead><tbody>' +
      rows.map(function (row) {
        var top = P.topParts(db, 1, row.category.id)[0];
        return '<tr class="clickable" tabindex="0" data-action="go" data-href="#/categories/' + row.category.id + '">' +
          "<td>" + H.categoryChip(row.category) + ' <span style="color:var(--muted);font-size:10px">' + esc(row.category.name) + "</span></td>" +
          '<td class="num">' + row.parts + '</td><td class="num">' + P.fmtNumber(row.stock) + '</td><td class="num">' + P.fmtNumber(row.qty) + "</td>" +
          '<td class="num" style="color:#b45309;font-weight:600">' + row.low + '</td><td class="num" style="color:#b91c1c;font-weight:600">' + row.out + "</td>" +
          '<td class="num">' + esc(P.fmtCurrency(row.value)) + "</td>" +
          '<td style="font-size:10.5px">' + esc(top ? top.part.name + " - " + top.qty + " used" : "-") + "</td>" +
          '<td class="num">' + icon("chevron-right") + "</td></tr>";
      }).join("") +
      "</tbody></table></div>";

    return H.pageHead({
      title: "HPLC category monitoring",
      eyebrow: "Three instrument families",
      icon: "layers",
      sub: "Separate inventory, usage and alert views for each HPLC type. Identical part numbers remain distinct stock lines per category.",
      actions: '<a class="btn btn-secondary" href="#/reports">' + icon("file") + 'Category report</a><a class="btn btn-primary" href="#/inventory">' + icon("activity") + "Open monitoring</a>"
    }) +
    '<div class="category-grid">' + cards + "</div>" +
    charts +
    '<section class="panel" style="margin-top:14px"><div class="panel-head"><div class="panel-head-copy"><h2 class="panel-title">Category comparison</h2><p class="panel-sub">Inventory and consumption side by side</p></div></div><div class="panel-body flush">' + table + "</div></section>";
  };

  function categoryDetail(route) {
    var db = App.getDB();
    var cat = P.categoryOf(db, route.param);
    if (!cat) return V.categories({ param: "" });
    var stock = P.stockMap(db);
    var usage = P.usageMap(db);
    var parts = db.spareparts.filter(function (p) { return p.categoryId === cat.id; });
    var rows = H.categoryStats().filter(function (r) { return r.category.id === cat.id; })[0];
    var top = P.topParts(db, 6, cat.id);
    var lowRows = P.lowStockRows(db).filter(function (r) { return r.part.categoryId === cat.id; });
    var recent = db.transactions.filter(function (t) { return t.categoryId === cat.id; }).sort(function (a, b) {
      if (a.date === b.date) return a.id < b.id ? 1 : -1;
      return a.date < b.date ? 1 : -1;
    }).slice(0, 10);

    var inventory = parts.map(function (p) {
      var qty = stock[p.id] || 0;
      return {
        part: p,
        stock: qty,
        status: P.statusOf(qty, p.minStock),
        usage: usage[p.id] || 0
      };
    }).sort(function (a, b) {
      var order = { out: 0, low: 1, normal: 2 };
      return order[a.status] - order[b.status] || a.part.name.localeCompare(b.part.name);
    });

    var invTable = '<div style="max-height:440px;overflow:auto"><table class="data-table" style="min-width:860px"><thead><tr><th>Sparepart</th><th>Equipment</th><th>Current stock</th><th class="num">Min / max</th><th>Status</th><th class="num">Total usage</th><th class="num">Unit price</th></tr></thead><tbody>' +
      inventory.map(function (r) {
        return '<tr class="clickable" tabindex="0" data-action="open-part" data-id="' + esc(r.part.id) + '"><td>' + H.partCell(r.part) + "</td><td>" + esc(r.part.equipment) + "</td><td>" + H.stockCell(r.part, r.stock) + '</td><td class="num">' + r.part.minStock + " / " + r.part.maxStock + "</td><td>" + H.statusPill(r.status) + '</td><td class="num">' + P.fmtNumber(r.usage) + '</td><td class="num">' + esc(P.fmtCurrency(r.part.unitPrice)) + "</td></tr>";
      }).join("") + "</tbody></table></div>";

    var lowTable = lowRows.length
      ? '<div class="table-scroll"><table class="data-table" style="min-width:720px"><thead><tr><th>Sparepart</th><th>Equipment</th><th class="num">Stock</th><th class="num">Min</th><th class="num">Max</th><th>Status</th><th class="num">Reorder qty</th><th></th></tr></thead><tbody>' +
        lowRows.map(function (r) {
          return "<tr><td>" + H.partCell(r.part) + "</td><td>" + esc(r.part.equipment) + '</td><td class="num strong">' + r.stock + '</td><td class="num">' + r.part.minStock + '</td><td class="num">' + r.part.maxStock + "</td><td>" + H.statusPill(r.status) + '</td><td class="num strong">' + r.reorderQty + '</td><td><div style="display:flex;gap:4px;justify-content:flex-end">' + (r.stock > 0 ? '<button class="btn btn-ghost btn-sm" type="button" data-action="go" data-href="#/stock-out?part=' + esc(r.part.id) + '">Use</button>' : '') + '<button class="btn btn-secondary btn-sm" type="button" data-action="go" data-href="#/stock-in?part=' + esc(r.part.id) + '">Receive</button></div></td></tr>';
        }).join("") + "</tbody></table></div>"
      : H.emptyBlock("No low stock alerts", "Every sparepart line in this category is above its minimum level.", "check-circle");

    var recentTable = '<div class="table-scroll"><table class="data-table" style="min-width:820px"><thead><tr><th>Date</th><th>Transaction</th><th>Type</th><th>Sparepart</th><th>Equipment</th><th class="num">Qty</th><th>User</th></tr></thead><tbody>' +
      recent.map(function (t) {
        var part = P.partOf(db, t.partId);
        var eq = t.equipmentId ? P.equipmentOf(db, t.equipmentId) : null;
        return '<tr class="clickable" tabindex="0" data-action="open-txn" data-id="' + esc(t.id) + '"><td>' + esc(P.fmtDate(t.date)) + '</td><td class="mono">' + esc(t.id) + "</td><td>" + H.txnType(t) + "</td><td>" + H.partCell(part) + "</td><td>" + esc(eq ? eq.code : "-") + '</td><td class="num strong">' + P.fmtNumber(t.qty) + "</td><td>" + esc(t.user) + "</td></tr>";
      }).join("") + "</tbody></table></div>";

    return '<a class="btn btn-ghost btn-sm" href="#/categories" style="margin-bottom:9px;padding-left:0">' + icon("arrow-left") + "All categories</a>" +
    '<div class="cat-hero" style="--cat:' + cat.accent + '">' +
      '<div class="cat-hero-top"><div class="cat-hero-id"><span class="cat-hero-icon">' + icon(cat.icon === "pump" ? "pump" : cat.icon === "system" ? "system" : "legacy") + '</span><div><div class="eyebrow" style="color:#7dd3c7;margin:0">HPLC category</div><h1>' + esc(cat.name) + '</h1><span class="cat-hero-code">' + icon("layers") + esc(cat.code) + " &middot; " + parts.length + " sparepart lines</span></div></div>" +
        '<div class="page-actions cat-hero-actions"><a class="btn btn-secondary" href="#/stock-in?category=' + cat.id + '">' + icon("in") + 'Receive stock</a><a class="btn btn-accent" href="#/stock-out?category=' + cat.id + '">' + icon("out") + "Record usage</a></div>" +
      "</div>" +
      "<p>" + esc(cat.description) + "</p>" +
      '<div class="cat-hero-stats">' +
        '<div class="cat-hero-stat"><span>Current stock</span><strong>' + P.fmtNumber(rows.stock) + " <small>units</small></strong></div>" +
        '<div class="cat-hero-stat"><span>Usage 12M</span><strong>' + P.fmtNumber(rows.qty) + " <small>units</small></strong></div>" +
        '<div class="cat-hero-stat"><span>Inventory value</span><strong>' + esc(P.fmtCompactCurrency(rows.value)) + "</strong></div>" +
        '<div class="cat-hero-stat"><span>Low / out</span><strong>' + rows.low + " / " + rows.out + " <small>items</small></strong></div>" +
      "</div>" +
    "</div>" +
    '<div class="summary-strip">' +
      '<div class="summary-tile"><span class="summary-tile-icon" style="background:' + cat.soft + ";color:" + cat.accent + '">' + icon("box") + '</span><div class="summary-tile-text"><span>Part lines</span><strong>' + parts.length + "<small>SKUs</small></strong></div></div>" +
      '<div class="summary-tile"><span class="summary-tile-icon" style="background:#fffbeb;color:#b45309">' + icon("alert") + '</span><div class="summary-tile-text"><span>Needs attention</span><strong>' + lowRows.length + "<small>items</small></strong></div></div>" +
      '<div class="summary-tile"><span class="summary-tile-icon" style="background:#eff6ff;color:#2563eb">' + icon("trend") + '</span><div class="summary-tile-text"><span>Top part</span><strong style="font-size:11px;line-height:1.3">' + esc(top[0] ? top[0].part.name : "-") + "</strong></div></div>" +
      '<div class="summary-tile"><span class="summary-tile-icon" style="background:#f5f3ff;color:#7c3aed">' + icon("coins") + '</span><div class="summary-tile-text"><span>Inventory value</span><strong style="font-size:13px">' + esc(P.fmtCompactCurrency(rows.value)) + "</strong></div></div>" +
    "</div>" +
    '<div class="dash-grid">' +
      '<section class="panel span-7"><div class="panel-head"><div class="panel-head-copy"><h2 class="panel-title">Monthly sparepart usage</h2><p class="panel-sub">' + esc(cat.shortName) + ' &middot; units consumed &middot; last 6 months</p></div></div><div class="panel-body"><div class="chart-wrap" id="chartCategoryUsage"></div></div></section>' +
      '<section class="panel span-5"><div class="panel-head"><div class="panel-head-copy"><h2 class="panel-title">Most frequently replaced</h2><p class="panel-sub">By total units consumed</p></div></div><div class="panel-body"><div class="chart-wrap" id="chartCategoryTop"></div></div></section>' +
      '<section class="panel span-12"><div class="panel-head"><div class="panel-head-copy"><h2 class="panel-title">Low stock alerts</h2><p class="panel-sub">Automatic reorder recommendation for this category</p></div></div><div class="panel-body flush">' + lowTable + "</div></section>" +
      '<section class="panel span-12"><div class="panel-head"><div class="panel-head-copy"><h2 class="panel-title">Sparepart inventory</h2><p class="panel-sub">Current stock, thresholds and total usage</p></div><div class="panel-actions"><a class="btn btn-ghost btn-sm" href="#/master">Open master' + icon("chevron-right") + "</a></div></div><div class=\"panel-body flush\">" + invTable + "</div></section>" +
      '<section class="panel span-12"><div class="panel-head"><div class="panel-head-copy"><h2 class="panel-title">Recent usage history</h2><p class="panel-sub">Latest 10 transactions for ' + esc(cat.shortName) + '</p></div><div class="panel-actions"><a class="btn btn-ghost btn-sm" href="#/history">View all' + icon("chevron-right") + "</a></div></div><div class=\"panel-body flush\">" + recentTable + "</div></section>" +
    "</div>";
  }

  /* ---------------- reports ---------------- */
  App.reportDefs = [
    { id: "monthly-usage", title: "Monthly sparepart usage", desc: "Units consumed per month with transaction counts.", icon: "trend" },
    { id: "stock", title: "Sparepart stock", desc: "Current stock, thresholds, status and valuation.", icon: "box" },
    { id: "inbound", title: "Sparepart inbound", desc: "PO, invoice and receiving log by date range.", icon: "in" },
    { id: "outbound", title: "Sparepart outbound", desc: "Every issued part with equipment and technician.", icon: "out" },
    { id: "category-usage", title: "HPLC category usage", desc: "Consumption and inventory by HPLC type.", icon: "layers" },
    { id: "replacement", title: "Replacement history", desc: "Failure reasons, problem notes and approvals.", icon: "history" },
    { id: "low-stock", title: "Low stock & reorder", desc: "Items needing purchase with suggested quantity.", icon: "alert" }
  ];

  V.reports = function () {
    var db = App.getDB();
    var s = App.state.reports;
    var def = App.reportDefs.filter(function (d) { return d.id === s.selected; })[0] || App.reportDefs[0];
    var catOptions = db.categories.map(function (c) {
      return '<option value="' + c.id + '"' + (s.category === c.id ? " selected" : "") + ">" + esc(c.shortName) + "</option>";
    }).join("");
    var menu = App.reportDefs.map(function (d) {
      return '<button class="report-item' + (d.id === s.selected ? " active" : "") + '" type="button" data-action="select-report" data-id="' + d.id + '">' +
        '<span class="report-item-icon">' + icon(d.icon) + '</span><span class="report-item-text"><strong>' + esc(d.title) + "</strong><small>" + esc(d.desc) + "</small></span></button>";
    }).join("");

    return H.pageHead({
      title: "Reports & exports",
      eyebrow: "Reporting",
      icon: "file",
      sub: "Seven operational reports with date, category and sparepart filters. Download as Excel (.xlsx) or PDF.",
      actions: '<button class="btn btn-secondary" type="button" data-action="download-report" data-format="pdf">' + icon("printer") + 'Download PDF</button><button class="btn btn-primary" type="button" data-action="download-report" data-format="xlsx">' + icon("download") + "Download Excel</button>"
    }) +
    '<div class="report-layout">' +
      '<aside class="panel" style="padding:10px"><div class="report-menu">' + menu + "</div>" +
        '<div class="banner-note" style="margin-top:10px">' + icon("info") + "<span>Filters apply to the selected report. Stock reports use current levels; usage reports use the selected date range.</span></div>" +
      "</aside>" +
      '<section class="panel" aria-labelledby="reportTitle">' +
        '<div class="report-preview-head"><div><h2 id="reportTitle">' + esc(def.title) + '</h2><p id="reportSubtitle">Preparing report...</p></div>' +
          '<div class="report-preview-actions"><button class="btn btn-secondary btn-sm" type="button" data-action="download-report" data-format="pdf">' + icon("printer") + 'PDF</button><button class="btn btn-primary btn-sm" type="button" data-action="download-report" data-format="xlsx">' + icon("download") + "Excel</button></div></div>" +
        '<div class="report-filters">' +
          '<div class="field"><label for="rfFrom">From date</label><input class="input" id="rfFrom" type="date" value="' + esc(s.from) + '" data-report-filter="from"></div>' +
          '<div class="field"><label for="rfTo">To date</label><input class="input" id="rfTo" type="date" value="' + esc(s.to) + '" data-report-filter="to"></div>' +
          '<div class="field"><label for="rfCat">HPLC category</label><select class="select" id="rfCat" data-report-filter="category"><option value="all">All categories</option>' + catOptions + "</select></div>" +
          '<div class="field"><label for="rfQ">Sparepart name / part number</label><input class="input" id="rfQ" type="search" value="' + esc(s.q) + '" placeholder="Search..." data-report-filter="q"></div>' +
        "</div>" +
        '<div id="reportPreview"><div class="report-empty">' + icon("file") + "Preparing report...</div></div>" +
      "</section>" +
    "</div>";
  };

  /* ---------------- settings ---------------- */
  V.settings = function () {
    var db = App.getDB();
    var admin = App.isAdmin();
    var storageBytes = 0;
    try { storageBytes = (localStorage.getItem(P.STORAGE_KEY) || "").length; } catch (err) { storageBytes = 0; }
    var users = db.users.map(function (u) {
      return '<div class="settings-row"><span class="avatar' + (u.id === App.currentUser().id ? " accent" : "") + '">' + esc(P.initials(u.name)) + '</span><div class="settings-row-main"><strong>' + esc(u.name) + "</strong><small>" + esc(u.email) + " &middot; " + esc(u.title) + "</small></div>" +
        (u.id === App.currentUser().id ? '<span class="pill ok"><i></i>Active</span>' : '<button class="btn btn-secondary btn-sm" type="button" data-action="use-user" data-id="' + esc(u.id) + '">Use</button>') + "</div>";
    }).join("");

    var suppliers = db.suppliers.map(function (s) {
      return '<div class="settings-row"><div class="settings-row-main"><strong>' + esc(s.name) + "</strong><small>" + esc(s.city) + " &middot; " + esc(s.contact) + " &middot; lead " + s.leadTimeDays + " days</small></div></div>";
    }).join("");

    var equipment = db.equipment.map(function (e) {
      return '<div class="settings-row"><div class="settings-row-main"><strong>' + esc(e.code) + " &middot; " + esc(e.name) + "</strong><small>" + esc(e.location) + " &middot; " + esc((P.categoryOf(db, e.categoryId) || {}).shortName || "") + "</small></div></div>";
    }).join("");

    var schema = ["categories", "equipment", "spareparts", "stock_in_transactions", "stock_out_transactions", "users", "suppliers"];

    return H.pageHead({
      title: "Settings & data",
      eyebrow: "System configuration",
      icon: "settings",
      sub: "Manage users, suppliers, equipment and the local audit database. Role-based permissions are enforced across every page.",
      actions: (admin ? '<button class="btn btn-secondary" type="button" data-action="backup">' + icon("download") + 'Backup JSON</button><button class="btn btn-danger" type="button" data-action="reset-data">' + icon("refresh") + "Reset demo</button>" : '<span class="pill warn" style="height:32px;padding:0 10px"><i></i>Administrator access required</span>')
    }) +
    '<div class="settings-grid">' +
      '<section class="panel settings-section"><h2>' + icon("user") + "Active session</h2><p>The active role controls what can be changed in this workspace. This build uses demo authentication stored in the browser.</p>" +
        '<div style="display:flex;align-items:center;gap:12px;margin-top:14px"><span class="avatar accent" style="width:44px;height:44px;border-radius:11px;font-size:13px">' + esc(P.initials(App.currentUser().name)) + '</span><div><strong style="display:block;font-size:13px">' + esc(App.currentUser().name) + '</strong><span style="font-size:10.5px;color:var(--muted)">' + esc(App.currentUser().title) + " &middot; " + esc(App.currentUser().email) + "</span></div>" +
          '<span class="pill ' + (admin ? "ok" : "info") + '" style="margin-left:auto"><i></i>' + (admin ? "Administrator" : "Technician") + "</span></div>" +
        '<div class="banner-note" style="margin-top:14px">' + icon("lock") + "<span><strong>Role permissions:</strong> administrators manage the master, users, suppliers and data. Technicians can record receipts and usage, view all records and export reports.</span></div>" +
        '<div style="margin-top:14px"><button class="btn btn-secondary" type="button" data-action="switch-user">' + icon("users") + "Switch demo user</button></div>" +
      "</section>" +
      '<section class="panel settings-section"><h2>' + icon("users") + "Users</h2><p>Administrators and technicians with access to this workspace.</p>" +
        '<div class="settings-rows">' + users + "</div>" +
        (admin ? '<div style="margin-top:12px"><button class="btn btn-secondary btn-sm" type="button" data-action="add-user">' + icon("plus") + "Add user</button></div>" : "") +
      "</section>" +
      '<section class="panel settings-section"><h2>' + icon("flask") + "Laboratory profile</h2><p>Shown in the sidebar and on exported report headers.</p>" +
        '<form data-form="lab-settings" style="margin-top:14px" novalidate><div class="form-grid">' +
          '<div class="field span-2"><label for="labName">Laboratory name</label><input class="input" id="labName" name="labName" value="' + esc(db.meta.labName) + '"' + (admin ? "" : " readonly") + "></div>" +
          '<div class="field span-2"><label for="labLocation">Default equipment location</label><input class="input" id="labLocation" name="defaultLocation" value="' + esc(db.settings.defaultLocation || "") + '"' + (admin ? "" : " readonly") + "></div>" +
        "</div>" + (admin ? '<div style="margin-top:12px"><button class="btn btn-primary btn-sm" type="submit">Save profile</button></div>' : "") + "</form>" +
      "</section>" +
      '<section class="panel settings-section"><h2>' + icon("truck") + "Suppliers</h2><p>Procurement sources used by inbound transactions.</p>" +
        '<div class="settings-rows">' + suppliers + "</div>" +
        (admin ? '<div style="margin-top:12px"><button class="btn btn-secondary btn-sm" type="button" data-action="add-supplier">' + icon("plus") + "Add supplier</button></div>" : "") +
      "</section>" +
      '<section class="panel settings-section"><h2>' + icon("system") + "Equipment</h2><p>Instrument units available for usage transactions.</p>" +
        '<div class="settings-rows">' + equipment + "</div>" +
        (admin ? '<div style="margin-top:12px"><button class="btn btn-secondary btn-sm" type="button" data-action="add-equipment">' + icon("plus") + "Add equipment</button></div>" : "") +
      "</section>" +
      '<section class="panel settings-section"><h2>' + icon("database") + "Data & backup</h2><p>All data is stored locally in this browser. Download a JSON backup before clearing browser storage.</p>" +
        '<div class="kv-list" style="margin-top:14px">' +
          '<div><span>Storage key</span><strong class="mono" style="font-size:9.5px">' + esc(P.STORAGE_KEY) + "</strong></div>" +
          "<div><span>Records</span><strong>" + db.spareparts.length + " parts &middot; " + db.transactions.length + " transactions</strong></div>" +
          "<div><span>Approx. size</span><strong>" + (storageBytes / 1024).toFixed(1) + " KB</strong></div>" +
          "<div><span>Last saved</span><strong>" + esc(P.fmtDateTime(db.meta.updatedAt)) + "</strong></div>" +
        "</div>" +
        (admin ? '<div class="settings-rows">' +
          '<div class="settings-row"><div class="settings-row-main"><strong>Download backup</strong><small>JSON file with the full audit database</small></div><button class="btn btn-secondary btn-sm" type="button" data-action="backup">' + icon("download") + "Backup</button></div>" +
          '<div class="settings-row"><div class="settings-row-main"><strong>Restore from backup</strong><small>Replaces the current local database</small></div><button class="btn btn-secondary btn-sm" type="button" data-action="restore">' + icon("upload") + "Restore</button></div>" +
          '<div class="settings-row"><div class="settings-row-main"><strong>Reset demo data</strong><small>Regenerates the sample inventory and 11 months of history</small></div><button class="btn btn-danger btn-sm" type="button" data-action="reset-data">' + icon("refresh") + "Reset</button></div>" +
        "</div>" + '<p style="font-size:10px;color:var(--muted);margin-top:10px">Backup, restore and reset require administrator access.</p>' : '<p style="font-size:10px;color:var(--muted);margin-top:12px">Data is read-only for your role. Administrator access is required for backup, restore or reset.</p>') +
        '<input type="file" id="restoreFile" accept="application/json,.json" style="display:none">' +
      "</section>" +
      '<section class="panel settings-section"><h2>' + icon("shield") + "Database model</h2><p>Relational tables represented in the local audit store.</p>" +
        '<div class="settings-rows">' + schema.map(function (s) {
          return '<div class="settings-row"><div class="settings-row-main"><strong class="mono" style="font-size:10px">' + s + "</strong><small>" + (s === "spareparts" ? "Master catalogue with thresholds" : s === "stock_in_transactions" || s === "stock_out_transactions" ? "Immutable stock movement ledger" : s === "categories" ? "HPLC instrument families" : s === "equipment" ? "Instrument units and locations" : s === "users" ? "Administrators and technicians" : "Procurement sources") + "</small></div></div>";
        }).join("") + "</div>" +
        '<div class="banner-note" style="margin-top:12px">' + icon("info") + "<span>This is a browser-based demo. For multi-user production use, connect the same schema to a server database with authentication and API-level validation.</span></div>" +
      "</section>" +
    "</div>";
  };

  V.notfound = function () {
    return '<div style="max-width:540px;margin:8vh auto;text-align:center">' +
      '<div style="width:54px;height:54px;border-radius:14px;background:#eef2f6;display:grid;place-items:center;margin:0 auto 14px;color:#64748b">' + icon("search") + "</div>" +
      '<h1 style="font-size:24px;letter-spacing:-0.03em">Page not found</h1>' +
      '<p style="margin:7px 0 18px;font-size:12px;color:#64748b">The page you requested does not exist in this dashboard.</p>' +
      '<a class="btn btn-primary" href="#/dashboard">Back to dashboard</a></div>';
  };
})(window);
