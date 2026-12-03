/* =========================================================
   HPLC Sparepart Dashboard — data layer & helpers
   ========================================================= */
(function (global) {
  "use strict";

  var STORAGE_KEY = "hplc-sparepart-dashboard-v1";
  var SCHEMA_VERSION = 2;
  var memoryDB = null;
  var saveHandler = null;

  var LEGACY_USERS = {
    "Dr. Hendra Gunawan": "IMB",
    "Sari Wijaya": "DCD",
    "Rina Puspita": "SSC",
    "Dimas Prakoso": "MFM",
    "Ayu Lestari": "ERT"
  };

  function migrate(db) {
    if ((db.meta && db.meta.schemaVersion) >= SCHEMA_VERSION) return db;
    var seed = global.HPLCSeed;
    if (seed && seed.users) db.users = clone(seed.users);
    if (seed && seed.equipment) db.equipment = clone(seed.equipment);
    db.transactions.forEach(function (t) {
      ["user", "technician", "receivedBy", "approvedBy"].forEach(function (key) {
        if (LEGACY_USERS[t[key]]) t[key] = LEGACY_USERS[t[key]];
      });
    });
    if (!db.meta) db.meta = {};
    db.meta.schemaVersion = SCHEMA_VERSION;
    db.meta.version = SCHEMA_VERSION;
    persist(db);
    return db;
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function pad(n, len) {
    var s = String(n);
    while (s.length < (len || 2)) s = "0" + s;
    return s;
  }

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  function nowISO() {
    return new Date().toISOString();
  }

  function load() {
    try {
      var raw = global.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.spareparts && parsed.transactions) return migrate(parsed);
      }
    } catch (err) {
      /* localStorage may be unavailable (e.g. sandboxed file://). */
    }
    if (memoryDB) return memoryDB;
    var seeded = global.HPLCSeed.build(new Date());
    memoryDB = seeded;
    persist(seeded);
    return seeded;
  }

  function persist(db) {
    memoryDB = db;
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch (err) {
      /* Keep working from memory when storage is blocked. */
    }
    if (typeof saveHandler === "function") saveHandler(db);
  }

  function save(db) {
    db.meta.updatedAt = nowISO();
    persist(db);
  }

  function reset() {
    var fresh = global.HPLCSeed.build(new Date());
    persist(fresh);
    return fresh;
  }

  function importDB(raw) {
    var parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!parsed || !Array.isArray(parsed.spareparts) || !Array.isArray(parsed.transactions)) {
      throw new Error("The backup file does not contain spareparts and transactions.");
    }
    if (!parsed.meta) parsed.meta = {};
    parsed.meta.updatedAt = nowISO();
    parsed = migrate(parsed);
    persist(parsed);
    return parsed;
  }

  function downloadJSON(db) {
    var blob = new Blob([JSON.stringify(db, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "hplc-sparepart-backup-" + todayISO() + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  function stockMap(db) {
    var map = {};
    db.spareparts.forEach(function (p) {
      map[p.id] = Number(p.openingStock) || 0;
    });
    db.transactions.forEach(function (t) {
      if (!(t.partId in map)) return;
      map[t.partId] += t.type === "IN" ? Number(t.qty) : -Number(t.qty);
    });
    return map;
  }

  function usageMap(db) {
    var map = {};
    db.transactions.forEach(function (t) {
      if (t.type !== "OUT") return;
      map[t.partId] = (map[t.partId] || 0) + Number(t.qty);
    });
    return map;
  }

  function statusOf(stock, min) {
    if (stock <= 0) return "out";
    if (stock <= min) return "low";
    return "normal";
  }

  function categoryOf(db, id) {
    return db.categories.filter(function (c) { return c.id === id; })[0] || null;
  }

  function partOf(db, id) {
    return db.spareparts.filter(function (p) { return p.id === id; })[0] || null;
  }

  function supplierOf(db, id) {
    return db.suppliers.filter(function (s) { return s.id === id; })[0] || null;
  }

  function equipmentOf(db, id) {
    return db.equipment.filter(function (e) { return e.id === id; })[0] || null;
  }

  function userOf(db, id) {
    return db.users.filter(function (u) { return u.id === id; })[0] || null;
  }

  function statusMeta(status) {
    if (status === "out") return { key: "out", label: "OUT OF STOCK", tone: "danger", icon: "alert" };
    if (status === "low") return { key: "low", label: "LOW STOCK", tone: "warn", icon: "alert" };
    return { key: "normal", label: "NORMAL", tone: "ok", icon: "check" };
  }

  function fmtNumber(value) {
    return new Intl.NumberFormat("en-US").format(Number(value) || 0);
  }

  function fmtCurrency(value) {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0
    }).format(Number(value) || 0).replace(/\u00a0/g, " ");
  }

  function fmtCompactCurrency(value) {
    var n = Number(value) || 0;
    if (n >= 1000000000) return "Rp " + (n / 1000000000).toFixed(2).replace(".", ",") + " B";
    if (n >= 1000000) return "Rp " + (n / 1000000).toFixed(1).replace(".", ",") + " M";
    if (n >= 1000) return "Rp " + Math.round(n / 1000) + " K";
    return "Rp " + n;
  }

  function fmtDate(iso) {
    if (!iso) return "—";
    var parts = String(iso).slice(0, 10).split("-");
    if (parts.length !== 3) return iso;
    var d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  }

  function fmtDateShort(iso) {
    if (!iso) return "—";
    var parts = String(iso).slice(0, 10).split("-");
    if (parts.length !== 3) return iso;
    var d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
  }

  function fmtDateTime(iso) {
    if (!iso) return "—";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  }

  function monthKey(iso) {
    return String(iso).slice(0, 7);
  }

  function monthLabel(key, short) {
    var parts = key.split("-");
    var d = new Date(Number(parts[0]), Number(parts[1]) - 1, 1);
    return d.toLocaleDateString("en-GB", { month: short ? "short" : "long", year: "numeric" });
  }

  function daysAgo(iso) {
    var d = new Date(iso + "T00:00:00");
    var now = new Date(todayISO() + "T00:00:00");
    return Math.max(0, Math.round((now - d) / 86400000));
  }

  function timeAgo(iso) {
    var d = new Date(iso);
    var diff = Math.max(0, Date.now() - d.getTime());
    var mins = Math.floor(diff / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return mins + " min ago";
    var hours = Math.floor(mins / 60);
    if (hours < 24) return hours + " hr ago";
    var days = Math.floor(hours / 24);
    if (days < 30) return days + " day" + (days === 1 ? "" : "s") + " ago";
    return fmtDate(iso.slice(0, 10));
  }

  function getStock(db, part) {
    if (!db._stock) db._stock = stockMap(db);
    return db._stock[part.id] || 0;
  }

  function metrics(db) {
    var stock = stockMap(db);
    var usage = usageMap(db);
    var totalStock = 0;
    var value = 0;
    var low = 0;
    var out = 0;
    var normal = 0;
    var totalUsage = 0;
    var lowValue = 0;

    db.spareparts.forEach(function (p) {
      var s = stock[p.id] || 0;
      var st = statusOf(s, p.minStock);
      totalStock += s;
      value += s * Number(p.unitPrice || 0);
      totalUsage += usage[p.id] || 0;
      if (st === "out") {
        out += 1;
        lowValue += Math.max(0, p.maxStock - s) * Number(p.unitPrice || 0);
      } else if (st === "low") {
        low += 1;
        lowValue += Math.max(0, p.maxStock - s) * Number(p.unitPrice || 0);
      } else {
        normal += 1;
      }
    });

    var month = todayISO().slice(0, 7);
    var usedThisMonth = 0;
    var inThisMonth = 0;
    db.transactions.forEach(function (t) {
      if (monthKey(t.date) !== month) return;
      if (t.type === "OUT") usedThisMonth += Number(t.qty);
      else inThisMonth += Number(t.qty);
    });

    return {
      items: db.spareparts.length,
      totalStock: totalStock,
      totalUsage: totalUsage,
      usedThisMonth: usedThisMonth,
      inThisMonth: inThisMonth,
      low: low,
      out: out,
      normal: normal,
      value: value,
      reorderValue: lowValue,
      transactions: db.transactions.length
    };
  }

  function monthlySeries(db, months) {
    months = months || 6;
    var now = new Date();
    var series = [];
    var keys = [];
    for (var i = months - 1; i >= 0; i -= 1) {
      var d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      var key = d.getFullYear() + "-" + pad(d.getMonth() + 1);
      keys.push(key);
      series.push({
        key: key,
        label: d.toLocaleDateString("en-GB", { month: "short" }),
        fullLabel: monthLabel(key),
        out: 0,
        in: 0,
        count: 0,
        byCategory: {}
      });
    }
    var index = {};
    series.forEach(function (row, i) { index[row.key] = i; });
    db.transactions.forEach(function (t) {
      var i = index[monthKey(t.date)];
      if (i === undefined) return;
      var row = series[i];
      if (t.type === "OUT") {
        row.out += Number(t.qty);
        row.count += 1;
        row.byCategory[t.categoryId] = (row.byCategory[t.categoryId] || 0) + Number(t.qty);
      } else {
        row.in += Number(t.qty);
      }
    });
    return series;
  }

  function categoryUsage(db, months) {
    var cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - (months || 12));
    var cutoffISO = cutoff.toISOString().slice(0, 10);
    var map = {};
    db.categories.forEach(function (c) {
      map[c.id] = { category: c, qty: 0, count: 0, parts: 0, stock: 0, value: 0, low: 0, out: 0 };
    });
    var stock = stockMap(db);
    db.spareparts.forEach(function (p) {
      var row = map[p.categoryId];
      if (!row) return;
      row.parts += 1;
      row.stock += stock[p.id] || 0;
      row.value += (stock[p.id] || 0) * Number(p.unitPrice || 0);
      var st = statusOf(stock[p.id] || 0, p.minStock);
      if (st === "low") row.low += 1;
      if (st === "out") row.out += 1;
    });
    db.transactions.forEach(function (t) {
      if (t.type !== "OUT" || t.date < cutoffISO) return;
      var row = map[t.categoryId];
      if (!row) return;
      row.qty += Number(t.qty);
      row.count += 1;
    });
    return db.categories.map(function (c) { return map[c.id]; });
  }

  function topParts(db, limit, categoryId) {
    var usage = usageMap(db);
    var stock = stockMap(db);
    db.transactions.forEach(function (t) {
      if (t.type !== "OUT") return;
      if (categoryId && t.categoryId !== categoryId) return;
      usage[t.partId] = (usage[t.partId] || 0) + Number(t.qty);
    });
    return db.spareparts
      .filter(function (p) { return !categoryId || p.categoryId === categoryId; })
      .map(function (p) {
        return {
          part: p,
          qty: usage[p.id] || 0,
          stock: stock[p.id] || 0,
          category: categoryOf(db, p.categoryId)
        };
      })
      .filter(function (row) { return row.qty > 0; })
      .sort(function (a, b) { return b.qty - a.qty || a.part.name.localeCompare(b.part.name); })
      .slice(0, limit || 10);
  }

  function lowStockRows(db, includeNormal) {
    var stock = stockMap(db);
    var usage = usageMap(db);
    var rows = [];
    db.spareparts.forEach(function (p) {
      var s = stock[p.id] || 0;
      var st = statusOf(s, p.minStock);
      if (!includeNormal && st === "normal") return;
      var cat = categoryOf(db, p.categoryId);
      rows.push({
        part: p,
        stock: s,
        status: st,
        category: cat,
        reorderQty: st === "normal" ? 0 : Math.max(0, (p.maxStock || 0) - s),
        reorderValue: st === "normal" ? 0 : Math.max(0, (p.maxStock || 0) - s) * Number(p.unitPrice || 0),
        usage: usage[p.id] || 0
      });
    });
    return rows.sort(function (a, b) {
      var order = { out: 0, low: 1, normal: 2 };
      return order[a.status] - order[b.status] || a.part.name.localeCompare(b.part.name);
    });
  }

  function avgMonthlyUsage(db, partId, months) {
    months = months || 6;
    var cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - months);
    var cutoffISO = cutoff.toISOString().slice(0, 10);
    var qty = 0;
    db.transactions.forEach(function (t) {
      if (t.type === "OUT" && t.partId === partId && t.date >= cutoffISO) qty += Number(t.qty);
    });
    return qty / months;
  }

  function nextTransactionId(db, date) {
    var year = String(date || todayISO()).slice(0, 4);
    var highest = 0;
    db.transactions.forEach(function (t) {
      if (!t.id || t.id.indexOf("TRX-" + year + "-") !== 0) return;
      var n = parseInt(t.id.split("-")[2], 10);
      if (n > highest) highest = n;
    });
    return "TRX-" + year + "-" + pad(highest + 1, 4);
  }

  function recordTransaction(db, payload) {
    var part = partOf(db, payload.partId);
    if (!part) throw new Error("Select a valid sparepart.");
    var qty = Math.floor(Number(payload.qty));
    if (!qty || qty < 1) throw new Error("Quantity must be at least 1.");
    if (!payload.date) throw new Error("Date is required.");
    var stock = stockMap(db);
    var current = stock[part.id] || 0;
    if (payload.type === "OUT" && qty > current) {
      throw new Error("Insufficient stock. Only " + current + " " + part.unit + " available.");
    }
    if (payload.type === "IN" && qty > 9999) throw new Error("Quantity looks unrealistic.");

    var now = Date.now();
    var duplicate = db.transactions.slice(-8).some(function (t) {
      if (t.type !== payload.type || t.partId !== payload.partId) return false;
      if (Number(t.qty) !== qty || t.date !== payload.date) return false;
      var then = new Date(t.createdAt || t.date + "T00:00:00").getTime();
      return now - then < 45000 && (t.userId === payload.userId || !t.userId);
    });
    if (duplicate) {
      throw new Error("This looks like a duplicate submission. The previous transaction was already recorded.");
    }

    var txn = {
      id: nextTransactionId(db, payload.date),
      type: payload.type,
      date: payload.date,
      categoryId: part.categoryId,
      partId: part.id,
      qty: qty,
      previousStock: current,
      remainingStock: payload.type === "IN" ? current + qty : current - qty,
      userId: payload.userId,
      user: payload.userName || (userOf(db, payload.userId) || {}).name || "Unknown user",
      remarks: payload.remarks || "",
      createdAt: nowISO()
    };

    if (payload.type === "IN") {
      txn.supplierId = payload.supplierId || part.supplierId;
      txn.poNumber = payload.poNumber || "";
      txn.invoiceNumber = payload.invoiceNumber || "";
      txn.receivedBy = payload.receivedBy || txn.user;
    } else {
      txn.equipmentId = payload.equipmentId || "";
      txn.equipmentLocation = payload.equipmentLocation || "";
      txn.technician = payload.technician || txn.user;
      txn.approvedBy = payload.approvedBy || "";
      txn.reason = payload.reason || "";
      txn.problem = payload.problem || "";
    }

    db.transactions.push(txn);
    save(db);
    return txn;
  }

  function updatePart(db, partId, changes) {
    var part = partOf(db, partId);
    if (!part) throw new Error("Sparepart not found.");
    var editable = ["name", "partNumber", "equipment", "unit", "minStock", "maxStock", "unitPrice", "location", "supplierId", "remarks", "categoryId"];
    editable.forEach(function (key) {
      if (!(key in changes)) return;
      if (key === "minStock" || key === "maxStock" || key === "unitPrice") {
        part[key] = Math.max(0, Number(changes[key]) || 0);
      } else {
        part[key] = String(changes[key] === undefined ? "" : changes[key]).trim();
      }
    });
    if (part.minStock > part.maxStock) throw new Error("Minimum stock cannot be greater than maximum stock.");
    part.updatedAt = nowISO();
    save(db);
    return part;
  }

  function addPart(db, data) {
    if (!data.categoryId || !data.name || !data.partNumber) throw new Error("Category, name and part number are required.");
    var exists = db.spareparts.some(function (p) {
      return p.categoryId === data.categoryId && p.partNumber.toLowerCase() === String(data.partNumber).toLowerCase();
    });
    if (exists) throw new Error("That part number already exists in this HPLC category.");
    var seq = 0;
    db.spareparts.forEach(function (p) {
      var n = parseInt(String(p.id).replace("SP-", ""), 10);
      if (n > seq) seq = n;
    });
    var part = {
      id: "SP-" + pad(seq + 1, 3),
      categoryId: data.categoryId,
      equipment: data.equipment || "Other",
      name: data.name.trim(),
      partNumber: data.partNumber.trim(),
      unit: data.unit || "pc",
      unitPrice: Math.max(0, Number(data.unitPrice) || 0),
      minStock: Math.max(0, Number(data.minStock) || 0),
      maxStock: Math.max(1, Number(data.maxStock) || 1),
      openingStock: 0,
      location: data.location || "",
      remarks: data.remarks || "",
      supplierId: data.supplierId || db.suppliers[0].id,
      createdAt: nowISO()
    };
    if (part.minStock > part.maxStock) throw new Error("Minimum stock cannot be greater than maximum stock.");
    db.spareparts.push(part);

    var opening = Math.floor(Number(data.openingStock) || 0);
    if (opening > 0) {
      var txn = {
        id: nextTransactionId(db, todayISO()),
        type: "IN",
        date: todayISO(),
        categoryId: part.categoryId,
        partId: part.id,
        qty: opening,
        previousStock: 0,
        remainingStock: opening,
        userId: (global.HPLCApp && global.HPLCApp.currentUser().id) || "USR-01",
        user: (global.HPLCApp && global.HPLCApp.currentUser().name) || "Administrator",
        supplierId: part.supplierId,
        poNumber: "OPENING",
        invoiceNumber: "OPENING-BALANCE",
        receivedBy: (global.HPLCApp && global.HPLCApp.currentUser().name) || "Administrator",
        remarks: "Opening balance recorded when the sparepart was added to the master.",
        createdAt: nowISO()
      };
      db.transactions.push(txn);
    }
    save(db);
    return part;
  }

  function parseRoute() {
    var hash = global.location.hash.replace(/^#\/?/, "");
    if (!hash) hash = "simple";
    var qIndex = hash.indexOf("?");
    var query = {};
    if (qIndex > -1) {
      hash.slice(qIndex + 1).split("&").forEach(function (pair) {
        if (!pair) return;
        var bits = pair.split("=");
        query[decodeURIComponent(bits[0])] = decodeURIComponent((bits[1] || "").replace(/\+/g, " "));
      });
      hash = hash.slice(0, qIndex);
    }
    var segments = hash.split("/").filter(Boolean);
    return { page: segments[0] || "dashboard", param: segments[1] || "", query: query, path: hash };
  }

  function toQuery(params) {
    var parts = [];
    Object.keys(params || {}).forEach(function (k) {
      if (params[k] === undefined || params[k] === null || params[k] === "") return;
      parts.push(encodeURIComponent(k) + "=" + encodeURIComponent(params[k]));
    });
    return parts.length ? "?" + parts.join("&") : "";
  }

  function escapeHTML(value) {
    return String(value === undefined || value === null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function cssEscape(value) {
    return String(value).replace(/[^a-zA-Z0-9_-]/g, "");
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2500);
  }

  function debounce(fn, wait) {
    var timer = null;
    return function () {
      var args = arguments;
      var self = this;
      clearTimeout(timer);
      timer = setTimeout(function () { fn.apply(self, args); }, wait);
    };
  }

  function sortBy(list, keyFn, dir) {
    var factor = dir === "desc" ? -1 : 1;
    return list.slice().sort(function (a, b) {
      var av = keyFn(a);
      var bv = keyFn(b);
      if (typeof av === "number" && typeof bv === "number") return (av - bv) * factor;
      return String(av).localeCompare(String(bv), undefined, { numeric: true }) * factor;
    });
  }

  function initials(name) {
    return String(name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map(function (s) {
      return s.replace(/[^A-Za-z]/g, "").charAt(0).toUpperCase();
    }).join("") || "?";
  }

  global.HPLC = {
    STORAGE_KEY: STORAGE_KEY,
    load: load,
    save: save,
    persist: persist,
    reset: reset,
    importDB: importDB,
    downloadJSON: downloadJSON,
    stockMap: stockMap,
    usageMap: usageMap,
    statusOf: statusOf,
    statusMeta: statusMeta,
    categoryOf: categoryOf,
    partOf: partOf,
    supplierOf: supplierOf,
    equipmentOf: equipmentOf,
    userOf: userOf,
    metrics: metrics,
    monthlySeries: monthlySeries,
    categoryUsage: categoryUsage,
    topParts: topParts,
    lowStockRows: lowStockRows,
    avgMonthlyUsage: avgMonthlyUsage,
    nextTransactionId: nextTransactionId,
    recordTransaction: recordTransaction,
    updatePart: updatePart,
    addPart: addPart,
    parseRoute: parseRoute,
    toQuery: toQuery,
    fmtNumber: fmtNumber,
    fmtCurrency: fmtCurrency,
    fmtCompactCurrency: fmtCompactCurrency,
    fmtDate: fmtDate,
    fmtDateShort: fmtDateShort,
    fmtDateTime: fmtDateTime,
    monthKey: monthKey,
    monthLabel: monthLabel,
    daysAgo: daysAgo,
    timeAgo: timeAgo,
    todayISO: todayISO,
    escapeHTML: escapeHTML,
    cssEscape: cssEscape,
    downloadBlob: downloadBlob,
    debounce: debounce,
    sortBy: sortBy,
    clone: clone,
    initials: initials,
    onSave: function (fn) { saveHandler = fn; }
  };
})(typeof window !== "undefined" ? window : globalThis);
