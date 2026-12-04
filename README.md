# HPLC Sparepart Inventory & Usage Tracking Dashboard

A professional, **fully self-contained** laboratory inventory system for Shimadzu HPLC spareparts. Plain HTML / CSS / JavaScript with **no build step and no external dependencies**. Data persists in the browser's `localStorage`, charts are rendered as hand-built SVG, and **Excel (`.xlsx`) / PDF / CSV reports are generated entirely offline** (custom ZIP + OOXML + PDF writers). Bundled Inter + JetBrains Mono fonts. It runs from any static file server, including `file://`.

## Run

```bash
cd hplc-sparepart-dashboard
node serve.js 8000                 # recommended: keep-alive, no-store HTML
# open http://127.0.0.1:8000/
```

`node serve.js` is a dependency-free static server tuned for being proxied by a
tunnel (Tailscale, ngrok, Cloudflare): HTTP/1.1 keep-alive, a large listen
backlog, `no-store` on HTML and `no-cache` on assets, so a cached page can never
pair with a missing script. Any other static server works too:

```bash
python -m http.server 8000        # or: npx serve .   /   php -S localhost:8000
```

No install, no API keys. Open `index.html` directly if your browser permits local storage.

### If the page ever shows the loading skeleton indefinitely

The skeleton is a **placeholder that JavaScript replaces on boot**. If a script
fails to download (flaky tunnel, proxy `502`, offline moment), the app now:

1. retries the page **once automatically** after ~4 s, and
2. if it still fails, replaces the skeleton with an explicit error card naming
   the file that did not load, plus a **Reload dashboard** button.

It never leaves an endless shimmer. If you see the error card, reload; if it
persists, check that the file server is still running and that the tunnel is
healthy (`tailscale serve status`, `tailscale funnel status`).

### After editing CSS or JS

Asset URLs in `index.html` carry `?v=YYYYMMDDx`. Bump that version whenever a
file in `assets/` changes:

```powershell
(Get-Content index.html -Raw).Replace('?v=20261203f','?v=20261204a') | Set-Content index.html
```

This guarantees a browser can never pair new HTML with an old cached stylesheet
(the cause of an unstyled-but-functional page on a phone).

## UI behavior

- **Progressive disclosure** — the default `/simple` screen shows only
  sparepart, HPLC and quantity. Tap a row to reveal part number, category,
  location, min/max, last movement and quick actions; everything else stays
  collapsed. Full tools live behind "Tampilan lengkap".
- **Optimistic UI** — receiving/recording stock paints the expected new stock
  and a "Saving..." state immediately, then commits to storage on the next
  frame. A failed write rolls the preview back and shows the error. Repeated
  submits are blocked while a transaction is pending.
- **Perceived latency** — initial skeleton, route fade-in, instant filtered
  feedback (`aria-busy` + dimming) and a 120–180 ms debounce instead of a long
  wait. Animations respect `prefers-reduced-motion`.

## Scope & instruments

Three separate HPLC instrument families are tracked independently. **Identical part numbers are never merged across categories** — each category keeps its own stock lines.

| Category id | HPLC type | Source list |
|---|---|---|
| `lc20ad` | **LC-20AD / LC-20AT** (Prominence modular) | 41 sparepart lines |
| `lc2030` | **LC-2030 / LC-2050** (Nexera / integrated) | 29 sparepart lines |
| `lc2010` | **LC-2010** (integrated legacy) | 24 sparepart lines |

All part names and manufacturer part numbers come from the supplied source lists — **94 sparepart lines total**, currency **IDR**, English UI, Indonesian laboratory context.

Seed data also creates equipment units, suppliers, users, and roughly **11 months of synthetic transaction history** (both IN and OUT) including opening balances, audit entries and deliberately created **LOW STOCK** / **OUT OF STOCK** examples. Every seed movement is a real ledger transaction; opening balances are recorded as `IN`. No stock value is editable directly.

## Features

### Dashboard
- KPI cards: **total sparepart items, available stock, total usage, low stock, out of stock, inventory value**.
- Charts (dependency-free SVG, keyboard-focusable, tooltips, resize-aware):
  - **monthly sparepart usage** (6M / 12M),
  - **usage by HPLC category** (donut),
  - **top 10 most used spareparts**,
  - **monthly replacement trends** (stacked by category),
  - **inventory stock status** (NORMAL / LOW STOCK / OUT OF STOCK).
- Low-stock **reorder watchlist**, **recent stock movement**, stock-health gauge, command palette (`Ctrl/Cmd + K`).

### Sparepart Master (`#/master`)
Catalogue with fields: item ID, HPLC category, equipment, sparepart name, manufacturer part number, **current stock (read-only, derived)**, minimum / maximum stock, unit of measure, unit price (IDR), storage location, supplier, remarks, status.
Search, category / status filters, sorting, pagination, sparepart **detail drawer** with recent movement, **Add / Edit sparepart** (admin). Part-number uniqueness is enforced **within** a category. Stock cannot be edited directly.

### Stock In (`#/stock-in`)
Receive sparepart stock: date, HPLC category, sparepart, **part number (auto)**, quantity received, supplier, purchase order number, invoice number, received by, remarks. Validation: required fields, whole number ≥ 1, future dates blocked, duplicate-submission guard. Live **stock impact preview**. Writes an immutable `IN` transaction with unique transaction ID.

### Stock Out / Usage (`#/stock-out`)
Record a replacement: date, HPLC category, **equipment ID**, sparepart, **part number (auto)**, quantity used, **reason for replacement**, **equipment problem / failure description**, technician, approved by, remarks. Validation: quantity cannot exceed available stock; **no negative stock**. Live stock impact preview. Writes an immutable `OUT` transaction.

### Inventory Monitoring (`#/inventory`)
Stock table with status, min/max, average monthly use (last 6 months), **coverage (months)**, reorder quantity, reorder value. Filters: search, category, status (**NORMAL / LOW STOCK / OUT OF STOCK / attention**). **Reorder recommendation** restores stock to maximum. A part is `LOW STOCK` when `stock <= minStock`, `OUT OF STOCK` when `stock === 0`, otherwise `NORMAL`.

### Transaction History (`#/history`)
Full audit trail. Columns: transaction ID, date, type, sparepart, part number, category, quantity, **previous stock**, **remaining stock**, technician / user, remarks. Filters: search, type (IN/OUT), category, from/to date. Sortable. Pagination. Transaction **detail drawer** incl. PO / invoice / supplier / equipment / reason / approval. **Entries are immutable** — nothing can be edited or deleted. CSV export. **Unique sequential transaction IDs** (`TRX-YYYY-NNNN`).

### HPLC Categories (`#/categories`, `#/categories/:id`)
Category overview cards + comparison table, and per-category monitoring pages with inventory, usage, monthly trend, low-stock alerts, reorder list, recent history, inventory value, top replaced parts, and per-category stock-in / stock-out shortcuts.

### Reports (`#/reports`) — **7 reports**, Excel + PDF
Seven operational reports, each downloadable as **`.xlsx`** (styled workbook) or **`.pdf`** (landscape tables, pagination, header/footer), CSV for history:
1. **Monthly sparepart usage**
2. **Sparepart stock**
3. **Sparepart inbound**
4. **Sparepart outbound**
5. **HPLC category usage**
6. **Replacement history**
7. **Low stock & reorder**

**Filters on every report:** from date, to date, HPLC category, sparepart name / part number. Live preview, row summary. Filenames are sanitized. No internet required.

### Settings (`#/settings`)
Active session & **role switching**, users, laboratory profile (name, default location), suppliers, equipment, data & backup. **Administrator-only**: add/edit master, users, suppliers, equipment, lab settings, backup, restore, reset. **Technicians**: record IN/OUT, view all, export reports. **JSON backup** (`P.downloadJSON`), **restore from backup**, **reset demo data**. Storage stats. **No server.**

## Stock & audit model (integrity)

- **Relational-style local schema**: `categories`, `equipment`, `suppliers`, `users`, `spareparts`, `transactions` (+ `settings`, `meta`). Stored as one JSON document under `localStorage` key **`hplc-sparepart-db-v1`**.
- **Stock is derived**, never hand-edited: `currentStock = openingStock + Σ(IN) − Σ(OUT)`.
- **Every movement is a transaction.** No direct stock changes.
- Transaction records include `previousStock` and `remainingStock`, user, timestamp, type-specific fields. **Immutable.**
- **Unique transaction IDs.** **No negative stock.** **Duplicate-submission prevention** (within a short window for identical submissions).
- **Validation** on all forms.

## Roles

| Capability | Administrator | Technician |
|---|---|---|
| View dashboards, inventory, history, categories, reports | ✅ | ✅ |
| Record Stock In | ✅ | ✅ |
| Record Stock Out / Usage | ✅ | ✅ |
| Export Excel / PDF / CSV | ✅ | ✅ |
| Add / edit sparepart master | ✅ | ❌ |
| Manage users / suppliers / equipment / lab settings | ✅ | ❌ |
| Backup / restore / reset data | ✅ | ❌ |

**Demo users (no password; choose in Settings → Switch demo user; selection persisted under `hplc-sparepart-user`):**

| User | Role | Title |
|---|---|---|
| Dr. Hendra Gunawan | admin | Laboratory Manager |
| Sari Wijaya | admin | Inventory Officer |
| Rina Puspita | technician | Senior Analyst |
| Dimas Prakoso | technician | Analyst |
| Ayu Lestari | technician | Analyst |

## Design

Modern professional laboratory interface: dark navy sidebar, white content, teal/emerald accent, category accents blue / teal / violet, clean minimal cards, subtle borders, readable dense tables, clear status indicators (NORMAL / LOW STOCK / OUT OF STOCK / IN / OUT), inline SVG icons only (no emoji), keyboard focus, `prefers-reduced-motion`, mobile drawer, 44px touch targets, responsive desktop / tablet / mobile. Currency **IDR**. Fonts bundled offline (Inter, JetBrains Mono, OFL-licensed).

## Data backups

Use **Settings → Backup JSON**, keep the downloaded `hplc-sparepart-backup-YYYY-MM-DD.json`, restore with **Settings → Restore**, or **Reset demo data**. Clearing browser storage removes local records; restore from a backup afterward. A production rollout should connect the same schema to a server database with server-side authentication, RBAC and validation; this build intentionally runs offline in a single browser.

## Project layout

```
hplc-sparepart-dashboard/
├── index.html            app shell, SVG icon sprite, font preloads, script order
├── favicon.svg
├── assets/
│   ├── app.css           design tokens, components, responsive, motion
│   ├── data.js           seed database + deterministic synthetic history
│   ├── core.js           storage, stock math, metrics, series, transactions, routing
│   ├── charts.js         dependency-free SVG charts
│   ├── exports.js        offline ZIP/XLSX + PDF + CSV writers
│   ├── reports.js        7 report builders + preview
│   ├── app.js            app shell, router, chrome, modals, events
│   ├── views.js          dashboard / master / stock-in / stock-out views
│   ├── views2.js         inventory / history / categories / reports / settings views
│   ├── interactions.js   handlers, forms, validation, RBAC, palette, exports
│   └── fonts/            bundled Inter + JetBrains Mono + OFL licenses
```
