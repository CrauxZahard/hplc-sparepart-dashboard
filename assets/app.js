/* =========================================================
   HPLC Sparepart Inventory & Usage Tracking Dashboard
   Application shell, shared helpers, routing and charts
   ========================================================= */
(function (global) {
  "use strict";

  var P = global.HPLC;
  var Charts = global.HPLCCharts;
  var db = null;
  var user = null;
  var chartRaf = null;

  var state = {
    route: { page: "dashboard", param: "", query: {} },
    dashboardMonths: 6,
    master: { q: "", category: "all", status: "all", equipment: "all", location: "all", sort: "name", dir: "asc", page: 1 },
    history: { q: "", type: "all", category: "all", part: "", from: "", to: "", sort: "date", dir: "desc", page: 1 },
    inventory: { q: "", status: "all", category: "all" },
    reports: { selected: "monthly-usage", from: "", to: "", category: "all", q: "" },
    paletteIndex: 0
  };

  var PAGE_TITLES = {
    simple: "Sparepart",
    dashboard: "Dashboard",
    master: "Sparepart Master",
    "stock-in": "Stock In",
    "stock-out": "Stock Out / Usage",
    inventory: "Inventory Monitoring",
    history: "Transaction History",
    categories: "HPLC Categories",
    reports: "Reports",
    settings: "Settings"
  };

  var NAV = [
    { group: "Workspace", items: [{ page: "simple", label: "Tampilan ringkas", icon: "list" }, { page: "dashboard", label: "Dashboard", icon: "dashboard" }] },
    {
      group: "Operations",
      items: [
        { page: "master", label: "Sparepart Master", icon: "box" },
        { page: "stock-in", label: "Stock In", icon: "in" },
        { page: "stock-out", label: "Stock Out / Usage", icon: "out" },
        { page: "inventory", label: "Inventory Monitoring", icon: "activity", badge: "attention" }
      ]
    },
    {
      group: "Insight",
      items: [
        { page: "history", label: "Transaction History", icon: "history" },
        { page: "categories", label: "HPLC Categories", icon: "layers" },
        { page: "reports", label: "Reports", icon: "file" }
      ]
    },
    { group: "System", items: [{ page: "settings", label: "Settings", icon: "settings" }] }
  ];

  var App = {
    state: state,
    views: {},
    handlers: {},
    PAGE_TITLES: PAGE_TITLES,
    getDB: function () { return db; },
    currentUser: function () { return user; },
    isAdmin: function () { return !!user && user.role === "admin"; }
  };

  /* ---------------- formatting / shared UI ---------------- */
  function esc(value) { return P.escapeHTML(value); }

  function icon(name, cls) {
    return '<svg class="icon ' + (cls || "") + '" aria-hidden="true" focusable="false"><use href="#i-' + name + '"></use></svg>';
  }

  function pageHead(opts) {
    return '<div class="page-head">' +
      '<div class="page-head-copy">' +
        '<div class="eyebrow">' + icon(opts.icon || "dashboard") + esc(opts.eyebrow || "Laboratory operations") + "</div>" +
        "<h1>" + esc(opts.title) + "</h1>" +
        (opts.sub ? '<p class="page-sub">' + opts.sub + "</p>" : "") +
      "</div>" +
      (opts.actions ? '<div class="page-actions">' + opts.actions + "</div>" : "") +
    "</div>";
  }

  function statusPill(status, overrideLabel) {
    var meta = P.statusMeta(status);
    return '<span class="pill ' + meta.tone + '"><i></i>' + esc(overrideLabel || meta.label) + "</span>";
  }

  function categoryChip(cat) {
    if (!cat) return "";
    return '<span class="chip" style="color:' + cat.accent + ";background:" + cat.soft + '"><span class="dot"></span>' + esc(cat.shortName) + "</span>";
  }

  function partCell(part) {
    return '<div class="cell-part"><strong>' + esc(part.name) + '</strong><small class="copy-wrap"><span>' + esc(part.partNumber) + '</span><button class="copy-btn" type="button" data-action="copy" data-copy-text="' + esc(part.partNumber) + '" aria-label="Copy part number" title="Copy part number">' + icon('copy') + '</button></small></div>';
  }

  function stockMeter(part, stock) {
    var pct = part.maxStock ? Math.min(100, Math.max(0, (stock / part.maxStock) * 100)) : 0;
    var status = P.statusOf(stock, part.minStock);
    return '<div class="cell-stock"><strong>' + P.fmtNumber(stock) + '</strong><span class="unit">' + esc(part.unit) + '</span><span class="stock-meter ' + status + '" aria-hidden="true"><span style="width:' + pct.toFixed(1) + '%"></span></span></div>';
  }

  function stockCell(part, stock) {
    var status = P.statusOf(stock, part.minStock);
    return stockMeter(part, stock) + '<span class="sr-only">' + esc(P.statusMeta(status).label) + "</span>";
  }

  function initials(name) { return P.initials(name); }

  function emptyBlock(title, message, iconName) {
    return '<div class="empty-state">' + icon(iconName || "box") + "<strong>" + esc(title) + "</strong><p>" + esc(message) + "</p></div>";
  }

  function sortIcon(list, key) {
    var s = state[list];
    if (!s || s.sort !== key) return "";
    return '<span class="sort-ind">' + (s.dir === "asc" ? "↑" : "↓") + "</span>";
  }

  function pagination(total, page, size, list) {
    var pages = Math.max(1, Math.ceil(total / size));
    page = Math.min(Math.max(1, page), pages);
    var start = total ? (page - 1) * size + 1 : 0;
    var end = Math.min(total, page * size);
    var buttons = [];
    buttons.push('<button type="button" data-action="page" data-list="' + list + '" data-page="' + (page - 1) + '" aria-label="Previous page"' + (page <= 1 ? " disabled" : "") + ">" + icon("chevron-left") + "</button>");
    var from = Math.max(1, page - 2);
    var to = Math.min(pages, from + 4);
    from = Math.max(1, to - 4);
    for (var i = from; i <= to; i += 1) {
      buttons.push('<button type="button" data-action="page" data-list="' + list + '" data-page="' + i + '" aria-label="Page ' + i + '"' + (i === page ? ' class="active" aria-current="page"' : "") + ">" + i + "</button>");
    }
    buttons.push('<button type="button" data-action="page" data-list="' + list + '" data-page="' + (page + 1) + '" aria-label="Next page"' + (page >= pages ? " disabled" : "") + ">" + icon("chevron-right") + "</button>");
    return '<div class="table-foot"><span>Showing <strong>' + P.fmtNumber(start) + "–" + P.fmtNumber(end) + "</strong> of <strong>" + P.fmtNumber(total) + "</strong></span>" +
      '<div class="pager">' + buttons.join("") + "</div></div>";
  }

  function txnType(t) {
    return t.type === "IN"
      ? '<span class="type-chip in">' + icon("in") + "IN</span>"
      : '<span class="type-chip out">' + icon("out") + "OUT</span>";
  }

  function supplierLabel(part) {
    var s = P.supplierOf(db, part.supplierId);
    return s ? s.name : "—";
  }

  function categoryStats() {
    return P.categoryUsage(db, 12);
  }

  function stockCounts() {
    var m = P.metrics(db);
    return { normal: m.normal, low: m.low, out: m.out, total: m.items };
  }

  /* ---------------- filtering ---------------- */
  /* Spareparts are tagged with a module ("Pump LC-20AD", "Detector", ...).
     Collapse that into the few groups a technician actually filters by. */
  function equipmentGroup(part) {
    var e = String(part.equipment || "").toLowerCase();
    if (e.indexOf("pump") > -1) return "pump";
    if (e.indexOf("autosampler") > -1) return "autosampler";
    if (e.indexOf("detector") > -1) return "detector";
    return "other";
  }

  function cabinetOf(part) {
    var m = /^Cabinet\s+([A-Za-z])\b/.exec(String(part.location || ""));
    return m ? "Cabinet " + m[1].toUpperCase() : "";
  }

  function masterRows() {
    var s = state.master;
    var stock = P.stockMap(db);
    var rows = db.spareparts.map(function (part) {
      var qty = stock[part.id] || 0;
      return {
        part: part,
        stock: qty,
        status: P.statusOf(qty, part.minStock),
        category: P.categoryOf(db, part.categoryId)
      };
    });
    var q = s.q.trim().toLowerCase();
    if (q) {
      rows = rows.filter(function (r) {
        return (r.part.name + " " + r.part.partNumber + " " + r.part.id + " " + r.part.equipment + " " + r.part.location).toLowerCase().indexOf(q) > -1;
      });
    }
    if (s.category !== "all") rows = rows.filter(function (r) { return r.part.categoryId === s.category; });
    if (s.status === "attention") rows = rows.filter(function (r) { return r.status !== "normal"; });
    else if (s.status !== "all") rows = rows.filter(function (r) { return r.status === s.status; });
    if (s.equipment && s.equipment !== "all") {
      rows = rows.filter(function (r) { return equipmentGroup(r.part) === s.equipment; });
    }
    if (s.location && s.location !== "all") {
      rows = rows.filter(function (r) { return cabinetOf(r.part) === s.location; });
    }
    var key = s.sort;
    var dir = s.dir;
    rows.sort(function (a, b) {
      var av, bv;
      if (key === "stock") { av = a.stock; bv = b.stock; }
      else if (key === "price") { av = a.part.unitPrice; bv = b.part.unitPrice; }
      else if (key === "id") { av = a.part.id; bv = b.part.id; }
      else if (key === "category") { av = a.category.shortName; bv = b.category.shortName; }
      else { av = a.part.name; bv = b.part.name; }
      var result = typeof av === "number" ? av - bv : String(av).localeCompare(String(bv), undefined, { numeric: true });
      return dir === "desc" ? -result : result;
    });
    return rows;
  }

  function historyRows() {
    var s = state.history;
    var q = s.q.trim().toLowerCase();
    var rows = db.transactions.filter(function (t) {
      if (s.type !== "all" && t.type !== s.type) return false;
      if (s.category !== "all" && t.categoryId !== s.category) return false;
      if (s.part && t.partId !== s.part) return false;
      if (s.from && t.date < s.from) return false;
      if (s.to && t.date > s.to) return false;
      if (!q) return true;
      var part = P.partOf(db, t.partId);
      var hay = [t.id, t.user, t.remarks, t.reason, t.problem, part ? part.name : "", part ? part.partNumber : ""].join(" ").toLowerCase();
      return hay.indexOf(q) > -1;
    });
    var dir = s.dir;
    rows.sort(function (a, b) {
      var av, bv;
      if (s.sort === "qty") { av = Number(a.qty); bv = Number(b.qty); }
      else if (s.sort === "part") {
        av = (P.partOf(db, a.partId) || {}).name || "";
        bv = (P.partOf(db, b.partId) || {}).name || "";
      } else { av = a.date + a.id; bv = b.date + b.id; }
      var result = typeof av === "number" ? av - bv : String(av).localeCompare(String(bv), undefined, { numeric: true });
      return dir === "desc" ? -result : result;
    });
    return rows;
  }

  function inventoryRows() {
    var s = state.inventory;
    var stock = P.stockMap(db);
    var rows = db.spareparts.map(function (part) {
      var qty = stock[part.id] || 0;
      var status = P.statusOf(qty, part.minStock);
      var avg = P.avgMonthlyUsage(db, part.id, 6);
      return {
        part: part,
        stock: qty,
        status: status,
        category: P.categoryOf(db, part.categoryId),
        avg: avg,
        cover: avg > 0 ? qty / avg : null,
        reorder: status === "normal" ? 0 : Math.max(0, part.maxStock - qty),
        value: qty * part.unitPrice
      };
    });
    var q = s.q.trim().toLowerCase();
    if (q) rows = rows.filter(function (r) { return (r.part.name + " " + r.part.partNumber + " " + r.part.equipment).toLowerCase().indexOf(q) > -1; });
    if (s.category !== "all") rows = rows.filter(function (r) { return r.part.categoryId === s.category; });
    if (s.status === "attention") rows = rows.filter(function (r) { return r.status !== "normal"; });
    else if (s.status !== "all") rows = rows.filter(function (r) { return r.status === s.status; });
    var order = { out: 0, low: 1, normal: 2 };
    rows.sort(function (a, b) { return order[a.status] - order[b.status] || a.part.name.localeCompare(b.part.name); });
    return rows;
  }

  /* ---------------- chrome ---------------- */
  function renderSidebar() {
    var m = P.metrics(db);
    var counts = stockCounts();
    var total = Math.max(1, counts.total);
    var attention = counts.low + counts.out;

    var navHTML = NAV.map(function (group) {
      return '<div class="nav-group"><p class="nav-label">' + esc(group.group) + "</p>" + group.items.map(function (item) {
        var active = state.route.page === item.page || (item.page === "categories" && state.route.page === "category");
        var badge = "";
        if (item.badge === "attention" && attention) badge = '<span class="nav-badge' + (counts.out ? " danger" : "") + '">' + attention + "</span>";
        return '<a class="nav-link' + (active ? " active" : "") + '" href="#/' + item.page + '" data-nav="' + item.page + '">' +
          icon(item.icon) + "<span>" + esc(item.label) + "</span>" + badge + "</a>";
      }).join("") + "</div>";
    }).join("");

    document.getElementById("sidebarMount").innerHTML =
      '<aside class="sidebar" id="sidebar" aria-label="Main navigation"><div class="sidebar-inner">' +
        '<a class="brand" href="#/dashboard" aria-label="HPLC Sparepart Dashboard">' +
          '<span class="brand-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M2.5 16.5h4l2.2-7.5 3 11 3.2-14 3.1 10.5 1.8-4.8h2.7" stroke="white" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' +
          '<span class="brand-text"><strong>HPLC Sparepart</strong><small>Inventory &amp; Usage</small></span>' +
        "</a>" +
        '<div class="lab-switcher"><span class="lab-switcher-mark">' + icon("flask") + '</span><div class="lab-switcher-text"><strong>' + esc(db.meta.labName) + '</strong><small><span class="live-dot"></span>Live inventory · 3 HPLC types</small></div></div>' +
        '<nav class="sidebar-nav">' + navHTML + "</nav>" +
        '<div class="sidebar-spacer"></div>' +
        '<div class="sidebar-health"><div class="health-head"><span>Stock health</span><span>' + counts.normal + "/" + counts.total + " normal</span></div>" +
          '<div class="health-track" aria-hidden="true">' +
            '<i class="ok" style="width:' + ((counts.normal / total) * 100).toFixed(1) + '%"></i>' +
            '<i class="low" style="width:' + ((counts.low / total) * 100).toFixed(1) + '%"></i>' +
            '<i class="out" style="width:' + ((counts.out / total) * 100).toFixed(1) + '%"></i>' +
          "</div>" +
          '<div class="health-legend"><span><i style="background:#2dd4bf"></i>' + counts.normal + ' normal</span><span><i style="background:#fbbf24"></i>' + counts.low + ' low</span><span><i style="background:#f87171"></i>' + counts.out + " out</span></div>" +
        "</div>" +
        '<button class="sidebar-user" type="button" data-action="open-settings" aria-label="Open settings for ' + esc(user.name) + '">' +
          '<span class="avatar accent">' + esc(initials(user.name)) + "</span>" +
          '<span class="sidebar-user-text"><strong>' + esc(user.name) + "</strong><small>" + esc(user.role === "admin" ? "Administrator" : "Technician") + " · " + esc(user.title) + "</small></span>" +
          icon("chevron-right") +
        "</button>" +
      "</div></aside>";
  }

  function renderTopbar() {
    var counts = stockCounts();
    var attention = counts.low + counts.out;
    var title = state.route.page === "category" ? "Category detail" : (PAGE_TITLES[state.route.page] || "Dashboard");
    document.getElementById("topbarMount").innerHTML =
      '<button class="topbar-icon-btn menu-btn" type="button" data-action="toggle-sidebar" aria-label="Open navigation">' + icon("menu") + "</button>" +
      '<div class="crumbs">' + icon("dashboard") + "<span>Workspace</span>" + icon("chevron-right") + "<strong>" + esc(title) + "</strong></div>" +
      '<div class="topbar-spacer"></div>' +
      '<button class="global-search-btn" type="button" data-action="open-search" aria-label="Search spareparts and pages">' + icon("search") + "<span>Search spareparts…</span><kbd>Ctrl K</kbd></button>" +
      '<button class="topbar-icon-btn" type="button" data-action="go" data-href="#/inventory?status=attention" aria-label="' + attention + ' stock alerts">' + icon("bell") + (attention ? '<span class="dot-badge">' + attention + "</span>" : "") + "</button>" +
      '<a class="btn btn-primary btn-sm topbar-cta" href="#/stock-out">' + icon("plus") + "Record usage</a>" +
      '<button class="topbar-user" type="button" data-action="open-settings" aria-label="Account and settings">' +
        '<span class="avatar">' + esc(initials(user.name)) + "</span>" +
        '<span class="topbar-user-text"><strong>' + esc(user.name) + "</strong><small>" + esc(user.role === "admin" ? "Administrator" : "Technician") + "</small></span>" +
      "</button>";
  }

  function renderChrome() {
    renderSidebar();
    renderTopbar();
  }

  /* ---------------- modal / toast ---------------- */
  function openModal(opts) {
    var root = document.getElementById("modalRoot");
    var size = opts.size === "wide" ? " wide" : opts.size === "narrow" ? " narrow" : "";
    root.innerHTML =
      '<div class="modal-backdrop" data-action="close-modal"></div>' +
      '<div class="modal-dialog' + size + '" role="dialog" aria-modal="true" aria-labelledby="modalTitle">' +
        '<div class="modal-header"><div><h2 id="modalTitle">' + esc(opts.title || "") + "</h2>" + (opts.subtitle ? "<p>" + esc(opts.subtitle) + "</p>" : "") + "</div>" +
          '<button class="modal-close" type="button" data-action="close-modal" aria-label="Close dialog">' + icon("close") + "</button></div>" +
        '<div class="modal-body' + (opts.flush ? " flush" : "") + '">' + (opts.body || "") + "</div>" +
        (opts.footer ? '<div class="modal-footer">' + opts.footer + "</div>" : "") +
      "</div>";
    root.classList.add("open");
    root.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
    if (typeof opts.onMount === "function") opts.onMount(root);
    setTimeout(function () {
      var focusable = root.querySelector("input:not([type=hidden]), select, textarea, button:not([disabled])");
      if (focusable) focusable.focus();
      else root.querySelector(".modal-close").focus();
    }, 40);
  }

  function closeModal() {
    var root = document.getElementById("modalRoot");
    root.classList.remove("open");
    root.setAttribute("aria-hidden", "true");
    root.innerHTML = "";
    document.body.classList.remove("modal-open");
  }

  function toast(message, opts) {
    opts = opts || {};
    var root = document.getElementById("toastRoot");
    var el = document.createElement("div");
    el.className = "toast" + (opts.tone === "error" ? " error" : opts.tone === "warn" ? " warn" : "");
    el.innerHTML = icon(opts.tone === "error" ? "alert" : opts.tone === "warn" ? "alert" : "check-circle") +
      "<div>" + (opts.title ? "<strong>" + esc(opts.title) + "</strong>" : "") + "<small>" + esc(message) + "</small></div>";
    root.appendChild(el);
    setTimeout(function () {
      el.style.opacity = "0";
      el.style.transform = "translateY(8px)";
      setTimeout(function () { el.remove(); }, 220);
    }, opts.duration || 4600);
  }

  function confirmAction(opts) {
    openModal({
      title: opts.title || "Confirm action",
      subtitle: opts.subtitle || "",
      size: "narrow",
      body: '<p style="font-size:12px;line-height:1.6;color:#475569">' + esc(opts.message || "") + "</p>",
      footer: '<button class="btn btn-secondary" type="button" data-action="close-modal">Cancel</button><button class="btn ' + (opts.danger ? "btn-danger" : "btn-primary") + '" type="button" id="confirmAction">' + esc(opts.confirmLabel || "Confirm") + "</button>",
      onMount: function (root) {
        root.querySelector("#confirmAction").addEventListener("click", function () { opts.onConfirm(); });
      }
    });
  }

  /* ---------------- palette ---------------- */
  function closePalette() {
    var root = document.getElementById("paletteRoot");
    root.classList.remove("open");
    root.setAttribute("aria-hidden", "true");
    root.innerHTML = "";
    state.paletteIndex = 0;
  }

  /* ---------------- charts ---------------- */
  function initCharts(route) {
    if (chartRaf) cancelAnimationFrame(chartRaf);
    chartRaf = requestAnimationFrame(function () {
      var page = route.page;
      if (page === "dashboard") {
        var series = P.monthlySeries(db, state.dashboardMonths);
        var monthlyEl = document.getElementById("chartMonthly");
        if (monthlyEl) Charts.monthlyUsage(monthlyEl, series);
        var catEl = document.getElementById("chartCategory");
        if (catEl) Charts.categoryDonut(catEl, P.categoryUsage(db, 12));
        var topEl = document.getElementById("chartTop");
        if (topEl) Charts.topParts(topEl, P.topParts(db, 10));
        var trendEl = document.getElementById("chartTrend");
        if (trendEl) Charts.trend(trendEl, P.monthlySeries(db, 6));
        var stockEl = document.getElementById("chartStock");
        if (stockEl) Charts.stockDonut(stockEl, { normal: P.metrics(db).normal, low: P.metrics(db).low, out: P.metrics(db).out });
      }
      if (page === "categories" && !route.param) {
        var catEl2 = document.getElementById("chartCategory");
        if (catEl2) Charts.categoryDonut(catEl2, P.categoryUsage(db, 12));
        var trendEl2 = document.getElementById("chartTrend");
        if (trendEl2) Charts.trend(trendEl2, P.monthlySeries(db, 6));
      }
      if (page === "categories" && route.param) {
        var cat = P.categoryOf(db, route.param);
        if (cat) {
          var base = P.monthlySeries(db, 6).map(function (row) {
            var copy = P.clone(row);
            copy.out = row.byCategory[cat.id] || 0;
            return copy;
          });
          var el = document.getElementById("chartCategoryUsage");
          if (el) Charts.monthlyUsage(el, base);
          var top = document.getElementById("chartCategoryTop");
          if (top) Charts.topParts(top, P.topParts(db, 6, cat.id));
        }
      }
    });
  }

  /* ---------------- router ---------------- */
  function render() {
    var route = P.parseRoute();
    if (route.page === "category" && route.param) route.page = "categories";
    state.route = route;
    document.body.classList.toggle("simple-mode", route.page === "simple");
    closeModal();
    var view = document.getElementById("view");
    var builder = App.views[route.page] || App.views.notfound;
    try {
      view.classList.remove("content-loading");
      view.innerHTML = builder(route);
      // retrigger fade-in for perceived smoothness
      void view.offsetWidth;
      view.classList.add("content-loading");
    } catch (err) {
      view.innerHTML = pageHead({ title: "Something went wrong", eyebrow: "System", icon: "alert" }) +
        '<div class="card" style="padding:24px"><p style="font-size:12px;color:#64748b">' + esc(String(err && err.message ? err.message : err)) + "</p></div>";
      console.error(err);
    }
    renderChrome();
    document.title = (PAGE_TITLES[route.page] || "HPLC Sparepart") + " · HPLC Sparepart Dashboard";
    initCharts(route);
    window.scrollTo({ top: 0, behavior: "auto" });
    if (route.page === "master" && route.query.part && App.openPart) {
      var partId = route.query.part;
      var clean = route.path;
      history.replaceState(null, "", "#/" + clean);
      setTimeout(function () { App.openPart(partId); }, 60);
    }
    if (typeof App.afterRender === "function") App.afterRender(route);
  }

  function navigate(href) {
    if (!href) return;
    if (href.charAt(0) === "#") {
      if (global.location.hash === href) render();
      else global.location.hash = href;
    } else if (href.indexOf("http") === 0) {
      global.open(href, "_blank", "noopener");
    }
  }

  /* ---------------- global events ---------------- */
  function bindEvents() {
    global.addEventListener("hashchange", function () {
      document.body.classList.remove("sidebar-open");
      render();
    });

    document.addEventListener("click", function (e) {
      var interactive = e.target.closest("a[href], button, input, select, textarea, label");
      var el = e.target.closest("[data-action]");
      if (!el) return;
      // Let native interactive controls inside a row-level action handle themselves.
      if (interactive && interactive !== el && !interactive.hasAttribute("data-action")) return;
      var action = el.getAttribute("data-action");
      if (action === "toggle-sidebar") {
        document.body.classList.toggle("sidebar-open");
        return;
      }
      if (action === "close-sidebar") {
        document.body.classList.remove("sidebar-open");
        return;
      }
      if (action === "close-modal") {
        closeModal();
        return;
      }
      if (action === "close-palette") {
        closePalette();
        return;
      }
      if (action === "open-search") {
        e.preventDefault();
        if (App.openPalette) App.openPalette();
        return;
      }
      if (action === "go") {
        e.preventDefault();
        navigate(el.getAttribute("data-href"));
        return;
      }
      if (action === "open-settings") {
        e.preventDefault();
        navigate("#/settings");
        return;
      }
      var handler = App.handlers[action];
      if (handler) {
        e.preventDefault();
        handler(el, e);
        return;
      }
      if (el.tagName === "A") {
        var href = el.getAttribute("href");
        if (href && href.charAt(0) === "#") document.body.classList.remove("sidebar-open");
      }
    });

    document.addEventListener("submit", function (e) {
      var form = e.target.closest("form[data-form]");
      if (!form) return;
      e.preventDefault();
      if (typeof App.onSubmit === "function") App.onSubmit(form);
    });

    document.addEventListener("input", function (e) {
      if (typeof App.onInput === "function") App.onInput(e);
    });

    document.addEventListener("change", function (e) {
      if (typeof App.onChange === "function") App.onChange(e);
    });

    document.addEventListener("keydown", function (e) {
      var isMac = navigator.platform && /Mac/i.test(navigator.platform);
      if ((isMac ? e.metaKey : e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (App.openPalette) App.openPalette();
        return;
      }
      if (e.key === "Escape") {
        if (document.getElementById("paletteRoot").classList.contains("open")) { closePalette(); return; }
        if (document.getElementById("modalRoot").classList.contains("open")) { closeModal(); return; }
        document.body.classList.remove("sidebar-open");
      }
    });

    /* chart tooltip */
    var tip = document.getElementById("chartTooltip");
    function showTip(target, x, y) {
      var raw = target.getAttribute("data-tip");
      if (!raw) return;
      var parts = raw.split("|");
      tip.innerHTML = "<strong>" + esc(parts[0]) + "</strong>" + (parts[1] ? "<span>" + esc(parts[1]) + "</span>" : "");
      tip.style.left = x + "px";
      tip.style.top = (y - 8) + "px";
      tip.classList.add("visible");
    }
    document.addEventListener("mouseover", function (e) {
      var target = e.target.closest("[data-tip]");
      if (!target) return;
      var rect = target.getBoundingClientRect();
      showTip(target, rect.left + rect.width / 2, rect.top);
    });
    document.addEventListener("mouseout", function (e) {
      if (e.target.closest("[data-tip]")) tip.classList.remove("visible");
    });
    document.addEventListener("focusin", function (e) {
      var target = e.target.closest("[data-tip]");
      if (!target) return;
      var rect = target.getBoundingClientRect();
      showTip(target, rect.left + rect.width / 2, rect.top);
    });
    document.addEventListener("focusout", function (e) {
      if (e.target.closest("[data-tip]")) tip.classList.remove("visible");
    });
    window.addEventListener("scroll", function () { tip.classList.remove("visible"); }, { passive: true });

    window.addEventListener("resize", function () { renderChrome(); });
  }

  /* ---------------- boot ---------------- */
  App.init = function () {
    try {
      db = P.load();
      var savedUser = null;
      try { savedUser = localStorage.getItem("hplc-sparepart-user"); } catch (err) { savedUser = null; }
      user = db.users.filter(function (u) { return u.id === savedUser; })[0] || db.users.filter(function (u) { return u.role === "admin"; })[0] || db.users[0];
      var now = new Date();
      var from = new Date(now.getFullYear(), now.getMonth() - 5, 1);
      state.reports.from = from.toISOString().slice(0, 10);
      state.reports.to = P.todayISO();
      bindEvents();
      render();
      P.onSave(function (saved) {
        if (saved) db = saved;
        renderChrome();
      });
      if (!global.location.hash) global.location.hash = "#/simple";
    } catch (err) {
      console.error(err);
      document.getElementById("view").innerHTML = '<div class="card" style="padding:28px;max-width:680px;margin:40px auto"><h1 style="font-size:20px">Unable to start the dashboard</h1><p style="margin-top:8px;font-size:12px;color:#64748b">' + esc(String(err.message || err)) + "</p></div>";
    }
  };

  App.setUser = function (id) {
    var next = db.users.filter(function (u) { return u.id === id; })[0];
    if (!next) return false;
    user = next;
    try { localStorage.setItem("hplc-sparepart-user", id); } catch (err) { /* ignore */ }
    renderChrome();
    render();
    return true;
  };

  App.navigate = navigate;
  App.render = render;
  App.openModal = openModal;
  App.closeModal = closeModal;
  App.toast = toast;
  App.confirm = confirmAction;
  App.closePalette = closePalette;
  App.refreshChrome = renderChrome;
  App.filtering = {
    masterRows: masterRows,
    historyRows: historyRows,
    inventoryRows: inventoryRows,
    stockCounts: stockCounts
  };
  App.helpers = {
    esc: esc,
    icon: icon,
    pageHead: pageHead,
    statusPill: statusPill,
    categoryChip: categoryChip,
    partCell: partCell,
    stockCell: stockCell,
    stockMeter: stockMeter,
    sortIcon: sortIcon,
    pagination: pagination,
    emptyBlock: emptyBlock,
    txnType: txnType,
    supplierLabel: supplierLabel,
    categoryStats: categoryStats,
    stockCounts: stockCounts,
    equipmentGroup: equipmentGroup,
    cabinetOf: cabinetOf,
    initials: initials,
    copyBtn: function (text, label) {
      if (!text) return '';
      return '<button class="copy-btn" type="button" data-action="copy" data-copy-text="' + esc(text) + '" aria-label="' + esc(label || 'Copy to clipboard') + '" title="Copy">' + icon('copy') + '</button>';
    }
  };

  global.HPLCApp = App;
})(window);
