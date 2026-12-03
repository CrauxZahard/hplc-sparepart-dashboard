/* =========================================================
   HPLC Sparepart Dashboard — seed data & demo history
   All part numbers are taken from the supplied HPLC lists.
   Same part numbers are intentionally kept as separate
   stock lines per HPLC category / equipment.
   ========================================================= */
(function (global) {
  "use strict";

  var CATEGORIES = [
    {
      id: "lc20ad",
      code: "LC-20AD/AT",
      name: "HPLC LC-20AD / LC-20AT Series",
      shortName: "LC-20AD/AT",
      accent: "#2563eb",
      soft: "#eff6ff",
      description: "Prominence modular systems — pump, autosampler and UV-VIS detector.",
      icon: "pump"
    },
    {
      id: "lc2030",
      code: "LC-2030/2050",
      name: "HPLC LC2030 / LC2050 Series",
      shortName: "LC-2030/2050",
      accent: "#0d9488",
      soft: "#ecfdf5",
      description: "Nexera / integrated systems — high-pressure valves and detector optics.",
      icon: "system"
    },
    {
      id: "lc2010",
      code: "LC-2010",
      name: "HPLC LC-2010 Series",
      shortName: "LC-2010",
      accent: "#7c3aed",
      soft: "#f5f3ff",
      description: "Integrated LC-2010 platforms — pump, autosampler and detector.",
      icon: "legacy"
    }
  ];

  var EQUIPMENT = [
    { id: "EQ-01", categoryId: "lc20ad", code: "HPLC-2", name: "HPLC-2 – LC-20AD", location: "Lab HPLC – Bench 2", module: "Pump LC-20AD" },
    { id: "EQ-02", categoryId: "lc20ad", code: "HPLC-3", name: "HPLC-3 – LC-20AT", location: "Lab HPLC – Bench 3", module: "Pump LC-20AT" },
    { id: "EQ-03", categoryId: "lc20ad", code: "HPLC-4", name: "HPLC-4 – LC-20AD", location: "Lab HPLC – Bench 4", module: "Pump LC-20AD" },
    { id: "EQ-04", categoryId: "lc2030", code: "HPLC-5", name: "HPLC-5 – LC-2030", location: "Lab HPLC – Bench 5", module: "Pump LC-2030" },
    { id: "EQ-05", categoryId: "lc2030", code: "HPLC-12", name: "HPLC-12 – LC-2050", location: "Lab HPLC – Bench 12", module: "Pump LC-2050" },
    { id: "EQ-06", categoryId: "lc2010", code: "HPLC-1", name: "HPLC-1 – LC-2010", location: "Lab HPLC – Bench 1", module: "Pump LC-2010" },
    { id: "EQ-07", categoryId: "lc2010", code: "HPLC-6", name: "HPLC-6 – LC-2010", location: "Lab HPLC – Bench 6", module: "Pump LC-2010" }
  ];

  var SUPPLIERS = [
    { id: "SUP-01", name: "PT Shimadzu Indonesia", contact: "instrument.support@shimadzu.co.id", phone: "+62 21 2956 4400", city: "Jakarta", leadTimeDays: 14, code: "SMD" },
    { id: "SUP-02", name: "PT Sains Instrumentasi", contact: "sales@sainsinstrumentasi.co.id", phone: "+62 22 720 1122", city: "Bandung", leadTimeDays: 10, code: "SIN" },
    { id: "SUP-03", name: "PT Labtech Nusantara", contact: "order@labtechnusantara.co.id", phone: "+62 31 592 8080", city: "Surabaya", leadTimeDays: 12, code: "LTN" },
    { id: "SUP-04", name: "PT Analitika Prima", contact: "procurement@analitikaprima.co.id", phone: "+62 21 2265 7788", city: "Jakarta", leadTimeDays: 7, code: "ANP" }
  ];

  var USERS = [
    { id: "USR-01", name: "IMB", role: "admin", title: "Analyst", initials: "IMB", email: "imb@lab.id" },
    { id: "USR-02", name: "DCD", role: "admin", title: "Analyst", initials: "DCD", email: "dcd@lab.id" },
    { id: "USR-03", name: "SSC", role: "admin", title: "Analyst", initials: "SSC", email: "ssc@lab.id" },
    { id: "USR-04", name: "MFM", role: "admin", title: "Analyst", initials: "MFM", email: "mfm@lab.id" },
    { id: "USR-05", name: "ERT", role: "admin", title: "Analyst", initials: "ERT", email: "ert@lab.id" },
    { id: "USR-06", name: "CHS", role: "admin", title: "Analyst", initials: "CHS", email: "chs@lab.id" },
    { id: "USR-07", name: "WTU", role: "admin", title: "Analyst", initials: "WTU", email: "wtu@lab.id" },
    { id: "USR-08", name: "CMI", role: "admin", title: "Analyst", initials: "CMI", email: "cmi@lab.id" },
    { id: "USR-09", name: "DLS", role: "admin", title: "Analyst", initials: "DLS", email: "dls@lab.id" },
    { id: "USR-10", name: "KRL", role: "admin", title: "Analyst", initials: "KRL", email: "krl@lab.id" },
    { id: "USR-11", name: "ADT", role: "admin", title: "Analyst", initials: "ADT", email: "adt@lab.id" },
    { id: "USR-12", name: "SFN", role: "admin", title: "Analyst", initials: "SFN", email: "sfn@lab.id" },
    { id: "USR-13", name: "ELD", role: "admin", title: "Analyst", initials: "ELD", email: "eld@lab.id" }
  ];

  /* [equipment, name, part number, unit, unit price (IDR), min, max, opening, location, remarks] */
  var SOURCE = {
    lc20ad: [
      ["Pump LC-20AD", "Suction Filter", "228-45707-91", "pc", 850000, 4, 12, 9, "Cabinet A · A1-01", "Pump inlet protection."],
      ["Pump LC-20AD", "Sapphire Plunger with Grease", "228-35601-93", "pc", 4850000, 1, 3, 2, "Cabinet A · A1-02", ""],
      ["Pump LC-20AD", "Diaphragm (2/pack)", "228-32784-91", "pack", 1650000, 2, 6, 4, "Cabinet A · A1-03", ""],
      ["Pump LC-20AD", "Line Filter", "228-35871-96", "pc", 1250000, 2, 6, 4, "Cabinet A · A1-04", ""],
      ["Pump LC-20AD", "Inlet Check Valve", "228-48249-91", "pc", 3850000, 2, 6, 3, "Cabinet A · A1-05", ""],
      ["Pump LC-20AD", "GFP Plunger Seal LC-20AD", "228-35146", "pc", 2100000, 3, 8, 5, "Cabinet A · A1-06", "Consumable seal — replace in pairs."],
      ["Pump LC-20AD", "Plunger Assy, SIL", "228-37531-91", "pc", 12500000, 1, 2, 1, "Cabinet A · A1-07", "High-value assembly."],
      ["Pump LC-20AD", "Outlet Check Valve", "228-45705-91", "pc", 3950000, 2, 5, 3, "Cabinet A · A1-08", "Listed as “Onlet Check Valve” in source list."],

      ["Pump LC-20AT", "Suction Filter", "228-45707-91", "pc", 850000, 4, 12, 8, "Cabinet A · A2-01", "Same part number as LC-20AD line; stock kept separate."],
      ["Pump LC-20AT", "Sapphire Plunger with Grease", "228-35009-93", "pc", 4650000, 1, 3, 2, "Cabinet A · A2-02", ""],
      ["Pump LC-20AT", "Diaphragm (2/pack)", "228-32784-91", "pack", 1650000, 2, 6, 4, "Cabinet A · A2-03", ""],
      ["Pump LC-20AT", "Line Filter", "228-35871-96", "pc", 1250000, 2, 6, 4, "Cabinet A · A2-04", ""],
      ["Pump LC-20AT", "Inlet Check Valve (PRI in)", "228-45704-92", "pc", 4100000, 2, 5, 3, "Cabinet A · A2-05", ""],
      ["Pump LC-20AT", "GFP Plunger Seal LC-20AT", "228-35145", "pc", 2100000, 3, 8, 5, "Cabinet A · A2-06", ""],
      ["Pump LC-20AT", "PE Plunger Seal LC-20AT", "228-21975-91", "pc", 1850000, 3, 8, 6, "Cabinet A · A2-07", ""],
      ["Pump LC-20AT", "Inlet Check Valve (SEC in)", "228-48249-91", "pc", 3850000, 2, 5, 3, "Cabinet A · A2-08", ""],
      ["Pump LC-20AT", "Inlet Check Valve (SEC in)", "228-48249-96", "pc", 3900000, 2, 5, 2, "Cabinet A · A2-09", ""],
      ["Pump LC-20AT", "Inlet Check Valve (SEC in)", "228-48249-42", "pc", 4050000, 1, 4, 2, "Cabinet A · A2-10", ""],
      ["Pump LC-20AT", "Inlet Check Valve (SEC in)", "228-71780-57", "pc", 4250000, 1, 3, 1, "Cabinet A · A2-11", ""],

      ["Autosampler", "Low Pressure Valve Stator", "228-36917-01", "pc", 4200000, 2, 5, 3, "Cabinet B · B1-01", ""],
      ["Autosampler", "Low Pressure Valve Rotor", "228-36923", "pc", 3100000, 2, 5, 3, "Cabinet B · B1-02", ""],
      ["Autosampler", "High Pressure Valve Stator", "228-45408-91", "pc", 6500000, 1, 3, 2, "Cabinet B · B1-03", ""],
      ["Autosampler", "High Pressure Valve Rotor", "228-41310-92", "pc", 5200000, 1, 3, 1, "Cabinet B · B1-04", ""],
      ["Autosampler", "100 µL Sample Loop", "228-45402-95", "pc", 2750000, 1, 3, 2, "Cabinet B · B1-05", ""],
      ["Autosampler", "Needle", "228-41024-93", "pc", 3400000, 2, 6, 4, "Cabinet B · B1-06", ""],
      ["Autosampler", "Needle Seal", "228-42325-01", "pc", 950000, 4, 12, 7, "Cabinet B · B1-07", ""],

      ["Detector", "0.13 × 600 mm PEEK Outlet Tubing", "228-40984-94", "pc", 1450000, 1, 4, 2, "Cabinet C · C1-01", ""],
      ["Detector", "Deuterium Lamp", "228-34016-02", "pc", 9800000, 1, 3, 2, "Cabinet C · C1-02", "Track lamp hours; replace on intensity drop."],
      ["Detector", "Flow Cell Window", "228-18058", "pc", 2250000, 1, 4, 2, "Cabinet C · C1-03", ""],
      ["Detector", "Flow Cell Lens", "228-14572", "pc", 1950000, 1, 3, 2, "Cabinet C · C1-04", ""],
      ["Detector", "Flow Cell Gaskets (2/pack)", "228-35097-95", "pack", 650000, 3, 8, 5, "Cabinet C · C1-05", ""],
      ["Detector", "Mirror M1", "228-23037-96", "pc", 3200000, 1, 2, 1, "Cabinet C · C1-06", ""],
      ["Detector", "Mirror M2", "228-23014-92", "pc", 3400000, 1, 2, 1, "Cabinet C · C1-07", ""],
      ["Detector", "Mirror M3", "228-23041-94", "pc", 3600000, 1, 2, 1, "Cabinet C · C1-08", ""],
      ["Detector", "Grating", "228-15257-96", "pc", 7600000, 1, 2, 1, "Cabinet C · C1-09", ""],
      ["Detector", "Flow Cell", "228-37440-94", "pc", 18500000, 1, 2, 1, "Cabinet C · C1-10", "High-value optical assembly."],

      ["Other", "TGS Gas Sensor", "061-84301", "pc", 3750000, 1, 3, 2, "Cabinet D · D1-01", ""],
      ["Other", "DGU Unit", "228-65555-58", "pc", 8500000, 1, 2, 1, "Cabinet D · D1-02", ""],
      ["Other", "PEEK Male Nut", "228-18565-84", "pc", 350000, 6, 20, 12, "Cabinet D · D1-03", ""],
      ["Other", "Bearing", "228-35008", "pc", 1250000, 2, 6, 3, "Cabinet D · D1-04", ""],
      ["Other", "Oil Assy, 5 mL", "228-26752-92", "pc", 750000, 2, 8, 5, "Cabinet D · D1-05", ""]
    ],

    lc2030: [
      ["Pump LC-2030", "Suction Filter", "228-45707-91", "pc", 850000, 4, 12, 9, "Cabinet A · A3-01", ""],
      ["Pump LC-2030", "Sapphire Plunger with Grease", "228-35601-93", "pc", 4850000, 1, 3, 2, "Cabinet A · A3-02", ""],
      ["Pump LC-2030", "Diaphragm (2/pack)", "228-32784-91", "pack", 1650000, 2, 6, 4, "Cabinet A · A3-03", ""],
      ["Pump LC-2030", "Diaphragm (2/pack) — alternative", "228-555272-41", "pack", 1750000, 1, 4, 2, "Cabinet A · A3-04", "Additional part number recorded in source list."],
      ["Pump LC-2030", "Line Filter", "228-35871-96", "pc", 1250000, 2, 6, 4, "Cabinet A · A3-05", ""],
      ["Pump LC-2030", "Inlet Check Valve", "228-48249-91", "pc", 3850000, 2, 6, 3, "Cabinet A · A3-06", ""],
      ["Pump LC-2030", "GFP Plunger Seal LC-2030", "228-35146", "pc", 2100000, 3, 8, 5, "Cabinet A · A3-07", ""],
      ["Pump LC-2030", "PE Plunger Seal LC-2030 (Fase Normal)", "228-32628-91", "pc", 1900000, 3, 8, 6, "Cabinet A · A3-08", "For normal-phase applications."],
      ["Pump LC-2030", "Outlet Check Valve", "228-45705-91", "pc", 3950000, 2, 5, 3, "Cabinet A · A3-09", ""],

      ["Autosampler", "Low Pressure Valve Stator", "228-36917-01", "pc", 4200000, 2, 5, 3, "Cabinet B · B2-01", ""],
      ["Autosampler", "Low Pressure Valve Rotor", "228-36923", "pc", 3100000, 2, 5, 3, "Cabinet B · B2-02", ""],
      ["Autosampler", "High Pressure Valve Stator", "228-56253-42", "pc", 6800000, 1, 3, 2, "Cabinet B · B2-03", ""],
      ["Autosampler", "FFC Z-Z", "228-55727-41", "pc", 2400000, 1, 4, 2, "Cabinet B · B2-04", ""],
      ["Autosampler", "High Pressure Valve Rotor", "228-56098", "pc", 5400000, 1, 3, 1, "Cabinet B · B2-05", ""],
      ["Autosampler", "100 µL Sample Loop", "228-56074-42", "pc", 2900000, 1, 3, 2, "Cabinet B · B2-06", ""],
      ["Autosampler", "Needle", "228-41024-99", "pc", 3600000, 2, 6, 4, "Cabinet B · B2-07", ""],
      ["Autosampler", "Needle Seal", "228-50390", "pc", 1100000, 4, 12, 8, "Cabinet B · B2-08", ""],
      ["Autosampler", "0.13 × 600 mm PEEK Outlet Tubing", "228-56217-44", "pc", 1550000, 1, 4, 2, "Cabinet B · B2-09", ""],

      ["Detector", "Deuterium Lamp", "228-63621", "pc", 11500000, 1, 3, 2, "Cabinet C · C2-01", "Long-life lamp for LC-2030/2050 detectors."],
      ["Detector", "Flow Cell Window", "228-18058", "pc", 2250000, 1, 4, 2, "Cabinet C · C2-02", ""],
      ["Detector", "Flow Cell Lens", "228-14572", "pc", 1950000, 1, 3, 2, "Cabinet C · C2-03", ""],
      ["Detector", "Flow Cell Gaskets (2/pack)", "228-35097-95", "pack", 650000, 3, 8, 5, "Cabinet C · C2-04", ""],
      ["Detector", "Mirror M1", "228-56103-45", "pc", 3600000, 1, 2, 1, "Cabinet C · C2-05", ""],
      ["Detector", "Mirror M2", "228-56104-45", "pc", 3600000, 1, 2, 1, "Cabinet C · C2-06", ""],
      ["Detector", "Mirror M3", "228-56105-45", "pc", 3600000, 1, 2, 1, "Cabinet C · C2-07", ""],
      ["Detector", "Mirror M4", "228-56106-45", "pc", 3800000, 1, 2, 1, "Cabinet C · C2-08", ""],
      ["Detector", "Grating", "228-56107-45", "pc", 8200000, 1, 2, 1, "Cabinet C · C2-09", ""],
      ["Detector", "Flow Cell", "228-57905-41", "pc", 24000000, 1, 2, 1, "Cabinet C · C2-10", "High-value optical assembly."],
      ["Detector", "Front Air Filter", "228-55674-01", "pc", 450000, 2, 8, 5, "Cabinet C · C2-11", ""]
    ],

    lc2010: [
      ["Pump LC-2010", "Suction Filter", "228-45707-91", "pc", 850000, 4, 12, 9, "Cabinet A · A4-01", ""],
      ["Pump LC-2010", "Sapphire Plunger with Grease", "228-35601-93", "pc", 4850000, 1, 3, 2, "Cabinet A · A4-02", ""],
      ["Pump LC-2010", "Diaphragm (2/pack)", "228-32784-91", "pack", 1650000, 2, 6, 4, "Cabinet A · A4-03", ""],
      ["Pump LC-2010", "Line Filter", "228-35871-96", "pc", 1250000, 2, 6, 4, "Cabinet A · A4-04", ""],
      ["Pump LC-2010", "Inlet Check Valve DIV Cartridge", "228-37149-92", "pc", 4200000, 2, 5, 3, "Cabinet A · A4-05", ""],
      ["Pump LC-2010", "GFP Plunger Seal LC-20AD", "228-35146", "pc", 2100000, 3, 8, 5, "Cabinet A · A4-06", "Name recorded as printed in source list."],
      ["Pump LC-2010", "Outlet Check Valve", "228-37147-93", "pc", 3900000, 2, 5, 3, "Cabinet A · A4-07", ""],

      ["Autosampler", "Low Pressure Valve Stator", "228-36917-01", "pc", 4200000, 2, 5, 3, "Cabinet B · B3-01", ""],
      ["Autosampler", "Low Pressure Valve Rotor", "228-36923", "pc", 3100000, 2, 5, 3, "Cabinet B · B3-02", ""],
      ["Autosampler", "High Pressure Valve Stator", "228-40254-91", "pc", 6200000, 1, 3, 2, "Cabinet B · B3-03", ""],
      ["Autosampler", "High Pressure Valve Rotor", "228-38556-01", "pc", 5000000, 1, 3, 1, "Cabinet B · B3-04", "Source list repeats this entry; recorded once."],
      ["Autosampler", "100 µL Sample Loop", "28-41370-91", "pc", 2700000, 1, 3, 2, "Cabinet B · B3-05", "Part number recorded exactly as printed in source list."],
      ["Autosampler", "Needle", "228-41024-92", "pc", 3400000, 2, 6, 3, "Cabinet B · B3-06", ""],
      ["Autosampler", "Needle", "228-41024-91", "pc", 3400000, 2, 6, 3, "Cabinet B · B3-07", ""],
      ["Autosampler", "Needle Seal", "228-33355-04", "pc", 980000, 4, 12, 7, "Cabinet B · B3-08", ""],
      ["Autosampler", "0.13 × 1000 mm PEEK Outlet Tubing", "228-40984-95", "pc", 1550000, 1, 4, 2, "Cabinet B · B3-09", ""],

      ["Detector", "Deuterium Lamp", "228-37401-91", "pc", 8900000, 1, 3, 2, "Cabinet C · C3-01", ""],
      ["Detector", "Flow Cell Lens", "228-14572", "pc", 1950000, 1, 3, 2, "Cabinet C · C3-02", ""],
      ["Detector", "Flow Cell Gaskets (2/pack)", "228-35097-95", "pack", 650000, 3, 8, 5, "Cabinet C · C3-03", ""],
      ["Detector", "Mirror M1", "228-38405-91", "pc", 3300000, 1, 2, 1, "Cabinet C · C3-04", ""],
      ["Detector", "Mirror M2", "228-38203-91", "pc", 3300000, 1, 2, 1, "Cabinet C · C3-05", ""],
      ["Detector", "Mirror M3", "228-38204-91", "pc", 3300000, 1, 2, 1, "Cabinet C · C3-06", ""],
      ["Detector", "Grating", "228-38205-91", "pc", 7400000, 1, 2, 1, "Cabinet C · C3-07", ""],

      ["Other", "Flat Packing 6V", "228-38711-02", "pc", 320000, 3, 10, 4, "Cabinet D · D2-01", ""]
    ]
  };

  /* ---------- deterministic PRNG ---------- */
  function mulberry32(seed) {
    return function () {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pad(n, len) {
    var s = String(n);
    while (s.length < (len || 2)) s = "0" + s;
    return s;
  }

  function isoDate(date) {
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
  }

  function addDays(date, days) {
    var d = new Date(date.getTime());
    d.setDate(d.getDate() + days);
    return d;
  }

  function startOfMonth(date) {
    return new Date(date.getFullYear(), date.getMonth(), 1);
  }

  function endOfMonth(date) {
    return new Date(date.getFullYear(), date.getMonth() + 1, 0);
  }

  function dayDiff(a, b) {
    return Math.round((b.getTime() - a.getTime()) / 86400000);
  }

  /* ---------- helpers to shape the seed ---------- */
  function weightFor(part) {
    var n = part.name.toLowerCase();
    if (n.indexOf("deuterium") > -1) return 0.55;
    if (n.indexOf("plunger seal") > -1) return 2.8;
    if (n.indexOf("needle seal") > -1) return 2.6;
    if (n.indexOf("check valve") > -1) return 2.1;
    if (n.indexOf("suction filter") > -1) return 1.9;
    if (n.indexOf("line filter") > -1) return 1.7;
    if (n.indexOf("needle") > -1) return 1.6;
    if (n.indexOf("diaphragm") > -1) return 1.3;
    if (n.indexOf("stator") > -1) return 1.3;
    if (n.indexOf("rotor") > -1) return 1.15;
    if (n.indexOf("gasket") > -1) return 1.2;
    if (n.indexOf("sample loop") > -1) return 0.9;
    if (n.indexOf("peek") > -1) return 0.9;
    if (n.indexOf("tubing") > -1) return 0.8;
    if (n.indexOf("air filter") > -1) return 0.9;
    if (n.indexOf("flat packing") > -1) return 0.7;
    if (n.indexOf("mirror") > -1) return 0.35;
    if (n.indexOf("grating") > -1) return 0.22;
    if (n.indexOf("flow cell") > -1 || n.indexOf("flowcell") > -1) return 0.4;
    if (n.indexOf("plunger assy") > -1) return 0.3;
    if (n.indexOf("sensor") > -1 || n.indexOf("dgu") > -1 || n.indexOf("bearing") > -1 || n.indexOf("oil") > -1) return 0.35;
    return 0.8;
  }

  function unitPriceTier(part) {
    return part.unitPrice >= 5000000 ? "high" : part.unitPrice >= 2000000 ? "mid" : "low";
  }

  function reasonFor(part) {
    var n = part.name.toLowerCase();
    if (n.indexOf("lamp") > -1) return { reason: "Lamp intensity decline", problem: "Detector energy below acceptance limit and baseline drift observed." };
    if (n.indexOf("seal") > -1) return { reason: "Leak detected", problem: "Visible leakage at the plunger / needle seal during pressure test." };
    if (n.indexOf("check valve") > -1) return { reason: "Pressure fluctuation", problem: "Unstable system pressure and poor retention-time reproducibility." };
    if (n.indexOf("filter") > -1) return { reason: "Baseline noise", problem: "Increasing baseline noise and elevated backpressure." };
    if (n.indexOf("needle") > -1) return { reason: "Blocked needle", problem: "Needle obstruction causing failed injections and low area counts." };
    if (n.indexOf("stator") > -1 || n.indexOf("rotor") > -1) return { reason: "Injection reproducibility", problem: "Carryover and inconsistent injection volume during system suitability." };
    if (n.indexOf("loop") > -1) return { reason: "Carryover", problem: "Persistent carryover after wash cycle." };
    if (n.indexOf("gasket") > -1) return { reason: "Leak detected", problem: "Flow cell leak observed during detector pressure check." };
    if (n.indexOf("mirror") > -1 || n.indexOf("grating") > -1 || n.indexOf("flow cell") > -1 || n.indexOf("flowcell") > -1) return { reason: "Optical performance", problem: "Detector sensitivity loss after optical alignment check." };
    if (n.indexOf("tubing") > -1) return { reason: "Preventive maintenance", problem: "Tubing replaced during scheduled PM to prevent blockage." };
    if (n.indexOf("diaphragm") > -1) return { reason: "Preventive maintenance", problem: "Diaphragm replaced at PM interval." };
    if (n.indexOf("sensor") > -1) return { reason: "Sensor failure", problem: "Gas sensor reading out of specification." };
    return { reason: "Preventive maintenance", problem: "Part replaced during scheduled maintenance." };
  }

  function buildSeed(now) {
    now = now || new Date();
    var rand = mulberry32(20261202);
    var parts = [];
    var partSeq = 0;

    CATEGORIES.forEach(function (cat) {
      SOURCE[cat.id].forEach(function (row, index) {
        partSeq += 1;
        var supplier = SUPPLIERS[(partSeq + index) % SUPPLIERS.length];
        parts.push({
          id: "SP-" + pad(partSeq, 3),
          categoryId: cat.id,
          equipment: row[0],
          name: row[1],
          partNumber: row[2],
          unit: row[3],
          unitPrice: row[4],
          minStock: row[5],
          maxStock: row[6],
          openingStock: row[7],
          location: row[8],
          remarks: row[9] || "",
          supplierId: supplier.id,
          createdAt: isoDate(addDays(now, -330))
        });
      });
    });

    var partById = {};
    parts.forEach(function (p) {
      partById[p.id] = p;
    });

    var equipmentByCat = {};
    EQUIPMENT.forEach(function (eq) {
      if (!equipmentByCat[eq.categoryId]) equipmentByCat[eq.categoryId] = [];
      equipmentByCat[eq.categoryId].push(eq);
    });

    var technicians = USERS.slice();
    var inventoryUsers = USERS.slice();

    var events = [];
    var stock = {};
    parts.forEach(function (p) {
      stock[p.id] = p.openingStock;
    });

    var monthsBack = 11;
    var cursor = startOfMonth(now);
    cursor.setMonth(cursor.getMonth() - monthsBack);

    var monthIndex = 0;
    while (cursor <= now && monthIndex <= monthsBack + 1) {
      var monthStart = new Date(cursor.getTime());
      var monthEnd = endOfMonth(cursor);
      if (monthEnd > now) monthEnd = new Date(now.getTime());
      var daysInWindow = Math.max(1, dayDiff(monthStart, monthEnd) + 1);
      var fullMonthDays = endOfMonth(cursor).getDate();
      var monthProgress = cursor.getFullYear() === now.getFullYear() && cursor.getMonth() === now.getMonth()
        ? Math.max(0.12, daysInWindow / fullMonthDays)
        : 1;

      /* Replenishment at the start of the month, using a small delay. */
      parts.forEach(function (p, pIndex) {
        var reorderPoint = p.minStock;
        if (stock[p.id] <= reorderPoint) {
          var qty = Math.max(p.minStock + 1, Math.ceil((p.maxStock - stock[p.id]) * (0.7 + rand() * 0.3)));
          if (qty < 1) qty = 1;
          var inboundDay = 1 + Math.floor(rand() * Math.max(1, Math.min(6, daysInWindow)));
          var inboundDate = addDays(monthStart, inboundDay - 1);
          if (inboundDate > monthEnd) inboundDate = monthEnd;
          var invUser = inventoryUsers[(pIndex + monthIndex) % inventoryUsers.length];
          var supplier = SUPPLIERS.filter(function (s) { return s.id === p.supplierId; })[0] || SUPPLIERS[0];
          events.push({
            type: "IN",
            date: isoDate(inboundDate),
            categoryId: p.categoryId,
            partId: p.id,
            qty: qty,
            userId: invUser.id,
            supplierId: supplier.id,
            poNumber: "PO/" + inboundDate.getFullYear() + "/" + pad(inboundDate.getMonth() + 1) + "/" + pad(120 + (monthIndex * 7 + pIndex) % 800, 3),
            invoiceNumber: "INV-" + supplier.code + "-" + pad(41000 + monthIndex * 131 + pIndex * 17, 5),
            receivedBy: invUser.name,
            remarks: stock[p.id] === 0 ? "Emergency replenishment — item out of stock." : "Monthly replenishment at minimum stock."
          });
          stock[p.id] += qty;
        }
      });

      /* Usage events spread through the month. */
      parts.forEach(function (p, pIndex) {
        var weight = weightFor(p);
        var probability = Math.min(0.46, weight * 0.105) * monthProgress;
        var eventsThisMonth = 0;
        if (rand() < probability) eventsThisMonth = 1;
        if (weight > 2.2 && rand() < 0.32 * monthProgress) eventsThisMonth += 1;
        if (weight > 2.5 && rand() < 0.08 * monthProgress) eventsThisMonth += 1;

        for (var k = 0; k < eventsThisMonth; k += 1) {
          if (stock[p.id] <= 0) break;
          var qtyUsed = 1;
          if ((p.unit === "pack" || p.unit === "pc") && weight > 1.6 && rand() < 0.14) qtyUsed = 2;
          if (qtyUsed > stock[p.id]) qtyUsed = stock[p.id];
          if (qtyUsed <= 0) break;

          var day = 1 + Math.floor(rand() * daysInWindow);
          var usageDate = addDays(monthStart, day - 1);
          if (usageDate > now) usageDate = new Date(now.getTime());
          if (usageDate < monthStart) usageDate = new Date(monthStart.getTime());

          var eqList = equipmentByCat[p.categoryId] || [];
          var eq = eqList[Math.floor(rand() * eqList.length)];
          var tech = technicians[Math.floor(rand() * technicians.length)];
          var detail = reasonFor(p);

          events.push({
            type: "OUT",
            date: isoDate(usageDate),
            categoryId: p.categoryId,
            partId: p.id,
            qty: qtyUsed,
            userId: tech.id,
            equipmentId: eq ? eq.id : "",
            equipmentLocation: eq ? eq.location : "",
            technician: tech.name,
            approvedBy: inventoryUsers[(pIndex + monthIndex + 3) % inventoryUsers.length].name,
            reason: detail.reason,
            problem: detail.problem,
            remarks: rand() < 0.18 ? "Replacement verified with pressure / leak test." : ""
          });
          stock[p.id] -= qtyUsed;
        }
      });

      cursor.setMonth(cursor.getMonth() + 1);
      monthIndex += 1;
    }

    /* Sort chronologically, then assign stable previous / remaining stock. */
    events.sort(function (a, b) {
      if (a.date === b.date) return a.type === "IN" ? -1 : 1;
      return a.date < b.date ? -1 : 1;
    });

    var running = {};
    parts.forEach(function (p) { running[p.id] = p.openingStock; });

    var counters = {};
    events.forEach(function (ev, index) {
      var p = partById[ev.partId];
      var year = ev.date.slice(0, 4);
      counters[year] = (counters[year] || 0) + 1;
      ev.id = "TRX-" + year + "-" + pad(counters[year], 4);
      ev.previousStock = running[ev.partId];
      if (ev.type === "IN") {
        running[ev.partId] += ev.qty;
        ev.remainingStock = running[ev.partId];
        ev.user = ev.receivedBy;
      } else {
        running[ev.partId] -= ev.qty;
        ev.remainingStock = running[ev.partId];
        ev.user = ev.technician;
      }
      ev.createdAt = ev.date + "T" + pad(8 + (index % 8)) + ":" + pad((index * 7) % 60) + ":00";
      ev.categoryId = p.categoryId;
      ev.remarks = ev.remarks || "";
    });

    /* Make a couple of demo stock conditions explicit and auditable:
       a small write-off pushes selected low-value lines to zero. */
    var writeOffTargets = ["SP-070", "SP-094"];
    writeOffTargets.forEach(function (id) {
      var p = partById[id];
      if (!p) return;
      var current = running[id];
      if (current <= 0) return;
      var date = isoDate(now);
      var year = date.slice(0, 4);
      counters[year] = (counters[year] || 0) + 1;
      events.push({
        id: "TRX-" + year + "-" + pad(counters[year], 4),
        type: "OUT",
        date: date,
        categoryId: p.categoryId,
        partId: p.id,
        qty: current,
        userId: "USR-05",
        equipmentId: "",
        equipmentLocation: p.location,
        technician: inventoryUsers[1].name,
        approvedBy: inventoryUsers[0].name,
        reason: "Damaged / expired stock",
        problem: "Stock written off after physical condition check; not suitable for use.",
        remarks: "Audited stock write-off. Replacement requested.",
        previousStock: current,
        remainingStock: 0,
        user: inventoryUsers[1].name,
        createdAt: date + "T16:30:00"
      });
      running[id] = 0;
    });

    events.sort(function (a, b) {
      if (a.date === b.date) return a.id < b.id ? -1 : 1;
      return a.date < b.date ? -1 : 1;
    });

    var db = {
      meta: {
        version: 2,
        schemaVersion: 2,
        labName: "Analytical Laboratory · Jakarta",
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
        currency: "IDR",
        seededMonths: monthsBack,
        schema: ["categories", "equipment", "spareparts", "stock_in", "stock_out", "users", "suppliers"]
      },
      categories: CATEGORIES,
      equipment: EQUIPMENT,
      suppliers: SUPPLIERS,
      users: USERS,
      spareparts: parts,
      transactions: events.map(function (ev) {
        return ev;
      }),
      settings: {
        lowStockBuffer: 0,
        defaultLocation: "Lab HPLC · Bench 1",
        expiryWarningDays: 30
      }
    };

    return db;
  }

  global.HPLCSeed = {
    build: buildSeed,
    categories: CATEGORIES,
    equipment: EQUIPMENT,
    suppliers: SUPPLIERS,
    users: USERS,
    source: SOURCE
  };
})(typeof window !== "undefined" ? window : globalThis);

if (typeof module !== "undefined" && module.exports) {
  module.exports = globalThis.HPLCSeed;
}
