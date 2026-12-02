/* =========================================================
   HPLC Sparepart Dashboard — report exports
   Dependency-free XLSX (SpreadsheetML) and PDF writers.
   ========================================================= */
(function (global) {
  "use strict";

  var P = global.HPLC;

  function escXML(value) {
    return String(value === undefined || value === null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  function colLetter(index) {
    var n = index + 1;
    var s = "";
    while (n > 0) {
      var rem = (n - 1) % 26;
      s = String.fromCharCode(65 + rem) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  /* ---------------- ZIP (store) ---------------- */
  var crcTable = (function () {
    var table = new Uint32Array(256);
    for (var n = 0; n < 256; n += 1) {
      var c = n;
      for (var k = 0; k < 8; k += 1) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    var crc = 0xffffffff;
    for (var i = 0; i < bytes.length; i += 1) {
      crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function utf8(str) {
    return new TextEncoder().encode(str);
  }

  function dosDateTime(date) {
    var d = date || new Date();
    var time = ((d.getHours() & 0x1f) << 11) | ((d.getMinutes() & 0x3f) << 5) | Math.floor(d.getSeconds() / 2);
    var day = (((d.getFullYear() - 1980) & 0x7f) << 9) | (((d.getMonth() + 1) & 0x0f) << 5) | (d.getDate() & 0x1f);
    return { time: time, date: day };
  }

  function zip(files) {
    var chunks = [];
    var central = [];
    var offset = 0;
    var dt = dosDateTime(new Date());

    files.forEach(function (file) {
      var nameBytes = utf8(file.name);
      var data = file.data instanceof Uint8Array ? file.data : utf8(file.data);
      var crc = crc32(data);
      var local = new Uint8Array(30 + nameBytes.length);
      var dv = new DataView(local.buffer);
      dv.setUint32(0, 0x04034b50, true);
      dv.setUint16(4, 20, true);
      dv.setUint16(6, 0x0800, true);
      dv.setUint16(8, 0, true);
      dv.setUint16(10, dt.time, true);
      dv.setUint16(12, dt.date, true);
      dv.setUint32(14, crc, true);
      dv.setUint32(18, data.length, true);
      dv.setUint32(22, data.length, true);
      dv.setUint16(26, nameBytes.length, true);
      dv.setUint16(28, 0, true);
      local.set(nameBytes, 30);
      chunks.push(local, data);

      var cd = new Uint8Array(46 + nameBytes.length);
      var cv = new DataView(cd.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, dt.time, true);
      cv.setUint16(14, dt.date, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      cd.set(nameBytes, 46);
      central.push(cd);

      offset += local.length + data.length;
    });

    var centralSize = central.reduce(function (sum, c) { return sum + c.length; }, 0);
    var end = new Uint8Array(22);
    var ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);

    var total = offset + centralSize + 22;
    var out = new Uint8Array(total);
    var pos = 0;
    chunks.forEach(function (chunk) {
      out.set(chunk, pos);
      pos += chunk.length;
    });
    central.forEach(function (chunk) {
      out.set(chunk, pos);
      pos += chunk.length;
    });
    out.set(end, pos);
    return out;
  }

  /* ---------------- XLSX ---------------- */
  function buildSheet(report) {
    var cols = report.columns || [];
    var rows = report.rows || [];
    var title = report.title || "HPLC Report";
    var subtitle = report.subtitle || "";
    var meta = report.meta || [];
    var headerRow = 4;
    var lastCol = colLetter(Math.max(0, cols.length - 1));
    var sheetRows = [];

    function inlineCell(ref, value, style) {
      return '<c r="' + ref + '" t="inlineStr" s="' + style + '"><is><t xml:space="preserve">' + escXML(value) + "</t></is></c>";
    }
    function numberCell(ref, value, style) {
      return '<c r="' + ref + '" s="' + style + '"><v>' + (Number(value) || 0) + "</v></c>";
    }

    sheetRows.push('<row r="1" ht="24" customHeight="1"><c r="A1" t="inlineStr" s="5"><is><t>' + escXML(title) + "</t></is></c></row>");
    sheetRows.push('<row r="2" ht="16" customHeight="1"><c r="A2" t="inlineStr" s="6"><is><t>' + escXML(subtitle) + "</t></is></c></row>");

    var metaRow = 3;
    if (meta.length) {
      var cells = "";
      var ci = 0;
      meta.forEach(function (m) {
        if (ci >= cols.length) return;
        cells += inlineCell(colLetter(ci) + metaRow, m, 6);
        ci += 2;
      });
      sheetRows.push('<row r="' + metaRow + '" ht="15" customHeight="1">' + cells + "</row>");
    }

    var hCells = cols.map(function (col, index) {
      return inlineCell(colLetter(index) + headerRow, col.label, 1);
    }).join("");
    sheetRows.push('<row r="' + headerRow + '" ht="24" customHeight="1">' + hCells + "</row>");

    rows.forEach(function (row, rowIndex) {
      var r = headerRow + 1 + rowIndex;
      var cells = cols.map(function (col, ci) {
        var value = row[ci];
        var ref = colLetter(ci) + r;
        if (col.type === "number") return numberCell(ref, value, 3);
        if (col.type === "currency") return numberCell(ref, value, 4);
        return inlineCell(ref, value, 2);
      }).join("");
      sheetRows.push('<row r="' + r + '" ht="18" customHeight="1">' + cells + "</row>");
    });

    var colsXML = cols.map(function (col, index) {
      return '<col min="' + (index + 1) + '" max="' + (index + 1) + '" width="' + (col.width || 18) + '" customWidth="1"/>';
    }).join("");

    var dimension = "A1:" + lastCol + (headerRow + rows.length);
    var autoFilter = rows.length ? '<autoFilter ref="A' + headerRow + ":" + lastCol + (headerRow + rows.length) + '"/>' : "";

    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      "<dimension ref=\"" + dimension + '"/>' +
      '<sheetViews><sheetView workbookViewId="0"><pane ySplit="' + headerRow + '" topLeftCell="A' + (headerRow + 1) + '" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
      '<sheetFormatPr defaultRowHeight="18"/>' +
      "<cols>" + colsXML + "</cols>" +
      "<sheetData>" + sheetRows.join("") + "</sheetData>" +
      autoFilter +
      '<pageMargins left="0.3" right="0.3" top="0.4" bottom="0.4" header="0.2" footer="0.2"/>' +
      '<pageSetup orientation="landscape" paperSize="9" fitToWidth="1" fitToHeight="0"/>' +
      "</worksheet>";
  }

  function stylesXML() {
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;Rp&quot;#,##0"/></numFmts>' +
      '<fonts count="4">' +
      '<font><sz val="10"/><color theme="1"/><name val="Calibri"/><family val="2"/></font>' +
      '<font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>' +
      '<font><b/><sz val="15"/><color rgb="FF0F2A43"/><name val="Calibri"/><family val="2"/></font>' +
      '<font><sz val="9"/><color rgb="FF64748B"/><name val="Calibri"/><family val="2"/></font>' +
      "</fonts>" +
      '<fills count="4">' +
      '<fill><patternFill patternType="none"/></fill>' +
      '<fill><patternFill patternType="gray125"/></fill>' +
      '<fill><patternFill patternType="solid"><fgColor rgb="FF0F2A43"/><bgColor indexed="64"/></patternFill></fill>' +
      '<fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/><bgColor indexed="64"/></patternFill></fill>' +
      "</fills>" +
      '<borders count="2">' +
      "<border><left/><right/><top/><bottom/><diagonal/></border>" +
      '<border><left style="thin"><color rgb="FFE2E8F0"/></left><right style="thin"><color rgb="FFE2E8F0"/></right><top style="thin"><color rgb="FFE2E8F0"/></top><bottom style="thin"><color rgb="FFE2E8F0"/></bottom><diagonal/></border>' +
      "</borders>" +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="7">' +
      '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
      '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
      '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
      '<xf numFmtId="3" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>' +
      '<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>' +
      '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
      '<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
      "</cellXfs>" +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
      "</styleSheet>";
  }

  function buildXLSX(report) {
    var sheetName = String(report.sheetName || "Report").replace(/[\[\]:*?\/\\]/g, " ").slice(0, 31) || "Report";
    var files = [
      {
        name: "[Content_Types].xml",
        data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
          '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
          '<Default Extension="xml" ContentType="application/xml"/>' +
          '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
          '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
          '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
          "</Types>"
      },
      {
        name: "_rels/.rels",
        data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
          "</Relationships>"
      },
      {
        name: "xl/workbook.xml",
        data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
          '<sheets><sheet name="' + escXML(sheetName) + '" sheetId="1" r:id="rId1"/></sheets>' +
          "</workbook>"
      },
      {
        name: "xl/_rels/workbook.xml.rels",
        data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
          '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
          "</Relationships>"
      },
      { name: "xl/styles.xml", data: stylesXML() },
      { name: "xl/worksheets/sheet1.xml", data: buildSheet(report) }
    ];
    return zip(files);
  }

  function downloadXLSX(report, filename) {
    var bytes = buildXLSX(report);
    P.downloadBlob(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), filename);
  }

  /* ---------------- PDF ---------------- */
  var PAGE_W = 842;
  var PAGE_H = 595;
  var MARGIN = 34;

  function pdfText(value) {
    return String(value === undefined || value === null ? "" : value)
      .replace(/\u2013|\u2014/g, "-")
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/\u00b5/g, String.fromCharCode(0xb5))
      .replace(/\u00d7/g, "x")
      .replace(/\u00b7/g, String.fromCharCode(0xb7))
      .replace(/\u2026/g, "...")
      .replace(/[^\x00-\xff]/g, "?");
  }

  function pdfEscape(value) {
    return pdfText(value).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  }

  function textWidth(value, size, bold) {
    return pdfText(value).length * size * (bold ? 0.55 : 0.5);
  }

  function truncate(value, maxWidth, size, bold) {
    var text = pdfText(value);
    if (textWidth(text, size, bold) <= maxWidth) return text;
    var out = text;
    while (out.length > 3 && textWidth(out + "...", size, bold) > maxWidth) {
      out = out.slice(0, -1);
    }
    return out + "...";
  }

  function drawText(x, yTop, value, opts) {
    opts = opts || {};
    var size = opts.size || 8;
    var bold = !!opts.bold;
    var color = opts.color || [0.12, 0.16, 0.22];
    var font = bold ? "/F2" : "/F1";
    var text = opts.noTruncate ? pdfText(value) : truncate(value, opts.maxWidth || 200, size, bold);
    var tx = x;
    if (opts.align === "right") tx = x - textWidth(text, size, bold);
    if (opts.align === "center") tx = x - textWidth(text, size, bold) / 2;
    return "BT\n" + color.join(" ") + " rg\n" + font + " " + size + " Tf\n1 0 0 1 " + tx.toFixed(2) + " " + (PAGE_H - yTop - size).toFixed(2) + " Tm\n(" + pdfEscape(text) + ") Tj\nET\n";
  }

  function buildPages(report) {
    var cols = report.columns || [];
    var rows = report.rows || [];
    var title = report.title || "HPLC Report";
    var subtitle = report.subtitle || "";
    var meta = report.meta || [];
    var pageW = PAGE_W;
    var contentW = pageW - MARGIN * 2;
    var headerH = 74;
    var metaH = meta.length ? 18 : 0;
    var tableTop = headerH + metaH + 10;
    var tableHeaderH = 24;
    var rowH = 17;
    var footerH = 30;
    var availableH = PAGE_H - tableTop - tableHeaderH - footerH - 10;
    var rowsPerPage = Math.max(4, Math.floor(availableH / rowH));
    var pages = [];

    var totalWeight = cols.reduce(function (sum, col) { return sum + (col.weight || 10); }, 0) || 1;
    var widths = cols.map(function (col) { return (col.weight || 10) / totalWeight * contentW; });

    for (var start = 0; start < Math.max(1, rows.length); start += rowsPerPage) {
      var slice = rows.slice(start, start + rowsPerPage);
      var content = "";
      var pageNo = pages.length + 1;

      content += "0.059 0.165 0.263 rg\n0 " + (PAGE_H - headerH) + " " + PAGE_W + " " + headerH + " re f\n";
      content += drawText(MARGIN, 20, title, { size: 17, bold: true, color: [1, 1, 1], maxWidth: contentW - 170 });
      content += drawText(MARGIN, 44, subtitle, { size: 8.5, color: [0.76, 0.86, 0.93], maxWidth: contentW - 170 });
      content += drawText(PAGE_W - MARGIN, 22, "HPLC SPAREPART", { size: 7.5, bold: true, color: [0.45, 0.75, 0.7], align: "right", maxWidth: 150 });
      content += drawText(PAGE_W - MARGIN, 36, "INVENTORY & USAGE", { size: 6.5, color: [0.7, 0.8, 0.88], align: "right", maxWidth: 150 });
      content += drawText(PAGE_W - MARGIN, 52, P.fmtDate(P.todayISO()), { size: 7, color: [0.7, 0.8, 0.88], align: "right", maxWidth: 150 });

      var y = headerH + 10;
      if (meta.length) {
        content += drawText(MARGIN, y, meta.join("   ·   "), { size: 7.2, color: [0.35, 0.42, 0.5], maxWidth: contentW });
        y += metaH;
      }

      var x = MARGIN;
      content += "0.945 0.965 0.976 rg\n" + MARGIN + " " + (PAGE_H - y - tableHeaderH) + " " + contentW + " " + tableHeaderH + " re f\n";
      cols.forEach(function (col, i) {
        var alignRight = col.type === "number" || col.type === "currency";
        content += drawText(alignRight ? x + widths[i] - 5 : x + 5, y + 7, col.label, {
          size: 7,
          bold: true,
          color: [0.15, 0.23, 0.32],
          align: alignRight ? "right" : "left",
          maxWidth: widths[i] - 10
        });
        x += widths[i];
      });
      y += tableHeaderH;

      slice.forEach(function (row, rowIndex) {
        if (rowIndex % 2 === 1) {
          content += "0.976 0.984 0.992 rg\n" + MARGIN + " " + (PAGE_H - y - rowH) + " " + contentW + " " + rowH + " re f\n";
        }
        var cx = MARGIN;
        cols.forEach(function (col, ci) {
          var raw = row[ci];
          var value = raw;
          if (col.type === "currency") value = P.fmtCurrency(raw);
          else if (col.type === "number") value = P.fmtNumber(raw);
          var alignRight = col.type === "number" || col.type === "currency";
          content += drawText(alignRight ? cx + widths[ci] - 5 : cx + 5, y + 4, value, {
            size: 7.2,
            align: alignRight ? "right" : "left",
            color: [0.19, 0.25, 0.33],
            maxWidth: widths[ci] - 10
          });
          cx += widths[ci];
        });
        content += "0.886 0.91 0.941 RG\n0.5 w\n" + MARGIN + " " + (PAGE_H - y - rowH) + " m " + (MARGIN + contentW) + " " + (PAGE_H - y - rowH) + " l S\n";
        y += rowH;
      });

      content += "0.886 0.91 0.941 RG\n0.7 w\n" + MARGIN + " " + (PAGE_H - footerH + 8) + " m " + (MARGIN + contentW) + " " + (PAGE_H - footerH + 8) + " l S\n";
      content += drawText(MARGIN, PAGE_H - footerH + 14, "Analytical Laboratory · HPLC Sparepart Inventory & Usage", { size: 6.8, color: [0.45, 0.5, 0.58], maxWidth: contentW - 100 });
      content += drawText(PAGE_W - MARGIN, PAGE_H - footerH + 14, "Page " + pageNo + " of " + Math.max(1, Math.ceil(rows.length / rowsPerPage)), { size: 6.8, color: [0.45, 0.5, 0.58], align: "right", maxWidth: 100 });

      pages.push(content);
    }
    return pages;
  }

  function buildPDF(report) {
    var pages = buildPages(report);
    var objects = [];
    function add(content) { objects.push(content); return objects.length; }

    var catalogId = add("<< /Type /Catalog /Pages 2 0 R >>");
    add("PLACEHOLDER");
    var fontRegular = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
    var fontBold = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");

    var pageIds = [];
    pages.forEach(function (content) {
      var pageId = objects.length + 1;
      pageIds.push(pageId);
      var contentId = pageId + 1;
      objects.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + PAGE_W + " " + PAGE_H + "] /Resources << /Font << /F1 " + fontRegular + " 0 R /F2 " + fontBold + " 0 R >> >> /Contents " + contentId + " 0 R >>");
      objects.push("<< /Length " + content.length + " >>\nstream\n" + content + "\nendstream");
    });
    objects[1] = "<< /Type /Pages /Kids [" + pageIds.map(function (id) { return id + " 0 R"; }).join(" ") + "] /Count " + pageIds.length + " >>";

    var header = "%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n";
    var offsets = [];
    var body = "";
    objects.forEach(function (obj, index) {
      offsets[index] = header.length + body.length;
      body += (index + 1) + " 0 obj\n" + obj + "\nendobj\n";
    });
    var xrefOffset = header.length + body.length;
    var xref = "xref\n0 " + (objects.length + 1) + "\n0000000000 65535 f \n";
    offsets.forEach(function (off) {
      xref += String(off).padStart(10, "0") + " 00000 n \n";
    });
    var trailer = "trailer\n<< /Size " + (objects.length + 1) + " /Root " + catalogId + " 0 R >>\nstartxref\n" + xrefOffset + "\n%%EOF";
    var pdf = header + body + xref + trailer;
    var bytes = new Uint8Array(pdf.length);
    for (var i = 0; i < pdf.length; i += 1) bytes[i] = pdf.charCodeAt(i) & 0xff;
    return bytes;
  }

  function downloadPDF(report, filename) {
    var bytes = buildPDF(report);
    P.downloadBlob(new Blob([bytes], { type: "application/pdf" }), filename);
  }

  function csv(report, filename) {
    var cols = report.columns || [];
    var rows = report.rows || [];
    var lines = [];
    lines.push(cols.map(function (c) { return '"' + String(c.label).replace(/"/g, '""') + '"'; }).join(","));
    rows.forEach(function (row) {
      lines.push(cols.map(function (col, i) {
        var value = row[i];
        if (col.type === "currency") value = Number(value) || 0;
        return '"' + String(value === undefined || value === null ? "" : value).replace(/"/g, '""') + '"';
      }).join(","));
    });
    P.downloadBlob(new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" }), filename);
  }

  global.HPLCExport = {
    xlsx: buildXLSX,
    downloadXLSX: downloadXLSX,
    pdf: buildPDF,
    downloadPDF: downloadPDF,
    csv: csv
  };
})(typeof window !== "undefined" ? window : globalThis);

if (typeof module !== "undefined" && module.exports) {
  module.exports = globalThis.HPLCExport;
}
