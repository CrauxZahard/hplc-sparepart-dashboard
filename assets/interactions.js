/* =========================================================
   HPLC Sparepart Dashboard - interactions, forms, reports
   ========================================================= */
(function (global) {
  "use strict";

  var App = global.HPLCApp;
  var P = global.HPLC;
  var X = global.HPLCExport;
  var R = global.HPLCReports;
  var V = App.views;
  var H = App.helpers;
  var esc = H.esc;
  var icon = H.icon;

  function db() { return App.getDB(); }
  function state() { return App.state; }

  /* ---------------- validation ---------------- */
  function fieldWrap(input) { return input ? input.closest(".field") : null; }

  function setError(input, message) {
    var wrap = fieldWrap(input);
    if (!wrap) return;
    wrap.classList.add("invalid");
    var slot = wrap.querySelector(".field-error span");
    if (slot) slot.textContent = message;
  }

  function clearErrors(form) {
    if (!form) return;
    Array.prototype.forEach.call(form.querySelectorAll(".field.invalid"), function (el) {
      el.classList.remove("invalid");
    });
  }

  function fail(input, message) {
    setError(input, message);
    if (input && typeof input.focus === "function") input.focus();
    App.toast(message, { tone: "error", title: "Cannot save" });
    return false;
  }

  function labelFor(part) { return part ? part.name + " (" + part.partNumber + ")" : "selected sparepart"; }

  /* ---------------- table refresh ---------------- */
  function refreshPartial(targetId, partialName) {
    var el = document.getElementById(targetId);
    if (!el) return;
    var fn = App.partials[partialName];
    if (fn) el.innerHTML = fn();
  }

  /* ---------------- part detail ---------------- */
  function openPart(partId) {
    var part = P.partOf(db(), partId);
    if (!part) {
      App.toast("That sparepart could not be found.", { tone: "error" });
      return;
    }
    var stock = P.stockMap(db())[part.id] || 0;
    var usage = P.usageMap(db())[part.id] || 0;
    var cat = P.categoryOf(db(), part.categoryId);
    var supplier = P.supplierOf(db(), part.supplierId);
    var status = P.statusOf(stock, part.minStock);
    var avg = P.avgMonthlyUsage(db(), part.id, 6);
    var cover = avg > 0 ? (stock / avg) : null;
    var history = db().transactions.filter(function (t) { return t.partId === part.id; }).sort(function (a, b) {
      if (a.date === b.date) return a.id < b.id ? 1 : -1;
      return a.date < b.date ? 1 : -1;
    }).slice(0, 8);

    var log = history.length ? history.map(function (t) {
      return '<div class="detail-log-row ' + (t.type === "IN" ? "in" : "out") + '">' +
        icon(t.type === "IN" ? "in" : "out") +
        "<div><strong>" + (t.type === "IN" ? "Received" : "Used") + " " + P.fmtNumber(t.qty) + " " + esc(part.unit) + " &middot; " + esc(P.fmtDate(t.date)) + "</strong>" +
        "<small>" + esc(t.user || "-") + (t.reason ? " &middot; " + esc(t.reason) : "") + " &middot; balance " + P.fmtNumber(t.remainingStock) + "</small></div>" +
        '<span style="color:' + (t.type === "IN" ? "#047857" : "#b45309") + '">' + (t.type === "IN" ? "+" : "-") + P.fmtNumber(t.qty) + "</span></div>";
    }).join("") : '<p style="font-size:10.5px;color:var(--muted)">No transactions recorded yet.</p>';

    App.openModal({
      title: part.name,
      subtitle: part.partNumber + " - " + cat.shortName,
      size: "wide",
      body:
        '<div class="detail-stock">' +
          "<div><span>Current stock</span><strong>" + P.fmtNumber(stock) + " <small>" + esc(part.unit) + "</small></strong></div>" +
          "<div><span>Minimum</span><strong>" + P.fmtNumber(part.minStock) + "</strong></div>" +
          "<div><span>Maximum</span><strong>" + P.fmtNumber(part.maxStock) + "</strong></div>" +
          "<div><span>Status</span><strong style=\"font-size:11px\">" + esc(P.statusMeta(status).label) + "</strong></div>" +
        "</div>" +
        '<div class="detail-grid three">' +
          '<div class="detail-item"><span>Item ID</span><strong class="copy-wrap"><span class="mono">' + esc(part.id) + '</span><button class="copy-btn" type="button" data-action="copy" data-copy-text="' + esc(part.id) + '" aria-label="Copy item ID" title="Copy">' + icon('copy') + '</button></strong></div>' +
          "<div class=\"detail-item\"><span>HPLC category</span><strong>" + esc(cat.name) + "</strong></div>" +
          "<div class=\"detail-item\"><span>Equipment</span><strong>" + esc(part.equipment) + "</strong></div>" +
          "<div class=\"detail-item\"><span>Location</span><strong>" + esc(part.location) + "</strong></div>" +
          "<div class=\"detail-item\"><span>Unit price</span><strong>" + esc(P.fmtCurrency(part.unitPrice)) + "</strong></div>" +
          "<div class=\"detail-item\"><span>Stock value</span><strong>" + esc(P.fmtCurrency(stock * part.unitPrice)) + "</strong></div>" +
          "<div class=\"detail-item\"><span>Supplier</span><strong>" + esc(supplier ? supplier.name : "-") + "</strong></div>" +
          "<div class=\"detail-item\"><span>Lead time</span><strong>" + (supplier ? supplier.leadTimeDays + " days" : "-") + "</strong></div>" +
          "<div class=\"detail-item\"><span>Coverage</span><strong>" + (cover === null ? "-" : cover.toFixed(1) + " months") + "</strong></div>" +
        "</div>" +
        '<div class="detail-section"><h3>Usage summary</h3><div class="detail-grid">' +
          "<div class=\"detail-item\"><span>Total used</span><strong>" + P.fmtNumber(usage) + " " + esc(part.unit) + "</strong></div>" +
          "<div class=\"detail-item\"><span>Average monthly use</span><strong>" + avg.toFixed(1) + " " + esc(part.unit) + "</strong></div>" +
        "</div></div>" +
        '<div class="detail-section"><h3>Recent movement</h3><div class="detail-log">' + log + "</div></div>" +
        (part.remarks ? '<div class="detail-section"><h3>Remarks</h3><p style="font-size:11px;color:var(--ink-2);line-height:1.55">' + esc(part.remarks) + "</p></div>" : ""),
      footer:
        '<span class="modal-note">' + esc(part.id) + " &middot; stock derived from ledger</span>" +
        (App.isAdmin() ? '<button class="btn btn-secondary" type="button" data-action="edit-part" data-id="' + esc(part.id) + '">' + icon("edit") + "Edit" + "</button>" : "") +
        '<button class="btn btn-secondary" type="button" data-action="go" data-href="#/stock-in?part=' + esc(part.id) + '">' + icon("in") + "Receive" + "</button>" +
        '<button class="btn btn-primary" type="button" data-action="go" data-href="#/stock-out?part=' + esc(part.id) + '">' + icon("out") + "Record usage" + "</button>"
    });
  }

  App.openPart = openPart;

  /* ---------------- transaction detail ---------------- */
  function openTxn(txnId) {
    var t = db().transactions.filter(function (x) { return x.id === txnId; })[0];
    if (!t) {
      App.toast("Transaction not found.", { tone: "error" });
      return;
    }
    var part = P.partOf(db(), t.partId);
    var cat = P.categoryOf(db(), t.categoryId);
    var eq = t.equipmentId ? P.equipmentOf(db(), t.equipmentId) : null;
    var supplier = t.supplierId ? P.supplierOf(db(), t.supplierId) : null;
    var items = [
      ["Transaction ID", '<span class="copy-wrap"><span class="mono">' + esc(t.id) + '</span><button class="copy-btn" type="button" data-action="copy" data-copy-text="' + esc(t.id) + '" aria-label="Copy transaction ID" title="Copy">' + icon('copy') + '</button></span>'],
      ["Type", H.txnType(t)],
      ["Date", esc(P.fmtDate(t.date))],
      ["Recorded at", esc(P.fmtDateTime(t.createdAt))],
      ["HPLC category", esc(cat ? cat.name : "-")],
      ["Sparepart", esc(part ? part.name : t.partId)],
      ["Part number", '<span class="copy-wrap"><span class="mono">' + esc(part ? part.partNumber : "-") + '</span>' + (part ? '<button class="copy-btn" type="button" data-action="copy" data-copy-text="' + esc(part.partNumber) + '" aria-label="Copy part number" title="Copy">' + icon('copy') + '</button>' : '') + '</span>'],
      ["Quantity", (t.type === "IN" ? "+" : "-") + P.fmtNumber(t.qty) + " " + esc(part ? part.unit : "")],
      ["Previous stock", P.fmtNumber(t.previousStock)],
      ["Remaining stock", P.fmtNumber(t.remainingStock)],
      ["Recorded by", esc(t.user || "-")]
    ];
    if (t.type === "IN") {
      items.push(["Supplier", esc(supplier ? supplier.name : "-")]);
      items.push(["Purchase order", esc(t.poNumber || "-")]);
      items.push(["Invoice", esc(t.invoiceNumber || "-")]);
      items.push(["Received by", esc(t.receivedBy || "-")]);
    } else {
      items.push(["Equipment", esc(eq ? eq.code + " - " + eq.name : "-")]);
      items.push(["Equipment location", esc(t.equipmentLocation || (eq ? eq.location : "-"))]);
      items.push(["Technician", esc(t.technician || t.user || "-")]);
      items.push(["Approved by", esc(t.approvedBy || "-")]);
      items.push(["Reason", esc(t.reason || "-")]);
    }

    App.openModal({
      title: "Transaction " + t.id,
      subtitle: P.fmtDate(t.date) + " - " + (cat ? cat.shortName : "") + " - " + (part ? part.name : ""),
      body:
        '<div class="detail-grid">' + items.map(function (pair) {
          return '<div class="detail-item"><span>' + esc(pair[0]) + "</span><strong>" + pair[1] + "</strong></div>";
        }).join("") + "</div>" +
        (t.problem ? '<div class="detail-section"><h3>Problem / failure description</h3><p style="font-size:11px;color:var(--ink-2);line-height:1.6">' + esc(t.problem) + "</p></div>" : "") +
        (t.remarks ? '<div class="detail-section"><h3>Remarks</h3><p style="font-size:11px;color:var(--ink-2);line-height:1.6">' + esc(t.remarks) + "</p></div>" : "") +
        '<div class="detail-section"><h3>Stock effect</h3><div class="detail-stock" style="grid-template-columns:repeat(3,1fr);margin-bottom:0">' +
          "<div><span>Before</span><strong>" + P.fmtNumber(t.previousStock) + "</strong></div>" +
          "<div><span>Change</span><strong>" + (t.type === "IN" ? "+" : "-") + P.fmtNumber(t.qty) + "</strong></div>" +
          "<div><span>After</span><strong>" + P.fmtNumber(t.remainingStock) + "</strong></div>" +
        "</div></div>",
      footer: '<span class="modal-note">' + icon("lock") + " Immutable audit record</span>" +
        '<button class="btn btn-secondary" type="button" data-action="go" data-href="#/master?part=' + esc(t.partId) + '">Open sparepart</button>' +
        '<button class="btn btn-primary" type="button" data-action="close-modal">Close</button>'
    });
  }

  /* ---------------- part form ---------------- */
  function partForm(part) {
    var isEdit = !!part;
    var categories = db().categories.map(function (c) {
      return '<option value="' + c.id + '"' + (part && part.categoryId === c.id ? " selected" : "") + ">" + esc(c.name) + "</option>";
    }).join("");
    var suppliers = db().suppliers.map(function (s) {
      return '<option value="' + s.id + '"' + (part && part.supplierId === s.id ? " selected" : "") + ">" + esc(s.name) + "</option>";
    }).join("");
    var units = ["pc", "pcs", "set", "kit", "pack", "bottle", "vial"];

    App.openModal({
      title: isEdit ? "Edit sparepart" : "Add sparepart",
      subtitle: isEdit ? "Update master data. Stock is not editable here." : "Create a new master record. Opening stock is recorded as an IN transaction.",
      size: "wide",
      body:
        '<form data-form="part" id="partForm" novalidate>' +
          (isEdit ? '<input type="hidden" name="id" value="' + esc(part.id) + '">' : "") +
          '<div class="form-grid">' +
            '<div class="field span-2"><label for="pfName">Sparepart name <span class="req">*</span></label><input class="input" id="pfName" name="name" value="' + esc(part ? part.name : "") + '" autocomplete="off"><span class="field-error">' + icon("alert") + "<span></span></span></div>" +
            '<div class="field"><label for="pfPartNumber">Part number <span class="req">*</span></label><input class="input" id="pfPartNumber" name="partNumber" value="' + esc(part ? part.partNumber : "") + '" autocomplete="off"><span class="field-hint">Use the manufacturer part number exactly.</span><span class="field-error">' + icon("alert") + "<span></span></span></div>" +
            '<div class="field"><label for="pfCategory">HPLC category <span class="req">*</span></label><select class="select" id="pfCategory" name="categoryId">' + categories + '</select><span class="field-error">' + icon("alert") + "<span></span></span></div>" +
            '<div class="field"><label for="pfEquipment">Equipment</label><input class="input" id="pfEquipment" name="equipment" value="' + esc(part ? part.equipment : "") + '" placeholder="Pump LC-20AD"></div>' +
            '<div class="field"><label for="pfUnit">Unit of measure</label><select class="select" id="pfUnit" name="unit">' + units.map(function (u) {
              return '<option value="' + u + '"' + (part && part.unit === u ? " selected" : "") + ">" + u + "</option>";
            }).join("") + "</select></div>" +
            '<div class="field"><label for="pfMin">Minimum stock <span class="req">*</span></label><input class="input" id="pfMin" name="minStock" type="number" min="0" step="1" value="' + (part ? part.minStock : 2) + '"><span class="field-error">' + icon("alert") + "<span></span></span></div>" +
            '<div class="field"><label for="pfMax">Maximum stock <span class="req">*</span></label><input class="input" id="pfMax" name="maxStock" type="number" min="1" step="1" value="' + (part ? part.maxStock : 10) + '"><span class="field-error">' + icon("alert") + "<span></span></span></div>" +
            '<div class="field"><label for="pfPrice">Unit price (IDR) <span class="req">*</span></label><input class="input" id="pfPrice" name="unitPrice" type="number" min="0" step="1000" value="' + (part ? part.unitPrice : 0) + '"><span class="field-error">' + icon("alert") + "<span></span></span></div>" +
            (isEdit ? "" : '<div class="field"><label for="pfOpening">Opening stock</label><input class="input" id="pfOpening" name="openingStock" type="number" min="0" step="1" value="0"><span class="field-hint">Recorded as an opening-balance IN transaction.</span></div>') +
            '<div class="field"><label for="pfSupplier">Supplier</label><select class="select" id="pfSupplier" name="supplierId">' + suppliers + "</select></div>" +
            '<div class="field span-2"><label for="pfLocation">Storage location</label><input class="input" id="pfLocation" name="location" value="' + esc(part ? part.location : "") + '" placeholder="Cabinet A - A1-01"></div>' +
            '<div class="field span-2"><label for="pfRemarks">Remarks</label><textarea class="textarea" id="pfRemarks" name="remarks" placeholder="Notes about compatibility, storage or handling.">' + esc(part ? part.remarks : "") + "</textarea></div>" +
          "</div>" +
          '<div class="form-note" style="margin-top:14px">' + icon("info") + "<span>Part numbers must be unique within an HPLC category. Existing stock can only change through IN and OUT transactions.</span></div>" +
        "</form>",
      footer:
        '<span class="modal-note">' + (isEdit ? "Editing " + esc(part.id) : "New master record") + "</span>" +
        '<button class="btn btn-secondary" type="button" data-action="close-modal">Cancel</button>' +
        '<button class="btn btn-primary" type="submit" form="partForm">' + icon("check") + (isEdit ? "Save changes" : "Create sparepart") + "</button>"
    });
  }

  /* ---------------- user / supplier / equipment forms ---------------- */
  function openUserForm() {
    var roles = ['<option value="technician">Technician</option>', '<option value="admin">Administrator</option>'].join("");
    App.openModal({
      title: "Add user",
      subtitle: "Demo user management stored in this browser.",
      size: "narrow",
      body: '<form data-form="user" id="userForm" novalidate><div class="form-grid">' +
        '<div class="field span-2"><label for="ufName">Full name <span class="req">*</span></label><input class="input" id="ufName" name="name" autocomplete="off"><span class="field-error">' + icon("alert") + "<span></span></span></div>" +
        '<div class="field"><label for="ufRole">Role</label><select class="select" id="ufRole" name="role">' + roles + "</select></div>" +
        '<div class="field"><label for="ufTitle">Job title</label><input class="input" id="ufTitle" name="title" placeholder="Analyst"></div>' +
        '<div class="field span-2"><label for="ufEmail">Email <span class="req">*</span></label><input class="input" id="ufEmail" name="email" type="email" autocomplete="off"><span class="field-error">' + icon("alert") + "<span></span></span></div>" +
      "</div></form>",
      footer: '<button class="btn btn-secondary" type="button" data-action="close-modal">Cancel</button><button class="btn btn-primary" type="submit" form="userForm">' + icon("plus") + "Add user</button>"
    });
  }

  function openSupplierForm() {
    App.openModal({
      title: "Add supplier",
      subtitle: "Suppliers appear in inbound transactions and reports.",
      size: "narrow",
      body: '<form data-form="supplier" id="supplierForm" novalidate><div class="form-grid">' +
        '<div class="field span-2"><label for="sfName">Supplier name <span class="req">*</span></label><input class="input" id="sfName" name="name" autocomplete="off"><span class="field-error">' + icon("alert") + "<span></span></span></div>" +
        '<div class="field"><label for="sfCity">City</label><input class="input" id="sfCity" name="city" placeholder="Jakarta"></div>' +
        '<div class="field"><label for="sfContact">Contact</label><input class="input" id="sfContact" name="contact" placeholder="sales@supplier.co.id"></div>' +
        '<div class="field span-2"><label for="sfLead">Lead time (days)</label><input class="input" id="sfLead" name="leadTimeDays" type="number" min="1" step="1" value="14"></div>' +
      "</div></form>",
      footer: '<button class="btn btn-secondary" type="button" data-action="close-modal">Cancel</button><button class="btn btn-primary" type="submit" form="supplierForm">' + icon("plus") + "Add supplier</button>"
    });
  }

  function openEquipmentForm() {
    var cats = db().categories.map(function (c) {
      return '<option value="' + c.id + '">' + esc(c.name) + "</option>";
    }).join("");
    App.openModal({
      title: "Add equipment",
      subtitle: "Instrument units available in usage transactions.",
      size: "narrow",
      body: '<form data-form="equipment" id="equipmentForm" novalidate><div class="form-grid">' +
        '<div class="field"><label for="efCode">Equipment code <span class="req">*</span></label><input class="input" id="efCode" name="code" placeholder="LC-20AD-04"><span class="field-error">' + icon("alert") + "<span></span></span></div>" +
        '<div class="field"><label for="efCat">HPLC category</label><select class="select" id="efCat" name="categoryId">' + cats + "</select></div>" +
        '<div class="field span-2"><label for="efName">Equipment name</label><input class="input" id="efName" name="name" placeholder="Prominence HPLC system"></div>' +
        '<div class="field span-2"><label for="efLocation">Location</label><input class="input" id="efLocation" name="location" placeholder="Lab 2 - Bench 4"></div>' +
      "</div></form>",
      footer: '<button class="btn btn-secondary" type="button" data-action="close-modal">Cancel</button><button class="btn btn-primary" type="submit" form="equipmentForm">' + icon("plus") + "Add equipment</button>"
    });
  }

  function openUserSwitcher() {
    var rows = db().users.map(function (u) {
      return '<button class="settings-row" type="button" style="width:100%;background:none;border-left:0;border-right:0;border-top:0;text-align:left" data-action="set-user" data-id="' + esc(u.id) + '">' +
        '<span class="avatar' + (u.id === App.currentUser().id ? " accent" : "") + '">' + esc(P.initials(u.name)) + '</span>' +
        '<span class="settings-row-main"><strong>' + esc(u.name) + "</strong><small>" + esc(u.role === "admin" ? "Administrator" : "Technician") + " &middot; " + esc(u.title) + "</small></span>" +
        (u.id === App.currentUser().id ? '<span class="pill ok"><i></i>Active</span>' : icon("chevron-right")) +
      "</button>";
    }).join("");
    App.openModal({
      title: "Switch demo user",
      subtitle: "Role-based access is enforced immediately after switching.",
      size: "narrow",
      body: '<div class="settings-rows" style="margin-top:0">' + rows + "</div>",
      footer: '<button class="btn btn-secondary" type="button" data-action="close-modal">Close</button>'
    });
  }

  /* ---------------- stock form sync ---------------- */
  function syncStockForm(form) {
    var type = form.dataset.form === "stock-in" ? "IN" : "OUT";
    var catSelect = form.querySelector("[data-stock-category]");
    var partSelect = form.querySelector("[data-stock-part]");
    if (!catSelect || !partSelect) return;
    var categoryId = catSelect.value;
    var currentPart = partSelect.value;
    partSelect.innerHTML = App.partials.optionsForParts(categoryId, currentPart);
    var partId = partSelect.value;
    var part = P.partOf(db(), partId);
    if (!part) return;
    var stock = P.stockMap(db())[part.id] || 0;

    var partNumber = form.querySelector("#siPartNumber") || form.querySelector("#soPartNumber");
    if (partNumber) partNumber.value = part.partNumber;

    var unit = form.querySelector("[data-stock-unit]");
    if (unit) unit.textContent = part.unit;

    var available = form.querySelector("[data-stock-available]");
    if (available) available.textContent = stock;

    var equipmentSelect = form.querySelector("[data-stock-equipment]");
    if (equipmentSelect) {
      var currentEq = equipmentSelect.value;
      var eqList = db().equipment.filter(function (e) { return e.categoryId === categoryId; });
      var keepEq = eqList.some(function (e) { return e.id === currentEq; });
      equipmentSelect.innerHTML = App.partials.optionsForEquipment(categoryId, keepEq ? currentEq : "");
      var eqId = equipmentSelect.value;
      var eq = P.equipmentOf(db(), eqId);
      var location = form.querySelector("#soLocation");
      if (location) location.value = eq ? eq.location : "";
    }

    var qtyInput = form.querySelector("[data-stock-qty]");
    var qty = Math.max(1, Math.floor(Number(qtyInput ? qtyInput.value : 1) || 1));
    var target = document.getElementById(type === "IN" ? "stockInPreview" : "stockOutPreview");
    if (App.partials.impactPreview && target) target.innerHTML = App.partials.impactPreview(part, stock, qty, type);

    if (qtyInput) {
      if (type === "OUT" && qty > stock) qtyInput.setAttribute("aria-invalid", "true");
      else qtyInput.removeAttribute("aria-invalid");
    }
  }

  /* ---------------- optimistic submission ---------------- */
  /* Paint the expected result immediately, then write to storage on the next
     frame. If the write fails, roll the preview back and surface the error. */
  function commitOptimistic(form, opts) {
    if (form.dataset.pending === "1") return true;
    form.dataset.pending = "1";
    var button = form.querySelector("button[type=submit]");
    var foot = form.querySelector(".form-foot-note");
    var preview = document.getElementById(opts.previewId);
    var oldNote = foot ? foot.innerHTML : "";
    var oldButton = button ? button.innerHTML : "";
    var oldPreview = preview ? preview.innerHTML : "";

    if (preview && App.partials.impactPreview) {
      preview.innerHTML = App.partials.impactPreview(opts.part, opts.optimisticStock, opts.qty, opts.type);
    }
    if (foot) foot.innerHTML = '<span class="pending-chip" role="status" aria-live="polite"><span class="spinner"></span>Saving transaction...</span>';
    if (button) {
      button.disabled = true;
      button.classList.add("is-pending");
      button.setAttribute("aria-busy", "true");
      button.innerHTML = '<span class="spinner"></span>Saving...';
    }

    global.setTimeout(function () {
      try {
        var txn = opts.commit();
        if (foot && foot.isConnected) foot.innerHTML = '<span class="saved-chip">' + icon("check") + "Saved " + esc(txn.id) + "</span>";
      } catch (err) {
        if (preview && preview.isConnected) preview.innerHTML = oldPreview;
        if (foot && foot.isConnected) foot.innerHTML = oldNote;
        fail(opts.errorInput, err.message);
      } finally {
        if (button && button.isConnected) {
          button.disabled = false;
          button.classList.remove("is-pending");
          button.removeAttribute("aria-busy");
          button.innerHTML = oldButton;
        }
        delete form.dataset.pending;
      }
    }, 170);
    return true;
  }

  /* ---------------- submit handlers ---------------- */
  function submitStockIn(form) {
    clearErrors(form);
    var data = {};
    Array.prototype.forEach.call(form.elements, function (el) {
      if (el.name) data[el.name] = el.value;
    });
    var dateInput = form.querySelector("[name=date]");
    var qtyInput = form.querySelector("[name=qty]");
    var receivedInput = form.querySelector("[name=receivedBy]");
    var partInput = form.querySelector("[name=partId]");
    if (!data.date) return fail(dateInput, "Enter the date the stock was received.");
    if (data.date > P.todayISO()) return fail(dateInput, "The receipt date cannot be in the future.");
    if (!data.partId) return fail(partInput, "Select a sparepart.");
    if (!data.qty || Number(data.qty) < 1 || Math.floor(Number(data.qty)) !== Number(data.qty)) return fail(qtyInput, "Quantity must be a whole number of at least 1.");
    if (Number(data.qty) > 9999) return fail(qtyInput, "Quantity looks unrealistic. Enter 9999 or less.");
    if (!String(data.receivedBy || "").trim()) return fail(receivedInput, "Select who received the stock.");

    var part = P.partOf(db(), data.partId);
    var qty = Number(data.qty);
    var current = P.stockMap(db())[part.id] || 0;
    return commitOptimistic(form, {
      part: part,
      qty: qty,
      type: "IN",
      optimisticStock: current + qty,
      previewId: "stockInPreview",
      errorInput: qtyInput,
      commit: function () {
        var txn = P.recordTransaction(db(), {
          type: "IN",
          date: data.date,
          partId: data.partId,
          qty: qty,
          receivedBy: String(data.receivedBy || "").trim(),
          remarks: String(data.remarks || "").trim(),
          userId: App.currentUser().id,
          userName: App.currentUser().name
        });
        App.toast("Received " + txn.qty + " units. New stock level " + txn.remainingStock + ". Record another or view history.", { title: txn.id + " recorded", duration: 6500 });
        var nextUrl = "#/stock-in?category=" + encodeURIComponent(part.categoryId);
        if (global.location.hash === nextUrl) App.render(); else App.navigate(nextUrl);
        return txn;
      }
    });
  }

  function submitStockOut(form) {
    clearErrors(form);
    var data = {};
    Array.prototype.forEach.call(form.elements, function (el) {
      if (el.name) data[el.name] = el.value;
    });
    var dateInput = form.querySelector("[name=date]");
    var qtyInput = form.querySelector("[name=qty]");
    var partInput = form.querySelector("[name=partId]");
    var problemInput = form.querySelector("[name=problem]");
    var equipmentInput = form.querySelector("[name=equipmentId]");
    var part = P.partOf(db(), data.partId);
    var stock = part ? (P.stockMap(db())[part.id] || 0) : 0;
    if (!data.date) return fail(dateInput, "Enter the usage date.");
    if (data.date > P.todayISO()) return fail(dateInput, "The usage date cannot be in the future.");
    if (!data.partId) return fail(partInput, "Select a sparepart.");
    if (!data.equipmentId) return fail(equipmentInput, "Select the HPLC unit.");
    var eq = P.equipmentOf(db(), data.equipmentId);
    if (!eq || (part && eq.categoryId !== part.categoryId)) return fail(equipmentInput, "Selected HPLC unit must match the sparepart category.");
    if (!data.qty || Number(data.qty) < 1 || Math.floor(Number(data.qty)) !== Number(data.qty)) return fail(qtyInput, "Quantity must be a whole number of at least 1.");
    if (Number(data.qty) > stock) return fail(qtyInput, "Insufficient stock. Only " + stock + " " + (part ? part.unit : "units") + " available.");
    // Problem description is important for audit but shouldn't block urgent logging.
    var problem = String(data.problem || "").trim();

    var qty = Number(data.qty);
    return commitOptimistic(form, {
      part: part,
      qty: qty,
      type: "OUT",
      optimisticStock: Math.max(0, stock - qty),
      previewId: "stockOutPreview",
      errorInput: qtyInput,
      commit: function () {
        var txn = P.recordTransaction(db(), {
          type: "OUT",
          date: data.date,
          partId: data.partId,
          qty: qty,
          equipmentId: data.equipmentId,
          equipmentLocation: data.equipmentLocation,
          technician: data.technician,
          approvedBy: data.approvedBy,
          reason: data.reason,
          problem: problem,
          remarks: String(data.remarks || "").trim(),
          userId: App.currentUser().id,
          userName: App.currentUser().name
        });
        App.toast("Used " + txn.qty + " units. Remaining stock " + txn.remainingStock + ". Record another or view history.", { title: txn.id + " recorded", duration: 6500 });
        var nextUrl = "#/stock-out?category=" + encodeURIComponent(part.categoryId) + "&equipment=" + encodeURIComponent(data.equipmentId);
        if (global.location.hash === nextUrl) App.render(); else App.navigate(nextUrl);
        return txn;
      }
    });
  }

  /* ---------------- report rendering ---------------- */
  function reportFilters() {
    var s = state().reports;
    return { from: s.from, to: s.to, category: s.category, q: s.q };
  }

  function currentReport() {
    return R.build(db(), state().reports.selected, reportFilters());
  }

  function renderReportPreview() {
    var host = document.getElementById("reportPreview");
    if (!host) return;
    var report = currentReport();
    var title = document.getElementById("reportTitle");
    if (title) title.textContent = report.title;
    var sub = document.getElementById("reportSubtitle");
    if (sub) {
      var cat = state().reports.category === "all" ? "All categories" : (P.categoryOf(db(), state().reports.category) || {}).shortName || "All categories";
      sub.textContent = (state().reports.from || "-") + " to " + (state().reports.to || "-") + " - " + cat;
    }
    host.innerHTML = R.previewHTML(report, esc);
  }

  App.reporting = { currentReport: currentReport, renderPreview: renderReportPreview, renderer: function () { renderReportPreview(); } };

  function downloadReport(format) {
    var report = currentReport();
    var safe = state().reports.selected + "-" + P.todayISO();
    if (!report.rows.length) {
      App.toast("There are no rows to export for these filters.", { tone: "warn", title: "Empty report" });
      return;
    }
    if (format === "pdf") X.downloadPDF(report, "hplc-" + safe + ".pdf");
    else X.downloadXLSX(report, "hplc-" + safe + ".xlsx");
    App.toast("Your " + (format === "pdf" ? "PDF" : "Excel") + " report is downloading.", { title: report.rows.length + " rows exported" });
  }

  /* ---------------- palette ---------------- */
  var paletteItems = [];
  var paletteIndex = 0;

  function paletteCollection() {
    var items = [
      { label: "Dashboard", sub: "Overview and KPIs", href: "#/dashboard", icon: "dashboard", group: "Pages" },
      { label: "Sparepart Master", sub: "Master database", href: "#/master", icon: "box", group: "Pages" },
      { label: "Stock In", sub: "Receive sparepart stock", href: "#/stock-in", icon: "in", group: "Actions" },
      { label: "Stock Out / Usage", sub: "Record a replacement", href: "#/stock-out", icon: "out", group: "Actions" },
      { label: "Inventory Monitoring", sub: "Low stock and reorder", href: "#/inventory", icon: "activity", group: "Pages" },
      { label: "Transaction History", sub: "Audit trail", href: "#/history", icon: "history", group: "Pages" },
      { label: "HPLC Categories", sub: "Per-instrument monitoring", href: "#/categories", icon: "layers", group: "Pages" },
      { label: "Reports", sub: "Excel and PDF exports", href: "#/reports", icon: "file", group: "Pages" },
      { label: "Settings", sub: "Users, suppliers, data", href: "#/settings", icon: "settings", group: "Pages" }
    ];
    db().spareparts.forEach(function (p) {
      var cat = P.categoryOf(db(), p.categoryId);
      items.push({
        label: p.name,
        sub: p.partNumber + " - " + cat.shortName + " - " + p.equipment,
        href: "#/master?part=" + p.id,
        icon: "box",
        group: "Spareparts"
      });
    });
    return items;
  }

  function renderPaletteResults(query) {
    var host = document.getElementById("paletteResults");
    if (!host) return;
    var q = String(query || "").trim().toLowerCase();
    var filtered = paletteItems.filter(function (item) {
      if (!q) return true;
      return (item.label + " " + item.sub + " " + item.group).toLowerCase().indexOf(q) > -1;
    }).slice(0, 40);
    paletteIndex = 0;
    if (!filtered.length) {
      host.innerHTML = '<div class="palette-empty">No matches. Try a part number, sparepart name or page.</div>';
      return;
    }
    var out = "";
    var lastGroup = "";
    filtered.forEach(function (item, index) {
      if (item.group !== lastGroup) {
        out += '<p class="palette-group-label">' + esc(item.group) + "</p>";
        lastGroup = item.group;
      }
      out += '<button type="button" class="palette-item' + (index === 0 ? " active" : "") + '" data-palette-index="' + index + '" data-href="' + esc(item.href) + '">' +
        icon(item.icon) + '<span class="palette-item-main"><strong>' + esc(item.label) + "</strong><small>" + esc(item.sub) + "</small></span>" +
        '<span>' + (item.group === "Spareparts" ? "View" : "Open") + "</span></button>";
    });
    host.innerHTML = out;
    host._items = filtered;
  }

  function movePalette(direction) {
    var host = document.getElementById("paletteResults");
    if (!host || !host._items || !host._items.length) return;
    var buttons = host.querySelectorAll(".palette-item");
    paletteIndex = (paletteIndex + direction + buttons.length) % buttons.length;
    Array.prototype.forEach.call(buttons, function (b, i) { b.classList.toggle("active", i === paletteIndex); });
    buttons[paletteIndex].scrollIntoView({ block: "nearest" });
  }

  App.openPalette = function () {
    var root = document.getElementById("paletteRoot");
    paletteItems = paletteCollection();
    root.innerHTML = '<div class="palette" role="dialog" aria-modal="true" aria-label="Search dashboard">' +
      '<div class="palette-search">' + icon("search") + '<input type="text" placeholder="Search spareparts, pages or actions..." aria-label="Search dashboard" autocomplete="off"><kbd>ESC</kbd></div>' +
      '<div class="palette-results" id="paletteResults"></div>' +
      '<div class="palette-foot"><span><kbd>&uarr;</kbd><kbd>&darr;</kbd> navigate</span><span><kbd>Enter</kbd> open</span><span><kbd>Ctrl K</kbd> toggle</span></div>' +
    "</div>";
    root.classList.add("open");
    root.setAttribute("aria-hidden", "false");
    var input = root.querySelector("input");
    input.addEventListener("input", function () { renderPaletteResults(input.value); });
    input.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") { e.preventDefault(); movePalette(1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); movePalette(-1); }
      else if (e.key === "Enter") {
        e.preventDefault();
        var host = document.getElementById("paletteResults");
        var item = host && host._items ? host._items[paletteIndex] : null;
        if (item) { App.closePalette(); App.navigate(item.href); }
      }
    });
    root.addEventListener("click", function (e) {
      var item = e.target.closest("[data-href]");
      if (!item) return;
      App.closePalette();
      App.navigate(item.getAttribute("data-href"));
    });
    renderPaletteResults("");
    input.focus();
  };

  /* ---------------- handlers ---------------- */
  function requireAdmin() {
    if (App.isAdmin()) return true;
    App.toast("Switch to an administrator account to change master data or settings.", { tone: "warn", title: "Permission required" });
    return false;
  }

  App.handlers["chart-months"] = function (el) {
    state().dashboardMonths = Number(el.getAttribute("data-months")) === 12 ? 12 : 6;
    App.render();
  };

  App.handlers["sort-master"] = function (el) {
    var s = state().master;
    var key = el.getAttribute("data-sort");
    if (s.sort === key) s.dir = s.dir === "asc" ? "desc" : "asc";
    else { s.sort = key; s.dir = "asc"; }
    s.page = 1;
    refreshPartial("masterTable", "masterTable");
  };

  App.handlers["sort-history"] = function (el) {
    var s = state().history;
    var key = el.getAttribute("data-sort");
    if (s.sort === key) s.dir = s.dir === "asc" ? "desc" : "asc";
    else { s.sort = key; s.dir = "desc"; }
    s.page = 1;
    refreshPartial("historyTable", "historyTable");
  };

  App.handlers.page = function (el) {
    var list = el.getAttribute("data-list");
    var page = Number(el.getAttribute("data-page"));
    if (!list || !page) return;
    if (list === "master") { state().master.page = page; refreshPartial("masterTable", "masterTable"); }
    else if (list === "history") { state().history.page = page; refreshPartial("historyTable", "historyTable"); }
    else if (list === "inventory") { state().inventory.page = page; refreshPartial("inventoryTable", "inventoryTable"); }
  };

  App.handlers["reset-master"] = function () {
    state().master.q = "";
    state().master.category = "all";
    state().master.status = "all";
    state().master.equipment = "all";
    state().master.location = "all";
    state().master.page = 1;
    App.render();
  };

  App.handlers["master-equipment"] = function (el) {
    state().master.equipment = el.getAttribute("data-value") || "all";
    state().master.page = 1;
    App.render();
  };

  App.handlers["master-cabinet"] = function (el) {
    state().master.location = el.getAttribute("data-value") || "all";
    state().master.page = 1;
    App.render();
  };

  App.handlers["reset-history"] = function () {
    var s = state().history;
    s.q = "";
    s.type = "all";
    s.category = "all";
    s.part = "";
    s.from = "";
    s.to = "";
    s.page = 1;
    App.render();
  };

  App.handlers["open-part"] = function (el) { openPart(el.getAttribute("data-id")); };
  App.handlers["open-txn"] = function (el) { openTxn(el.getAttribute("data-id")); };
  App.handlers["add-part"] = function () { if (requireAdmin()) partForm(null); };
  App.handlers["edit-part"] = function (el) {
    if (!requireAdmin()) return;
    var part = P.partOf(db(), el.getAttribute("data-id"));
    if (part) partForm(part);
  };

  App.handlers["reset-stock-in"] = function (el) {
    var form = el.closest("form");
    if (!form) return;
    form.reset();
    clearErrors(form);
    syncStockForm(form);
  };

  App.handlers["reset-stock-out"] = function (el) {
    var form = el.closest("form");
    if (!form) return;
    form.reset();
    clearErrors(form);
    syncStockForm(form);
  };

  App.handlers["export-history"] = function () {
    var rows = App.filtering.historyRows();
    if (!rows.length) {
      App.toast("No transactions match the current filters.", { tone: "warn" });
      return;
    }
    var report = {
      columns: [
        { label: "Transaction ID" }, { label: "Date" }, { label: "Type" }, { label: "HPLC category" },
        { label: "Sparepart" }, { label: "Part number" }, { label: "Equipment" },
        { label: "Quantity", type: "number" }, { label: "Previous stock", type: "number" },
        { label: "Remaining stock", type: "number" }, { label: "User" }, { label: "Technician" },
        { label: "Supplier" }, { label: "PO number" }, { label: "Invoice" },
        { label: "Reason" }, { label: "Problem" }, { label: "Approved by" }, { label: "Remarks" }
      ],
      rows: rows.map(function (t) {
        var part = P.partOf(db(), t.partId);
        var cat = P.categoryOf(db(), t.categoryId);
        var eq = t.equipmentId ? P.equipmentOf(db(), t.equipmentId) : null;
        var supplier = t.supplierId ? P.supplierOf(db(), t.supplierId) : null;
        return [
          t.id, P.fmtDate(t.date), t.type, cat ? cat.shortName : "", part ? part.name : "", part ? part.partNumber : "",
          eq ? eq.code : "", t.qty, t.previousStock, t.remainingStock, t.user || "", t.technician || "",
          supplier ? supplier.name : "", t.poNumber || "", t.invoiceNumber || "", t.reason || "",
          t.problem || "", t.approvedBy || "", t.remarks || ""
        ];
      })
    };
    X.csv(report, "hplc-transactions-" + P.todayISO() + ".csv");
    App.toast("Transaction history exported as CSV.", { title: rows.length + " rows" });
  };

  App.handlers["select-report"] = function (el) {
    state().reports.selected = el.getAttribute("data-id");
    App.render();
  };

  App.handlers["open-report"] = function (el) {
    state().reports.selected = el.getAttribute("data-report") || "low-stock";
    if (state().route.page === "reports") App.render();
    else App.navigate("#/reports");
  };

  App.handlers["copy"] = function (el) {
    var text = el.getAttribute("data-copy-text") || "";
    if (!text) return;
    function done() {
      el.classList.add("copied");
      var orig = el.innerHTML;
      el.innerHTML = icon("check");
      el.setAttribute("aria-label", "Copied");
      setTimeout(function () { el.classList.remove("copied"); el.innerHTML = orig; el.setAttribute("aria-label", "Copy to clipboard"); }, 1400);
    }
    function fallbackCopy(t) {
      var ta = document.createElement("textarea"); ta.value = t; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); } catch (e) {} ta.remove();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text); done(); });
    } else { fallbackCopy(text); done(); }
  };

  App.handlers["download-report"] = function (el) { downloadReport(el.getAttribute("data-format")); };

  App.handlers["switch-user"] = function () { openUserSwitcher(); };
  App.handlers["set-user"] = function (el) {
    var id = el.getAttribute("data-id");
    App.closeModal();
    if (App.setUser(id)) App.toast("Active user changed. Role permissions updated.", { title: App.currentUser().name });
  };

  App.handlers["use-user"] = function (el) {
    var id = el.getAttribute("data-id");
    if (App.setUser(id)) App.toast("Active user changed.", { title: App.currentUser().name });
  };

  App.handlers["backup"] = function () {
    if (!requireAdmin()) return;
    P.downloadJSON(db());
    App.toast("Full JSON backup downloaded.", { title: "Backup ready" });
  };

  App.handlers["restore"] = function () {
    if (!requireAdmin()) return;
    var input = document.getElementById("restoreFile");
    if (input) input.click();
  };

  App.handlers["reset-data"] = function () {
    if (!requireAdmin()) return;
    App.confirm({
      title: "Reset demo database?",
      message: "This replaces the current inventory, transactions, users and settings with freshly generated demo data. Download a backup first if you need to keep your records.",
      confirmLabel: "Reset database",
      danger: true,
      onConfirm: function () {
        P.reset();
        App.closeModal();
        App.toast("Demo database reset. Reloading...", { title: "Data restored" });
        setTimeout(function () { global.location.reload(); }, 650);
      }
    });
  };

  App.handlers["add-user"] = function () { if (requireAdmin()) openUserForm(); };
  App.handlers["add-supplier"] = function () { if (requireAdmin()) openSupplierForm(); };
  App.handlers["add-equipment"] = function () { if (requireAdmin()) openEquipmentForm(); };

  /* ---------------- forms ---------------- */
  App.onSubmit = function (form) {
    var kind = form.dataset.form;
    if (kind === "stock-in") { submitStockIn(form); return; }
    if (kind === "stock-out") { submitStockOut(form); return; }
    if (kind === "lab-settings") {
      if (!requireAdmin()) return;
      var labName = form.querySelector("[name=labName]").value.trim();
      if (!labName) { App.toast("Laboratory name cannot be empty.", { tone: "error" }); return; }
      db().meta.labName = labName;
      db().settings.defaultLocation = form.querySelector("[name=defaultLocation]").value.trim();
      P.save(db());
      App.toast("Laboratory profile saved.", { title: "Settings updated" });
      App.render();
      return;
    }
    if (kind === "part") {
      if (!requireAdmin()) return;
      var payload = {
        name: form.querySelector("[name=name]").value.trim(),
        partNumber: form.querySelector("[name=partNumber]").value.trim(),
        categoryId: form.querySelector("[name=categoryId]").value,
        equipment: form.querySelector("[name=equipment]").value.trim(),
        unit: form.querySelector("[name=unit]").value,
        minStock: Number(form.querySelector("[name=minStock]").value),
        maxStock: Number(form.querySelector("[name=maxStock]").value),
        unitPrice: Number(form.querySelector("[name=unitPrice]").value),
        supplierId: form.querySelector("[name=supplierId]").value,
        location: form.querySelector("[name=location]").value.trim(),
        remarks: form.querySelector("[name=remarks]").value.trim()
      };
      var openingField = form.querySelector("[name=openingStock]");
      if (openingField) payload.openingStock = Number(openingField.value);
      var nameInput = form.querySelector("[name=name]");
      var partNumberInput = form.querySelector("[name=partNumber]");
      var minInput = form.querySelector("[name=minStock]");
      var maxInput = form.querySelector("[name=maxStock]");
      var priceInput = form.querySelector("[name=unitPrice]");
      clearErrors(form);
      if (!payload.name) { setError(nameInput, "Enter the sparepart name."); nameInput.focus(); return; }
      if (!payload.partNumber) { setError(partNumberInput, "Enter the manufacturer part number."); partNumberInput.focus(); return; }
      if (payload.minStock < 0) { setError(minInput, "Minimum stock cannot be negative."); return; }
      if (payload.maxStock < 1) { setError(maxInput, "Maximum stock must be at least 1."); return; }
      if (payload.minStock > payload.maxStock) { setError(minInput, "Minimum cannot exceed maximum."); return; }
      if (payload.unitPrice < 0) { setError(priceInput, "Unit price cannot be negative."); return; }
      try {
        var idInput = form.querySelector("[name=id]");
        var saved = idInput ? P.updatePart(db(), idInput.value, payload) : P.addPart(db(), payload);
        App.closeModal();
        App.toast(saved.name + " saved to the master database.", { title: idInput ? "Sparepart updated" : "Sparepart created" });
        App.render();
      } catch (err) {
        App.toast(err.message, { tone: "error", title: "Cannot save" });
      }
      return;
    }
    if (kind === "user") {
      var name = form.querySelector("[name=name]").value.trim();
      var email = form.querySelector("[name=email]").value.trim();
      var nameInputU = form.querySelector("[name=name]");
      var emailInput = form.querySelector("[name=email]");
      clearErrors(form);
      if (!name) { setError(nameInputU, "Enter the user's full name."); return; }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { setError(emailInput, "Enter a valid email address."); return; }
      var seqU = 0;
      db().users.forEach(function (u) {
        var n = parseInt(String(u.id).replace("USR-", ""), 10);
        if (n > seqU) seqU = n;
      });
      db().users.push({
        id: "USR-" + String(seqU + 1).padStart(2, "0"),
        name: name,
        role: form.querySelector("[name=role]").value,
        title: form.querySelector("[name=title]").value.trim() || "Analyst",
        initials: P.initials(name),
        email: email
      });
      P.save(db());
      App.closeModal();
      App.toast(name + " can now access the workspace.", { title: "User added" });
      App.render();
      return;
    }
    if (kind === "supplier") {
      var sname = form.querySelector("[name=name]").value.trim();
      var snameInput = form.querySelector("[name=name]");
      clearErrors(form);
      if (!sname) { setError(snameInput, "Enter the supplier name."); return; }
      var seqS = 0;
      db().suppliers.forEach(function (s) {
        var n = parseInt(String(s.id).replace("SUP-", ""), 10);
        if (n > seqS) seqS = n;
      });
      db().suppliers.push({
        id: "SUP-" + String(seqS + 1).padStart(2, "0"),
        name: sname,
        city: form.querySelector("[name=city]").value.trim(),
        contact: form.querySelector("[name=contact]").value.trim(),
        leadTimeDays: Math.max(1, Number(form.querySelector("[name=leadTimeDays]").value) || 14)
      });
      P.save(db());
      App.closeModal();
      App.toast("Supplier added to the procurement list.", { title: "Supplier saved" });
      App.render();
      return;
    }
    if (kind === "equipment") {
      var code = form.querySelector("[name=code]").value.trim();
      var codeInput = form.querySelector("[name=code]");
      clearErrors(form);
      if (!code) { setError(codeInput, "Enter the equipment code."); return; }
      var seqE = 0;
      db().equipment.forEach(function (e) {
        var n = parseInt(String(e.id).replace("EQ-", ""), 10);
        if (n > seqE) seqE = n;
      });
      db().equipment.push({
        id: "EQ-" + String(seqE + 1).padStart(2, "0"),
        code: code,
        name: form.querySelector("[name=name]").value.trim() || code,
        categoryId: form.querySelector("[name=categoryId]").value,
        location: form.querySelector("[name=location]").value.trim() || db().settings.defaultLocation || ""
      });
      P.save(db());
      App.closeModal();
      App.toast("Equipment unit available in usage forms.", { title: "Equipment added" });
      App.render();
      return;
    }
  };

  function updateMasterCount() {
    var el = document.getElementById("masterCount");
    if (!el) return;
    var n = App.filtering.masterRows().length;
    el.innerHTML = "<i></i>" + n + " item" + (n === 1 ? "" : "s");
  }

  function setBusy(id, busy) {
    var el = document.getElementById(id);
    if (!el) return;
    el.classList.toggle("is-filtering", !!busy);
    if (busy) el.setAttribute("aria-busy", "true");
    else el.removeAttribute("aria-busy");
  }

  var debouncedMaster = P.debounce(function () {
    refreshPartial("masterTable", "masterTable");
    updateMasterCount();
    setBusy("masterTable", false);
  }, 140);
  var debouncedHistory = P.debounce(function () {
    refreshPartial("historyTable", "historyTable");
    setBusy("historyTable", false);
  }, 140);
  var debouncedInventory = P.debounce(function () {
    refreshPartial("inventoryTable", "inventoryTable");
    setBusy("inventoryTable", false);
  }, 140);
  var debouncedReport = P.debounce(function () {
    renderReportPreview();
    setBusy("reportPreview", false);
  }, 180);

  App.onInput = function (e) {
    var t = e.target;
    if (t.matches("[data-master-search]")) {
      state().master.q = t.value;
      state().master.page = 1;
      setBusy("masterTable", true);
      debouncedMaster();
      return;
    }
    if (t.matches("[data-inventory-search]")) {
      state().inventory.q = t.value;
      state().inventory.page = 1;
      setBusy("inventoryTable", true);
      debouncedInventory();
      return;
    }
    if (t.matches("[data-history-search]")) {
      state().history.q = t.value;
      state().history.page = 1;
      setBusy("historyTable", true);
      debouncedHistory();
      return;
    }
    if (t.matches("[data-report-filter]")) {
      state().reports[t.getAttribute("data-report-filter")] = t.value;
      setBusy("reportPreview", true);
      debouncedReport();
      return;
    }
    if (t.matches("[data-stock-qty]")) {
      var form = t.closest("form");
      if (form) syncStockForm(form);
      return;
    }
  };

  App.onChange = function (e) {
    var t = e.target;
    if (t.matches("[data-master-filter]")) {
      state().master[t.getAttribute("data-master-filter")] = t.value;
      state().master.page = 1;
      App.render();
      return;
    }
    if (t.matches("[data-inventory-filter]")) {
      state().inventory[t.getAttribute("data-inventory-filter")] = t.value;
      state().inventory.page = 1;
      refreshPartial("inventoryTable", "inventoryTable");
      return;
    }
    if (t.matches("[data-history-filter]")) {
      state().history[t.getAttribute("data-history-filter")] = t.value;
      state().history.page = 1;
      refreshPartial("historyTable", "historyTable");
      return;
    }
    if (t.matches("[data-history-date]")) {
      state().history[t.getAttribute("data-history-date")] = t.value;
      state().history.page = 1;
      refreshPartial("historyTable", "historyTable");
      return;
    }
    if (t.matches("[data-report-filter]")) {
      state().reports[t.getAttribute("data-report-filter")] = t.value;
      renderReportPreview();
      return;
    }
    if (t.matches("[data-stock-category]")) {
      var form = t.closest("form");
      if (form) syncStockForm(form);
      return;
    }
    if (t.matches("[data-stock-part]")) {
      var form2 = t.closest("form");
      if (form2) syncStockForm(form2);
      return;
    }
    if (t.matches("[data-stock-equipment]")) {
      var form3 = t.closest("form");
      var eq = P.equipmentOf(db(), t.value);
      var location = form3 ? form3.querySelector("#soLocation") : null;
      if (location) location.value = eq ? eq.location : "";
    }
    if (t.matches("#restoreFile")) {
      var file = t.files && t.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          P.importDB(String(reader.result));
          App.toast("Backup restored. Reloading...", { title: "Import complete" });
          setTimeout(function () { global.location.reload(); }, 650);
        } catch (err) {
          App.toast(err.message, { tone: "error", title: "Import failed" });
        }
      };
      reader.readAsText(file);
    }
  };

  App.afterRender = function (route) {
    if (route.page === "reports") renderReportPreview();
  };

  /* ---------------- extra click targets + keyboard ---------------- */
  document.addEventListener("click", function (e) {
    var statusBtn = e.target.closest("[data-inventory-status]");
    if (statusBtn) {
      state().inventory.status = statusBtn.getAttribute("data-inventory-status");
      state().inventory.page = 1;
      App.render();
      return;
    }
    var typeBtn = e.target.closest("[data-history-type]");
    if (typeBtn) {
      state().history.type = typeBtn.getAttribute("data-history-type");
      state().history.page = 1;
      App.render();
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    var row = e.target.closest("tr[data-action][tabindex], [data-action][tabindex]");
    if (!row || e.target.closest("input, select, textarea, button, a")) return;
    e.preventDefault();
    row.click();
  });

  /* ---------------- boot ---------------- */
  App.init();
})(window);
