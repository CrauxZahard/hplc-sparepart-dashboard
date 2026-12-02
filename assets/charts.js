/* =========================================================
   HPLC Sparepart Dashboard — dependency-free SVG charts
   ========================================================= */
(function (global) {
  "use strict";

  var charts = [];
  var P = global.HPLC;

  var COLORS = {
    ink: "#0f172a",
    muted: "#64748b",
    line: "#e2e8f0",
    grid: "#eef2f6",
    accent: "#0f766e",
    navy: "#0f2a43"
  };

  function esc(v) {
    return P ? P.escapeHTML(v) : String(v);
  }

  function clear(el) {
    while (el.firstChild) el.removeChild(el.firstChild);
  }

  function niceMax(value, steps) {
    if (value <= 0) return 4;
    var rough = value / steps;
    var mag = Math.pow(10, Math.floor(Math.log10(rough)));
    var norm = rough / mag;
    var nice = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
    return Math.ceil(value / (nice * mag)) * nice * mag;
  }

  function svgEl(name, attrs) {
    var el = document.createElementNS("http://www.w3.org/2000/svg", name);
    Object.keys(attrs || {}).forEach(function (k) {
      el.setAttribute(k, attrs[k]);
    });
    return el;
  }

  function register(type, el, data) {
    charts.push({ type: type, el: el, data: data });
  }

  function rerenderAll() {
    var list = charts.slice();
    charts = [];
    list.forEach(function (chart) {
      if (!document.body.contains(chart.el)) return;
      var data = chart.data;
      if (chart.type === "monthly") monthlyUsage(chart.el, data, true);
      if (chart.type === "trend") trend(chart.el, data, true);
      if (chart.type === "top") topParts(chart.el, data, true);
      if (chart.type === "category") categoryDonut(chart.el, data, true);
      if (chart.type === "stock") stockDonut(chart.el, data, true);
    });
  }

  function emptyState(el, message) {
    clear(el);
    var div = document.createElement("div");
    div.className = "chart-empty";
    div.textContent = message || "No data for the selected period.";
    el.appendChild(div);
  }

  /* ---------------- Monthly usage bars ---------------- */
  function monthlyUsage(el, series, isRerender) {
    if (!isRerender) register("monthly", el, series);
    if (!series || !series.length) return emptyState(el, "No usage recorded yet.");
    clear(el);
    el.classList.add("chart-ready");

    var width = Math.max(300, el.clientWidth || 560);
    var height = Math.max(210, Math.min(280, width * 0.42));
    var m = { top: 16, right: 14, bottom: 38, left: 42 };
    var innerW = width - m.left - m.right;
    var innerH = height - m.top - m.bottom;
    var max = niceMax(Math.max.apply(null, series.map(function (s) { return s.out; })) || 1, 4);
    var band = innerW / series.length;
    var barW = Math.min(34, Math.max(10, band * 0.48));

    var svg = svgEl("svg", {
      viewBox: "0 0 " + width + " " + height,
      width: "100%",
      height: height,
      role: "img",
      "aria-label": "Monthly sparepart usage for the last " + series.length + " months"
    });

    for (var i = 0; i <= 4; i += 1) {
      var y = m.top + (innerH / 4) * i;
      var value = Math.round(max - (max / 4) * i);
      svg.appendChild(svgEl("line", { x1: m.left, x2: width - m.right, y1: y, y2: y, stroke: i === 4 ? "#cbd5e1" : COLORS.grid, "stroke-width": 1 }));
      var label = svgEl("text", { x: m.left - 9, y: y + 4, "text-anchor": "end", "font-size": 10.5, fill: COLORS.muted, "font-family": "Inter, sans-serif" });
      label.textContent = P ? P.fmtNumber(value) : value;
      svg.appendChild(label);
    }

    var lastIndex = series.length - 1;
    series.forEach(function (row, index) {
      var h = max ? (row.out / max) * innerH : 0;
      var x = m.left + band * index + (band - barW) / 2;
      var y = m.top + innerH - h;
      var isCurrent = index === lastIndex;
      var group = svgEl("g", {
        tabindex: "0",
        role: "listitem",
        "aria-label": row.fullLabel + ": " + row.out + " units used, " + row.count + " transactions"
      });
      group.setAttribute("class", "chart-bar-group");
      group.setAttribute("data-tip", row.fullLabel + "|" + row.out + " units used · " + row.count + " transaction" + (row.count === 1 ? "" : "s"));

      group.appendChild(svgEl("rect", {
        x: m.left + band * index + 2,
        y: m.top,
        width: Math.max(2, band - 4),
        height: innerH,
        rx: 6,
        fill: "#f8fafc",
        "class": "chart-bar-track"
      }));

      var bar = svgEl("rect", {
        x: x,
        y: h > 0 ? y : m.top + innerH - 2,
        width: barW,
        height: Math.max(2, h),
        rx: 4,
        fill: isCurrent ? COLORS.navy : COLORS.accent,
        "class": "chart-bar"
      });
      group.appendChild(bar);

      if (row.out > 0) {
        var val = svgEl("text", {
          x: x + barW / 2,
          y: y - 7,
          "text-anchor": "middle",
          "font-size": 10.5,
          "font-weight": 600,
          fill: isCurrent ? COLORS.navy : "#0f766e",
          "font-family": "Inter, sans-serif"
        });
        val.textContent = row.out;
        group.appendChild(val);
      }
      svg.appendChild(group);

      var showLabel = band > 32 || index % 2 === 0 || isCurrent;
      if (showLabel) {
        var t = svgEl("text", {
          x: m.left + band * index + band / 2,
          y: height - 14,
          "text-anchor": "middle",
          "font-size": 10.5,
          fill: isCurrent ? COLORS.navy : COLORS.muted,
          "font-weight": isCurrent ? 600 : 400,
          "font-family": "Inter, sans-serif"
        });
        t.textContent = row.label;
        svg.appendChild(t);
      }
    });

    el.appendChild(svg);
  }

  /* ---------------- Stacked category trend ---------------- */
  function trend(el, series, isRerender) {
    if (!isRerender) register("trend", el, series);
    if (!series || !series.length) return emptyState(el, "No replacement data for this period.");
    clear(el);
    el.classList.add("chart-ready");

    var cats = [{ id: "lc20ad", code: "LC-20AD/AT", color: "#2563eb" }, { id: "lc2030", code: "LC-2030/50", color: "#0d9488" }, { id: "lc2010", code: "LC-2010", color: "#7c3aed" }];
    var width = Math.max(300, el.clientWidth || 560);
    var height = Math.max(220, Math.min(300, width * 0.44));
    var m = { top: 18, right: 14, bottom: 38, left: 42 };
    var innerW = width - m.left - m.right;
    var innerH = height - m.top - m.bottom;
    var totals = series.map(function (row) {
      return cats.reduce(function (sum, c) { return sum + (row.byCategory[c.id] || 0); }, 0);
    });
    var max = niceMax(Math.max.apply(null, totals) || 1, 4);
    var band = innerW / series.length;
    var barW = Math.min(30, Math.max(9, band * 0.44));

    var svg = svgEl("svg", {
      viewBox: "0 0 " + width + " " + height,
      width: "100%",
      height: height,
      role: "img",
      "aria-label": "Monthly replacement quantity stacked by HPLC category"
    });

    for (var i = 0; i <= 4; i += 1) {
      var y = m.top + (innerH / 4) * i;
      var v = Math.round(max - (max / 4) * i);
      svg.appendChild(svgEl("line", { x1: m.left, x2: width - m.right, y1: y, y2: y, stroke: i === 4 ? "#cbd5e1" : COLORS.grid, "stroke-width": 1 }));
      var lb = svgEl("text", { x: m.left - 9, y: y + 4, "text-anchor": "end", "font-size": 10.5, fill: COLORS.muted, "font-family": "Inter, sans-serif" });
      lb.textContent = v;
      svg.appendChild(lb);
    }

    series.forEach(function (row, index) {
      var x = m.left + band * index + (band - barW) / 2;
      var cursor = m.top + innerH;
      var group = svgEl("g", { tabindex: "0", role: "listitem", "aria-label": row.fullLabel + ", " + totals[index] + " replacements" });
      group.setAttribute("data-tip", row.fullLabel + "|" + totals[index] + " units · " + cats.map(function (c) {
        return c.code + " " + (row.byCategory[c.id] || 0);
      }).join(" · "));

      cats.forEach(function (cat) {
        var val = row.byCategory[cat.id] || 0;
        if (!val) return;
        var h = (val / max) * innerH;
        cursor -= h;
        group.appendChild(svgEl("rect", {
          x: x,
          y: cursor,
          width: barW,
          height: Math.max(1.5, h - 1),
          rx: 2,
          fill: cat.color,
          "class": "chart-segment"
        }));
      });
      svg.appendChild(group);

      var showLabel = band > 32 || index % 2 === 0 || index === series.length - 1;
      if (showLabel) {
        var t = svgEl("text", {
          x: m.left + band * index + band / 2,
          y: height - 14,
          "text-anchor": "middle",
          "font-size": 10.5,
          fill: COLORS.muted,
          "font-family": "Inter, sans-serif"
        });
        t.textContent = row.label;
        svg.appendChild(t);
      }
    });

    var legend = document.createElement("div");
    legend.className = "chart-legend chart-legend-top";
    legend.innerHTML = cats.map(function (c) {
      return '<span class="legend-item"><i style="background:' + c.color + '"></i>' + esc(c.code) + "</span>";
    }).join("");

    el.appendChild(legend);
    el.appendChild(svg);
  }

  /* ---------------- Top parts horizontal bars ---------------- */
  function topParts(el, rows, isRerender) {
    if (!isRerender) register("top", el, rows);
    if (!rows || !rows.length) return emptyState(el, "No sparepart usage recorded.");
    clear(el);
    el.classList.add("chart-ready");

    var max = Math.max.apply(null, rows.map(function (r) { return r.qty; })) || 1;
    var wrap = document.createElement("div");
    wrap.className = "hbars";

    rows.forEach(function (row, index) {
      var item = document.createElement("div");
      item.className = "hbar-row";
      item.tabIndex = 0;
      item.setAttribute("role", "listitem");
      item.setAttribute("aria-label", row.part.name + ", " + row.qty + " used, " + row.category.shortName);
      item.setAttribute("data-tip", row.part.name + "|" + row.qty + " units used · " + row.part.partNumber + " · " + row.category.shortName);
      var pct = Math.max(4, (row.qty / max) * 100);
      item.innerHTML =
        '<span class="hbar-rank">' + String(index + 1).padStart(2, "0") + "</span>" +
        '<span class="hbar-main">' +
          '<span class="hbar-label"><span class="hbar-name">' + esc(row.part.name) + '</span><span class="hbar-code">' + esc(row.category.shortName) + "</span></span>" +
          '<span class="hbar-track"><span class="hbar-fill" style="width:' + pct.toFixed(1) + "%;background:" + row.category.accent + '"></span></span>' +
        "</span>" +
        '<span class="hbar-value">' + row.qty + "</span>";
      wrap.appendChild(item);
    });

    el.appendChild(wrap);
  }

  /* ---------------- Donuts ---------------- */
  function donutSVG(segments, centerValue, centerLabel, size) {
    size = size || 200;
    var stroke = 22;
    var radius = (size - stroke) / 2 - 5;
    var center = size / 2;
    var circumference = 2 * Math.PI * radius;
    var total = segments.reduce(function (s, seg) { return s + seg.value; }, 0);
    var svg = svgEl("svg", { viewBox: "0 0 " + size + " " + size, width: size, height: size, role: "img", "aria-label": centerLabel + ": " + centerValue });
    svg.appendChild(svgEl("circle", { cx: center, cy: center, r: radius, fill: "none", stroke: "#f1f5f9", "stroke-width": stroke }));

    if (!total) {
      var t0 = svgEl("text", { x: center, y: center + 5, "text-anchor": "middle", "font-size": 22, "font-weight": 700, fill: COLORS.ink, "font-family": "Inter, sans-serif" });
      t0.textContent = "0";
      svg.appendChild(t0);
      return svg;
    }

    var offset = 0;
    segments.forEach(function (seg) {
      if (seg.value <= 0) return;
      var length = (seg.value / total) * circumference;
      var gap = Math.min(4, length * 0.06);
      var circle = svgEl("circle", {
        cx: center,
        cy: center,
        r: radius,
        fill: "none",
        stroke: seg.color,
        "stroke-width": stroke,
        "stroke-dasharray": Math.max(0.5, length - gap) + " " + (circumference - length + gap),
        "stroke-dashoffset": -offset,
        "stroke-linecap": "round",
        transform: "rotate(-90 " + center + " " + center + ")",
        tabindex: "0",
        "class": "donut-segment"
      });
      circle.setAttribute("data-tip", seg.label + "|" + seg.value + " · " + Math.round((seg.value / total) * 100) + "%");
      svg.appendChild(circle);
      offset += length;
    });

    var value = svgEl("text", { x: center, y: center + 2, "text-anchor": "middle", "font-size": 24, "font-weight": 700, fill: COLORS.ink, "font-family": "Inter, sans-serif" });
    value.textContent = centerValue;
    svg.appendChild(value);
    var label = svgEl("text", { x: center, y: center + 20, "text-anchor": "middle", "font-size": 10.5, fill: COLORS.muted, "font-family": "Inter, sans-serif" });
    label.textContent = centerLabel;
    svg.appendChild(label);
    return svg;
  }

  function categoryDonut(el, rows, isRerender) {
    if (!isRerender) register("category", el, rows);
    clear(el);
    el.classList.add("chart-ready");

    var total = rows.reduce(function (sum, row) { return sum + row.qty; }, 0);
    var segments = rows.map(function (row) {
      return { label: row.category.shortName, value: row.qty, color: row.category.accent };
    });

    var layout = document.createElement("div");
    layout.className = "donut-layout";
    var chart = document.createElement("div");
    chart.className = "donut-canvas";
    chart.appendChild(donutSVG(segments, total, "units used", 192));
    layout.appendChild(chart);

    var legend = document.createElement("div");
    legend.className = "donut-legend";
    rows.forEach(function (row) {
      var pct = total ? Math.round((row.qty / total) * 100) : 0;
      var item = document.createElement("div");
      item.className = "donut-legend-row";
      item.innerHTML =
        '<span class="donut-legend-dot" style="background:' + row.category.accent + '"></span>' +
        '<span class="donut-legend-label"><strong>' + esc(row.category.shortName) + "</strong><small>" + row.count + " transactions</small></span>" +
        '<span class="donut-legend-value">' + row.qty + '<small>' + pct + "%</small></span>";
      legend.appendChild(item);
    });
    layout.appendChild(legend);
    el.appendChild(layout);
  }

  function stockDonut(el, counts, isRerender) {
    if (!isRerender) register("stock", el, counts);
    clear(el);
    el.classList.add("chart-ready");

    var total = counts.normal + counts.low + counts.out;
    var segments = [
      { label: "Normal", value: counts.normal, color: "#0f766e" },
      { label: "Low stock", value: counts.low, color: "#d97706" },
      { label: "Out of stock", value: counts.out, color: "#dc2626" }
    ];

    var layout = document.createElement("div");
    layout.className = "donut-layout donut-layout-stack";
    var chart = document.createElement("div");
    chart.className = "donut-canvas";
    chart.appendChild(donutSVG(segments, total, "sparepart items", 184));
    layout.appendChild(chart);

    var legend = document.createElement("div");
    legend.className = "donut-legend";
    segments.forEach(function (seg) {
      var pct = total ? Math.round((seg.value / total) * 100) : 0;
      var item = document.createElement("div");
      item.className = "donut-legend-row";
      item.innerHTML =
        '<span class="donut-legend-dot" style="background:' + seg.color + '"></span>' +
        '<span class="donut-legend-label"><strong>' + seg.label + "</strong></span>" +
        '<span class="donut-legend-value">' + seg.value + "<small>" + pct + "%</small></span>";
      legend.appendChild(item);
    });
    layout.appendChild(legend);
    el.appendChild(layout);
  }

  if (typeof window !== "undefined") {
    var resize = P ? P.debounce(rerenderAll, 180) : function () {};
    window.addEventListener("resize", resize);
  }

  global.HPLCCharts = {
    monthlyUsage: monthlyUsage,
    trend: trend,
    topParts: topParts,
    categoryDonut: categoryDonut,
    stockDonut: stockDonut,
    rerenderAll: rerenderAll
  };
})(typeof window !== "undefined" ? window : globalThis);
