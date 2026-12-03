/* =========================================================
   HPLC Sparepart Dashboard - dashboard, master, stock forms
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

  function kpiCard(opts) {
    return '<article class="kpi' + (opts.alert ? " is-low" : "") + '" style="--kpi-accent:' + opts.accent + ";--kpi-soft:" + opts.soft + '">' +
      '<div class="kpi-top"><span class="kpi-icon">' + icon(opts.icon) + '</span><span class="kpi-chip">' + esc(opts.chip || "LIVE") + "</span></div>" +
      '<p class="kpi-label">' + esc(opts.label) + "</p>" +
      '<p class="kpi-value">' + opts.value + (opts.unit ? "<small>" + esc(opts.unit) + "</small>" : "") + "</p>" +
      '<p class="kpi-meta">' + opts.meta + "</p>" +
    "</article>";
  }

  function watchItem(row, index) {
    var p = row.part;
    return '<div class="watch-item">' +
      '<span class="watch-rank' + (row.status === "out" ? " out" : "") + '">' + String(index + 1).padStart(2, "0") + "</span>" +
      '<span class="watch-main"><strong>' + esc(p.name) + "</strong><small>" + esc(p.partNumber) + " &middot; " + esc(row.category.shortName) + "</small></span>" +
      '<span class="watch-value"><strong>' + P.fmtNumber(row.stock) + " / " + P.fmtNumber(p.minStock) + "</strong><small>stock / min</small></span>" +
      '<div style="display:flex;gap:4px;flex:none">' +
        (row.stock > 0 ? '<button class="btn btn-ghost btn-sm" type="button" data-action="go" data-href="#/stock-out?part=' + esc(p.id) + '">Use</button>' : '') +
        '<button class="btn btn-secondary btn-sm" type="button" data-action="go" data-href="#/stock-in?part=' + esc(p.id) + '">Receive</button>' +
      '</div>' +
    "</div>";
  }

  V.dashboard = function () {
    App.state.route = P.parseRoute();
    var db = App.getDB();
    var m = P.metrics(db);
    var counts = H.stockCounts();
    var attention = counts.low + counts.out;
    var low = P.lowStockRows(db);
    var recent = db.transactions.slice().sort(function (a, b) {
      if (a.date === b.date) return a.id < b.id ? 1 : -1;
      return a.date < b.date ? 1 : -1;
    }).slice(0, 7);
    var today = new Date();
    var dateLine = today.toLocaleDateString("en-GB", { weekday: "long", day: "2-digit", month: "long", year: "numeric" });
    var attentionRows = low.slice(0, 5);

    return H.pageHead({
      title: "Sparepart overview",
      eyebrow: dateLine,
      icon: "activity",
      sub: "Inventory health, consumption and replacement activity across three HPLC fleets. Every stock movement is recorded.",
      actions: '<a class="btn btn-secondary" href="#/stock-in">' + icon("in") + 'Receive stock</a><a class="btn btn-primary" href="#/stock-out">' + icon("out") + "Record usage</a>"
    }) +
    '<div class="alert-strip' + (attention ? "" : " is-clear") + '">' +
      icon(attention ? "alert" : "check-circle") +
      (attention
        ? "<span><strong>" + counts.low + " low stock</strong> and <strong>" + counts.out + " out of stock</strong> item" + (attention === 1 ? "" : "s") + " need attention across the three HPLC categories.</span>"
        : "<span><strong>All stock levels are normal.</strong> No sparepart is at or below its minimum stock.</span>") +
      (attention ? '<a href="#/inventory?status=attention">Review reorder list</a>' : '<a href="#/reports">Open reports</a>') +
    "</div>" +
    '<div class="kpi-grid">' +
      kpiCard({
        label: "Total sparepart items", chip: "MASTER", accent: "#0f2a43", soft: "#eef2f6", icon: "box",
        value: P.fmtNumber(m.items), unit: "SKUs",
        meta: "Across <strong>3 HPLC categories</strong>"
      }) +
      kpiCard({
        label: "Available stock", chip: "UNITS", accent: "#0f766e", soft: "#ecfdf5", icon: "layers",
        value: P.fmtNumber(m.totalStock), unit: "units",
        meta: "<strong>+" + P.fmtNumber(m.inThisMonth) + "</strong> received this month"
      }) +
      kpiCard({
        label: "Total sparepart usage", chip: "USAGE", accent: "#2563eb", soft: "#eff6ff", icon: "trend",
        value: P.fmtNumber(m.totalUsage), unit: "units",
        meta: "<strong>" + P.fmtNumber(m.usedThisMonth) + "</strong> used this month"
      }) +
      kpiCard({
        label: "Low stock items", chip: "WATCH", accent: "#b45309", soft: "#fffbeb", icon: "alert", alert: true,
        value: P.fmtNumber(m.low), unit: "items",
        meta: "At or below <strong>minimum stock</strong>"
      }) +
      kpiCard({
        label: "Out of stock items", chip: "URGENT", accent: "#b91c1c", soft: "#fef2f2", icon: "alert", alert: true,
        value: P.fmtNumber(m.out), unit: "items",
        meta: m.out ? "<strong>Reorder immediately</strong>" : "None - good coverage"
      }) +
      kpiCard({
        label: "Inventory value", chip: "IDR", accent: "#7c3aed", soft: "#f5f3ff", icon: "coins",
        value: P.fmtCompactCurrency(m.value),
        meta: "At current stock levels &middot; <span title=\"" + esc(P.fmtCurrency(m.value)) + '">full value</span>'
      }) +
    "</div>" +

    '<div class="dash-grid">' +
      '<section class="panel span-8" aria-labelledby="pWatch">' +
        '<div class="panel-head"><div class="panel-head-copy"><h2 class="panel-title" id="pWatch">Needs attention now</h2><p class="panel-sub">Low / out-of-stock parts that may block analysis. Reorder or receive immediately.</p></div>' +
        '<div class="panel-actions"><a class="btn btn-ghost btn-sm" href="#/inventory?status=attention">All items' + icon("chevron-right") + "</a></div></div>" +
        '<div class="panel-body">' +
          (attentionRows.length
            ? '<div class="watch-list">' + attentionRows.map(watchItem).join("") + "</div>"
            : H.emptyBlock("Stock is healthy", "No items are currently at or below minimum stock. You can focus on analysis.", "check-circle")) +
        "</div>" +
      "</section>" +

      '<section class="panel span-4" aria-labelledby="pStock">' +
        '<div class="panel-head"><div class="panel-head-copy"><h2 class="panel-title" id="pStock">Stock status</h2><p class="panel-sub">All sparepart lines</p></div></div>' +
        '<div class="panel-body"><div class="chart-wrap" id="chartStock"></div>' +
          '<div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;gap:8px">' +
            '<span style="font-size:10px;color:var(--muted)">' + attention + " item" + (attention === 1 ? "" : "s") + " need attention</span>" +
            '<a class="btn btn-secondary btn-sm" href="#/inventory?status=attention">Open monitoring</a>' +
          "</div>" +
        "</div>" +
      "</section>" +

      '<section class="panel span-12" aria-labelledby="pRecent">' +
        '<div class="panel-head"><div class="panel-head-copy"><h2 class="panel-title" id="pRecent">Recent stock movement</h2><p class="panel-sub">Latest recorded transactions &middot; confirm your replacement was logged</p></div>' +
        '<div class="panel-actions"><a class="btn btn-ghost btn-sm" href="#/history">View history' + icon("chevron-right") + "</a></div></div>" +
        '<div class="panel-body flush"><div class="table-scroll"><table class="data-table" style="min-width:760px">' +
          "<thead><tr><th>Transaction</th><th>Date</th><th>Type</th><th>Sparepart</th><th>Category</th><th class=\"num\">Qty</th><th class=\"num\">Stock after</th><th>User</th></tr></thead><tbody>" +
          recent.map(function (t) {
            var part = P.partOf(db, t.partId);
            var cat = P.categoryOf(db, t.categoryId);
            return '<tr class="clickable" tabindex="0" data-action="open-txn" data-id="' + esc(t.id) + '">' +
              '<td class="mono"><span class="copy-wrap"><span>' + esc(t.id) + '</span><button class="copy-btn" type="button" data-action="copy" data-copy-text="' + esc(t.id) + '" aria-label="Copy transaction ID" title="Copy transaction ID">' + icon("copy") + '</button></span></td><td>' + esc(P.fmtDate(t.date)) + "</td><td>" + H.txnType(t) + "</td>" +
              "<td>" + H.partCell(part) + "</td><td>" + H.categoryChip(cat) + "</td>" +
              '<td class="num strong">' + (t.type === "IN" ? "+" : "-") + P.fmtNumber(t.qty) + "</td>" +
              '<td class="num">' + P.fmtNumber(t.remainingStock) + "</td><td>" + esc(t.user || "-") + "</td></tr>";
          }).join("") +
        "</tbody></table></div></div>" +
      "</section>" +

      '<section class="panel span-7" aria-labelledby="pMonthly">' +
        '<div class="panel-head"><div class="panel-head-copy"><h2 class="panel-title" id="pMonthly">Monthly sparepart usage</h2><p class="panel-sub">Units consumed per month &middot; all categories</p></div>' +
        '<div class="panel-actions"><div class="segmented" role="group" aria-label="Chart period">' +
          '<button type="button" class="' + (App.state.dashboardMonths === 6 ? "active" : "") + '" data-action="chart-months" data-months="6">6M</button>' +
          '<button type="button" class="' + (App.state.dashboardMonths === 12 ? "active" : "") + '" data-action="chart-months" data-months="12">12M</button>' +
        "</div></div></div>" +
        '<div class="panel-body"><div class="chart-wrap" id="chartMonthly"></div></div>' +
      "</section>" +

      '<section class="panel span-5" aria-labelledby="pCategory">' +
        '<div class="panel-head"><div class="panel-head-copy"><h2 class="panel-title" id="pCategory">Usage by HPLC category</h2><p class="panel-sub">Share of units consumed &middot; last 12 months</p></div>' +
        '<div class="panel-actions"><a class="btn btn-ghost btn-sm" href="#/categories">Details' + icon("chevron-right") + "</a></div></div>" +
        '<div class="panel-body"><div class="chart-wrap" id="chartCategory"></div></div>' +
      "</section>" +

      '<section class="panel span-6" aria-labelledby="pTop">' +
        '<div class="panel-head"><div class="panel-head-copy"><h2 class="panel-title" id="pTop">Top 10 most used spareparts</h2><p class="panel-sub">By total units consumed across all history</p></div></div>' +
        '<div class="panel-body"><div class="chart-wrap" id="chartTop"></div></div>' +
      "</section>" +

      '<section class="panel span-6" aria-labelledby="pTrend">' +
        '<div class="panel-head"><div class="panel-head-copy"><h2 class="panel-title" id="pTrend">Monthly replacement trends</h2><p class="panel-sub">Replacement quantity by HPLC category &middot; last 6 months</p></div></div>' +
        '<div class="panel-body"><div class="chart-wrap" id="chartTrend"></div></div>' +
      "</section>" +
    "</div>" +
    '<p style="margin-top:18px;font-size:9.5px;color:var(--muted-2);display:flex;align-items:center;gap:5px">' + icon("shield") + "Stock is derived automatically from the transaction ledger. Direct stock edits are not permitted.</p>";
  };

  /* ---------------- master data ---------------- */
  function masterTableHTML() {
    var db = App.getDB();
    var rows = App.filtering.masterRows();
    var size = 12;
    var page = Math.min(Math.max(1, App.state.master.page), Math.max(1, Math.ceil(rows.length / size)));
    App.state.master.page = page;
    var slice = rows.slice((page - 1) * size, page * size);

    var body = slice.length ? slice.map(function (r) {
      return '<tr class="clickable" tabindex="0" data-action="open-part" data-id="' + esc(r.part.id) + '">' +
        '<td class="mono">' + esc(r.part.id) + "</td>" +
        "<td>" + H.partCell(r.part) + '<span class="row-meta-inline">' + esc(r.category.shortName) + " &middot; " + esc(r.part.equipment) + " &middot; " + esc(r.part.location) + "</span></td>" +
        "<td>" + H.categoryChip(r.category) + "</td>" +
        '<td><div class="cell-equipment">' + esc(r.part.equipment) + "<small>" + esc(r.part.location) + "</small></div></td>" +
        "<td>" + H.stockCell(r.part, r.stock) + "</td>" +
        '<td class="num">' + P.fmtNumber(r.part.minStock) + " / " + P.fmtNumber(r.part.maxStock) + "</td>" +
        '<td class="num">' + esc(P.fmtCurrency(r.part.unitPrice)) + "</td>" +
        "<td>" + H.statusPill(r.status) + "</td>" +
        '<td><div style="display:flex;gap:4px;justify-content:flex-end">' +
          '<button class="btn btn-ghost btn-sm" type="button" data-action="go" data-href="#/stock-out?part=' + esc(r.part.id) + '" title="Record usage">' + icon("out") + '</button>' +
          '<button class="btn btn-ghost btn-sm" type="button" data-action="go" data-href="#/stock-in?part=' + esc(r.part.id) + '" title="Receive stock">' + icon("in") + '</button>' +
        '</div></td>' +
      "</tr>";
    }).join("") : '<tr><td colspan="9">' + H.emptyBlock("No spareparts match these filters", "Try a different search, or reset the category, status, equipment and cabinet filters.", "search") + "</td></tr>";

    return '<div class="table-scroll"><table class="data-table master-table">' +
      "<thead><tr>" +
        '<th class="sortable" data-action="sort-master" data-sort="id">Item ID' + H.sortIcon("master", "id") + "</th>" +
        '<th class="sortable" data-action="sort-master" data-sort="name">Sparepart' + H.sortIcon("master", "name") + "</th>" +
        '<th class="sortable" data-action="sort-master" data-sort="category">Category' + H.sortIcon("master", "category") + "</th>" +
        "<th>Equipment / location</th>" +
        '<th class="sortable" data-action="sort-master" data-sort="stock"><span class="th-long">Current stock</span><span class="th-short">Stock</span>' + H.sortIcon("master", "stock") + "</th>" +
        '<th class="num">Min / max</th>' +
        '<th class="sortable num" data-action="sort-master" data-sort="price">Unit price' + H.sortIcon("master", "price") + "</th>" +
        "<th>Status</th><th></th>" +
      "</tr></thead><tbody>" + body + "</tbody></table></div>" +
      H.pagination(rows.length, page, size, "master");
  }

  App.partials.masterTable = masterTableHTML;

  V.master = function () {
    var db = App.getDB();
    var s = App.state.master;
    var cats = db.categories.map(function (c) {
      return '<option value="' + c.id + '"' + (s.category === c.id ? " selected" : "") + ">" + esc(c.shortName) + "</option>";
    }).join("");
    var total = App.filtering.masterRows().length;

    var scope = db.spareparts.filter(function (p) { return s.category === "all" || p.categoryId === s.category; });
    function seg(attr, value, label, active, count) {
      return '<button type="button" class="' + (active ? "active" : "") + '" data-action="' + attr +
        '" data-value="' + esc(value) + '" aria-pressed="' + (active ? "true" : "false") + '">' +
        esc(label) + '<span class="count">' + count + "</span></button>";
    }
    var groups = [
      ["all", "All"], ["pump", "Pump"], ["autosampler", "Autosampler"],
      ["detector", "Detector"], ["other", "Other"]
    ];
    // Each chip row counts within the other row's current selection, so the
    // numbers answer "how many pumps are in cabinet B?" directly.
    var eqBase = scope.filter(function (p) { return s.location === "all" || H.cabinetOf(p) === s.location; });
    var locBase = scope.filter(function (p) { return s.equipment === "all" || H.equipmentGroup(p) === s.equipment; });

    var equipmentChips = groups.map(function (g) {
      var count = g[0] === "all" ? eqBase.length : eqBase.filter(function (p) { return H.equipmentGroup(p) === g[0]; }).length;
      return seg("master-equipment", g[0], g[1], s.equipment === g[0], count);
    }).join("");

    var cabinets = [];
    db.spareparts.forEach(function (p) {
      var c = H.cabinetOf(p);
      if (c && cabinets.indexOf(c) < 0) cabinets.push(c);
    });
    cabinets.sort();
    var locationChips = seg("master-cabinet", "all", "All", s.location === "all", locBase.length) +
      cabinets.map(function (c) {
        var count = locBase.filter(function (p) { return H.cabinetOf(p) === c; }).length;
        return seg("master-cabinet", c, c.replace(/^Cabinet\s+/, ""), s.location === c, count);
      }).join("");

    return H.pageHead({
      title: "Sparepart master",
      eyebrow: "Master database",
      icon: "box",
      sub: "Complete catalogue of " + db.spareparts.length + " sparepart lines. Identical part numbers are kept separate per HPLC category and equipment.",
      actions: '<a class="btn btn-secondary" href="#/reports">' + icon("download") + 'Stock report</a>' +
        (App.isAdmin()
          ? '<button class="btn btn-primary" type="button" data-action="add-part">' + icon("plus") + "Add sparepart</button>"
          : '<span class="pill neutral" style="height:32px;padding:0 10px">' + icon("lock") + "Read-only access</span>")
    }) +
    '<div class="panel">' +
      '<div class="toolbar">' +
        '<div class="search-field">' + icon("search") + '<input class="input" type="search" placeholder="Search name, part number, ID, equipment..." value="' + esc(s.q) + '" data-master-search aria-label="Search spareparts"></div>' +
        '<select class="select filter-select" data-master-filter="category" aria-label="Filter by HPLC category"><option value="all">All categories</option>' + cats + "</select>" +
        '<select class="select filter-select" data-master-filter="status" aria-label="Filter by stock status">' +
          '<option value="all"' + (s.status === "all" ? " selected" : "") + ">All statuses</option>" +
          '<option value="normal"' + (s.status === "normal" ? " selected" : "") + ">Normal</option>" +
          '<option value="low"' + (s.status === "low" ? " selected" : "") + ">Low stock</option>" +
          '<option value="out"' + (s.status === "out" ? " selected" : "") + ">Out of stock</option>" +
        "</select>" +
        '<div class="toolbar-end"><span class="pill info" id="masterCount"><i></i>' + total + " item" + (total === 1 ? "" : "s") + "</span>" +
        '<button class="btn btn-ghost btn-sm" type="button" data-action="reset-master">' + icon("refresh") + "Reset</button></div>" +
      "</div>" +
      '<div class="filter-bar">' +
        '<div class="filter-group"><span class="filter-label">Equipment</span><div class="segmented" role="group" aria-label="Filter by equipment">' + equipmentChips + "</div></div>" +
        '<div class="filter-group"><span class="filter-label">Cabinet</span><div class="segmented" role="group" aria-label="Filter by cabinet">' + locationChips + "</div></div>" +
      "</div>" +
      '<div id="masterTable">' + masterTableHTML() + "</div>" +
    "</div>" +
    '<div class="banner-note" style="margin-top:12px">' + icon("info") + "<span><strong>Data integrity:</strong> current stock is the opening balance plus every recorded IN transaction minus every recorded OUT transaction. Stock cannot be edited directly from the master.</span></div>";
  };

  /* ---------------- stock preview ---------------- */
  function impactPreview(part, stock, qty, type) {
    var after = type === "IN" ? stock + qty : Math.max(0, stock - qty);
    var status = P.statusOf(after, part.minStock);
    var tone = status === "normal" ? "ok" : status === "low" ? "warn" : "danger";
    var message;
    if (type === "IN") {
      if (after > part.maxStock) message = "New level is above maximum stock (" + part.maxStock + "). Check storage capacity.";
      else if (status === "low") message = "Still at or below minimum stock after receiving. Consider ordering more.";
      else message = "Stock will be above the minimum threshold and available for use.";
    } else {
      if (after === 0) message = "This transaction empties the stock. Reorder immediately.";
      else if (status === "low") message = "New level reaches the minimum stock (" + part.minStock + "). Reorder recommended.";
      else message = "Stock remains above the minimum threshold.";
    }
    var supplier = P.supplierOf(App.getDB(), part.supplierId);
    var supplierName = supplier ? supplier.name : "-";
    var lineValue = qty * part.unitPrice;

    return '<div class="impact-card">' +
      '<div class="impact-eyebrow">' + icon("trend") + (type === "IN" ? "Receiving impact" : "Usage impact") + "</div>" +
      '<p class="impact-title">' + esc(part.name) + '</p><p class="impact-part">' + esc(part.partNumber) + " &middot; " + esc(part.equipment) + "</p>" +
      '<div class="impact-flow"><div class="impact-box"><span>Current</span><strong>' + P.fmtNumber(stock) + '</strong></div>' + icon("arrow-right", "impact-arrow") +
        '<div class="impact-box"><span>After</span><strong>' + P.fmtNumber(after) + "</strong></div></div>" +
      '<div class="impact-status ' + tone + '">' + icon(status === "normal" ? "check-circle" : "alert") + "<span>" + esc(message) + "</span></div>" +
    "</div>" +
    '<div class="aside-card"><h4>' + icon("list") + "Sparepart detail</h4><div class=\"aside-list\">" +
      "<div><span>Category</span><strong>" + esc((P.categoryOf(App.getDB(), part.categoryId) || {}).shortName || "-") + "</strong></div>" +
      "<div><span>Unit</span><strong>" + esc(part.unit) + "</strong></div>" +
      "<div><span>Minimum stock</span><strong>" + P.fmtNumber(part.minStock) + "</strong></div>" +
      "<div><span>Unit price</span><strong>" + esc(P.fmtCurrency(part.unitPrice)) + "</strong></div>" +
      "<div><span>Line value</span><strong>" + esc(P.fmtCurrency(lineValue)) + "</strong></div>" +
      "<div><span>Supplier</span><strong>" + esc(supplierName) + "</strong></div>" +
      "<div><span>Location</span><strong>" + esc(part.location) + "</strong></div>" +
    "</div></div>";
  }

  App.partials.impactPreview = impactPreview;

  function optionsForParts(categoryId, selectedId) {
    var db = App.getDB();
    var stock = P.stockMap(db);
    var list = db.spareparts.filter(function (p) { return p.categoryId === categoryId; });
    return list.map(function (p) {
      return '<option value="' + esc(p.id) + '"' + (p.id === selectedId ? " selected" : "") + ">" + esc(p.name) + " - " + esc(p.partNumber) + " (" + (stock[p.id] || 0) + " " + esc(p.unit) + ")</option>";
    }).join("");
  }

  function optionsForEquipment(categoryId, selectedId) {
    var db = App.getDB();
    return db.equipment.filter(function (e) { return e.categoryId === categoryId; }).map(function (e) {
      return '<option value="' + esc(e.id) + '"' + (e.id === selectedId ? " selected" : "") + ">" + esc(e.code) + " - " + esc(e.name) + "</option>";
    }).join("");
  }

  App.partials.optionsForParts = optionsForParts;
  App.partials.optionsForEquipment = optionsForEquipment;

  V["stock-in"] = function (route) {
    var db = App.getDB();
    var stock = P.stockMap(db);
    var cats = db.categories;
    var prePart = route.query.part ? P.partOf(db, route.query.part) : null;
    var categoryId = route.query.category || (prePart ? prePart.categoryId : cats[0].id);
    var cat = P.categoryOf(db, categoryId) || cats[0];
    var partList = db.spareparts.filter(function (p) { return p.categoryId === categoryId; });
    var selected = (route.query.part && P.partOf(db, route.query.part)) || partList[0];
    if (selected && selected.categoryId !== categoryId) selected = partList[0];
    var qty = 1;
    var supplierOptions = db.suppliers.map(function (s) {
      return '<option value="' + esc(s.id) + '"' + (selected && s.id === selected.supplierId ? " selected" : "") + ">" + esc(s.name) + "</option>";
    }).join("");
    var catOptions = cats.map(function (c) {
      return '<option value="' + c.id + '"' + (c.id === cat.id ? " selected" : "") + ">" + esc(c.name) + "</option>";
    }).join("");

    return H.pageHead({
      title: "Receive sparepart stock",
      eyebrow: "Stock in",
      icon: "in",
      sub: "Record incoming stock against a purchase order. Submitting this form increases available stock and writes an immutable audit entry.",
      actions: '<a class="btn btn-secondary" href="#/history?type=IN">' + icon("history") + "Inbound history</a>"
    }) +
    '<div class="form-layout">' +
      '<form class="form-card" data-form="stock-in" id="stockInForm" novalidate>' +
        '<div class="form-section"><div class="form-section-head"><span class="form-step">01</span><div><h3>Transaction details</h3><p>Date of receipt and sparepart identification.</p></div></div>' +
          '<div class="form-grid">' +
            '<div class="field"><label for="siDate">Date received <span class="req">*</span></label><input class="input" id="siDate" name="date" type="date" value="' + P.todayISO() + '" max="' + P.todayISO() + '" required><span class="field-error">' + icon("alert") + "<span></span></span></div>" +
            '<div class="field"><label for="siCategory">HPLC category <span class="req">*</span></label><select class="select" id="siCategory" name="categoryId" data-stock-category>' + catOptions + '</select><span class="field-error">' + icon("alert") + "<span></span></span></div>" +
            '<div class="field span-2"><label for="siPart">Sparepart <span class="req">*</span></label><select class="select" id="siPart" name="partId" data-stock-part>' + optionsForParts(cat.id, selected ? selected.id : "") + '</select><span class="field-hint">Options show the current recorded stock for each sparepart.</span><span class="field-error">' + icon("alert") + "<span></span></span></div>" +
            '<div class="field"><label for="siPartNumber">Part number</label><input class="input readonly-field" id="siPartNumber" value="' + esc(selected ? selected.partNumber : "") + '" readonly tabindex="-1"></div>' +
            '<div class="field"><label for="siQty">Quantity received <span class="req">*</span></label><input class="input" id="siQty" name="qty" type="number" min="1" step="1" value="' + qty + '" inputmode="numeric" data-stock-qty required><span class="field-hint">Unit: <span data-stock-unit>' + esc(selected ? selected.unit : "pc") + '</span>. Change quantity if you received more than 1.</span><span class="field-error">' + icon("alert") + '<span></span></span></div>' +
          "</div>" +
        "</div>" +
        '<div class="form-section"><div class="form-section-head"><span class="form-step">02</span><div><h3>Supplier &amp; documents</h3><p>Procurement reference for traceability.</p></div></div>' +
          '<div class="form-grid">' +
            '<div class="field"><label for="siSupplier">Supplier <span class="req">*</span></label><select class="select" id="siSupplier" name="supplierId">' + supplierOptions + '</select><span class="field-error">' + icon("alert") + "<span></span></span></div>" +
            '<div class="field"><label for="siPO">Purchase order number</label><input class="input" id="siPO" name="poNumber" placeholder="PO/2026/12/001" autocomplete="off"><span class="field-error">' + icon("alert") + "<span></span></span></div>" +
            '<div class="field"><label for="siInvoice">Invoice number</label><input class="input" id="siInvoice" name="invoiceNumber" placeholder="INV-SMD-00000" autocomplete="off"></div>' +
            '<div class="field"><label for="siReceived">Received by <span class="req">*</span></label><input class="input" id="siReceived" name="receivedBy" value="' + esc(App.currentUser().name) + '"><span class="field-error">' + icon("alert") + "<span></span></span></div>" +
            '<div class="field span-2"><label for="siRemarks">Remarks <span class="optional">optional</span></label><textarea class="textarea" id="siRemarks" name="remarks" placeholder="Condition on receipt, packaging notes, partial delivery..."></textarea></div>' +
          "</div>" +
        "</div>" +
        '<div class="form-foot"><span class="form-foot-note">' + icon("shield") + "Saving creates a unique transaction ID and cannot reduce stock below zero.</span>" +
          '<div class="form-actions"><button class="btn btn-secondary" type="reset" data-action="reset-stock-in">Reset</button><button class="btn btn-primary" type="submit">' + icon("in") + "Receive stock</button></div>" +
        "</div>" +
      "</form>" +
      '<aside class="form-aside"><div id="stockInPreview">' + impactPreview(selected, stock[selected.id] || 0, qty, "IN") + "</div>" +
        '<div class="aside-card"><h4>' + icon("info") + "Receiving checklist</h4><div class=\"aside-list\">" +
          "<div><span>Verify part number</span><strong>Against the packing list</strong></div>" +
          "<div><span>Check condition</span><strong>Seal &amp; packaging intact</strong></div>" +
          "<div><span>Attach documents</span><strong>PO / invoice / DO</strong></div>" +
        "</div></div>" +
      "</aside>" +
    "</div>";
  };

  V["stock-out"] = function (route) {
    var db = App.getDB();
    var stock = P.stockMap(db);
    var cats = db.categories;
    var prePart = route.query.part ? P.partOf(db, route.query.part) : null;
    var categoryId = route.query.category || (prePart ? prePart.categoryId : cats[0].id);
    var cat = P.categoryOf(db, categoryId) || cats[0];
    var partList = db.spareparts.filter(function (p) { return p.categoryId === categoryId; });
    var selected = (route.query.part && P.partOf(db, route.query.part)) || partList[0];
    if (selected && selected.categoryId !== categoryId) selected = partList[0];
    var eqList = db.equipment.filter(function (e) { return e.categoryId === categoryId; });
    var selectedEq = (route.query.equipment && P.equipmentOf(db, route.query.equipment)) || eqList[0];
    if (selectedEq && selectedEq.categoryId !== categoryId) selectedEq = eqList[0];
    var techs = db.users.filter(function (u) { return u.role === "technician"; });
    var admins = db.users.filter(function (u) { return u.role === "admin"; });
    var catOptions = cats.map(function (c) {
      return '<option value="' + c.id + '"' + (c.id === cat.id ? " selected" : "") + ">" + esc(c.name) + "</option>";
    }).join("");
    var recent = db.transactions.filter(function (t) { return t.type === "OUT"; }).sort(function (a, b) {
      if (a.date === b.date) return a.id < b.id ? 1 : -1;
      return a.date < b.date ? 1 : -1;
    }).slice(0, 6);
    var reasons = ["Preventive maintenance", "Leak detected", "Pressure fluctuation", "Baseline noise", "Sensitivity loss", "Retention time drift", "Injection reproducibility", "Blocked needle", "Carryover", "Lamp intensity decline", "Optical performance", "System suitability failure", "Damaged / expired stock", "Other"];
    var reasonOptions = reasons.map(function (r) { return '<option value="' + esc(r) + '">' + esc(r) + "</option>"; }).join("");

    return H.pageHead({
      title: "Record sparepart usage",
      eyebrow: "Stock out",
      icon: "out",
      sub: "Log a replacement against a specific HPLC unit. Stock is reduced automatically; the transaction is blocked if quantity exceeds availability.",
      actions: '<a class="btn btn-secondary" href="#/history?type=OUT">' + icon("history") + "Usage history</a>"
    }) +
    '<div class="form-layout">' +
      '<form class="form-card" data-form="stock-out" id="stockOutForm" novalidate>' +
        '<div class="form-section"><div class="form-section-head"><span class="form-step">01</span><div><h3>Equipment &amp; sparepart</h3><p>Identify the HPLC system and the part being replaced.</p></div></div>' +
          '<div class="form-grid">' +
            '<div class="field"><label for="soDate">Usage date <span class="req">*</span></label><input class="input" id="soDate" name="date" type="date" value="' + P.todayISO() + '" max="' + P.todayISO() + '" required><span class="field-error">' + icon("alert") + "<span></span></span></div>" +
            '<div class="field"><label for="soCategory">HPLC category <span class="req">*</span></label><select class="select" id="soCategory" name="categoryId" data-stock-category>' + catOptions + "</select></div>" +
            '<div class="field"><label for="soEquipment">Equipment ID <span class="req">*</span></label><select class="select" id="soEquipment" name="equipmentId" data-stock-equipment>' + optionsForEquipment(cat.id, selectedEq ? selectedEq.id : "") + '</select><span class="field-error">' + icon("alert") + "<span></span></span></div>" +
            '<div class="field"><label for="soLocation">Equipment location</label><input class="input readonly-field" id="soLocation" name="equipmentLocation" value="' + esc(selectedEq ? selectedEq.location : "") + '" readonly tabindex="-1"></div>' +
            '<div class="field span-2"><label for="soPart">Sparepart <span class="req">*</span></label><select class="select" id="soPart" name="partId" data-stock-part>' + optionsForParts(cat.id, selected ? selected.id : "") + '</select><span class="field-error">' + icon("alert") + "<span></span></span></div>" +
            '<div class="field"><label for="soPartNumber">Part number</label><input class="input readonly-field" id="soPartNumber" value="' + esc(selected ? selected.partNumber : "") + '" readonly tabindex="-1"></div>' +
            '<div class="field"><label for="soQty">Quantity used <span class="req">*</span></label><input class="input" id="soQty" name="qty" type="number" min="1" step="1" value="1" inputmode="numeric" data-stock-qty required><span class="field-hint">Available: <strong data-stock-available>' + (stock[selected.id] || 0) + '</strong> ' + esc(selected.unit) + '. Change quantity if you used more than 1.</span><span class="field-error">' + icon("alert") + '<span></span></span></div>' +
          "</div>" +
        "</div>" +
        '<div class="form-section"><div class="form-section-head"><span class="form-step">02</span><div><h3>Replacement reason</h3><p>Technical justification and failure description.</p></div></div>' +
          '<div class="form-grid">' +
            '<div class="field"><label for="soReason">Reason for replacement <span class="req">*</span></label><select class="select" id="soReason" name="reason">' + reasonOptions + '</select><span class="field-error">' + icon("alert") + "<span></span></span></div>" +
            '<div class="field"><label for="soTechnician">Technician <span class="req">*</span></label><select class="select" id="soTechnician" name="technician">' + techs.map(function (t) { return '<option value="' + esc(t.name) + '"' + (t.id === App.currentUser().id ? " selected" : "") + ">" + esc(t.name) + " - " + esc(t.title) + "</option>"; }).join("") + '</select><span class="field-error">' + icon("alert") + "<span></span></span></div>" +
            '<div class="field span-2"><label for="soProblem">Equipment problem / failure description <span class="optional">optional, recommended</span></label><textarea class="textarea" id="soProblem" name="problem" placeholder="e.g. Pressure fluctuation at 180 bar, leak observed at pump head; replaced after confirming with test injection."></textarea><span class="field-error">' + icon("alert") + "<span></span></span></div>" +
            '<div class="field"><label for="soApproved">Approved by <span class="req">*</span></label><select class="select" id="soApproved" name="approvedBy">' + admins.map(function (a) { return '<option value="' + esc(a.name) + '">' + esc(a.name) + " - " + esc(a.title) + "</option>"; }).join("") + '</select><span class="field-error">' + icon("alert") + "<span></span></span></div>" +
            '<div class="field"><label for="soRemarks">Remarks <span class="optional">optional</span></label><input class="input" id="soRemarks" name="remarks" placeholder="Post-replacement verification, test injection result..."></div>' +
          "</div>" +
        "</div>" +
        '<div class="form-foot"><span class="form-foot-note">' + icon("shield") + "Quantity is validated against current stock. Negative stock is never allowed.</span>" +
          '<div class="form-actions"><button class="btn btn-secondary" type="reset" data-action="reset-stock-out">Reset</button><button class="btn btn-accent" type="submit">' + icon("out") + "Record usage</button></div>" +
        "</div>" +
      "</form>" +
      '<aside class="form-aside"><div id="stockOutPreview">' + impactPreview(selected, stock[selected.id] || 0, 1, "OUT") + "</div>" +
        '<div class="aside-card"><h4>' + icon("alert") + "Before you submit</h4><div class=\"aside-list\">" +
          "<div><span>Confirm equipment</span><strong>Physical unit ID</strong></div>" +
          "<div><span>Verify part</span><strong>Name &amp; part number</strong></div>" +
          "<div><span>Record symptoms</span><strong>For audit trail</strong></div>" +
        "</div></div>" +
      "</aside>" +
    "</div>" +
    '<section class="panel" style="margin-top:14px"><div class="panel-head"><div class="panel-head-copy"><h2 class="panel-title">Recent outbound usage</h2><p class="panel-sub">Latest replacements across all HPLC categories</p></div>' +
      '<div class="panel-actions"><a class="btn btn-ghost btn-sm" href="#/history?type=OUT">View all' + icon("chevron-right") + "</a></div></div>" +
      '<div class="panel-body flush"><div class="table-scroll"><table class="data-table" style="min-width:760px"><thead><tr><th>Date</th><th>Sparepart</th><th>Category</th><th>Equipment</th><th class="num">Qty</th><th>Technician</th><th>Reason</th></tr></thead><tbody>' +
      recent.map(function (t) {
        var part = P.partOf(db, t.partId);
        var eq = t.equipmentId ? P.equipmentOf(db, t.equipmentId) : null;
        return '<tr class="clickable" tabindex="0" data-action="open-txn" data-id="' + esc(t.id) + '"><td>' + esc(P.fmtDate(t.date)) + "</td><td>" + H.partCell(part) + "</td><td>" + H.categoryChip(P.categoryOf(db, t.categoryId)) + "</td><td>" + esc(eq ? eq.code : "-") + '</td><td class="num strong">' + P.fmtNumber(t.qty) + "</td><td>" + esc(t.technician || t.user) + "</td><td>" + esc(t.reason || "-") + "</td></tr>";
      }).join("") +
      "</tbody></table></div></div></section>";
  };
})(window);
