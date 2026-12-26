# Kiosk Blueprint

A restaurant designs its self-order kiosk in a guided web designer, with a live preview it can order on; a small server keeps the designs; a Flutter app downloads a design and runs it on a kiosk, a tablet or a guest's phone, in Arabic and English.

[![Designer demo](https://img.shields.io/badge/designer%20demo-kiosk--blueprint--demo.web.app-111111?style=flat-square)](https://kiosk-blueprint-demo.web.app) [![Kiosk demo](https://img.shields.io/badge/kiosk%20demo-kiosk--blueprint--kiosk.web.app-111111?style=flat-square)](https://kiosk-blueprint-kiosk.web.app) [![CI](https://github.com/BelalSaqer/kiosk-blueprint/actions/workflows/ci.yml/badge.svg)](https://github.com/BelalSaqer/kiosk-blueprint/actions/workflows/ci.yml)

**Live demos** (no sign-up, demo data only):

- **Designer:** [kiosk-blueprint-demo.web.app](https://kiosk-blueprint-demo.web.app). Designs are saved in your browser ([Demo mode](#demo-mode)).
- **Kiosk:** [kiosk-blueprint-kiosk.web.app](https://kiosk-blueprint-kiosk.web.app). Open it on a phone for table ordering, or on a wide screen for the kiosk. The staff PIN is **1234**.

![The guided designer: the Colours step with the live kiosk preview](docs/images/designer-colours.png)

## What it is

One design file, four uses. The designer edits a design, and the kiosk app shows it as:

| Use | Where | What changes |
| --- | --- | --- |
| Self-order kiosk | a 1080×1920 portrait kiosk | the full kiosk flow: welcome, menu, add-ons, cart, demo card payment, receipt, staff screens |
| Countertop tablet | 1024×768 and similar | the same flow, laid out for a smaller screen |
| Landscape screen | 1440×900 and wider | the same flow, side by side |
| QR table ordering | a guest's phone, upright or on its side | one scrolling menu, a cart bar and sheets; nothing times out |

The three parts:

- **Designer** (Angular). Seven guided steps: brand, colours, welcome screen, menu, payment and receipt, kiosk device, review. An "All settings" view lists every setting. A live preview, a simulator of the kiosk's screens, shows every change, and you can place a test order in it.
- **Server** (ASP.NET Core). Stores the designs and their pictures and videos as plain files, serves the designer, and hands each design to kiosks as one file.
- **Kiosk app** (Flutter: Windows, Android and the web). Downloads a design and applies it to its screens: colours, fonts, logo, media, texts and device settings. The menu and the payment are demos.

## Screenshots

| | | |
| --- | --- | --- |
| ![Designs list](docs/images/designer-designs.png) | ![New design: three presets](docs/images/designer-presets.png) | ![A test order in the preview](docs/images/designer-test-order.png) |
| Designer: your designs | New design: Restaurant, Café or Neutral | Review step: a test order in the preview |
| ![Unsaved change](docs/images/designer-unsaved.png) | ![All settings](docs/images/designer-all-settings.png) | ![Designer on a phone](docs/images/designer-phone.png) |
| An unsaved change, Save ready | All settings: every setting in the catalog | The designer on a phone: the dot marks a change in the preview |
| ![Kiosk welcome](docs/images/kiosk-welcome.png) | ![Kiosk menu](docs/images/kiosk-menu.png) | ![Add-ons](docs/images/kiosk-add-ons.png) |
| Kiosk: welcome | Menu | Suggested add-ons |
| ![Cart](docs/images/kiosk-cart.png) | ![Card payment](docs/images/kiosk-card.png) | ![Receipt](docs/images/kiosk-receipt.png) |
| Cart | Demo card payment | Receipt shown on screen, Arabic and English |
| ![Café welcome](docs/images/kiosk-cafe-welcome.png) | ![Café menu](docs/images/kiosk-cafe-menu.png) | ![Staff status](docs/images/kiosk-staff-status.png) |
| Café layout: welcome | Café menu, in Arabic | Staff: kiosk status |
| ![Phone menu, English](docs/images/phone-menu-en.png) | ![Phone menu, Arabic](docs/images/phone-menu-ar.png) | ![Phone on its side](docs/images/phone-landscape-menu.png) |
| Table ordering on a phone | The same in Arabic, right to left | A phone on its side |

## Architecture

```mermaid
flowchart LR
    D["Designer<br/>Angular"] -- "REST /api<br/>save, list, media" --> S["Server<br/>ASP.NET Core, port 5100"]
    S -- "plain files" --> A[("App_Data<br/>designs/*.json<br/>media/*")]
    K["Kiosk app<br/>Flutter: Windows, Android, web"] -- "GET /api/designs<br/>GET /api/designs/{id}/file" --> S
    C{{"catalog.json<br/>the shared contract"}} -.-> D
    C -.-> K
    K -. "keeps the last design" .-> L[("device storage")]
```

- **The contract.** `catalog.json` lists every setting a design can have: its path, type, limits, labels and its value in each preset. The same file ships with the designer and with the kiosk app, so both read the same defaults and bounds. A design travels as one `.kiosk-design.json` file, holding its settings and its media.
- **Designer.** Edits one draft per design and checks it against the catalog as you type: required fields, contrast (WCAG) with a one-tap fix, limits. It never talks to a kiosk.
- **Server.** Changes are accepted only from the server's own computer (unless allowed for the network), only under its own host names and only from the designer's script. Kiosks only read. There is no sign-in, so it is meant for a trusted local network.
- **Kiosk app.** Keeps the last design on the device and shows it again at the next start, also without a network.

More in the [technical documentation](docs/TECHNICAL.md).

## Tech stack

| Part | Stack | Versions (from the project files) |
| --- | --- | --- |
| Designer | Angular (standalone components, signals), TypeScript, Vitest, ESLint, Prettier | Angular ^22.3, TypeScript ~6.0, Vitest ^5.1 |
| Server | ASP.NET Core minimal API, xUnit | .NET 10 (`net10.0`) |
| Kiosk app | Flutter and Dart, flutter_test with golden images | Dart SDK ^3.13; built and tested with Flutter 3.50.3 |
| CI and hosting | GitHub Actions; Firebase Hosting for both demos | |

## Run it locally

You need the .NET 10 SDK, Node 22.22.3+ or 24.15+ (Angular 22's range), and the Flutter SDK.

**1. Server** (port 5100). `server/wwwroot` already holds a built designer, so this alone is enough to use the designer at http://localhost:5100.

```bash
cd server
dotnet run
```

Designs are kept in `server/App_Data/`: one JSON file per design, with its media next to it. To use another folder, add `--Designer:DataPath=<folder>`.

- **Kiosks on the network.** To let them read designs, listen on the network: `dotnet run --urls http://0.0.0.0:5100`. Designs can still be changed only from the server's own computer.
- **Changes from other computers.** On a trusted network, add `--Designer:AllowRemoteEdits=true` together with the server's network address or name, for example `--Designer:EditHosts=192.168.1.20`.
- **Never on the internet.** There is no sign-in, so don't expose the server to the internet.

**2. Designer in development** (port 4200; start the server first).

```bash
cd designer
npm install
npm start
```

Open http://localhost:4200. Calls to `/api` and `/media` are passed to the server on port 5100 (`designer/proxy.conf.json`). `npm run build` writes the built designer into `server/wwwroot`. CI checks that the committed copy is the current build.

**3. Kiosk app**

```bash
cd kiosk_app
flutter pub get
flutter run -d windows        # or an Android device, or -d chrome
```

To load a design on the kiosk:

1. Long-press the logo, or touch **Staff (demo)**.
2. Enter PIN **1234**.
3. Choose **Load a design from the server**.
4. Enter `http://localhost:5100` and choose **Show designs**.
5. Touch a design.

With nothing chosen, the kiosk shows the built-in Restaurant design.

## Demo mode

The live designer is the designer on its own, built to run without the server:

- **No server.** Designs are kept in the browser (localStorage), and pictures and videos in IndexedDB. Nothing leaves the visitor's browser. **Reset demo** in the top bar clears it.
- **Smaller files.** Up to 5 MB per picture and 20 MB per video (the full version takes up to 100 MB).
- **Not on a kiosk.** The live kiosk runs without a server, so it can't load a design from the demo. Run the server and the kiosk app yourself to see that ([Run it locally](#run-it-locally)).
- **Same design files.** Download and **Open file** use the same `.kiosk-design.json` format, so a design moves between the demo and the full version.

The designer opens in the language last chosen with the ع / EN switch. Without a choice it follows the browser: Arabic if that is its first language, otherwise English. `?lang=en` or `?lang=ar` in the address sets the language for that visit only.

The build chooses the store, not a check at run time. `npm run build:demo` swaps in the in-browser store and writes the demo to `designer/dist/demo`. `designer/firebase.json` hosts it on Firebase Hosting.

```bash
cd designer
npm run build:demo
npx http-server dist/demo -p 8080    # or any static file server
```

## Kiosk web demo

The kiosk app also runs in a browser, with no server. It starts on the built-in Restaurant design. On a phone it is table ordering, and on a wide screen the kiosk.

- **Switching to the Café.** Use the staff screens: touch **Staff (demo)** on the welcome screen, or long-press the logo. Enter PIN **1234**, then **Switch to café**. The web sign-in shows the PIN while it is unchanged.
- **Paying.** Choose **Pay now**, then **Pay with the demo card**. No card is read.
- **Keyboard.** Tab moves between the buttons, and Enter or Space presses them.
- **Simulated.** The card payment, the printer (an on-screen receipt) and the sensors.
- **Not on the web.** Loading a design from a server isn't offered, so its tile is hidden.
- **Settings.** The design, the PIN and the order number are kept in the browser's localStorage.
- **Language.** Both built-in designs start in the device's language: Arabic if the browser's first language is Arabic, otherwise English. `?lang=ar` or `?lang=en` in the address sets it for that visit. Each new customer starts in that language again.

```bash
cd kiosk_app
flutter build web --release --no-wasm-dry-run
python -m http.server 8080 --directory build/web   # or any static file server
```

The build registers no service worker (`web/flutter_bootstrap.js`), so a browser never keeps an old version. `kiosk_app/firebase.json` hosts `build/web` as the Firebase Hosting target `kiosk`. What differs on the web, and what a cold load downloads: [Web build](docs/TECHNICAL.md#511-web-build).

## Tests and CI

| Suite | Count | Run |
| --- | --- | --- |
| Designer logic (Vitest, Node) | 622 tests in 29 files | `cd designer && npm run test:node` |
| Designer components (Angular, TestBed in jsdom) | 229 tests in 22 files | `npm run test:ui` (`npm test` runs both) |
| Designer layer check | 80 files, 0 crossing imports, 0 cycles | `npm run check:layers` |
| Designer format, lint, types | Prettier, ESLint, `tsc` on the app and the specs | `npm run format:check && npm run lint` |
| Kiosk app (flutter_test) | 403 tests in 26 files | `cd kiosk_app && flutter test --exclude-tags golden` |
| Kiosk app goldens | 36 images in 33 tests | `flutter test --tags golden` (local only) |
| Kiosk app format and analyzer | `dart format`, `flutter analyze`: no issues | |
| Server (xUnit) | 75 tests in 3 files | `dotnet test server.Tests` (from the repository root) |
| **All parts** | **1,362 tests** (851 designer, 403 kiosk, 33 goldens, 75 server) | |

Before a release, [docs/MANUAL-TESTS.md](docs/MANUAL-TESTS.md) is a check by hand of about 40 minutes: a real browser, window and touch, and the three parts together.

**What the tests cover:**

- **The kiosk's flow tests** run on a fake clock, so every countdown is checked to the second.
- **The responsive tests** tap only what is fully on screen, and reach it only by dragging, the way a finger does. They cover a phone upright, a phone on its side (844×390, 740×360, 932×430), a tablet, a wide screen and the kiosk. They also check that every tappable is at least 48 px.
- **The server's tests** run the real app in memory: the write rules, size limits, media checks and the design file.

**CI** ([`ci.yml`](.github/workflows/ci.yml)) runs on each push and pull request to `main`:

- every row above except the goldens, whose pixels differ between platforms;
- both designer builds, failing if `server/wwwroot` isn't the current build;
- the kiosk web build and an Android debug APK;
- the .NET format checks.

## Project structure

```
designer/            Angular designer
  src/app/designer/
    core/            pure logic: catalog, palette, validator, design file (no Angular)
    state/           the editing session, the store, language
    pages/           designs list, guided steps, all settings
    fields/          the editor for each kind of setting
    simulator/       the live kiosk preview and its test order
    shared/          sheets, menus, icons
    styles/          the designer's style sheets
  scripts/           the layer check
server/              ASP.NET Core server; wwwroot is the built designer
server.Tests/        xUnit tests (in-memory server)
kiosk_app/           Flutter kiosk app
  lib/design/        catalog, design, design sources, device storage
  lib/flow/          the kiosk flow: idle timers, payment, customising
  lib/order/         cart, money, receipt kind
  lib/payment/       the demo card terminal
  lib/screens/       restaurant, café, phone and staff screens
  lib/platform/      device and web hosts
  lib/demo/          the demo menu
  lib/widgets/       em units, the riyal sign, shapes, buttons
  test/              flow, responsive and golden tests
test-fixtures/       test cases the designer and the kiosk both answer (palette, normalize, receipt kind, demo menus)
docs/                technical documentation, images
```

## Contributing

Format and check before a commit; CI runs the same checks. Lines are up to 140 characters in all three parts.

| Part | Format | Check |
| --- | --- | --- |
| Designer | `npm run format` | `npm run format:check`, `npm run lint`, `npm run check:layers` |
| Kiosk app | `dart format lib test` | `dart format --set-exit-if-changed lib test`, `flutter analyze` |
| Server | `dotnet format server` and `dotnet format server.Tests` | `dotnet format <project> --verify-no-changes` |

**Kiosk golden images.** `kiosk_app/test/goldens/` holds the kiosk's screens:

- the portrait kiosk at 1080×1920, screen by screen;
- the main screens on a phone, upright and on its side;
- the main screens on a wide screen.

CI skips them because pixels differ between platforms, so run them locally before a commit that touches the kiosk's screens:

```
cd kiosk_app
flutter test --tags golden                   # compare with the images
flutter test --tags golden --update-goldens  # redraw them after a deliberate change
```

Update the images only when a screen is meant to look different. Look at every changed PNG, and say in the commit why it changed.

- **Fonts.** The images are drawn with the kiosk's real faces, kept in `test/goldens/fonts/`: Rubik, Almarai, Outfit and Bodoni Moda, under the SIL Open Font License. Emoji draw as boxes.
- **Platform.** The images were made on Windows. On another platform, redraw them before comparing.

Commits that only reformatted code are listed in `.git-blame-ignore-revs`. To have `git blame` skip them, run once: `git config blame.ignoreRevsFile .git-blame-ignore-revs`.

## My role

This is my project from a one-month internship at a POS company. The company allowed me to publish it after the internship. Before publishing, I removed their branding and their client code and replaced the data with demo data, so there are no brand, customer or company names.

- **Designer (Angular, TypeScript): most of my internship work.** I redesigned the whole UI: the seven guided steps, the live preview you can order on, All settings and the kiosk device step.
- **Kiosk app (Flutter): extended.** The app already existed. During the internship I extended it, for example to apply the device step's settings and to add the demo menu. After the internship I added QR table ordering on phones, the landscape layouts and the Android build.
- **Server (ASP.NET Core): not mine.** It is the company's existing backend, which the designer and the kiosk app talk to. I used its API and made fixes and small changes to it.
- **Tests and CI: added after the internship.** The first commit (the published internship code) had 397 designer tests, 35 kiosk tests and no server tests. Since then I added 454 designer tests, 401 kiosk tests (goldens included) and all 75 server tests: 930 of today's 1,362, plus the CI workflow.

---

No license is granted; all rights reserved.
