# Warehouse scanner ("Elektro Vrba")

A demo web app for a fictional electrical-supplies wholesaler: scan a product barcode with the phone camera, record a receipt, an issue or a stocktake, and browse the movement history. Czech and English UI, two roles (clerk, manager), mobile first.

Live demo: https://sklad.mareksrajer.cz (to be deployed)

The company and the people are made up. Every visitor gets a private copy of the data that is deleted after 24 hours. No password is needed and no barcodes of your own: a list of demo codes and a printable sheet of EAN-13 barcodes (`#/kody`) are included.

## Features

- **Scan**: camera with `BarcodeDetector` (EAN-13, EAN-8, Code 128) where the browser has it, `@zxing/browser` otherwise (Safari on iPhone). Rear camera, frame in the preview, vibration and a short tone after a read (both can be switched off). Manual code entry and a tap-to-scan demo list are always there; without a camera or permission the app says so and falls back to them.
- **Movements**: receipt (+n), issue (-n), stocktake (set the real count), big -/+ stepper. An issue below zero is refused with an explanation. Unknown code: message, and for the manager "create a product with this code".
- **Products**: search by name, code or location, "below minimum" filter, detail with recent movements. The manager creates, edits and deletes products (delete only without movements, otherwise retire).
- **Movements history**: who, when, how many, stock before and after, note; filter by type and day; the manager exports CSV (UTF-8 with BOM, semicolon, Czech or English by UI language).
- **Overview** (manager): item count, below minimum, movements today, a reorder list sorted by missing quantity.
- **Barcode sheet**: all demo EAN-13 codes drawn as SVG by an own encoder (no library), to scan from a screen or print.

Roles are checked on the server for every action, not only by hiding buttons.

## Stack

- Frontend: React 19 + TypeScript (strict), Vite, Vitest. Runtime dependencies: `react`, `react-dom`, `@zxing/browser` (loaded only when the browser has no `BarcodeDetector`). Own hash router and CSS.
- Backend: PHP 8 JSON API in `api/index.php` with small classes in `api/lib/`, SQLite through PDO (prepared statements only), no Composer.
- Sandbox: the first visit creates a random id (cookie `skl_sb`, HttpOnly, SameSite=Lax, Secure over https) and copies a seeded SQLite file from a template. Copies idle for 24 hours are deleted during normal requests (no cron); above 300 copies the least recently active go first. The language of the seed data is fixed when the copy is created.
- Writes need the header `X-Sklad: 1` and a matching Origin. Stock is never computed on the client: every movement is written in one `BEGIN IMMEDIATE` transaction on the server, so concurrent issues cannot go below zero. `api/data/` and `api/lib/` carry `Require all denied`; responses send `X-Robots-Tag: noindex`.

## Run locally

```
npm install
./dev.sh          # PHP API on 127.0.0.1:8782 and Vite on 127.0.0.1:5173
```

Open http://127.0.0.1:5173/. Requires Node 20+ and PHP 8.1+ with `pdo_sqlite`. The camera needs https, `http://127.0.0.1` also works.

Production build (static files plus the API in one folder):

```
npm run build     # output in dist/, including dist/api
php -S 127.0.0.1:8781 -t dist
```

To deploy, copy the contents of `dist/` to any Apache + PHP host where `api/data/` is writable.

## Tests

```
npm test               # Vitest: EAN-13 encoder, movement validation, formats, router, dictionaries
npm run typecheck      # tsc --noEmit
php api/tests.php      # sandbox + seed, stock logic and roles, CSV, HTTP (starts php -S on 8782; the runner needs PHP 8.4+)
php api/tests.php stock    # one section: sandbox | stock | http
```

## Known limits

- It is a demo: one warehouse, no passwords, no purchase orders, no label printing, no offline mode.
- Camera reading cannot be tested headless; it was checked only for the no-camera and denied paths.
- SQLite with one file per visitor is fine for a demo, not for heavy concurrent use of one copy.
- The CSV code column is plain text; Excel may show 13-digit codes in scientific notation unless the column is set to text.

## License

MIT, see `LICENSE`.
