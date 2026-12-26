# Changelog

Changes to Kiosk Blueprint: the designer, the server and the kiosk app.

## Unreleased

1,362 tests in all parts (622 + 229 designer, 403 kiosk and 33 goldens, 75 server).

### Added

- Designer on a phone, upright: a small dot on the **Preview** tab when the preview has changed. It stays until the tab is opened.
- Designer on a phone, on its side: a small live preview in a 156 px column (it was 304 px on an 844 px phone), so the form is wider. A tap opens it large, with its tools and "Back". A dot shows only when the change is on another kiosk screen than the one showing.
- Kiosk: buttons work with the keyboard (Tab, Enter, Space) and show where the focus is, and the mouse pointer is a hand. A key press keeps the kiosk awake, as a touch does.
- Designer: a tab icon and a page description.

### Changed

- Kiosk and preview: the card pop-up has two buttons, "Pay with the demo card" and "Cancel", in place of a picture to touch. The staff button says "Staff (demo)".
- Kiosk and preview: every café drink shows its own picture, as on the phone.
- Kiosk and preview: the sample QR code on a tax invoice is a plain box that says "QR", titled "QR CODE (SAMPLE)". It was a pattern titled "E-INVOICE QR CODE" that no phone could read.
- Kiosk: the café cart says "VAT included", like the payment screen.
- Designer: short sideways windows (600–1023 px wide, under 760 px tall) use the sideways layout. The form was only 40–170 px tall there.
- Designer: the last screen's steps use the kiosk's own words, and the demo says that its designs stay in this browser.
- The catalog lists the scanner setting under the cart, where "Scan a coupon" is.

### Fixed

- Kiosk: on a large tablet held upright (1024×1366) the order types were missing or cut, so no order could start. Such windows now use the tablet layout.
- Kiosk: in small or nearly square windows nothing covers the order types any more, and "Take away" is not cut.
- Kiosk: the screens fill large windows (1024×1366, 3840×2160) instead of leaving a black border.
- Kiosk: the icons are in colour on the web. Some were black.
- Designer: an enlarged preview always has its "Back" button, also after the window gets smaller.
- Designer: colour names, design cards and buttons stay readable on phones from 280 px wide and with text at 200%, and the form keeps at least 160 px. Fields use 16 px text on phones, so an iPhone should no longer zoom in on them.
- Designer: the steps list closes when the window widens, and "Saved." shows at once instead of waiting behind "Change made".
- Designer: the first change after a save now shows its "Change made" message.
- Designer: the "New design" window has a name for screen readers, takes the keyboard focus and keeps it until it closes. Every button uses the site's font, and the tab's title follows the language.
- Designer: a logo or picture that came in a design file no longer counts as "not a picture", which kept the design from being published. Designs opened before are right too, and a file the browser cannot show is still refused.
- Designer: on tablets and in windows of 1024 to 1279 px, the list of kiosk screens no longer opens half off the screen.
- Designer: "Enlarge the preview" fills the window in All settings too, and in the device step after turning a tablet upright.
- Designer: the "unsaved changes" window keeps the keyboard inside, and "See it in Preview" no longer follows into All settings.
- Designer: a damaged design file opens in a whole editor instead of a half-empty one.
- Kiosk: a key held down presses a button once. Holding Enter on "+" added a meal with every repeat.

### Security

- Designer: a colour from an opened design file is used as a style only when it is a real colour (`#RRGGBB`). Another value could make the browser call a web address.
- Designer demo: opening a design file no longer replaces a stored picture or video that has the same id. The server already refused this.

### Removed

- Kiosk and preview: the ♿ button and the "Scan" card in the menu, which did nothing.
- Unused code: the "ways to order" cards that were switched off, their tips, and a few helpers and styles.

### Development

- The designer's component tests start with an empty browser storage each time.
- The documents say that the Windows app opens in the phone layout, and the README's pictures show today's screens.

## 1.0.0 – 2026-12-21

The first release since the internship code was published. The kiosk keeps a guest's language when they start over, the designer shows the language settings in its guided steps, and both say more in Arabic. The phone menus take a second category tap while the list scrolls. Fixes to saving, deleting and downloading on the server, and to payments, settings and videos on the kiosk. Angular 22 and Flutter 3.50.3. 1,317 tests in all parts (885 of them added after the internship), with component tests for the designer and shared test cases that keep the designer and the kiosk in step.

### Added

- "Device language" for **Language for each new customer**, beside Arabic and English: the kiosk starts in the system's language, or the browser's on the web (Arabic for Arabic, English for anything else). Both built-in designs and the sample design use it. Saved designs keep their language.
- `?lang=ar` and `?lang=en` in the kiosk web demo's address set the starting language for that visit, as in the designer.

### Changed

- Kiosk: the guest's own "Start over" and "Cancel order" keep their language. The idle clear, a confirmed order, the staff screens and a new design still return to the starting language, and so does the welcome screen when it is left alone for `languageResetSeconds`.
- Designer: the guided Brand step shows the kiosk's languages and the language for each new customer, with a line under each choice ("Device language": Arabic when the device or browser is in Arabic, otherwise English). All settings keeps them in their own card.
- TECHNICAL.md says that a design with more than about 150 MB of media downloads as a file the server will not open again (base64 is a third larger, and the body limit is 200 MB).
- The docs name the right files and folders (the kiosk app's flow, order, payment, platform, phone and web folders; the designer's styles), give today's counts, and say that the phone's add-ons suggestion waits for the guest.
- The designer keeps the tax-invoice rule in one file (core/receipt-kind.ts, the kiosk's rule: a missing document type asks for a tax invoice) and the contrast limits in one place; the designer and the kiosk answer the same receipt cases from test-fixtures/design-rules.json. A design with no document type now also lists the missing seller details, as the kiosk would ask for them; the validator snapshot gains those three lines.
- The designer no longer offers the delivery card's line, which no kiosk screen shows (the kiosk takes dine-in and take-away orders only); like the fonts, it stays in the catalog and saved designs keep its value.
- TECHNICAL.md's test tables list the new test files and today's counts (616 + 215 designer, 378 kiosk, 75 server; 78 layer files).
- README: today's test counts in every part (1,317 in all, 885 of them added after the internship), with the designer's component tests on their own row.

### Fixed

- Each new customer starts in the kiosk's starting language at once. After an order ended or was cleared, the welcome screen used to stay in the last customer's language for another 45 seconds. A phone at the table still keeps the guest's language.
- Server: deleting a design no longer deletes pictures and videos when another design's file cannot be read (nobody can tell which media it uses). That delete keeps every media file and logs the unreadable file's name.
- Server: a design file downloaded from `/api/designs/{id}/file` keeps a long Arabic or accented name. Such names used to be folded over several header lines, which breaks the download's header.
- Designer: a picture or video whose upload ends after its step was left now marks the design as not saved, so the next save keeps it. It used to say "Saved" and a save skipped the file.
- Designer: a picture or video is reported missing only when the server answers that it has no such file (404). Any other failure to read its details is shown as an error, and the live check asks again instead of keeping a "missing" answer.
- Kiosk: a card reader that fails, or does not answer within 60 seconds of the card, ends the payment as "not completed" (try again, or pay at the cashier) instead of leaving the kiosk on "processing".
- Kiosk: when the settings file cannot be written, a design chosen by staff (built-in or from the server) still shows, and the log says the settings were not saved. Before, the switch silently did nothing, or the server list showed a wrong server error.
- Kiosk: "The PIN is changed" shows only once the new PIN is saved. When the settings cannot be written, the old PIN stays and the screen says so.
- Kiosk: leaving the welcome screen, or a slide change, while a welcome video is getting ready no longer leaves a video player or a slide timer running in the background.
- Server and designer demo: a design file without a name is refused before any of its pictures and videos are kept. They used to stay behind, unused.
- Kiosk: a design whose saved font the catalog no longer offers shows the preset's font, as the designer's preview does. The kiosk used to keep the unknown name.
- Kiosk on a phone: the menus follow the design's "show language switch", as the welcome screens and the kiosk's menus already did. A design that hides the switch no longer shows it in the phone's menu header.
- The designer says "This file is not a kiosk design", "Choose a picture or a video" and "Something went wrong" in Arabic too, when it is in Arabic; the server's own refusals stay in English.
- When the designs list cannot be read, the designs page says so and offers "Try again", instead of "No designs yet" as if there were none.
- The designs page's first visit counts the guided editor's seven steps, naming payment and the kiosk device, in Arabic and English.
- A field's own checks live in core/field-check.ts with tests of their own, and a field no longer shows its own message beside the check's for the same mistake once the design is checked.
- The kiosk says "1 item" and "1 drink", not "1 items", in the cart, on the payment page and on the café menu's chip; in Arabic two and eleven or more take their own forms (صنفان، ١٢ مشروبًا), as the phone already did. Three English goldens change for this: restaurant_cart_en, restaurant_payment_en and wide_1440x900_restaurant_addons_en.
- On the phone menus only the latest category tap ends the scroll-spy's wait, so a jump cut short by another can no longer wake it mid-scroll and light up a category on the way.
- The web demo cuts a long design name, description or file name as the server does, never in the middle of an emoji; the designer swaps digits to Arabic-Indic in one place.
- The kiosk and café menus say the calories in Arabic as the phone does ("٦٦٠ سعرة", not "٦٦٠ kcal"); one shared `kcalText`.
- On the phone menus a second category tap while the list scrolls wins: the list goes to the latest category, without flicker; a finger stops the scroll; the café's chips take taps while they scroll.

### Removed

- Dead designer code: the session's check-on-demand-only path (the designer always checks live), and 32 line icons no screen can show. The colour field stays, with its test: advanced colours use it.
- Dead kiosk code: phonePriceChip, the unused confirmAge getter, KGap.xxl and Kx.languages().

### Dependencies

- Designer: Angular 20 → 22, one major at a time, with TypeScript 5.9 → 6.0, zone.js 0.15 → 0.16, angular-eslint 20 → 22, ESLint 9 → 10 and Vitest 3 → 5; minor and patch updates of the dev tools. Angular 22 makes OnPush the default: every component keeps the redrawing it had (`ChangeDetectionStrategy.Eager`, added by Angular's own update), so nothing changes on screen. Building the designer needs Node 22.22.3+ or 24.15+. `npm audit` reports no advisories.
- Kiosk app: Flutter 3.50.0 → 3.50.3; minor and patch updates of its packages (`http` 1.7, `path_provider` 2.1.7, `video_player_win` 3.3.2 and the platform plugins), and `material_ui` 1.11 → 1.14 (the golden images are unchanged).
- Kiosk app, Android build: Gradle 9.5.0 → 9.9.4, Android Gradle Plugin 9.3.1 → 9.5.3, Kotlin 2.4.20 → 2.5.0.
- Server tests: `Microsoft.AspNetCore.Mvc.Testing` 10.0.14 → 10.0.16 (the runtime of .NET SDK 10.0.405), `xunit.v3` 4.0.3 → 4.0.4. The server stays on .NET 10 (LTS).
- CI: Node 24.14.1 → 24.22.3, Flutter 3.50.0 → 3.50.3, .NET SDK 10.0.403 → 10.0.405, `actions/setup-node` v7.1.0 → v7.2.0, `subosito/flutter-action` v2.23.0 → v2.24.0.

### Development

- Component tests for the designer: Angular's Vitest runner with TestBed in jsdom (`npm run test:ui`; `npm test` runs them after the logic specs, in CI too), with an in-memory store and the real catalog in `src/testing/`. `npm run test:coverage` reports one line coverage for both runs.
- Designer tests for the editor session (load, save, failed saves, the checks, the live check, the steps opened) and both stores: the server's (each call and refusal, over a stubbed `fetch`) and the demo's (designs, media, design files and reset, on fake-indexeddb).
- Designer tests for the language service, the tips choice, the kiosk-tap bar and the browser's picture and video measuring.
- Designer component tests for what the clean-up will change, describing today's behaviour (each known problem is named in a comment, for its fix to change): the designs page, each kind of setting field, picture and video uploads, the guided editor through the app's own routes (steps, saving, leaving with unsaved changes, publishing), and the live preview (every screen of both layouts, the parts that open settings, the pretended states, Review's walk through the kiosk). `npm run test:coverage` also prints the coverage of the TypeScript lines alone (`ts-lines`), comparable with the figure before the component tests.
- Designer component tests for All settings (its pages, the language settings, the phone sheet, a part picked in the preview opening its setting) and the guided steps' own parts: the steps bar, colours, the check, the device step and the live preview's controls.
- Designer component tests for the sheet and the ⋯ menus (focus, Escape, closing), the demo build's notice and reset, and the ways-to-order cards not yet in the catalog.
- The preview's play-mode test also checks that no part looks editable during Review's walk (a deliberate break of that guard passed before).
- `docs/TECHNICAL.md` lists the designer's component tests, file by file.
- Test coverage for all three parts: `npm run test:coverage` (designer), `flutter test --coverage` (kiosk app) and `dotnet test server.Tests --coverage` (server).
- Code comments give the technical reason for each hidden setting and switch, and the receipt preview's comment names the kiosk file it follows instead of a document that isn't in the repository.
- The designer's build reports Angular's two template checks for `??` and `?.` on values that are never null again (Angular 22's update had turned them off). They find nothing today.
- The designer's test snapshots are checked out with LF on every system, so a test run on Windows no longer shows the validator snapshot as changed.
- One file of test cases, `test-fixtures/design-rules.json`, is read by both the designer's and the kiosk's tests, so their palette and `normalize` rules cannot drift apart unnoticed (before, only the Dart side was pinned).
- The demo menu, typed in both the designer's preview and the kiosk, is checked on both sides against `test-fixtures/demo-menu.json` (27 items: names, prices, calories, categories, order and the suggested add-ons).
- Kiosk: the status page and the phone's status rows take their facts (where the design came from, the devices, the card reader, the sections shown) from one `StatusFacts` instead of working them out twice.
- The restaurant menu, the restaurant welcome and the café menu share one helper for each block they repeated (the category rail, the stage, the tiles, the slogans, the logo, the question and the order-type cards); the screens look the same, and all 33 goldens are unchanged.
- Kiosk tests for "Load a design": the server's list, an empty list, a server error, an address that is not one, a download that shows the design, and a download that fails and leaves the design as it was.
- The restaurant and café previews share one tested file for what they both work out (the welcome's media and slides, the receipt step, the cart and category shown), and the add-ons and featured meal take their prices from the demo menu instead of typed-in ones.
- The designer's layer check fails on a source file outside the known layers (a new folder or a file at the top), instead of skipping it.
- The component test that opens every All settings page has a 20-second limit: it takes about 4.7 seconds alone and timed out at the default 5 when the machine was busy.
- No folder cycles in the kiosk app: the em unit moved to design/em_units.dart (widgets re-exports it) and the café brand to screens/common/cafe_brand.dart, so design no longer imports widgets and the phone no longer imports the café.
- The kiosk shell sets table ordering when the window's size changes (didChangeDependencies), no longer inside build; a test turns a kiosk into a phone and back.
- Small logic out of the kiosk's widgets, with tests: a café drink's count in the cart (Cart.drinkCount) and the invoice's number and issue time (receipt_kind.dart).
- The media types live in one table in the designer, and the designer and the server check their lists against `test-fixtures/media-types.json`; comments now name `server/MediaTypes.cs`.
- `.vscode/` is ignored, and two screenshots no page used are gone.
- A manual test checklist of about 40 minutes, `docs/MANUAL-TESTS.md`, for what the automated tests cannot see: a real browser, window and touch, and the designer, server and kiosk together.
