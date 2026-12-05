# Kiosk Blueprint

[![CI](https://github.com/BelalSaqer/kiosk-blueprint/actions/workflows/ci.yml/badge.svg)](https://github.com/BelalSaqer/kiosk-blueprint/actions/workflows/ci.yml)

A guided web designer for a restaurant's self-order kiosk, a small server that keeps the designs, and a Flutter kiosk app that downloads a design and shows it.

**Live demos:** the designer at [kiosk-blueprint-demo.web.app](https://kiosk-blueprint-demo.web.app) (saving in your browser; see [Demo mode](#demo-mode)) · the kiosk at [kiosk-blueprint-kiosk.web.app](https://kiosk-blueprint-kiosk.web.app)

![The guided designer: the Colours step with the live kiosk preview](docs/screenshots/02-designer-colours.png)

## What it is

- **Designer** (Angular): a restaurant designs its self-order kiosk in seven guided steps (brand, colours, welcome screen, menu, payment and receipt, kiosk device, review) and sees every change on a live kiosk preview it can also order on.
- **Server** (ASP.NET Core): a local server that stores the designs and their pictures and videos as plain files, serves the designer, and hands each design to kiosks as one file.
- **Kiosk app** (Flutter, Windows and Android): downloads a design from the server and applies it — colours, fonts, logo, media, texts and device settings — to its customer screens. The menu and the payment are demos.

## Features

- Seven-step guided editor, plus an "All settings" view for every setting in the catalog
- The designer works on a phone (upright or on its side, the preview beside the editor), a tablet, a desktop and the kiosk screen itself
- Live kiosk preview in Arabic (right to left) and English, with a play mode for placing a test order
- Four-colour palette: brand, dark, background and accent; every other shade is worked out from them
- Contrast checks (WCAG) with a one-tap fix, and a validator that lists what still needs attention
- Manual save with an unsaved-changes guard
- Three starting presets: Restaurant, Café and Neutral
- Pictures and videos for the welcome screen, checked for type, size and shape
- One self-contained design file (settings and media together) for kiosks and backups
- Kiosk staff screens behind a PIN: status, load a design, built-in presets, change PIN
- Two kiosk layouts (restaurant and café) with menu, add-ons or step-by-step customising, cart, demo payment, confirmation and an on-screen receipt
- One app, four uses: on a phone it is QR table ordering (a guest orders from their own phone at the table: one scrolling menu, a cart bar, sheets, nothing that runs out on its own); on the kiosk, a countertop tablet and a landscape screen it is a self-order kiosk
- Arabic screens read in Arabic-Indic digits; prices show the riyal sign to the left of the number; the receipt stays a simplified tax invoice when the seller details are complete
- The catalog sets every limit: the designer, its preview and the kiosk read the same defaults and bounds

## Architecture

```mermaid
flowchart LR
    D["Designer<br/>Angular, port 4200 in dev"] -- "REST /api<br/>save, list, media" --> S["Server<br/>ASP.NET Core, port 5100"]
    S -- "files" --> A[("App_Data<br/>designs/*.json<br/>media/*")]
    K["Kiosk app<br/>Flutter, Windows / Android"] -- "GET /api/designs<br/>GET /api/designs/{id}/file" --> S
    C{{"catalog.json<br/>the shared contract"}} -.-> D
    C -.-> K
```

- **Designer** edits one draft per design and checks it against the catalog as you type. It never talks to a kiosk.
- **Server** stores what the designer saves and serves it back, including to kiosks. Writes are accepted only from the server's own computer (unless allowed for the network); kiosks only read.
- **Kiosk app** keeps the last downloaded design on the device and shows it again at the next start, also without a network.

The two sides share a contract: **`catalog.json`** lists every setting a design can have (its path, type, limits, labels and the value in each preset), and the **design file** (`.kiosk-design.json`) carries a design's settings and media together. The same catalog file is shipped with the designer and with the kiosk app.

## Tech stack

| Part | Stack | Versions (from the project files) |
| --- | --- | --- |
| Designer | Angular, TypeScript, Vitest | Angular ^20.3, TypeScript ~5.9, Vitest ^3.2 |
| Server | ASP.NET Core minimal API | .NET 10 (`net10.0`) |
| Kiosk app | Flutter (Windows and Android) | Dart SDK ^3.13; built and tested with Flutter 3.50 |

## Run it locally

You need the .NET 10 SDK, Node 20+ and the Flutter SDK.

**1. Server** (port 5100). `server/wwwroot` already holds a built designer, so this alone is enough to use the designer at http://localhost:5100.

```bash
cd server
dotnet run
```

Designs are kept in `server/App_Data/` (one JSON file per design, media next to them). Use another folder with `--Designer:DataPath=<folder>`. To let kiosks on the network read designs, listen on the network: `dotnet run --urls http://0.0.0.0:5100`. Designs can still be changed only from the server's own computer; to allow changes from other computers on a trusted network, add `--Designer:AllowRemoteEdits=true` together with the server's network address or name, for example `--Designer:EditHosts=192.168.1.20`. There is no sign-in: do not expose the server to the internet.

**2. Designer in development** (port 4200; start the server first).

```bash
cd designer
npm install
npm start
```

Open http://localhost:4200. Calls to `/api` and `/media` are passed to the server on port 5100 (`designer/proxy.conf.json`). `npm run build` writes the built designer into `server/wwwroot`.

**3. Kiosk app**

```bash
cd kiosk_app
flutter pub get
flutter run -d windows        # or an Android device
```

On the kiosk: long-press the logo → **Staff sign-in** → PIN **1234** → **Load a design from the server** → `http://localhost:5100` → **Show designs** → touch a design. With nothing chosen, the kiosk shows the built-in Restaurant preset.

## Demo mode

The live demo is the designer on its own, built to run without the server:

- **No server.** Designs are kept in the browser (localStorage) and pictures and videos in IndexedDB. Nothing leaves the visitor's browser, and **Reset demo** in the top bar clears it.
- **Smaller files.** Up to 5 MB per picture and 20 MB per video (the full version takes up to 100 MB).
- **Same design files.** Download and **Open file** use the same `.kiosk-design.json` format, so a design moves between the demo and the full version.
- **No kiosk here.** A real kiosk loads its design from the server, so it needs the full version. The [kiosk web demo](#kiosk-web-demo) shows the built-in designs only.

The build chooses the store, not a check at run time: `npm run build:demo` (`ng build --configuration demo`) swaps in the in-browser store and writes the demo to `designer/dist/demo`. `npm run build` is unchanged and still writes into `server/wwwroot`.

```bash
cd designer
npm run build:demo
npx http-server dist/demo -p 8080    # or any static file server
```

`designer/firebase.json` hosts `dist/demo` on Firebase Hosting (`firebase deploy --only hosting`).

## Kiosk web demo

The kiosk app also runs in a browser, with no server: it starts on the built-in Restaurant design, and the staff screens switch to the Café (long-press the logo, the corner button, or **Staff (demo)** on a phone → PIN **1234**, which the web demo's sign-in shows while it is unchanged → **Use a built-in starting design**). The card payment, the printer (an on-screen receipt) and the sensors are simulated, as in the app's demo mode. Loading a design from a server isn't available on the web; the page says so. The settings (design, PIN, order number) are kept in the browser's localStorage.

```bash
cd kiosk_app
flutter build web --release --pwa-strategy=none
python -m http.server 8080 --directory build/web   # or any static file server; then http://localhost:8080
# or, for development: flutter run -d chrome
```

`kiosk_app/firebase.json` hosts `build/web` as the Firebase Hosting target `kiosk` (site `kiosk-blueprint-kiosk`). What differs on the web: [Web build](docs/TECHNICAL.md#511-web-build).

## Tests

| Suite | Tests | Run |
| --- | --- | --- |
| Designer (Vitest) | 567 in 22 files | `cd designer && npm test` |
| Designer layer check | 70 files, 0 crossing imports, 0 cycles | `cd designer && npm run check:layers` |
| Designer format and lint | Prettier clean, 0 ESLint findings | `cd designer && npm run format:check && npm run lint` |
| Kiosk app (flutter_test) | 301 in 18 files | `cd kiosk_app && flutter test --exclude-tags golden` |
| Kiosk app goldens | 34 screens in 31 tests | `cd kiosk_app && flutter test --tags golden` (local only) |
| Kiosk app analyzer | no issues | `cd kiosk_app && flutter analyze` |
| Server (xUnit) | 61 in 3 files | `dotnet test server.Tests` (from the repository root) |

The kiosk's flow tests run on a fake clock, so every countdown is checked to the second. CI ([`ci.yml`](.github/workflows/ci.yml)) runs every row of this table but the goldens, and the kiosk's and the server's format checks, on each push and pull request to `main`. More in [Testing](docs/TECHNICAL.md#6-testing).

## Contributing

Format and check before a commit; CI runs the same checks on every push. Lines are up to 140 characters in all three parts.

| Part | Format | Check |
| --- | --- | --- |
| Designer | `npm run format` | `npm run format:check`, `npm run lint` |
| Kiosk app | `dart format lib test` | `dart format --set-exit-if-changed lib test`, `flutter analyze` |
| Server | `dotnet format server` and `dotnet format server.Tests` | `dotnet format <project> --verify-no-changes` |

**Kiosk golden images.** `kiosk_app/test/goldens/` holds the portrait kiosk at 1080×1920, screen by screen, and the main screens on a phone (390×844) and on landscape screens, tagged `golden`. CI skips them (`--exclude-tags golden`) because the pixels differ between platforms, so run them locally before a commit that touches the kiosk's screens:

```
cd kiosk_app
flutter test --tags golden                   # compare with the images
flutter test --tags golden --update-goldens  # redraw them after a deliberate change
```

Update the images only when a screen is meant to look different, look at every changed PNG before committing it, and say in the commit why they changed. They are drawn with the kiosk's real faces, static TTFs of Rubik, Almarai, Outfit and Bodoni Moda under the SIL Open Font License, kept in `test/goldens/fonts/`. Emoji have no face there and draw as boxes. They were made on Windows; on another platform, redraw them before comparing.

The commits that only reformatted the code are listed in `.git-blame-ignore-revs`; to have `git blame` skip them, run once: `git config blame.ignoreRevsFile .git-blame-ignore-revs`.

## Screenshots

| | | |
| --- | --- | --- |
| ![New design: the three presets](docs/screenshots/01-designer-presets.png) | ![Colours step and live preview](docs/screenshots/02-designer-colours.png) | ![A test order in the preview](docs/screenshots/03-designer-test-order.png) |
| New design: the presets | Colours step and live preview | A test order in the preview |
| ![Unsaved change, Save ready](docs/screenshots/04-designer-save.png) | ![Kiosk welcome](docs/screenshots/05-kiosk-welcome.png) | ![Kiosk menu](docs/screenshots/06-kiosk-menu.png) |
| Unsaved change, Save ready | Kiosk welcome (Restaurant) | Menu |
| ![Add-ons](docs/screenshots/07-kiosk-add-ons.png) | ![Cart](docs/screenshots/08-kiosk-cart.png) | ![Payment](docs/screenshots/09-kiosk-payment.png) |
| Suggested add-ons | Cart | Payment (demo) |
| ![Confirmation](docs/screenshots/10-kiosk-confirmation.png) | ![Receipt preview](docs/screenshots/11-kiosk-receipt.png) | ![Staff status](docs/screenshots/12-kiosk-staff-status.png) |
| Confirmation | Receipt shown on screen | Staff: kiosk status |
| ![Café welcome](docs/screenshots/13-kiosk-cafe-welcome.png) | ![Café customise](docs/screenshots/14-kiosk-cafe-customise.png) | |
| Café welcome | Café: customise, step by step | |

## Technical documentation

[Technical documentation](docs/TECHNICAL.md): the shared contract, each part in depth, testing, building, design decisions and limitations.

## My role

I turned the editor into a guided seven-step designer with a live preview, a four-colour palette with derived shades and contrast checks, manual save, and an in-preview test order. I cleaned the designer's architecture into a pure core layer with a layer-check script (`npm run check:layers`). Later I integrated a production kiosk app with this designer through a single data-source interface, a local-only network guard and theme getters, verified with pixel comparison. That production kiosk app, and the tests I added to it, are private and not in this repository; this repository is a brand-free sample. I also added a server-less demo build (browser storage, IndexedDB media) for the live demo.

---

Built during a software internship and published with permission as a portfolio sample. All brand and company names have been removed. No licence is granted; all rights reserved.
