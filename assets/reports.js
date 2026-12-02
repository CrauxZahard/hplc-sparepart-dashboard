/* =========================================================
   HPLC Sparepart Dashboard - report builders and preview
   ========================================================= */
(function (global) {
  "use strict";

  var P = global.HPLC;

  function pad2(n) { return String(n).padStart(2, "0"); }

  function monthRange(from, to) {
    if (!from || !to) return null;
    var start = new Date(from + "T00:00:00");
    var end = new Date(to + "T00:00:00");
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || start > end) return null;
    return { start: start, end: end };
  }

  function monthsBetween(from, to, fallback) {
    var range = monthRange(from, to);
    var list = [];
    if (!range) {
      var now = new Date();
      for (var i = fallback - 1; i >= 0; i -= 1) {
        var d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        list.push({ key: d.getFullYear() + "-" + pad2(d.getMonth() + 1), label: P.monthLabel(d.getFullYear() + "-" + pad2(d.getMonth() + 1)) });
      }
      return list;
    }
    var cursor = new Date(range.start.getFullYear(), range.start.getMonth(), 1);
    var last = new Date(range.end.getFullYear(), range.end.getMonth(), 1);
    while (cursor <= last && list.length < 36) {
      var key = cursor.getFullYear() + "-" + pad2(cursor.getMonth() + 1);
      list.push({ key: key, label: P.monthLabel(key) });
      cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
    }
    return list;
  }

  function matchPart(part, q) {
    if (!q) return true;
    var hay = [part.name, part.partNumber, part.id, part.equipment].join(" ").toLowerCase();
    return hay.indexOf(q.toLowerCase()) > -1;
  }

  function selectedCategory(db, id) {
    return id && id !== "all" ? P.categoryOf(db, id) : null;
  }

  function baseMeta(db, filters, note) {
    var cat = selectedCategory(db, filters.category);
    var meta = [];
    meta.push("Period: " + P.fmtDate(filters.from || "") + " to " + P.fmtDate(filters.to || ""));
    meta.push("Category: " + (cat ? cat.shortName : "All HPLC categories"));
    if (filters.q) meta.push("Sparepart filter: " + filters.q);
    meta.push("Laboratory: " + db.meta.labName);
    return meta;
  }

  function transactionRows(db, filters, type) {
    var q = (filters.q || "").trim();
    return db.transactions.filter(function (t) {
      if (t.type !== type) return false;
      if (filters.category && filters.category !== "all" && t.categoryId !== filters.category) return false;
      if (filters.from && t.date < filters.from) return false;
      if (filters.to && t.date > filters.to) return false;
      if (q) {
        var part = P.partOf(db, t.partId);
        if (!part || !matchPart(part, q)) return false;
      }
      return true;
    }).sort(function (a, b) {
      if (a.date === b.date) return a.id < b.id ? -1 : 1;
      return a.date < b.date ? -1 : 1;
    });
  }

  function stockRows(db, filters) {
    var stock = P.stockMap(db);
    var q = (filters.q || "").trim();
    return db.spareparts.filter(function (p) {
      if (filters.category && filters.category !== "all" && p.categoryId !== filters.category) return false;
      return matchPart(p, q);
    }).map(function (p) {
      var qty = stock[p.id] || 0;
      return {
        part: p,
        stock: qty,
        status: P.statusOf(qty, p.minStock),
        category: P.categoryOf(db, p.categoryId),
        value: qty * p.unitPrice
      };
    }).sort(function (a, b) {
      var order = { out: 0, low: 1, normal: 2 };
      return order[a.status] - order[b.status] || a.part.name.localeCompare(b.part.name);
    });
  }

  function buildMonthlyUsage(db, filters) {
    var months = monthsBetween(filters.from, filters.to, 6);
    var q = (filters.q || "").trim();
    var out = db.transactions.filter(function (t) {
      if (t.type !== "OUT") return false;
      if (filters.category && filters.category !== "all" && t.categoryId !== filters.category) return false;
      if (filters.from && t.date < filters.from) return false;
      if (filters.to && t.date > filters.to) return false;
      if (q) {
        var part = P.partOf(db, t.partId);
        if (!part || !matchPart(part, q)) return false;
      }
      return true;
    });
    var rows = months.map(function (m) {
      var subset = out.filter(function (t) { return t.date.slice(0, 7) === m.key; });
      var units = subset.reduce(function (sum, t) { return sum + Number(t.qty || 0); }, 0);
      var parts = {};
      subset.forEach(function (t) { parts[t.partId] = true; });
      return [m.label, units, subset.length, subset.length ? (units / subset.length) : 0, Object.keys(parts).length];
    });
    return {
      id: "monthly-usage",
      title: "Monthly sparepart usage",
      subtitle: "Units consumed per month with outbound transaction counts",
      meta: baseMeta(db, filters),
      columns: [
        { label: "Month", weight: 22, width: 20 },
        { label: "Units used", type: "number", weight: 14, width: 14 },
        { label: "OUT transactions", type: "number", weight: 18, width: 18 },
        { label: "Avg units / transaction", type: "number", weight: 22, width: 22 },
        { label: "Distinct parts", type: "number", weight: 16, width: 16 }
      ],
      rows: rows,
      totalUnits: out.reduce(function (sum, t) { return sum + Number(t.qty || 0); }, 0)
    };
  }

  function buildStock(db, filters) {
    var list = stockRows(db, filters);
    return {
      id: "stock",
      title: "Sparepart stock report",
      subtitle: "Current stock levels, thresholds, status and inventory valuation",
      meta: baseMeta(db, filters),
      columns: [
        { label: "Item ID", weight: 10, width: 11 },
        { label: "HPLC category", weight: 14, width: 15 },
        { label: "Equipment", weight: 18, width: 22 },
        { label: "Sparepart", weight: 26, width: 30 },
        { label: "Part number", weight: 17, width: 19 },
        { label: "Stock", type: "number", weight: 9, width: 9 },
        { label: "UoM", weight: 7, width: 8 },
        { label: "Min", type: "number", weight: 8, width: 8 },
        { label: "Max", type: "number", weight: 8, width: 8 },
        { label: "Status", weight: 12, width: 12 },
        { label: "Unit price", type: "currency", weight: 16, width: 17 },
        { label: "Value", type: "currency", weight: 18, width: 19 }
      ],
      rows: list.map(function (r) {
        return [
          r.part.id, r.category.shortName, r.part.equipment, r.part.name, r.part.partNumber,
          r.stock, r.part.unit, r.part.minStock, r.part.maxStock,
          P.statusMeta(r.status).label, r.part.unitPrice, r.value
        ];
      }),
      totalValue: list.reduce(function (sum, r) { return sum + r.value; }, 0)
    };
  }

  function buildInbound(db, filters) {
    var rows = transactionRows(db, filters, "IN").reverse();
    return {
      id: "inbound",
      title: "Sparepart inbound report",
      subtitle: "Receiving log with purchase order, invoice and supplier traceability",
      meta: baseMeta(db, filters),
      columns: [
        { label: "Transaction", weight: 14, width: 16 },
        { label: "Date", weight: 11, width: 12 },
        { label: "Category", weight: 12, width: 13 },
        { label: "Sparepart", weight: 22, width: 26 },
        { label: "Part number", weight: 15, width: 17 },
        { label: "Qty", type: "number", weight: 8, width: 8 },
        { label: "Supplier", weight: 20, width: 24 },
        { label: "PO number", weight: 15, width: 16 },
        { label: "Invoice", weight: 15, width: 16 },
        { label: "Received by", weight: 16, width: 18 }
      ],
      rows: rows.map(function (t) {
        var part = P.partOf(db, t.partId);
        var supplier = P.supplierOf(db, t.supplierId);
        return [
          t.id, P.fmtDate(t.date), (P.categoryOf(db, t.categoryId) || {}).shortName || "",
          part ? part.name : t.partId, part ? part.partNumber : "", t.qty,
          supplier ? supplier.name : "", t.poNumber || "", t.invoiceNumber || "", t.receivedBy || t.user || ""
        ];
      }),
      totalQty: rows.reduce(function (sum, t) { return sum + Number(t.qty || 0); }, 0)
    };
  }

  function buildOutbound(db, filters) {
    var rows = transactionRows(db, filters, "OUT").reverse();
    return {
      id: "outbound",
      title: "Sparepart outbound report",
      subtitle: "Issued spareparts by equipment, technician and date",
      meta: baseMeta(db, filters),
      columns: [
        { label: "Transaction", weight: 13, width: 15 },
        { label: "Date", weight: 11, width: 12 },
        { label: "Category", weight: 12, width: 13 },
        { label: "Equipment", weight: 14, width: 16 },
        { label: "Sparepart", weight: 22, width: 26 },
        { label: "Part number", weight: 15, width: 17 },
        { label: "Qty", type: "number", weight: 8, width: 8 },
        { label: "Technician", weight: 16, width: 18 },
        { label: "Reason", weight: 20, width: 24 },
        { label: "Approved by", weight: 16, width: 18 }
      ],
      rows: rows.map(function (t) {
        var part = P.partOf(db, t.partId);
        var eq = t.equipmentId ? P.equipmentOf(db, t.equipmentId) : null;
        return [
          t.id, P.fmtDate(t.date), (P.categoryOf(db, t.categoryId) || {}).shortName || "",
          eq ? eq.code : "", part ? part.name : t.partId, part ? part.partNumber : "",
          t.qty, t.technician || t.user || "", t.reason || "", t.approvedBy || ""
        ];
      }),
      totalQty: rows.reduce(function (sum, t) { return sum + Number(t.qty || 0); }, 0)
    };
  }

  function buildCategoryUsage(db, filters) {
    var stock = P.stockMap(db);
    var usage = P.usageMap(db);
    var q = (filters.q || "").trim();
    var rows = db.categories.map(function (cat) {
      var parts = db.spareparts.filter(function (p) {
        return p.categoryId === cat.id && matchPart(p, q);
      });
      var qty = parts.reduce(function (sum, p) { return sum + (usage[p.id] || 0); }, 0);
      var stockQty = parts.reduce(function (sum, p) { return sum + (stock[p.id] || 0); }, 0);
      var low = 0;
      var out = 0;
      var value = 0;
      parts.forEach(function (p) {
        var s = stock[p.id] || 0;
        if (s === 0) out += 1;
        else if (s <= p.minStock) low += 1;
        value += s * p.unitPrice;
      });
      return [cat.name, parts.length, stockQty, qty, low, out, value];
    }).filter(function (row, index) {
      return !filters.category || filters.category === "all" || db.categories[index].id === filters.category;
    });
    var totalParts = 0;
    var totalStock = 0;
    var totalUsage = 0;
    var totalValue = 0;
    rows.forEach(function (r) {
      totalParts += r[1]; totalStock += r[2]; totalUsage += r[3]; totalValue += r[6];
    });
    return {
      id: "category-usage",
      title: "HPLC category usage report",
      subtitle: "Consumption, stock and inventory value by HPLC instrument family",
      meta: baseMeta(db, filters),
      columns: [
        { label: "HPLC category", weight: 30, width: 34 },
        { label: "Part lines", type: "number", weight: 11, width: 11 },
        { label: "Stock units", type: "number", weight: 12, width: 12 },
        { label: "Usage 12M", type: "number", weight: 12, width: 12 },
        { label: "Low", type: "number", weight: 8, width: 8 },
        { label: "Out", type: "number", weight: 8, width: 8 },
        { label: "Inventory value", type: "currency", weight: 18, width: 20 }
      ],
      rows: rows,
      totalParts: totalParts,
      totalStock: totalStock,
      totalUsage: totalUsage,
      totalValue: totalValue
    };
  }

  function buildReplacement(db, filters) {
    var rows = transactionRows(db, filters, "OUT").reverse();
    return {
      id: "replacement",
      title: "Replacement history report",
      subtitle: "Failure diagnosis, replacement reason and approval trail",
      meta: baseMeta(db, filters),
      columns: [
        { label: "Date", weight: 11, width: 12 },
        { label: "Category", weight: 12, width: 13 },
        { label: "Equipment", weight: 13, width: 15 },
        { label: "Sparepart", weight: 20, width: 24 },
        { label: "Qty", type: "number", weight: 7, width: 8 },
        { label: "Reason", weight: 19, width: 22 },
        { label: "Problem / symptom", weight: 30, width: 36 },
        { label: "Technician", weight: 15, width: 17 },
        { label: "Approved by", weight: 15, width: 17 }
      ],
      rows: rows.map(function (t) {
        var part = P.partOf(db, t.partId);
        var eq = t.equipmentId ? P.equipmentOf(db, t.equipmentId) : null;
        return [
          P.fmtDate(t.date), (P.categoryOf(db, t.categoryId) || {}).shortName || "",
          eq ? eq.code : "", part ? part.name : t.partId, t.qty,
          t.reason || "", t.problem || "", t.technician || t.user || "", t.approvedBy || ""
        ];
      })
    };
  }

  function buildLowStock(db, filters) {
    var q = (filters.q || "").trim();
    var rows = stockRows(db, filters);
    rows = rows.filter(function (r) { return r.status !== "normal"; });
    var totalCost = 0;
    var data = rows.map(function (r) {
      var reorder = Math.max(0, r.part.maxStock - r.stock);
      var cost = reorder * r.part.unitPrice;
      totalCost += cost;
      var supplier = P.supplierOf(db, r.part.supplierId);
      return [
        r.part.id, r.category.shortName, r.part.equipment, r.part.name, r.part.partNumber,
        r.stock, r.part.minStock, r.part.maxStock, P.statusMeta(r.status).label,
        reorder, cost, supplier ? supplier.name : "", supplier ? supplier.leadTimeDays : ""
      ];
    });
    return {
      id: "low-stock",
      title: "Low stock and reorder report",
      subtitle: "Items at or below minimum stock with suggested purchase quantity",
      meta: baseMeta(db, filters),
      columns: [
        { label: "Item ID", weight: 8, width: 10 },
        { label: "Category", weight: 11, width: 13 },
        { label: "Equipment", weight: 15, width: 18 },
        { label: "Sparepart", weight: 22, width: 26 },
        { label: "Part number", weight: 14, width: 16 },
        { label: "Stock", type: "number", weight: 7, width: 8 },
        { label: "Min", type: "number", weight: 7, width: 8 },
        { label: "Max", type: "number", weight: 7, width: 8 },
        { label: "Status", weight: 12, width: 13 },
        { label: "Reorder", type: "number", weight: 8, width: 9 },
        { label: "Est. cost", type: "currency", weight: 14, width: 16 },
        { label: "Supplier", weight: 18, width: 24 },
        { label: "Lead days", type: "number", weight: 8, width: 9 }
      ],
      rows: data,
      totalCost: totalCost
    };
  }

  function build(db, id, filters) {
    switch (id) {
      case "stock": return buildStock(db, filters);
      case "inbound": return buildInbound(db, filters);
      case "outbound": return buildOutbound(db, filters);
      case "category-usage": return buildCategoryUsage(db, filters);
      case "replacement": return buildReplacement(db, filters);
      case "low-stock": return buildLowStock(db, filters);
      default: return buildMonthlyUsage(db, filters);
    }
  }

  function previewHTML(report, esc) {
    if (!report.rows.length) {
      return '<div class="report-empty">No records match the selected filters. Adjust the date range, category or search term.</div>';
    }
    var summary = [
      { label: "Rows", value: P.fmtNumber(report.rows.length) }
    ];
    if (report.totalUnits !== undefined) summary.push({ label: "Units used", value: P.fmtNumber(report.totalUnits) });
    if (report.totalQty !== undefined) summary.push({ label: "Units", value: P.fmtNumber(report.totalQty) });
    if (report.totalValue !== undefined) summary.push({ label: "Inventory value", value: P.fmtCurrency(report.totalValue) });
    if (report.totalCost !== undefined) summary.push({ label: "Reorder cost", value: P.fmtCurrency(report.totalCost) });
    if (report.totalStock !== undefined) summary.push({ label: "Stock units", value: P.fmtNumber(report.totalStock) });
    if (report.totalUsage !== undefined) summary.push({ label: "Usage 12M", value: P.fmtNumber(report.totalUsage) });

    var visible = report.rows.slice(0, 40);
    var body = visible.map(function (row) {
      return "<tr>" + row.map(function (cell, i) {
        var col = report.columns[i] || {};
        var cls = col.type === "number" || col.type === "currency" ? "num" : "";
        var value = col.type === "currency" ? P.fmtCurrency(cell) : col.type === "number" ? P.fmtNumber(cell) : cell;
        return '<td class="' + cls + '">' + esc(value) + "</td>";
      }).join("") + "</tr>";
    }).join("");

    return '<div class="report-summary">' + summary.map(function (s) {
      return "<div><span>" + esc(s.label) + "</span><strong>" + esc(s.value) + "</strong></div>";
    }).join("") + "</div>" +
      '<div class="table-scroll"><table class="data-table" style="min-width:' + Math.max(720, report.columns.length * 110) + 'px"><thead><tr>' +
      report.columns.map(function (col) {
        var cls = col.type === "number" || col.type === "currency" ? "num" : "";
        return '<th class="' + cls + '">' + esc(col.label) + "</th>";
      }).join("") + "</tr></thead><tbody>" + body + "</tbody></table></div>" +
      '<div class="table-foot"><span>Showing <strong>' + visible.length + "</strong> of <strong>" + P.fmtNumber(report.rows.length) + "</strong> rows in this preview</span>" +
      '<span>Export includes all filtered rows</span></div>';
  }

  global.HPLCReports = {
    build: build,
    previewHTML: previewHTML,
    monthsBetween: monthsBetween
  };
})(window);
