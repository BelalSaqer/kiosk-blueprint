# Kiosk app

A self-order kiosk (Flutter, Windows and Android) that shows a design made in
the kiosk designer. Its screens are ports of the designer's simulator: the
**restaurant** layout and the **café** layout (`branding.layout`), in the
design's colours, fonts, logo, media and words, in Arabic (right to left) and
English.

Everything a customer can order is a **demo menu**, and the **payment is a
demo**: no card is read, no money is taken, nothing is printed, and no device
(printer, status light, sensors, scanner, camera) is driven.

## Run and build

```sh
flutter pub get
flutter run -d windows          # or: flutter run (an Android device)
flutter test
flutter build windows --release # build\windows\x64\runner\Release\kiosk_app.exe
flutter build apk --debug
```

The kiosk is drawn for its window: the 1080×1920 kiosk design on a portrait
kiosk screen, and its own layouts for a phone, a portrait tablet and a
landscape screen, each on a canvas scaled to fit (docs/TECHNICAL.md, section
5.3). On Windows the window opens at 540×960, which is narrow enough for the
**phone layout** (table ordering). Maximise it for the landscape layout; the
1080×1920 kiosk design needs a portrait screen.

## Where designs come from

1. **The designer server.** Staff menu → *Load a design from the server*:
   type the server's address (for example `http://192.168.1.20:5100`), press
   *Show designs*, then touch a design. The kiosk reads
   `GET {address}/api/designs` and `GET {address}/api/designs/{id}/file` (a
   `.kiosk-design.json` file with the media inside it). The server listens
   on `localhost` by default; to reach it from another device, start it on
   the network (for example `--urls http://0.0.0.0:5100`).
2. **Built-in starting designs**, worked out at start-up from
   `assets/catalog.json`: *Restaurant* (the `demo` values), *Café* (`cafe`)
   and *Neutral* (`default`). Staff menu → *Use a built-in starting design*.
   With nothing chosen yet, the kiosk shows *Restaurant*.
3. **The cache.** The last design downloaded from the server is kept in the
   app support folder (`design-cache.kiosk-design.json`) and shown again at
   the next start, also without a network.

Every design is brought up to the catalog before it is shown: a setting the
file does not have takes the value of its base preset (`basePreset`).

Fonts come from Google Fonts (`branding.fonts.latin` / `arabic`; the café's
names and figures in Bodoni Moda) and are kept on the device after the first
download; without a network on the first run the system fonts are used.

## Staff

* **Staff (demo)** button on the welcome screen (when the design shows it), then the
  PIN. **The default PIN is `1234`.**
* A **long press on the logo** opens *Kiosk status* (when the design allows
  it); from there, *Staff sign-in*.
* The staff menu: *Kiosk status* (the sections the design turns on),
  *Load a design from the server*, *Use a built-in starting design*,
  *Change PIN* (4 to 8 digits, typed twice), *Close the app* (Windows) and
  *Back to the kiosk*.

The PIN, the server address, the chosen design and the last order number are
kept in `kiosk-settings.json` in the app support folder (on Windows
`%APPDATA%\com.kioskdesigner\kiosk_app`). Deleting that file brings back the
default PIN.

## How it behaves

* Welcome → order type → menu → (restaurant: the add-ons pop-up after a meal,
  closing by itself; café: size, sugar, ice and extras one step at a time) →
  cart → payment → confirmation → welcome again.
* Demo payment: *Pay now*, then "present your card" with a 60-second count;
  *Pay with the demo card* approves after about two seconds, and *Cancel* goes
  back; when the time runs out: *Payment not completed* (try again, or back to the order).
* Order numbers A-001, A-002… go on across runs.
* The receipt: with `hardware.printer.enabled` it is shown on the screen —
  at once with `autoPrint` = `always`, from the print button with
  `onRequest`.
* *Still there?* after `kioskBehavior.idleSeconds` without a touch (not on
  the welcome screen), then the order is cleared after
  `kioskBehavior.idleWarningSeconds`.
* Each new customer starts in `localization.defaultLanguage`: Arabic,
  English, or the device's language (Arabic for Arabic, else English). A
  language picked on the welcome screen goes back after
  `kioskBehavior.languageResetSeconds` without a touch.

## Code

```
lib/
  app.dart, main.dart       start-up: catalog, settings, design
  design/                   catalog, normalize, palette, design files, server, cache, fonts
  demo/menu_data.dart       the demo menus (emoji art, prices in SAR)
  flow/                     KioskFlow (screens, language, cart), timers, payment, café customising
  order/                    the cart and VAT, how amounts are written, the receipt kind
  payment/                  the payment plug-in point (demo reader)
  platform/                 a device or a browser: files, closing the app, the design server
  screens/kiosk_shell.dart  the scaled canvas (1080×1920 on the kiosk)
  screens/kiosk_layout.dart the layout for the window (kiosk, medium, wide, phone)
  screens/restaurant/       welcome, menu, add-ons, cart, payment, confirmation, idle
  screens/cafe/             welcome, menu, customise, cart, payment, confirmation, idle
  screens/phone/            QR table ordering on a phone
  screens/common/           welcome media (pictures, videos), receipt preview
  screens/staff/            PIN, staff menu, kiosk status, load design, built-ins, change PIN
  widgets/                  em units, riyal sign, shapes, buttons
assets/catalog.json         every setting a design may have (copied from the designer)
web/                        the web demo's page: index.html (title, loading screen), manifest, icons
```
