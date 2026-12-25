# Kiosk Blueprint — technical documentation

This document describes the code in this repository: the Angular designer, the ASP.NET Core server and the Flutter kiosk app. Paths are relative to the repository root. Code excerpts are copied from the files; `…` marks lines left out. "BC" in some code comments is the guided editor's working name (Brand Configurator).

## Contents

1. [Overview](#1-overview)
2. [The shared contract](#2-the-shared-contract)
3. [Designer (Angular)](#3-designer-angular)
4. [Server (ASP.NET Core)](#4-server-aspnet-core)
5. [Kiosk app (Flutter)](#5-kiosk-app-flutter)
6. [Testing](#6-testing)
7. [Running and building](#7-running-and-building)
8. [Design decisions](#8-design-decisions)
9. [Limitations and possible next steps](#9-limitations-and-possible-next-steps)

---

## 1. Overview

Three parts work together:

| Part | Folder | Job |
| --- | --- | --- |
| Designer | `designer/` | A restaurant designs its self-order kiosk: brand, colours, welcome screen, menu texts, payment and receipt, kiosk devices. A live preview shows the kiosk as it will look. |
| Server | `server/` | Stores designs and media as plain files, serves the built designer, and gives each design to kiosks as one self-contained file. |
| Kiosk app | `kiosk_app/` | Downloads a design (or uses a built-in preset), applies it to the customer screens, and keeps it for the next start. Menu and payment are demos. |

```mermaid
flowchart LR
    subgraph Browser
      D["Designer (Angular)<br/>core · state · fields · simulator · pages"]
    end
    subgraph Server["Server (ASP.NET Core, :5100)"]
      API["/api/designs · /api/media"]
      W["wwwroot<br/>built designer"]
      FS[("App_Data<br/>designs/{id}.json<br/>media/{id} + {id}.json")]
    end
    subgraph Kiosk["Kiosk app (Flutter)"]
      L["DesignLibrary<br/>server · cache · built-in"]
      UI["Customer and staff screens"]
    end
    CAT{{"catalog.json"}}
    D -- "PUT /api/designs/{id}" --> API
    API --> FS
    W -- "serves" --> D
    L -- "GET /api/designs/{id}/file" --> API
    L --> UI
    CAT -.-> D
    CAT -.-> L
```

### A design's journey

From a click in the designer to a kiosk screen:

```mermaid
sequenceDiagram
    actor Owner as Restaurant owner
    participant Des as Designer (KfEditorSession)
    participant Srv as Server (DesignStore)
    participant Kio as Kiosk app (DesignLibrary)
    actor Staff
    Owner->>Des: change a colour in the Colours step
    Des->>Des: setFourColor() updates the draft and its derived shades
    Des->>Des: validateDesign() (live check, 400 ms after the edit)
    Owner->>Des: Save
    Des->>Srv: PUT /api/designs/{id} { draft }
    Srv->>Srv: write App_Data/designs/{id}.json (atomic)
    Srv-->>Des: { updatedAtUtc }
    Staff->>Kio: Staff menu › Load a design from the server
    Kio->>Srv: GET /api/designs
    Srv-->>Kio: rows (id, name, preset, colours)
    Staff->>Kio: touch a design
    Kio->>Srv: GET /api/designs/{id}/file
    Srv-->>Kio: .kiosk-design.json (config + media as data: URLs)
    Kio->>Kio: KioskDesign.fromFile() → normalize() → paletteOf()
    Kio->>Kio: write design-cache.kiosk-design.json, settings.design = "cache"
    Kio-->>Staff: the welcome screen in the new design
```

---

## 2. The shared contract

### 2.1 catalog.json

`designer/public/catalog.json` describes every setting a design can have. The same file is shipped with the kiosk app as `kiosk_app/assets/catalog.json` (the two copies are byte for byte identical), and the designer build copies it into `server/wwwroot/catalog.json`.

Top level:

| Key | What it holds |
| --- | --- |
| `schemaVersion` | `1` |
| `screens` | The 13 kiosk screens a setting can belong to (`welcome`, `menu`, `payment`, …), each with Arabic and English labels |
| `fonts`, `resolutions` | The font roles (`latin`, `arabic`) and the four supported screen sizes (1080×1920 portrait first) |
| `ledConditions` | The 11 conditions the status light can show |
| `properties` | The 131 settings |
| `adapters` | The 7 hardware adapters (printers, status light, presence sensor, …) and their platforms |

A **property** is one setting. Its `path` is where the value lives in a design's `config`:

```json
{
 "path": "hardware.payment.provider",
 "type": "enum",
 "section": "hardware",
 "group": "payment",
 "screens": ["payment"],
 "visibleWhen": "hardware.payment.enabled=true",
 "label": { "ar": "نوع جهاز الدفع", "en": "Payment device type" },
 "options": [
  { "value": "terminal-a", "label": { "ar": "جهاز الدفع أ", "en": "Card terminal A" }, "platforms": ["windows", "android"] },
  { "value": "built-in-reader", "label": { "ar": "قارئ البطاقات المدمج", "en": "Built-in card reader" }, "platforms": ["android"] }
 ],
 "default": "terminal-a"
}
```

- **Sections** group the settings: `userScreens` (82), `hardware` (28), `data` (11, the receipt and seller details), `supervisorScreens` (10).
- **Types**: `i18n` (Arabic and English text, 42), `color` (25), `bool` (21), `enum` (14), `ledSignal` (11), `int` (8), `text` (4), `asset` / `assetList` (pictures and videos, 4), `enumList`, `ledPriority`.
- **Defaults per preset**: `default` is the Neutral value, `demo` the Restaurant value and `cafe` the Café value. A missing preset value falls back to `default`.
- **Validation hints**: `required`, `min` / `max`, `maxLength`, the `options` of an enum, the `asset` rules (types, sizes, aspect), and `visibleWhen` (`path=value`, joined with `&`), which hides a setting that does not apply.

### 2.2 The design file

A design is stored by the server as `{ id, name, description, basePreset, createdAtUtc, updatedAtUtc, draft }`. Kiosks receive it as one file, built by `DesignStore.FileAsync` (`server/DesignStore.cs`):

```csharp
return new JsonObject
{
    ["format"] = "kiosk-design",
    ["version"] = 1,
    ["name"] = d.Name,
    ["description"] = d.Description,
    ["basePreset"] = d.BasePreset,
    ["config"] = d.Draft.DeepClone(),
    ["media"] = media,
};
```

A trimmed example, taken from a design saved by the designer:

```json
{
  "format": "kiosk-design",
  "version": 1,
  "name": "Demo Restaurant",
  "description": null,
  "basePreset": "demo",
  "config": {
    "schemaVersion": 1,
    "branding": {
      "brandName": { "ar": "مطعم تجريبي", "en": "Demo Restaurant" },
      "layout": "restaurant",
      "colors": { "primary": "#0F6B6B", "secondary": "#17323A", "surface": "#F5F2EC", "accent": "#E3A23B" }
    },
    "localization": { "languages": ["ar", "en"], "defaultLanguage": "en" },
    "hardware": { "payment": { "enabled": true, "provider": "terminal-a" } }
  },
  "media": {
    "<mediaId>": { "fileName": "logo.png", "contentType": "image/png", "data": "data:image/png;base64,…" }
  }
}
```

`media` holds every picture and video the configuration refers to (any object with a `mediaId`), inlined as `data:` URLs, so a kiosk needs one request and nothing else.

### 2.3 How both sides read the same catalog

Both sides **normalise** a draft against the catalog before using it: every property takes the design's own value, or else the value of the design's preset. The designer does it in `designer/src/app/designer/core/design.ts`:

```ts
export function normalize(catalog: KfCatalog, draft: KfObject, preset: KfPreset): KfObject {
  const o: KfObject = { schemaVersion: catalog.schemaVersion };
  for (const p of catalog.properties) {
    const own = getPath(draft, p.path);
    // A saved font the catalog no longer offers (the designer hides fonts) takes the default, leaving no error nobody can see.
    const badFont = p.group === 'fonts' && own !== undefined && own !== null && !(p.options ?? []).some((x) => x.value === own);
    const v = own === undefined || own === null || badFont ? presetValue(p, preset) : own;
    if (v !== undefined && v !== null) setPath(o, p.path, JSON.parse(JSON.stringify(v)) as KfJson);
  }
  return o;
}
```

The kiosk app has the same function in Dart, `normalize()` in `kiosk_app/lib/design/catalog.dart`, with the same font rule (a test in `design_test.dart` pins it). As a result, a design file written by an older designer still opens: a setting it lacks takes its preset's value.

---

## 3. Designer (Angular)

### 3.1 Folder structure

```
designer/
├── public/catalog.json          the shared contract
├── proxy.conf.json              /api and /media → http://localhost:5100 in development
├── scripts/check-layers.mjs     the layer check (npm run check:layers)
└── src/app/
    ├── app.routes.ts            designs list, guided editor, All settings
    └── designer/
        ├── core/        pure TypeScript: catalog, steps, palettes, validator, media rules, numbers, tips
        ├── state/       injectable services: the editing session, the server store, the language
        ├── shared/      icons, the row menu, sheets and popovers, the keyboard-safe directive
        ├── fields/      one setting on screen (kf-field), the guided field looks, the link to the preview
        ├── simulator/   the kiosk preview: customer, café, receipt and staff screens; play mode
        ├── pages/       designs list, guided editor and its panels, All settings
        └── styles/      base.styles.scss (.ui-*), designer.styles.scss (.kf-*, .kg-*, .kx-*), breakpoints (3.11)
```

### 3.2 The layers

The designer is split into layers, and each layer may import only the layers below it:

| Layer | May import |
| --- | --- |
| `core/` | `core` only, and no Angular |
| `state/` | `core` |
| `shared/` | nothing from the other layers |
| `fields/` | `core`, `state`, `shared` |
| `simulator/` | `core`, `state` (the language service only), `shared` |
| `pages/` | everything |

**Why:** everything that decides something (what a step contains, which colours follow which, whether text is readable, what the validator reports, how the test cart adds up) lives in `core/` as plain functions over plain JSON. That makes it testable without a browser, and it keeps Angular code thin. Most of the designer's 618 logic tests are on `core/`.

### 3.3 The guided seven steps

`designer/src/app/designer/core/steps.ts` defines the steps. Each one lists the catalog groups it shows, the screen the preview opens on, and its main settings (the rest sit behind "more"):

```ts
export const STEPS: readonly KfStep[] = [
  {
    id: 'brand',
    label: { ar: 'العلامة', en: 'Brand' },
    short: { ar: 'العلامة', en: 'Brand' },
    screen: 'welcome',
    title: { ar: 'الشعار والاسم', en: 'Logo and name' },
    groups: ['userScreens.brand', 'userScreens.languages'],
    main: ['branding.logo', 'branding.brandName', 'branding.layout', 'localization.languages', 'localization.defaultLanguage'],
  },
  {
    id: 'colors',
    label: { ar: 'الألوان', en: 'Colours' },
    short: { ar: 'الألوان', en: 'Colours' },
    screen: 'welcome',
    title: { ar: 'ألوان الكشك', en: 'Kiosk colours' },
    // The shades belong to this step (their issues mark it) but are never shown: they are worked out from the four colours.
    groups: ['userScreens.colors', 'userScreens.advancedColors'],
  },
  // … welcome, menu, payment, device, review
];
```

The steps are **Brand**, **Colours**, **Welcome**, **Menu**, **Payment & receipt**, **Kiosk device** and **Review & publish**. A step's mark in the step bar comes from the validator: a tick when it has no issues, a number or a warning sign when it has. Settings for staff and hardware details stay in **All settings**, which shows the whole catalog on nine pages. Its Brand page keeps the languages in their own «اللغات» card (`OWN_CARD` in `core/all-settings.ts`), although the guided Brand step shows them with the logo and name. Two kinds of setting are offered nowhere, and their saved values are kept: the fonts (`HIDDEN_GROUPS`), and the delivery card's line (`HIDDEN_SETTINGS` in `core/steps.ts`), because the kiosk takes only dine-in and take-away orders, so no screen shows it.

![The new-design dialog: Neutral, Restaurant and Café presets](images/designer-presets.png)

### 3.4 The editing session: one draft

`designer/src/app/designer/state/session.ts` holds one open design as **one mutable draft object**. The fields change it in place and the simulator reads it in place; a `tick` signal moves on every change so whatever reads the draft can react:

```ts
@Injectable()
export class KfEditorSession {
  readonly catalog = signal<KfCatalog | null>(null);
  readonly design = signal<KfDesign | null>(null);
  /** The draft: one object, changed in place by the fields and read by the simulator. */
  draft: KfObject = {};
  private readonly saved = signal('');
  /** Moves on each change of the draft, for whatever reads it in place. */
  readonly tick = signal(0);
  readonly dirty = computed(() => {
    this.tick();
    return !!this.design() && JSON.stringify(this.draft) !== this.saved();
  });
```

`dirty` compares the draft with the JSON of the last save, so undoing a change by hand clears it. The session checks the design live: `validateDesign` runs when a design opens and 400 ms after the last edit (`LIVE_CHECK_MS`); opening the check list runs it at once (`validate()`), so the list is current.

### 3.5 The four-colour palette

The client edits four colours: **brand** (`branding.colors.primary`), **dark** (`secondary`), **background** (`surface`) and **accent**. `core/palettes.ts` works out the other main colours from them (`paletteColors`), and `core/catalog.ts` works out 14 advanced shades in `paletteOf`:

```ts
export function paletteOf(config: unknown): Record<string, string> {
  // … the main colours, each from the design or a fallback …
  return {
    primary,
    onPrimary,
    secondary,
    accent,
    background,
    surface,
    textMuted,
    border,
    // … text, success, highlightAccent
    primaryDeep: adv('primaryDeep', shade(primary, -0.24)),
    primaryShade: adv('primaryShade', shade(primary, -0.15)),
    accentSoft: adv('accentSoft', mix(accent, '#FFFFFF', 0.55)),
    secondaryDeep: adv('secondaryDeep', shade(secondary, -0.25)),
    surface2: adv('surface2', shade(surface, -0.04)),
    menuGround: adv('menuGround', mix(surface, background, 0.5)),
    textFaint: adv('textFaint', mix(textMuted, background, 0.12)),
    shadow: adv('shadow', shade(secondary, -0.6)),
    // … surface3, edge, decoration, glow, secondaryLift, secondaryLift2
  };
}
```

`shade` moves a colour's HSL lightness toward black or white; `mix` blends two colours in RGB. A shade stored in the design wins over the worked-out one.

Changing one of the four uses `setFourColor`. It never overwrites a colour the client set by hand:

```ts
export function setFourColor(draft: KfObject, key: FourKey, hex: string): boolean {
  const code = wholeColor(hex);
  if (!code) return false;
  const before = fourColors(draft);
  const after = { ...before, [key]: code };
  // …
  const wasAdvanced = workedAdvanced(draft);
  const followingAdvanced = ADVANCED.filter((k) => follows(`branding.advancedColors.${k}`, wasAdvanced[k]));
  for (const k of Object.keys(nowMain)) if (follows(`branding.colors.${k}`, wasMain[k])) setPath(draft, `branding.colors.${k}`, nowMain[k]);
  setPath(draft, FOUR_PATHS[key], code);
  const nowAdvanced = workedAdvanced(draft);
  for (const k of followingAdvanced) setPath(draft, `branding.advancedColors.${k}`, nowAdvanced[k]);
  return true;
}
```

A colour still equal to the value worked out from the old four follows the new four; one chosen by hand keeps its value. Changing a colour back therefore gives back the design it had.

![The Colours step: the four colours, the two text colours, the readability note and the live preview](images/designer-colours.png)

### 3.6 The validator and contrast

`core/validator.ts` → `validateDesign(catalog, config, media)` returns a list of issues, each an `error` or a `warning` with Arabic and English text and the setting it belongs to:

- **Per setting**, by type: colours must be `#RRGGBB`; texts must stay within `maxLength`; Arabic and English must both be present; ints must lie between `min` and `max`; enums must be one of the options; status-light signals must be valid; and pictures and videos must have the right type, size, resolution and shape for their place (with a "near the limit" warning).
- **Across settings**, in order: contrast, languages (the default language must be one of the kiosk's), welcome media (the chosen mode needs files), printing, VAT, the tax-invoice details, the network printer's address and the status light.

Contrast follows WCAG. The pairs the designer checks are:

```ts
export const CONTRAST_PAIRS: readonly { fg: string; bg: string; what: string; whatAr: string }[] = [
  { fg: 'branding.colors.text', bg: 'branding.colors.background', what: 'The text colour', whatAr: 'لون النص' },
  {
    fg: 'branding.colors.text',
    bg: 'branding.colors.surface',
    what: 'The text colour on the light surfaces',
    whatAr: 'لون النص على الأسطح الفاتحة',
  },
  { fg: 'branding.colors.onPrimary', bg: 'branding.colors.primary', what: 'Text on the primary colour', whatAr: 'النص على اللون الأساسي' },
  {
    fg: 'branding.colors.onPrimary',
    bg: 'branding.colors.secondary',
    what: 'Text on the secondary colour',
    whatAr: 'النص على اللون الثانوي',
  },
];
/** WCAG contrast: below 3 the text is hard to read, below 4.5 it may be from a distance. */
const CONTRAST_HARD = 3,
  CONTRAST_FAR = 4.5;
```

Below 3:1 is an error; below 4.5:1 is a warning. On the Review step a contrast issue offers a fix: `planContrastFix` first tries to move the text colour alone to the nearest colour that reaches 4.5:1 (else 3:1); if no text colour can, it darkens the failing background as little as possible. `applyContrastFix` applies it, and a new brand colour takes its shades with it.

With the three presets' colours, all four pairs reach 4.5:1 or more. This is pinned: `validator.spec.ts` expects no contrast issue at all for the Restaurant, Café and Neutral presets, and anything below 4.5:1 would be a warning. Other pairs, such as the derived muted text on the light surface, are not among the checked pairs and are not tested.

| Preset | primary | secondary | accent | surface | text |
| --- | --- | --- | --- | --- | --- |
| Restaurant | `#0F6B6B` | `#17323A` | `#E3A23B` | `#F5F2EC` | `#1E2B31` |
| Café | `#6B4632` | `#2F2420` | `#7E9C76` | `#F3EDE4` | `#2B211D` |

### 3.7 The live preview and the test order

`simulator/` draws the kiosk inside the designer at the kiosk's own 1080×1920 canvas, scaled to fit. It reads the same draft, so every edit shows at once, in Arabic or English. Tapping a part of the preview jumps to the setting behind it ("pick" mode).

On the Review step the preview switches to **play** mode: the visitor can place a test order. The cart logic is pure, in `simulator/sim-demo.ts`. Each tap is an action that gives the next state:

```ts
/** Adds one of an item; the same item with the same choice adds to its line. */
export function addLine(cart: readonly DemoLine[], item: DemoItem, note: KfWords | null = null): DemoLine[] {
  const i = cart.findIndex((l) => l.id === item.id && l.note?.en === note?.en);
  if (i >= 0) return cart.map((l, k) => (k === i ? { ...l, qty: l.qty + 1 } : l));
  return [...cart, { id: item.id, ar: item.ar, en: item.en, unit: item.price, qty: 1, art: item.art, note }];
}
export const cartCount = (cart: readonly DemoLine[]) => cart.reduce((n, l) => n + l.qty, 0);
export const cartTotal = (cart: readonly DemoLine[]) => cart.reduce((s, l) => s + l.unit * l.qty, 0);
```

`demoStep(state, action)` takes actions such as `start`, `cat:<n>`, `add:<id>`, `qty:<i>:<±1>`, `remove:<i>`, `checkout`, `pay` and `print`, and returns the next state.

The demo menu matches the kiosk app's (`kiosk_app/lib/demo/menu_data.dart`), so the preview and the kiosk show the same items and prices. Prices and totals are whole halalas, as in the kiosk (section 5.10): `money()` writes them and `vatIncluded()` works out the receipt's VAT, both in `sim-demo.ts`.

![A test order in the preview on the Review step](images/designer-test-order.png)

### 3.8 Saving

Saving is manual. The header shows `Saved`, `Not saved`, `Saving…` or `Couldn't save`, and the Save button is active only when there are changes:

```ts
async save(): Promise<boolean> {
  const id = this.id;
  if (!id || !this.dirty()) return true;
  this.saving.set(true);
  // …
  try {
    const snapshot = JSON.stringify(this.draft);
    await this.store.save(id, this.draft);
    this.saved.set(snapshot);
    this.failedDraft.set(null);
    this.info.set(this.s.t('تم الحفظ.', 'Saved.'));
    return true;
  } catch (e) {
    …   // the server's message (or the network error) is shown; the draft is kept
    this.failedDraft.set(JSON.stringify(this.draft));
    return false;
  }
}
```

Leaving the editor with unsaved changes is guarded twice:

- a route guard (`kfUnsavedGuard`) opens a dialog: save and leave, leave without saving, or stay;
- `beforeunload` covers closing the tab.

Moving between steps of the same design never asks, because the draft stays open.

![An unsaved change: the header says "Not saved" and Save is ready](images/designer-unsaved.png)

### 3.9 The layer check

`designer/scripts/check-layers.mjs` (Node only, no dependencies) enforces the table in 3.2. It reads every non-spec `.ts` file under `src/app/designer`, resolves each relative import to a layer, and reports three things:

- imports that cross the rules,
- any `@angular/*` import in `core/`,
- import cycles, found by a depth-first walk over the file graph.

```js
const ALLOWED = {
  core: [],
  state: ['core'],
  shared: [],
  fields: ['core', 'state', 'shared'],
  simulator: ['core', 'state', 'shared'],
  pages: ['core', 'state', 'shared', 'fields', 'simulator'],
};
/** Narrower rules inside an allowed layer: the simulator reads only the language from state. */
const ONLY = { simulator: { state: ['state/lang.ts'] } };
```

```
$ npm run check:layers
80 files | crossing imports: 0 | cycles: 0
```

It exits with 1 on any finding, so it can run in CI. A source file outside the six layers (a new folder, or a file at the top) is a finding too, so a new folder must be given its place first. **Why it exists:** the layering is what keeps `core/` testable and the components thin, and a rule nobody checks erodes one convenient import at a time.

### 3.10 Type and spacing

The designer's own interface takes every size, weight, line height and gap from CSS custom properties in `:root` (`designer/src/app/designer/styles/base.styles.scss`). It uses no literal values.

| Token | Size | Used for |
| --- | --- | --- |
| `--ui-fs-micro` | 11px | badges, counters |
| `--ui-fs-caption` | 12px | help and hints |
| `--ui-fs-small` | 13px | labels, buttons, chips |
| `--ui-fs-body` | 14px | body text (the `.ui-root` default) |
| `--ui-fs-lead` | 16px | field and card titles |
| `--ui-fs-title` | 18px | section titles |
| `--ui-fs-h1` | 24px | page titles |
| `--ui-fs-hero` | 32px | step headings, big figures |

- **Faces:** Poppins for Latin and Almarai for Arabic (`--ui-font-latin`, `--ui-font-arabic`), both loaded in `designer/src/index.html`.
- **Weights:** `--ui-fw-regular` 400, `-medium` 500, `-semibold` 600, `-bold` 700, which are the weights those fonts ship, so no bold is synthesised.
- **Line heights:** `--ui-lh-heading` and `--ui-lh-body` are 1.25 and 1.5. Arabic gets more room: `html[dir='rtl']` sets them to 1.45 and 1.7.
- **Letter spacing:** none. Spacing Arabic would break its joined letters.
- **Spacing:** `--sp-0` … `--sp-8` (2 hairline, then 4, 8, 12, 16, 24, 32 px). Label to field uses `--sp-2`, field to field `--sp-4`, and section to section `--sp-6`.
- **Kept outside the scale:** the simulated receipt paper, drawn at printer scale, and icon glyphs keep their own sizes.

The live preview uses the kiosk's scale instead (section 5.8). `.kx-canvas` defines it with the same values as the Flutter constants, so the preview and the kiosk set text identically:

```scss
.ui-root .kx-canvas {
  // The kiosk's type scale (em of the 1080×1920 canvas), the same values as KType
  // in kiosk_app/lib/design/kiosk_type.dart, so the preview and the kiosk match.
  --kt-micro: .32em; --kt-caption: .4em; --kt-small: .5em; --kt-body: .6em; --kt-body-large: .75em;
  --kt-subtitle: .9em; --kt-title: 1.15em; --kt-heading: 1.4em; --kt-display: 2em; --kt-hero: 3.2em;
  // Line heights (KLine): Arabic gets more room. Letter spacing applies to Latin text only.
  --klh-body: 1.3; --klh-heading: 1.15; --kt-latin: 1;
  &[lang='ar'] { --klh-body: 1.5; --klh-heading: 1.35; --kt-latin: 0; }
  …
  line-height: var(--klh-body); user-select: none; text-align: start;
```

Letter spacing in the preview is written as `calc(<value> * var(--kt-latin))`, so it disappears when the preview shows Arabic.

### 3.11 Responsive layout

The designer works from a 280 px phone to a desktop, and on the kiosk screen itself. Every media query comes from one partial, `styles/designer/_breakpoints.scss`, as mixins (`@use 'breakpoints' as *; @include phone { … }`), because CSS variables cannot go in a media query.

| Mixin | When | Layout |
| --- | --- | --- |
| `phone` | width 0–599 | Edit · Preview tabs, compact stepper, bottom sheets |
| `phone-narrow` | width 0–374 | The same, tighter |
| `stacked` | 600–1023, or any portrait ≥ 600 | One column: steps, a preview strip that opens full screen, the fields |
| `two-pane` | 1024–1279, landscape | Two panes, preview 40 %, short step names, no zoom |
| `desktop` | 1280+, landscape | Two panes, 41 / 59 |
| `kiosk-size` | portrait, ≥ 1600 tall | The kiosk screen itself: bigger targets and type |
| `phone-landscape` | landscape, 600–1023 wide, under 760 tall (a phone on its side: 740×360, 844×390, 932×430; and the short windows of an open foldable or a split screen) | A small live preview beside the editor, the phone's bars and sheets |

Helpers built from the same numbers: `one-column` (phone or stacked), `touch` (everything below desktop: 48 px targets on a tablet; on a phone either way up 44 px, below), `not-phone` (popovers instead of sheets), `stacked-narrow` (600–699, one-column field grids) and `phone-sheets` (phone or phone-landscape: a phone either way up). Phone-only rules live in `_phone.scss`, loaded after the tablet rules so they win; the rules a phone has either way up are in its `phone-sheets` blocks. `_phone-landscape.scss` is loaded last of all, because a phone on its side also matches `stacked`. `shared/kf-media.spec.ts` checks that `PHONE_QUERY` and `PHONE_LANDSCAPE_QUERY` are the `phone` and `phone-landscape` mixins, that `phone-sheets` is exactly `phone` or `phone-landscape`, and that the landscape partial is loaded last.

**On a phone** the guided editor shows one pane at a time:

- **Edit · Preview tabs** under the stepper. `KfGuidedPage.phoneTab` holds the open one, and `phoneTabOnStep` (`core/phone-tab.ts`) sends it back to Edit when the step changes. A tap on a kiosk part also opens Edit, at its field.
- **The stepper** is one line: "Step n of 7", the step's name, a Steps button and a seven-part bar. Steps (or ⋯ in the app bar) opens a bottom sheet with every step, its dot and its status line (`stepSheetRows` and `stepSheetText` in `core/steps.ts`). The mode switch and the tips lamp sit at the bottom of that sheet.
- **After a change** on the Edit tab, a toast says "Change made · See it in Preview" for 4 s; its button opens the Preview tab. If the change shows on a kiosk screen, a small dot also stays on the Preview tab until it is opened (`state/unseen.ts`, with `changedScreens` in `core/phone-tab.ts`); a screen reader hears "Preview, new change".
- **The preview** keeps the portrait kiosk, scaled to the height left. Its header has Screen ▾ (a sheet), EN / ع and "Preview a state" as an icon (a sheet).
- **Previous / Next** stay at the bottom, 48 px tall; Next is the wider one. With large text they go one above the other.
- **Small phones and large text.** Colour names and the names on the design cards take a second line, the form keeps at least 160 px and the page scrolls. Fields use 16 px text, because an iPhone zooms the page on a smaller one.

**On a phone on its side** (`phone-landscape`) both panes stay on screen, so there are no Edit · Preview tabs and no "See it in Preview" toast:

- **The preview** is a 156 px column at the start with only the live kiosk, so the form gets the rest (688 px at 844×390). A tap opens it over the whole window, with the screen, language and state choices and "Back"; Escape closes it too (`shared/kf-large.directive.ts`, which the device step uses as well).
- **A dot** shows on the small preview only when a change is on another kiosk screen than the one showing. A tap opens that screen and clears the dot. The device step never needs one: its drawing shows every part.
- **The end column** holds the stepper on one row (the step's name, the seven-part bar, Steps), the step's fields in one column, and Previous / Next at 44 px in a 56 px footer that hides while typing.
- **The app bar** is one 48 px row of 44 px buttons; the mode switch and the tips lamp are in the Steps sheet, as on a phone.
- **Sheets and dialogs** rise from the bottom, no wider than 560 px; the Check panel opens under the app bar and scrolls.
- **All settings** puts the preview at the start and, at the end, the mode switch with "Page: … ▾" over the fields.

All settings on a phone replaces its side list with the mode switch and a "Page: … ▾" button that lists the pages in a sheet. On the designs list the cards turn horizontal, and New design is a full-width button fixed at the bottom. Dialogs rise from the bottom at full width.

`kf-sheet` (`shared/kf-sheet.component.ts`) draws every sheet: a dimmed backdrop, focus on the first choice, Tab and Shift+Tab kept inside it (`wrapFocus`), and Escape, the backdrop or ✕ to close it; focus then returns to the button that opened it. On a phone on its side every sheet, dialog and the editor column scroll inside themselves, so each control can be reached by dragging; the device diagram's small hotspots there each have a full-size switch in the list beside it. With `[anchored]="true"` it is a popover from 600 px up, under its button. "Preview a state" uses it on every width.

Rules kept on every width: no sideways scroll (step chips and the preview header wrap instead), every control at least 44 × 44 px on a phone (upright or on its side: Apple's minimum, so the phone's bars fit) and 48 px on the tablet layouts, logical properties only, and the simulated kiosk always drawn as the portrait kiosk, only scaled.

---

## 4. Server (ASP.NET Core)

`server/Program.cs` (a minimal API, its middleware and endpoints) and `server/DesignStore.cs` (the storage), with its records in `Models.cs`, the media type list in `MediaTypes.cs` and the per-endpoint body limit in `RequestLimit.cs`. By default it listens on `http://localhost:5100`.

### 4.1 Endpoints

| Method | Path | What it does |
| --- | --- | --- |
| `GET` | `/api/designs` | The designs list: id, name, description, preset, last change, main colours |
| `POST` | `/api/designs` | Create `{ name, description, basePreset, draft }` → `{ id }` |
| `GET` | `/api/designs/{id}` | One design with its `draft` |
| `PUT` | `/api/designs/{id}` | Save `{ draft }` → `{ updatedAtUtc }` |
| `POST` | `/api/designs/{id}/rename` | `{ name, description }` → 204 |
| `POST` | `/api/designs/{id}/duplicate` | `{ name }` → `{ id }` |
| `DELETE` | `/api/designs/{id}` | Delete the design, and the media no other design uses → 204 |
| `GET` | `/api/designs/{id}/file` | The design as one `.kiosk-design.json` file, media inside (what kiosks load) |
| `POST` | `/api/designs/file` | Import such a file → `{ id }` |
| `POST` | `/api/media` | Upload a picture or video (form field `file`, plus `width`, `height`, `duration` measured by the designer) |
| `GET` | `/api/media/{id}` | What a media file is (name, type, size, kind, dimensions) |
| `GET` | `/media/{id}` | The media bytes, with range requests for video |
| — | anything else | `/api/*` → 404 JSON; other paths → `index.html` (the designer's routes) |

Errors come back as `{ "error": "…" }` with the right status code.

**On every response**, static files and refusals included: `X-Content-Type-Options: nosniff`, and `X-Frame-Options: DENY` with `Content-Security-Policy: frame-ancestors 'none'`. No other site may frame the designer: a framed page's own script passes every write check below, so a click on the other site could press Delete or Save here.

**Body limits.** Kestrel takes request bodies up to 200 MB (a media upload, or a design file with its media). The calls that carry only settings (create, save, rename, duplicate) have 4 MB (`MaxSettingsJson`), set per endpoint with `RequestSizeLimitAttribute` and enforced by `UseEndpointSizeLimits` (`RequestLimit.cs`): a declared length over it, or a body that runs past it, is a 413. A design file is still read into memory whole (section 9).

### 4.2 Storage in App_Data

```
App_Data/            (or --Designer:DataPath=<folder>)
├── designs/{id}.json     one design: id, name, description, basePreset, createdAtUtc, updatedAtUtc, draft
└── media/{id}            the bytes of one picture or video
    media/{id}.json       what it is: fileName, contentType, size, kind, width, height, durationSeconds
```

Writes go to a temporary file first and are then moved into place, so a crash never leaves half a design. Plain files keep the server dependency-free and make a backup a folder copy.

**The read gate.** Every read of a design file, not only every write, goes through one `SemaphoreSlim` (`gate` in `DesignStore`). A save replaces the file by moving a new one over it, and Windows refuses that move while the file is open, so a read and a save must not overlap. The gate is held for one file at a time (a few milliseconds), never for a whole list, so listing many designs does not hold up a save. Two places hold it longer, on purpose: a delete (section 4.4), and a design file, which opens its media files under the gate but reads them after releasing it, so a large video never holds up kiosks or saves.

**One hold per change.** A save, a rename and a duplicate read the design, make the next version and write it under one hold of the gate (`ChangeAsync`), so no other write lands between their read and their write. With two holds, a rename could put back the draft a save had just replaced, a save could bring back a design deleted meanwhile, and a delete could remove the media of a copy being made; a test shows each of these on the old code. A design already deleted is the usual 404. Inside the gate only the unlocked reader and writer are called (`ReadUnlockedAsync`, `WriteUnlockedAsync`): the gate is not re-entrant, and a check of every locked section finds no call to a method that takes it.

**Media never change.** A picture or video is kept under a GUID, and a GUID always means the same bytes. When a design file brings media this server already has (a design opened twice), the kept file stays as it is instead of being written again. A kiosk that is playing a video meanwhile is therefore never in the way: Windows cannot replace a file that is open.

### 4.3 The same-machine write rule

```csharp
// The host names a change may arrive under: this machine's own, and with remote edits on, the
// server's network names given in Designer:EditHosts (for example "192.168.1.20;kiosk-server").
var editHosts = new HashSet<string>(["localhost", "127.0.0.1", "::1", "[::1]"], StringComparer.OrdinalIgnoreCase);
…
app.Use(async (ctx, next) =>
{
    var write = !HttpMethods.IsGet(ctx.Request.Method) && !HttpMethods.IsHead(ctx.Request.Method);
    if (write && ctx.Request.Path.StartsWithSegments("/api"))
    {
        var local = ctx.Connection.RemoteIpAddress is { } ip && IPAddress.IsLoopback(ip);
        if (!local && !allowRemoteEdits) { /* 403: "Designs can be changed only on the server's own computer." */ }
        if (!editHosts.Contains(ctx.Request.Host.Host)) { /* 403: "Request refused: unexpected host." */ }
        if (ctx.Request.Headers["X-Requested-With"] != "XMLHttpRequest") { /* 403: "Request refused." */ }
    }
    await next();
});
```

A change (any `/api` request that is not a `GET` or `HEAD`) must pass three checks:
- **From this computer** (a loopback address), unless `--Designer:AllowRemoteEdits=true` opens editing to a trusted network.
- **Under one of the server's own host names.** This stops DNS rebinding: a page on another site whose name is made to point at `127.0.0.1` counts as same-origin and its requests come from this computer, but they still carry that site's name in the `Host` header. With remote edits on, the server's network names are added with `--Designer:EditHosts="192.168.1.20;kiosk-server"`.
- **With the `X-Requested-With` header**, which a page's script adds and a plain form on another site cannot, so cross-site form posts are refused.

Kiosks only read, so they work from anywhere on the network and under any name. `server.Tests/WriteRuleTests.cs` checks each rule.

### 4.4 Media handling

- **Size limits:** request bodies up to 200 MB; one media file up to 100 MB (`DesignStore.DefaultMaxMediaBytes`, a constructor argument so tests can lower it). A design file carries its media in base64, a third larger than the files, so a design whose media add up to more than about 150 MB downloads as a file this server will not open again (the 200 MB body limit answers 413). Nothing warns about this before the download (section 9).
- **Type check:** a file is accepted only when its declared type is on the list **and** its first bytes match that type:
  - PNG, JPEG, GIF and WebP pictures;
  - MP4, MOV, M4V, WebM, MKV and AVI videos (`MediaTypes.cs`).
- **A design file is checked whole first.** Importing one checks every media entry (type, first bytes, size) before writing any, so a refused file leaves no media behind.
- **Measured in the browser:** the designer measures the width, height and duration before uploading. The server stores them, and the validator uses them to check shape and resolution.
- **Shared files:** media are shared between designs (a duplicate keeps the same ids).
- **Removed when a design is deleted, and only then.** Deleting a design deletes the media no other design uses **and** that are older than 24 hours (`DesignStore.MediaGracePeriod`). The design's delete, the list of media still in use and their deletes run under one hold of the gate, so a save cannot land between "nobody uses this file" and its delete (only unlocked readers run inside: the gate is not re-entrant). An upload belongs to a design only once the design is saved, so a file uploaded in an editing session still open is kept for that day. A file that cannot be deleted (on Windows, one a kiosk is playing) keeps its details and is tried again at the next delete; the design's delete does not fail because of it. When another design's file cannot be read (broken JSON), nobody can tell which media it uses, so that delete removes no media at all and logs the file's name; the next delete after it is mended prunes as usual. There is no periodic clean-up: a small local server has no background service or schedule, and a delete is the only moment a file can lose its last design.
- **Unreadable details count as missing.** A media file whose details (`media/{id}.json`) are not readable JSON is treated as missing, as an unreadable design file is: `/media/{id}` is a 404, a design file leaves it out, and an upload with the same id writes it again.
- **A missing file is a 404.** `/media/{id}` opens the file before answering, so a file deleted since its details were read is a 404, not a 500. A design file (`/api/designs/{id}/file`) whose media file is gone (its details kept, its bytes not) is a 404 with a clear message, not a 500, and every file already opened for it is closed again. One case is not prevented: a save that arrives after a delete with a draft still naming a file it removed (an editing session left open past the grace period); that design's file is then this 404, and uploading the picture again fixes it.

### 4.5 Serving the designer

`npm run build` in `designer/` writes the built app into `server/wwwroot` (`angular.json` → `outputPath.base: ../server/wwwroot`). The server serves it with `UseDefaultFiles` / `UseStaticFiles` and falls back to `index.html` for the designer's own routes. Running only the server is therefore enough to use the designer.

`server/wwwroot` is committed and CI rebuilds it, so the build must give the same files on every system:

- **No network during the build.** The production configuration turns off font inlining (`optimization.fonts: false`). Inlining downloads Google Fonts' CSS at build time, and what Google serves changes with time and place. `index.html` keeps its `<link>` to Google Fonts, and the browser loads that CSS itself. The demo build still inlines fonts, and CI doesn't compare it.
- **LF only.** `.gitattributes` stores and checks out `server/wwwroot/**` with LF (`text eol=lf`). The build copies some text with CRLF: tslib's licence in `3rdpartylicenses.txt`, and on Windows `index.html` from a CRLF checkout of `designer/src`. Git normalizes those lines to LF, so the comparison doesn't depend on the checkout's line endings.

---

## 5. Kiosk app (Flutter)

### 5.1 Folder structure

```
kiosk_app/
├── assets/catalog.json            the shared contract (same bytes as the designer's)
├── lib/
│   ├── main.dart, app.dart        start-up: catalog, settings, the design to show
│   ├── design/
│   │   ├── catalog.dart           presets, presetValue(), normalize(), catalogSeconds()
│   │   ├── kiosk_design.dart      a design: config, media, palette; fromFile(), builtIn()
│   │   ├── palette.dart           paletteOf(), shade(), mix(), KioskPalette
│   │   ├── kiosk_look.dart        Kx: the design's colours, fonts, words, logo and text styles for the screens
│   │   ├── kiosk_type.dart        KType, KLine, KGap: the type and spacing scale
│   │   ├── design_source.dart     LocalStore, KioskSettings, DesignServer, DesignLibrary
│   │   ├── file_store.dart        FileStore: the settings as files on a device
│   │   ├── browser_store.dart     BrowserStore: the settings in localStorage (web)
│   │   ├── digits.dart            arabicDigits()
│   │   └── json_path.dart         dotted paths in a configuration
│   ├── demo/menu_data.dart        the demo menus (restaurant and café)
│   ├── flow/
│   │   ├── kiosk_flow.dart        KioskFlow: the one state object the screens listen to
│   │   ├── idle_timers.dart       seconds without a touch, "Still there?"
│   │   ├── payment_flow.dart      the payment's stage, the card wait, the reader per provider
│   │   └── customise_flow.dart    choosing a café drink step by step
│   ├── order/
│   │   ├── cart.dart              the cart and a café line's choices
│   │   ├── money.dart             how amounts are written, per place (section 5.10)
│   │   └── receipt_kind.dart      receiptKind(): tax invoice or order receipt
│   ├── payment/payment_device.dart   the payment plug-in point (demo reader)
│   ├── platform/
│   │   ├── host.dart              KioskHost: what the kiosk needs from a device or a browser (section 5.11)
│   │   ├── host_io.dart           a device: files, Android, closing the app, the design server
│   │   └── host_web.dart          a browser: localStorage, Blob URLs for videos, no server
│   ├── screens/
│   │   ├── kiosk_shell.dart       the scaled canvas
│   │   ├── kiosk_layout.dart      KLayout, KFrame, kFrameFor: the canvas for the window; kTap, menuColumns, kOverlay
│   │   ├── status_facts.dart      what both status screens report (sections shown, devices, the card reader)
│   │   ├── restaurant/   welcome, menu, add-ons and cart overlays, payment, confirmation
│   │   ├── cafe/         welcome, menu, customise, cart, payment, confirmation
│   │   ├── common/       the on-screen receipt, the welcome media player
│   │   ├── phone/        QR table ordering on a phone (section 5.3): welcome, menus, add-ons, cart, payment,
│   │   │                 confirmation, café drink steps, kiosk status; shared parts, line icons, drink art
│   │   └── staff/        PIN, staff menu, status, load a design, built-ins, change PIN
│   └── widgets/kiosk_widgets.dart
├── web/    index.html (title, loading screen), manifest.json, icons
├── firebase.json, .firebaserc      Firebase Hosting for the web demo (target kiosk)
└── test/   25 test files (with order/), goldens/ (section 6), and support/flow_harness.dart
```

### 5.2 How it gets a design

`DesignLibrary.startup()` in `kiosk_app/lib/design/design_source.dart` decides what to show:

```dart
Future<KioskDesign> startup() async {
  final d = settings.design ?? '';
  if (d.startsWith('builtin:')) return KioskDesign.builtIn(catalog, Preset.of(d.substring(8)));
  if (d == 'cache') {
    final cached = await _readCache();
    if (cached != null) return cached;
  }
  return KioskDesign.builtIn(catalog, Preset.restaurant);
}
```

There are three sources:
1. **The server.** In the staff menu, choose *Load a design from the server*, enter the address, and touch a design. The kiosk reads `GET /api/designs`, then `GET /api/designs/{id}/file`. The file is checked (`format == "kiosk-design"`, a `config` object) and its media are decoded from their `data:` URLs.
2. **The cache.** A downloaded design is written to the app support folder as `design-cache.kiosk-design.json`, and the settings remember `design: "cache"`. The next start shows it again, also without a network.
3. **Built-in presets.** *Restaurant*, *Café* and *Neutral* are worked out from the catalog's `demo`, `cafe` and `default` values. With nothing chosen, the kiosk shows Restaurant.

### 5.3 Applying the design to the screens

`KioskDesign` holds the normalised `config`, the media and a `KioskPalette`. The palette is built from the same `paletteOf` rules as the designer's (`kiosk_app/lib/design/palette.dart`), so the kiosk works out the same 14 shades:

```dart
class KioskPalette {
  KioskPalette(this.hex)
      : primary = hexColor(hex['primary']!),
        onPrimary = hexColor(hex['onPrimary']!),
        secondary = hexColor(hex['secondary']!),
        accent = hexColor(hex['accent']!),
        background = hexColor(hex['background']!),
        surface = hexColor(hex['surface']!),
        // … textMuted, border, text, success, highlightAccent and the 14 advanced shades
```

The screens never read the configuration directly. They read `Kx` (`kiosk_look.dart`), provided by `KxScope`:

- the palette as `kx.p`;
- the language and text direction;
- words with `kx.t(path)` / `kx.L(ar, en)`;
- switches with `kx.b(path)`;
- seconds with `kx.seconds(path)`, within the catalog's limits (`catalogSeconds`);
- numbers as the customer reads them with `kx.number(n)` (Arabic-Indic in Arabic, section 5.10);
- the logo and media, and the Latin and Arabic font faces (Google Fonts, cached on the device);
- text styles with `kx.f(KType.<size>.em, …)`, which chooses the line height and letter spacing by script (section 5.8).

`kiosk_shell.dart` draws the frame's canvas scaled to the window. `kFrameFor` in `kiosk_layout.dart` picks the layout (compact, medium, kiosk or wide) and a canvas in design pixels, exactly 1080×1920 on the portrait kiosk, so that layout matches the designer's preview; `KFrameScope` hands the frame and the scale to the screens. The kiosk layout is the design as drawn, pinned by the goldens. It needs a window at least 900 px wide and about 1.74 times as tall as wide; a shorter upright window (a large tablet, 1024×1366) gets the medium layout, because the order buttons would not fit. Every screen has its own arrangement for the other layouts:

| Layout | Menu | Add-ons, cart, "Still there?" |
| --- | --- | --- |
| compact (a phone: table ordering) | One scrolling list of every category under a header that shrinks to a bar; the categories pinned (a 4-column grid, or one sideways row of chips in the café); tapping one scrolls to it; cards with name, calories, price and +; a plain cart bar under the list | The add-ons as a sheet from the top 6 %; the cart as a page under a band with a close chevron; "Cancel order" asks in a sheet; no "Still there?" |
| medium (a portrait tablet, small or large) | The kiosk's rail, scrolling; 2 columns | The add-ons as a sheet; the cart and "Still there?" as on the kiosk |
| wide (landscape) | A short band, the rail, 3 to 5 columns (`menuColumns`), and the cart in a side panel in place of the bar | Dialogs in the middle; the cart in two columns |

| Layout | Welcome | Payment | Confirmation | Café drink steps |
| --- | --- | --- | --- | --- |
| compact | The campaign on top, a panel with the question and the two order types side by side, the language switch and a "Staff (demo)" link | A back circle, the order summary, the one way to pay, a note in place of the card reader, Pay now; the card pop-up and "payment not completed" as sheets | The top half with the check and the thanks, the order number, "View receipt" and "New order" | Back, "Step n of m" and close; a progress bar; the drink with what is chosen; one row per choice; the total with Continue |
| medium | The same column, the order types side by side as on the kiosk | The same column at the kiosk's sizes; the pop-ups centred | The kiosk's arrangement in a column fitted to the shorter canvas | The options as the kiosk's squares, 3 across |
| wide | The promotion at the start (56 %), a panel at the end with the logo, the question, the order types and the tools | The receipt card at the start, the method and Pay now at the end; the pop-ups as dialogs | The medal and the title at the start, the ticket and the receipt at the end | The drink, its gauge and the progress at the start (40 %), the step at the end, up to 4 options across |

The staff pages lay their cards out in `opsColumns` columns (1 on a phone or a portrait tablet, 2 on the kiosk and in landscape, 3 from 40 em across); the PIN card is the canvas width on a phone and 14 em elsewhere. The receipt preview fills a phone's width with the paper laid out at that width (no scaling, so its smallest text is 12.2 real pixels on a 390×844 phone); on a tablet and in landscape the 20 em paper is scaled down to fit (15.4 real pixels at 1440×900).

**Keyboard and mouse.** Every button is the shared `Tap` widget (`widgets/kiosk_widgets.dart`): Tab reaches it, Enter or Space presses it, a ring shows the focus and the mouse pointer is a hand. A key press counts as activity, so "Still there?" doesn't come while someone types, and the keyboard can't reach what lies under an open sheet.

Every tappable is at least `kTap` (48 real pixels), on the kiosk layout too, and on compact no text is under 0.46 em (`KType.fit`, through `Kx`).

**A phone on its side.** A landscape window under 600 px tall is compact on a landscape canvas 600 design pixels tall (`Size(width × 600 / height, 600)`): the density of the same phone held upright, so text keeps its size (`KFrame.phoneLandscape`). The phone screens lay themselves out for it:

- **Menu:** the header collapses to one slim pinned row (the categories, the language and "Cancel order"); the cart bar stays slim.
- **Sheets** (add-ons, cart, payment, the card pop-up, declined, cancel, the café's drink steps): at most a set width, centred; their content scrolls and the main buttons stay on screen (`PhoneSheet` in `phone_parts.dart`).
- **Welcome:** the campaign at the start, the question and the order types at the end, scrolling if they don't fit, with the language switch and "Staff (demo)" pinned at the bottom.
- **Cart, confirmation, café steps and the PIN card:** two columns side by side, each scrolling on its own.

`test/phone_landscape_test.dart` walks a whole order at 844×390, 740×360 and 932×430 in both languages by touch only (section 6).

**Table ordering on a phone.** On a phone the app is not a kiosk but QR table ordering: a guest scans the table's code and orders from their own phone. `KioskShell` sets `KioskFlow.tableOrdering` from the frame (`frame.compact`; a phone on its side is still compact). It is inferred from the window, not set by the design: a kiosk screen under 600 px wide would be treated as a phone (section 9). It is a plain field read by the flow; with it false (the kiosk, a countertop tablet, a landscape screen) every path is the kiosk's.

- **Nothing runs out on its own.** No "Still there?", no return to the welcome when idle, no language reset (the guest keeps their language from order to order), and the confirmation stays until "New order". The add-ons suggestion waits for the guest too (no countdown). Only the card's wait and the staff screens' timeout still run.
- **The receipt only when asked.** The confirmation offers "View receipt" (`showReceipt()`) instead of opening it. The paper says "Table order" / "طلب من الطاولة" where the kiosk's says "Cashier: Self-order kiosk" (`ReceiptPaper.tableOrder`); the kiosk's receipt is unchanged.
- **The back button.** On compact only, the shell wraps the screens in `PopScope(canPop: false)` and calls `flow.backPressed()`: a sheet closes (add-ons are skipped, the card wait is cancelled, the cancel question is answered "keep ordering"), the cart goes back to the menu, the payment page back to the cart, a drink step back one step, and the menu asks "Cancel this order?" when the cart has items. It never leaves the app and never empties the cart without asking. On the web the browser's back button arrives as the same pop.
- **"Cancel order"** (`askCancel()`) replaces "Start over": with items it asks in a sheet ("Keep ordering" / "Cancel order"), with an empty cart it goes straight back.
- **No kiosk tools.** No coupon scanner, presence sensor or sound button on the phone, and no staff button in the corner: staff open the status with a long press on the logo, as on the kiosk, or the PIN from a quiet "Staff (demo)" link on the welcome.

The phone's screens are in `lib/screens/phone/`; each compact branch of a kiosk screen returns one of them (`PhoneWelcome`, `PhoneMenu`, `PhoneCafeMenu`, `PhoneAddOns`, `PhoneCart`, `PhonePayment` with its sheets, `PhoneConfirmation`, `PhoneCafeCustomise`, `PhoneStatus`). Their sizes are em values (the phone canvas is 15 em wide, 26 px to the em at 390 px), their colours the design's palette roles, so any design recolours them. `phone_parts.dart` holds the shared buttons, links, sheets and cart bars; `phone_icons.dart` the line icons (bag, plus, minus, arrows, chevrons, close, check), drawn with a `CustomPainter` from the mockups' SVG paths, because the phone's interface uses no emoji as icons. Food art stays emoji. The café's drinks have no art in the demo menu or the design file, so `phone_art.dart` maps drink ids to emoji, with one per category for any other drink; the design format and the kiosk's drawn cups are unchanged. The menus' scroll-spy keeps the active category in a `ValueNotifier` that only the pinned row listens to, so scrolling never rebuilds the cards, and it is held still while a tapped category's scroll runs. That scroll is `list_jump.dart`'s `ListJump`, not `animateTo`: a list that scrolls by itself takes no taps, and the category row is pinned inside it, so a second tap was lost. `ListJump` moves the list with `jumpTo` on the same curve and time; a new tap stops it and goes to its own category (the latest tap wins), and a finger dragging the list stops it where it is. The café's chip row scrolls to its active chip the same way.

### 5.4 The customer flow

`KScreen` in `kiosk_app/lib/flow/kiosk_flow.dart` lists every screen: `welcome`, `menu`, `customise`, `cart`, `payment`, `confirmation`, then the staff screens. `branding.layout` chooses one of two sets of screens:

| Restaurant | Café |
| --- | --- |
| Welcome with featured items, order type (dine in / take away) | Welcome with the brand in a serif, order type |
| Menu: campaign band, category column, item cards | Menu: category rail, drink cards |
| Suggested add-ons after an item | Customise step by step: size, sugar, ice, extras |
| Cart sheet, payment, confirmation with the order number | Cart sheet, payment, confirmation |

| | | | |
| --- | --- | --- | --- |
| ![Welcome](images/kiosk-welcome.png) | ![Menu](images/kiosk-menu.png) | ![Add-ons](images/kiosk-add-ons.png) | ![Cart](images/kiosk-cart.png) |
| Welcome | Menu | Add-ons | Cart |
| ![Payment](images/kiosk-payment.png) | ![Card payment](images/kiosk-card.png) | ![Café welcome](images/kiosk-cafe-welcome.png) | ![Café customise](images/kiosk-cafe-customise.png) |
| Payment | The demo card pop-up | Café welcome | Café customise |

After the payment, the receipt is shown on the screen instead of being printed (`screens/common/receipt_preview.dart`). It is a bilingual order receipt with the totals and VAT. `receiptKind()` (`lib/order/receipt_kind.dart`) decides which paper it is: a simplified tax invoice when the design asks for one (the default) and the seller's name, address and VAT number are all there; an order receipt otherwise.

![The receipt preview](images/kiosk-receipt.png)

### 5.5 Staff screens and the PIN

A long press on the logo opens **Kiosk status** (on a phone, in the phone's look: a row per section with a state pill): what the design shows and where it came from, plus the status light, printer, presence sensor, scanner, camera, card reader and a short log. The design decides which sections appear. A **Staff (demo)** button on the welcome screen, when the design shows one, or *Staff sign-in* from the status screen asks for the PIN.

The staff menu offers:
- **Kiosk status**;
- **Load a design from the server**;
- **Use a built-in starting design**;
- **Change PIN** (4 to 8 digits, typed twice; "changed" only once it is saved, and when the settings cannot be written the old PIN stays and the screen says so);
- **Close the app** (Windows);
- **Back to the kiosk**.

The default PIN is `1234`. After 5 wrong PINs in a row the pad takes no keys for 30 seconds, twice as long for each further wrong PIN (at most 32 times), until the right one clears the count; the PIN screen shows the time left and the log notes each lock. The staff screens and the receipt preview are drawn over the customer screen, which stays mounted under them, so they are wrapped in `BlockSemantics`: a screen reader reaches only what is on top, as with the sheets. The staff screens use their own plain look, not the design's colours, so they stay readable whatever the design is.

![Kiosk status](images/kiosk-staff-status.png)

### 5.6 Demo payment

`kiosk_app/lib/payment/payment_device.dart` is the plug-in point for card readers:

```dart
/// The plug-in point: the reader for a design's provider, or null when card
/// payment cannot run here (the built-in reader works on Android only). Replace the demo
/// readers with the real ones when their SDKs are connected.
PaymentDevice? paymentDeviceFor(String provider, {required bool android}) => switch (provider) {
  'built-in-reader' => android ? DemoPaymentDevice('built-in-reader') : null,
  _ => DemoPaymentDevice('terminal-a'),
};
```

The demo reader approves about two seconds after "Pay with the demo card" is pressed ("Cancel" goes back); no card is read and nothing is charged. When no reader can run (the built-in reader off Android), customers are sent to the cashier, and the status screen says why. A reader that throws ends the payment as `PaymentResult.error`, and one that has not answered 60 seconds after the card (`PaymentFlow.answerSeconds`) as `timeout`; both show "payment not completed", where the guest can try again or pay at the cashier, so a faulty reader never leaves the kiosk on "processing".

### 5.7 Settings on the device

`KioskSettings` keeps a small JSON file, `kiosk-settings.json`, in the app support folder: the design to show (`builtin:<preset>` or `cache`), the server address, the staff PIN and the last order number. Order numbers run from A-001 to A-999 and then start again. The cached design sits next to it. When the file cannot be written (a full or read-only disk), a design chosen by staff still shows at once; the kiosk's log says the settings were not saved (`DesignLibrary.keepSettings`), and after a restart it may show the earlier design.

### 5.8 Type and spacing

Every text size on the kiosk comes from `KType` in `kiosk_app/lib/design/kiosk_type.dart`. Sizes are in em of the 1080×1920 canvas, where 1em = 40 design pixels.

| `KType` | em | Design px | Used for |
| --- | --- | --- | --- |
| `micro` | .32 | 13 | tiny chips and counters (kcal, step counters) |
| `caption` | .4 | 16 | captions, small print |
| `small` | .5 | 20 | secondary text, labels |
| `body` | .6 | 24 | body text |
| `bodyLarge` | .75 | 30 | large body, buttons |
| `subtitle` | .9 | 36 | subtitles |
| `title` | 1.15 | 46 | titles |
| `heading` | 1.4 | 56 | screen headings, large figures |
| `display` | 2.0 | 80 | the welcome item, totals, the order number |
| `hero` | 3.2 | 128 | the café's amount and order number |

`KGap` gives the staff screens' gaps: `xs` .1em, `s` .2, `m` .3, `l` .4, `xl` .6 (4 to 24 design px). The customer screens keep their designed spacing.

Line height and letter spacing are decided in one place, `Kx.f()` in `kiosk_look.dart`:

```dart
  }) {
    final latin = latinText(font, other: other, latin: latinScript);
    final heading = size >= KType.title.em;
    final line = height ?? (heading ? (latin ? KLine.headingLatin : KLine.headingArabic) : (latin ? KLine.bodyLatin : KLine.bodyArabic));
    return KioskFonts.style(
      families(font),
      TextStyle(
        fontSize: size,
        fontWeight: w,
        color: c ?? p.text,
        height: line,
        letterSpacing: latin ? spacing : null,
        fontStyle: italic ? FontStyle.italic : FontStyle.normal,
      ),
    );
  }
```

Letter spacing is applied only when `latin` is true: spacing Arabic breaks its joined letters.

- **Line heights (`KLine`):** body text gets 1.3 in Latin and 1.5 in Arabic; headings get 1.15 and 1.35. Numbers and one-line labels keep an explicit `height: KLine.none` (1.0).
- **Which script:** the Latin and display faces count as Latin. The main face follows the kiosk's language.
- **Second-language lines:** the café's second line is in the other language. It passes `other: true`, so an English line shown under Arabic still gets Latin metrics.
- **Text whose script depends on its content:** the brand name and the tagline check the text itself (`Kx.hasArabic`). An Arabic brand name is therefore never letter-spaced.

### 5.9 The flow and its parts

`KioskFlow` (`lib/flow/kiosk_flow.dart`) is the one `ChangeNotifier` the screens listen to. It hands three jobs to classes of their own and ties them to the screens, the order and the log:

| Part | Owns |
| --- | --- |
| `IdleTimers` | seconds without a touch; the "Still there?" countdown |
| `PaymentFlow` | the payment's stage, the 60 seconds for a card, the reader for the design's provider, and which reader answer still counts (an answer after the customer left, or for an earlier try, is ignored) |
| `CustomiseFlow` | choosing a café drink step by step, and the cart line it makes |

**State changes only through methods.** The flow's state is private, with a getter for each field the screens read (`screen`, `isEnglish`, `orderType`, `category`, `paid`, `receiptOpen`, `confirmLeft`, `pinEntry`, `pinWrong` and the rest); the log and the ticked add-ons are read-only views. Only `KioskFlow`'s methods change them, and each calls `notifyListeners`, so no screen or test can change what another screen shows without it redrawing.

One tick a second (`_tick`) drives every countdown in a fixed order. While "Still there?" shows, the other countdowns wait. The design's seconds come from `catalogSeconds`, so the catalog's default, min and max apply (section 8).

**Why KioskFlow is still about 730 lines.** It was 657 before the split; the three parts took 261 lines. Making its state private (a getter and a private field for each) and formatting at 140 columns brought it to 587, and the rules added since (the starting language for each new customer, Start over keeping the guest's language, the staff PIN kept only once it is saved, the notes when the settings cannot be saved) bring it to 727, of which 84 lines are comments and 105 are blank. What remains is the state every screen reads from one object (the screen, the language, the cart, the menu and add-ons, the confirmation, the staff PIN); the parts' public members are passed through with the same names so the screens kept one object to listen to. Splitting further (a `StaffFlow`, a `MenuFlow`) would mean more notifiers for the screens or more passes with no gain for the customer today; it is listed under next steps.

On a phone, a tablet and landscape, a café welcome with nothing in its media box (no posters, pictures or videos: the Café preset's default) drops the box and shows the brand larger in its place. On the kiosk the box stays.

### 5.10 Amounts and digits

One rule per place, in `lib/order/money.dart` (the designer's simulator follows the same rule in `sim-context.ts`):

| Place | Arabic | English |
| --- | --- | --- |
| Screens (both kiosks) | the riyal sign, drawn, to the **left** of the number with a space; Arabic-Indic digits and `٫` (`⃁ ٢٤٫٠٠`) | the same sign on the left; Latin digits (`⃁ 24.00`) |
| Receipt (always both languages) | Latin digits for every amount, quantity and the VAT rate; `ر.س` after an amount; heading «جميع المبالغ بالريال السعودي» | Latin digits; `SAR` |
| Staff log | — | `24.00 SAR` |

**Amounts are whole halalas.** Every amount is an `int` of halalas (100 to the riyal): the menu's prices and the choices' prices, a cart line's unit price and total, the cart's total and VAT, the paid order's total and the amount the card reader is asked for. `money.dart` is the one place an amount becomes riyals, when it is written (`money(2400)` is `24.00`). Floating point cannot hold 0.10 exactly, so sums of prices in doubles drift (0.1 + 0.2 is 0.30000000000000004; ten lines of 0.10 add up to 0.9999999999999999), and an amount a hair below a half can round the wrong way when it is written or when the VAT is rounded; whole halalas add up exactly. The VAT inside a price that includes it is `(total * 30 + 115) ~/ 230`: total × 15 ÷ 115, rounded to the nearest halala, in whole numbers. It is never exactly half a halala (30 × total is a multiple of 10 and 115 is not), so no rounding rule for ties is needed. A test checks every total from 0.00 to 2000.00 against the old arithmetic in doubles; the simulator does the same in TypeScript.

`Money` (`widgets/kiosk_widgets.dart`) draws the sign first in a left-to-right span, so it stays on the number's left in an Arabic screen too. Every other number a customer reads (counts, badges, quantities, the step, countdowns, kcal) goes through `kx.number()`, Arabic-Indic in Arabic. The reasons and references are in section 8.


### 5.11 Web build

The same app builds for the browser (`flutter build web --release --no-wasm-dry-run`) as a demo with no server. What differs is decided in one place, `lib/platform/host.dart`: a `KioskHost` picked at compile time by a conditional import (`host_io.dart` on a device, `host_web.dart` when `dart.library.js_interop` is there). The screens and the flow ask the host and never check the platform.

| | Device (Windows, Android) | Browser |
| --- | --- | --- |
| Settings (design, PIN, order number) | files in the app support folder (`FileStore`) | `localStorage`, keys `kiosk.*` (`BrowserStore`, through `dart:js_interop`), so a reload keeps them |
| Loading a design from the server | yes | no: the staff menu has no such tile, and the page, if reached, says so and leads to the built-in designs. A browser would need the server to allow the page's origin (CORS), an `http://` server is blocked from an `https://` page, and the server is meant for a trusted network only |
| Welcome videos | written once to a temp file and played from it | played from Blob URLs (`URL.createObjectURL`), revoked when the player is disposed, never one huge data-URI string |
| Built-in card reader | on Android | no (the built-in designs use card terminal A, which the demo reader approves) |
| "Close the app" (staff menu) | on desktop | no |

The payment, the printer (the on-screen receipt) and the sensors are the demo ones, as in the app's demo mode. The web build starts on the built-in Restaurant design like a new kiosk.

**Loading.** `web/index.html` shows a plain loading screen (the word "Kiosk" on the restaurant demo's dark colour) until Flutter's `flutter-first-frame` event. CanvasKit and the fonts (Google Fonts, plus Noto for the emoji and fallbacks) come from Google's CDN on first load, so the first visit needs the internet. Keeping them on the CDN keeps the free hosting quota for the app itself.

A cold load of the live demo, measured with the cache disabled (Chromium, a 390×844 phone, 2026-12-05; sizes as transferred, Brotli):

| What | From | Transferred |
| --- | --- | --- |
| `canvaskit.wasm` | www.gstatic.com | 1532 KB |
| `canvaskit.js` | www.gstatic.com | 24 KB |
| `main.dart.js` | the site | 938 KB |
| Fonts: Noto Color Emoji (2 parts) 282 KB, Noto Sans Arabic 65 KB, Roboto 63 KB, the design's 7 TTFs 427 KB | fonts.gstatic.com | about 837 KB |
| **Total** | 23 requests | **about 3.35 MB** |

**No service worker, no long cache.** Flutter's service worker is deprecated and could keep serving an old build, and Flutter 3.50 no longer has `--pwa-strategy`. `web/flutter_bootstrap.js` is the documented bootstrap template calling `_flutter.loader.load()` with no `serviceWorkerSettings`, so nothing is registered (checked on the live site and a local build: `navigator.serviceWorker.getRegistrations()` is empty). The `flutter_service_worker.js` the build still writes only unregisters an old worker. Flutter's web files keep the same names from build to build (`main.dart.js`, `flutter_bootstrap.js`), so `firebase.json` sends `Cache-Control: no-cache` for every file: the browser revalidates each one with its ETag and gets a 304 when it hasn't changed. The designer's year-long cache for hashed files has no equivalent here.

**Language.** A new customer starts in the design's `localization.defaultLanguage`: `ar`, `en`, or `device`, the device's language (the system's, or the browser's first language on the web): Arabic for Arabic, English for anything else. A kiosk with one language always shows that one. The language goes back to the starting one after the idle clear, after a confirmed order, when the staff screens close and when another design is shown; the guest's own "Start over" and "Cancel order" keep it (the same guest is still there), and the welcome screen returns to the starting language after `kioskBehavior.languageResetSeconds` left alone. On the web, `?lang=ar` or `?lang=en` in the address takes the place of the setting for that visit (`KioskHost.askedLanguage`; the address keeps it over a reload, and nothing is saved). The rule is `startsInEnglish` in `lib/flow/start_language.dart`; the designer's preview starts the same way (`startsInEnglish` in `state/session.ts`). Both built-in designs use `device`; a new design from the neutral preset starts in Arabic.

CI builds the web target in the kiosk job so it can't break unnoticed.

---

## 6. Testing

| Suite | Tests | Command |
| --- | --- | --- |
| Designer logic (Vitest, Node) | 618 in 29 files | `cd designer && npm run test:node` |
| Designer components (Angular's Vitest runner, TestBed in jsdom) | 224 in 22 files | `cd designer && npm run test:ui` (`npm test` runs both) |
| Designer layers | 80 files, 0 crossing imports, 0 cycles | `cd designer && npm run check:layers` |
| Designer format and lint | Prettier clean; 0 ESLint findings | `cd designer && npm run format:check && npm run lint` |
| Kiosk app (flutter_test) | 401 in 26 files | `cd kiosk_app && flutter test --exclude-tags golden` |
| Kiosk app goldens | 36 images in 33 tests | `cd kiosk_app && flutter test --tags golden` (local only) |
| Kiosk app (analyzer, format) | no issues; formatted | `cd kiosk_app && flutter analyze && dart format --set-exit-if-changed lib test` |
| Server (xUnit) | 75 in 3 files | `dotnet test server.Tests` |
| Server (format) | formatted, no analyzer warnings | `dotnet format server/KioskDesigner.Server.csproj --verify-no-changes` (and the tests' project) |

CI runs all of these but the goldens on every push and pull request to `main` (section 7).

**Designer** (`designer/src/app/designer/**/*.spec.ts`):

| File | Tests | Covers |
| --- | --- | --- |
| `core/steps.spec.ts` | 78 | What each step shows, step status from issues, visited steps, the phone's steps sheet |
| `core/numbers.spec.ts`, `core/media.spec.ts` | 54 + 53 | Arabic-Indic digits, bounds in words, seconds, steppers, dates, a design card's spoken name; media rules per welcome mode, upload checks, the allowed types against `test-fixtures/media-types.json` (the server checks the same file) |
| `core/all-settings.spec.ts` | 50 | The All settings pages and their order, against the real catalog |
| `core/validator.spec.ts` | 50 | Every validator rule (explicit expectations; snapshots only for catalog-wide sweeps), and no Latin digit in an Arabic message |
| `core/palettes.spec.ts` | 42 | The four colours, derived shades, hand-set colours kept, contrast fixes |
| `core/local-designs.spec.ts`, `core/local-media.spec.ts`, `state/idb-blob-store.spec.ts` | 33 + 27 + 19 | The demo build's in-browser designs and media |
| `simulator/sim-demo.spec.ts`, `simulator/sim-states.spec.ts`, `simulator/sim-numbers.spec.ts` | 33 + 14 + 4 | The test-order state machine and cart arithmetic in whole halalas, the VAT; preview states; the preview's seconds and numbers read as the kiosk does |
| `core/check.spec.ts`, `state/session.spec.ts` | 23 + 21 | The check panel's lists; save states and the leave dialog; the preview's starting language |
| `core/fields.spec.ts`, `core/tips.spec.ts`, `core/catalog.spec.ts` | 15 + 12 + 14 | Guided field wording; tips; paths, the three catalog copies, `catalogSeconds`, only real colours used as styles (`safeColor`) |
| `core/design-rules.spec.ts`, `simulator/demo-menu.spec.ts` | 12 + 3 | The rules shared with the kiosk (`test-fixtures/design-rules.json`: the palette, `normalize`, the receipt kind) and the demo menus (`test-fixtures/demo-menu.json`) |
| `simulator/sim-screens.spec.ts`, `core/field-check.spec.ts`, `core/text.spec.ts` | 6 + 4 + 2 | The preview's welcome media, printing step and test cart; a field's own mistake; cutting text without splitting an emoji |
| `core/start-lang.spec.ts` | 11 | The language the designer opens in: `?lang`, the saved choice, the browser's language; the device language |
| `shared/kg-keyboard-safe.directive.spec.ts`, `core/design-file.spec.ts`, `core/device.spec.ts` | 11 + 7 + 5 | The on-screen keyboard; design files; the device step |
| `shared/kf-media.spec.ts`, `shared/kf-sheet.component.spec.ts`, `core/phone-tab.spec.ts` | 6 + 4 + 5 | The media queries match the breakpoints and the landscape partial loads last; Tab and Shift+Tab wrapping inside a sheet; the phone's Edit · Preview tab going back to Edit on a new step, and the kiosk screens a change shows on (`changedScreens`) |

**Designer components** (`designer/src/app/designer/**/*.ui.spec.ts`; TestBed in jsdom, with the real catalog and an in-memory store from `src/testing/`). They check what the user sees, in English and in Arabic where the words matter, and what ends up in the design.

| File | Tests | Covers |
| --- | --- | --- |
| `simulator/kf-simulator.component.ui.spec.ts` | 42 | Every screen of both layouts, each part opening a real catalog setting; the pretended states, printer and media modes; Review's walk through a whole order in both designs |
| `fields/kf-field.component.ui.spec.ts` | 26 | Each kind of setting field shows its value and writes it to the design; its messages; the advanced colours' automatic state and ↺ |
| `pages/designs/kf-designs.page.ui.spec.ts` | 19 | The designs list: open, create, duplicate, rename, delete, design files in and out, the first visit, a failed load and trying again |
| `state/session.ui.spec.ts`, `state/server-store.ui.spec.ts`, `state/demo-store.ui.spec.ts` | 14 + 16 + 13 | The editor session (load, save, failed saves, the checks, the live check, the steps opened); the server store's calls and refusals over a stubbed `fetch`; the demo store on fake-indexeddb. They need Angular's injector, so they run here rather than in Node |
| `pages/guided/kf-guided.page.ui.spec.ts` | 18 | The guided editor through the app's routes: the steps, the dot on the phone's Preview tab, saving, leaving with unsaved changes, publishing, Review with problems, the step count in Arabic digits |
| `fields/kf-assets.component.ui.spec.ts` | 11 | Picture and video uploads: the rules shown, refusals, the saved media, removing; an upload finishing after its field is gone |
| `pages/guided/kf-guided-preview.component.ui.spec.ts`, `pages/all-settings/kf-all-settings.component.ui.spec.ts` | 12 + 7 | The live preview's controls (language, zoom, states, enlarge, a part picked), the small preview on a phone on its side and its dot; All settings' pages, the language settings, the phone sheet, a picked part opening and outlining its setting |
| `pages/guided/kf-guided-{colors,device,steps,leave,check}.component.ui.spec.ts` | 5 + 5 + 4 + 4 + 4 | The guided steps' own parts: colours, the device step, the steps bar, the unsaved-changes dialog, the check |
| `state/lang.ui.spec.ts`, `state/media-measure.ui.spec.ts`, `state/tips-choice.ui.spec.ts`, `state/tap-bar.ui.spec.ts` | 5 + 3 + 2 + 2 | The language service; the browser's picture and video measuring; the tips choice; the kiosk-tap bar |
| `pages/kf-demo-bar.component.demo.ui.spec.ts`, `shared/kf-sheet.component.ui.spec.ts`, `shared/kf-menu.directive.ui.spec.ts` | 5 + 5 + 2 | The demo build's notice and reset (imported directly: only the demo build swaps it in); the sheet's focus, Escape and closing, also when the window widens; the ⋯ menus |

**Kiosk app** (`kiosk_app/test/`). The flow tests build a `KioskFlow` without the screens inside `testWidgets`, so its one-second timer runs on the test's fake clock and `tester.pump(Duration(seconds: n))` moves it on exactly. `support/flow_harness.dart` disposes every flow with `addTearDown`, so no periodic timer outlives its test.

| File | Tests | Covers |
| --- | --- | --- |
| `flow_timers_test.dart` | 28 | Every countdown to the second: "Still there?", the language reset (at once for each new customer, after 45 seconds on the welcome screen, to the device's language as it is then), add-ons, the card's 60 seconds, the confirmation, the staff screens' 120 seconds, the PIN lock (30 seconds, doubling), the log's 40 lines |
| `kiosk_text_test.dart` | 18 | The currency per place (the sign left of the number, checked from the drawn geometry, in English and in Arabic); Arabic-Indic numbers; the cart bar never overflows |
| `design_test.dart` | 17 | Normalising against the catalog, presets (a design's own starting language kept), design files, the cache, the server list, the palette |
| `kiosk_flow_test.dart` | 15 | Both flows through the screens, payment cases, idle, printer modes, device settings, staff, the PIN lock's countdown on screen |
| `flow_payment_test.dart`, `flow_customise_test.dart`, `flow_reading_test.dart` | 15 + 12 + 14 | The payment's stages and late answers; the café steps and cart lines; how the flow reads the design, the device language included |
| `flow_limits_test.dart` | 10 | The catalog's default, min and max for every seconds setting, in the flow and on the screens |
| `platform_host_test.dart` | 9 | On a device the host keeps files and reaches the design server, and never shows the PIN; `?lang=` on the web, over the device and the design, but only for a language the design offers; with a browser-like host, "Load a design" says there is no server and leads to the built-in designs, and the staff menu has no "Close the app"; the web demo's sign-in shows the PIN while it is the default, and its staff menu switches between the café and the restaurant (a device has no such button) |
| `staff_screens_test.dart` | 8 | Load a design against a pretend server (the list and a download, an empty server, a server error, an address that is not one, a failed download); the status's sections; changing the PIN, and a PIN that cannot be saved |
| `design_rules_test.dart`, `demo_menu_test.dart` | 12 + 3 | The rules and demo menus shared with the designer (`test-fixtures/`, see below) |
| `keyboard_mouse_test.dart` | 5 | Tab, Enter and Space, the ring, the mouse pointer, keys keeping the kiosk awake, and nothing reached under an open sheet |
| `catalog_labels_test.dart` | 5 | The kiosk decides the same whichever digits the catalog's Arabic texts use: it only shows them |
| `responsive_screens_test.dart` | 100 | Every screen of both designs, in English and Arabic, on eight windows from 360×780 to 1920×1080, the kiosk included, and the welcome alone in eight small or nearly square ones: the menu, add-ons, the café's drink steps, cart and "Still there?" (on a phone: that it never shows, the menu scrolled, the cancel-order sheet, a café drink edited from the cart); the welcome, payment at the cashier and by card (the pop-up, processing, approved, declined), the receipt preview and the confirmation; the staff PIN (empty and wrong), menu, status, change PIN, load design and built-in designs, and on a phone the status opened from the logo. No overflow, the welcome's order-type cards never cut their words ("Take a…" at 1024×768), and no tappable under 48 real pixels, on the kiosk layout too |
| `phone_ordering_test.dart` | 58 | Table ordering on a phone: no timers (and the kiosk keeps them; the add-ons sheet waits for the guest); switching design keeps the guest's language; sheets take no taps until they are open; the back button from every state; the welcome's switch centred and the staff link; the menu's category taps, scroll-spy (one change per tap, the cards not rebuilt, a second tap mid-scroll wins on both menus, a finger stops the scroll), header (the language pill and "Cancel order" one matching pair on the brand's line, both designs, 390 and 360, EN/AR), cart bar and language switch keeping the cart; the add-ons sheet; the cart (rows packed, the total band on the panel bottom, a compact stepper), payment (card, cashier, declined) and confirmation by taps; the café's chips, bar, cart, edit, a whole order and "Table order" on its receipt (the kiosk's still says "Self-order kiosk"); the café's drink steps ("Continue" inactive until a size is picked, the card button while paying); the status at 360 in both languages |
| `responsive_flow_test.dart` | 8 | A whole order by taps on a 390×844 phone, a 360×780 phone in Arabic (with the + buttons) and at 1440×900, both designs, from the welcome to the confirmation and back; a tablet turned between 768×1024 and 1024×768 mid-order keeps the cart, the screen (the open cart, the café's drink step) and the language |
| `phone_landscape_test.dart` | 16 | A phone on its side (844×390, 740×360, 932×430), both designs, English and Arabic: a whole order by touch only, every target reached by dragging its list (no `ensureVisible`) and tapped only when fully on screen and hit-testable (`tapVisible`), each sheet's main button on screen without scrolling, the welcome's language switch and staff link reachable; the staff screens at 740×360 without overflow |
| `sheet_semantics_test.dart`, `file_store_test.dart` | 4 + 5 | A screen reader cannot reach the menu under an open sheet or the welcome under the staff screens (kiosk and phone); the device's file store replaces a file in one step and keeps the old one when a write fails, and a failed video write is retried |
| `kiosk_layout_test.dart` | 20 | `kFrameFor` for a kiosk, phone, tablet, landscape screens and a phone on its side; `menuColumns`, `opsColumns`, `tapSize` and `KType.fit`; the shell hands its frame to the screens, which fill the window |
| `welcome_media_test.dart`, `receipt_paper_test.dart`, `order/money_test.dart`, `order/receipt_kind_test.dart`, `order/cart_test.dart` | 7 + 3 + 5 + 3 + 1 | The welcome player; which paper is printed; amounts' text, exact sums in halalas and the VAT of every total up to 2000.00; the receipt kind, the invoice number and time; a drink's count in the cart |
| `goldens/kiosk_goldens_test.dart` (tag `golden`, local only) | 8 | The portrait kiosk at 1080×1920 pixel for pixel: restaurant welcome and menu (English and Arabic), add-ons, cart, payment, confirmation; café menu and size step; staff status. Real faces from `goldens/fonts/` (OFL); the clock is held still |
| `goldens/kiosk_responsive_goldens_test.dart` (tag `golden`, local only) | 25 | On an 844×390 phone on its side: the restaurant menu and cart. On a 390×844 phone: the restaurant menu and welcome (English and Arabic), the menu scrolled, the add-ons sheet, the cancel-order sheet, the café welcome without media, the café menu, the cart, the café cart, the restaurant payment and confirmation, the café's size step, the staff status; at 1440×900 and 1920×1080 the restaurant menu with the cart panel; at 1440×900 the add-ons dialog, the restaurant welcome, payment and confirmation, the café's size step and the staff status |

**Server** (`server.Tests/`): `DesignStoreTests.cs` (saves, the read gate, deleting media and the grace period, a media file kept by its id while it is served, size limits, and the races: a save cannot land inside a delete, a delete while a design file is read, a missing media file; a save, rename or duplicate reads and writes under one hold; corrupt media details; an unreadable design file keeping every media file), `MediaAndImportTests.cs` (type and first-byte checks, the allowed types against `test-fixtures/media-types.json`, design files, the 404 for a missing media file or unreadable details), `WriteRuleTests.cs` (the three write checks, the security headers on every response, the 4 MB limit on settings calls and its absence on design files). The media tests also cover a refused design file leaving no media, a deleted bytes file as a 404, a ranged read as a 206, a download name valid on Windows, and an Arabic, accented or long name downloaded under that name (`filename*`, on one header line); the store tests, a long name cut without splitting an emoji.

**Deliberate breaks.** The kiosk tests were checked by breaking the code on purpose (the 120 seconds, the log's 40 lines, the catalog's min, the card's 60 seconds, a late payment answer counting, a tax invoice without an address, "SR" in the log, Latin digits in Arabic, ice for a hot drink, a flow left undisposed, the VAT truncated instead of rounded): each break fails at least one test. The server's race tests fail on the old code with two holds of the gate, and the corrupt-details tests on the old reader. ESLint was checked with a file breaking one TypeScript rule and one rule in an inline template: both are reported.

**The same shades on both sides.** The palette, `normalize` and receipt-kind rules exist twice: TypeScript in the designer and Dart in the kiosk. A design must look the same in the preview and on the kiosk, so both test suites read one file of cases, `test-fixtures/design-rules.json`: `designer/src/app/designer/core/design-rules.spec.ts` and `kiosk_app/test/design_rules_test.dart` each check their own `paletteOf`, `normalize` and receipt kind (`core/receipt-kind.ts`, `lib/order/receipt_kind.dart`: a tax invoice is asked for unless the design says otherwise, and printed only with the seller's name, address and VAT number) against it. In the designer the receipt rule and the contrast limits (`CONTRAST_HARD` 3, `CONTRAST_FAR` 4.5, in `core/validator.ts`) are each kept in one place, which the steps, the validator, the contrast fix and the preview read.

```json
{
  "name": "the default palette's worked-out colours",
  "config": {},
  "expect": { "primary": "#0F6B6B", "primaryDeep": "#0B5151", "primaryShade": "#0D5B5B", "accentSoft": "#F2D5A7", … }
}
```

A change to either implementation that makes them drift apart fails one of the two suites; a new rule gets a case in the file, and both sides answer it.

---

## 7. Running and building

**Requirements:** the .NET 10 SDK, Node 22.22.3+ or 24.15+ (Angular 22's range), and the Flutter SDK (Dart ^3.13; tested with Flutter 3.50.3). Windows builds need Visual Studio with the C++ desktop workload; Android builds need the Android SDK.

**Development:**

| What | Command | Address |
| --- | --- | --- |
| Server | `cd server && dotnet run` | http://localhost:5100 (also serves the last built designer) |
| Designer with live reload | `cd designer && npm install && npm start` | http://localhost:4200; `/api` and `/media` are proxied to :5100 |
| Kiosk on Windows | `cd kiosk_app && flutter pub get && flutter run -d windows` | load designs from `http://localhost:5100` |

**Server options:**
- `--urls http://0.0.0.0:5100` lets kiosks on the network reach the server.
- `--Designer:DataPath=<folder>` keeps the designs elsewhere.
- `--Designer:AllowRemoteEdits=true` allows editing from other computers on a trusted network, together with `--Designer:EditHosts="<the server's address or name>"` (section 4.3).

**Building:**

```bash
cd designer && npm run build                 # → server/wwwroot (copies catalog.json too)
cd server && dotnet publish -c Release       # the server with the built designer
cd kiosk_app && flutter build windows --release   # build/windows/x64/runner/Release/kiosk_app.exe
cd kiosk_app && flutter build apk --release       # Android
cd kiosk_app && flutter build web --release --no-wasm-dry-run   # the web demo, build/web
```

**Tests:** `cd designer && npm test` (the logic specs, `*.spec.ts`, in Node with `vitest.config.ts`; then the component specs, `*.ui.spec.ts`, with Angular's own runner, `ng test`, which builds them as the app is built and runs them with TestBed in jsdom; their shared helpers, an in-memory store and the real catalog, are in `src/testing/`), `cd kiosk_app && flutter test` (the goldens included; `--exclude-tags golden` as in CI), `dotnet test server.Tests`.

**Coverage:** `npm run test:coverage` in `designer/` (both runs; `scripts/coverage.mjs` joins them line by line: a line counts if either run has a statement on it and is covered if either ran it, and every source file counts, also those no test loads; it also prints `ts-lines`, only the lines the Node run counts, since the component run adds the templates' lines), `flutter test --coverage` in `kiosk_app/` (writes `coverage/lcov.info`), and `dotnet test server.Tests --coverage --coverage-output-format cobertura` (writes into `TestResults/`).

**Format and lint.** Each part has its formatter, set to lines of up to 140 characters (the code is written wide):
- Designer: Prettier (`npm run format`, `npm run format:check`; `.prettierrc.json`: single quotes, `endOfLine: auto` because a Windows checkout has CRLF and Linux LF) and ESLint with angular-eslint's recommended rules for the TypeScript and the templates, then `eslint-config-prettier` (`npm run lint`; `eslint.config.mjs`). Prettier leaves the Angular templates inside the `.ts` files as they are (`embeddedLanguageFormatting: off`): reformatting them changes their whitespace text nodes, so the compiled templates would no longer be byte-identical. `public/` (the catalog) is not formatted: its three copies must stay byte-identical.
- Kiosk app: `dart format lib test` (`formatter: page_width: 140` in `analysis_options.yaml`).
- Server: `dotnet format` on each project.

The three commits that only reformatted the code are listed in `.git-blame-ignore-revs`.

**CI.** `.github/workflows/ci.yml` runs on every push and pull request to `main`, four jobs on Ubuntu 24.04:

| Job | Steps | Pinned to |
| --- | --- | --- |
| designer | `npm ci`, `format:check`, `lint`, `npm test`, `check:layers`, `tsc` for the app and the specs; `npm run build`, failing if `server/wwwroot` then differs from the commit (`git add --all --dry-run`, which compares contents, not line endings; on failure it prints `git diff --stat` and the first 200 lines of the diff; see 4.5); `npm run build:demo` | Node 24.22.3; npm cache |
| kiosk | `dart format --set-exit-if-changed`, `flutter analyze`, `flutter test --exclude-tags golden`, `flutter build web --release --no-wasm-dry-run` | Flutter 3.50.3 (stable); SDK and pub cache |
| android | `flutter build apk --debug` (the runner's Android SDK and JDK 17; Gradle 9.9.4 from the wrapper, AGP 9.5.3, Kotlin 2.5.0) | Flutter 3.50.3 (stable) |
| server | `dotnet format --verify-no-changes` for both projects, `dotnet test` | .NET SDK 10.0.405; NuGet cache on `server.Tests/packages.lock.json` |

The actions are pinned to exact versions (`actions/checkout` v7.0.1, `actions/setup-node` v7.2.0, `actions/setup-dotnet` v6.1.0, `subosito/flutter-action` v2.24.0). Without an SDK version in `global.json`, `dotnet` uses the newest SDK on the runner, preinstalled ones included, as `setup-dotnet`'s README warns under its usage example ([README, v6.1.0](https://github.com/actions/setup-dotnet/blob/v6.1.0/README.md)); so the server job writes the pinned version into its copy of `global.json`, keeping the test runner setting there.

**Demo build.** The live demo is the same designer built with another store: `npm run build:demo` (`ng build --configuration demo`) swaps in, through `fileReplacements`, a store that keeps designs in the browser (localStorage) and media in IndexedDB, with smaller limits (5 MB per picture, 20 MB per video). It writes `designer/dist/demo`, which `designer/firebase.json` hosts on Firebase Hosting (`firebase deploy --only hosting`). `npm run build` is unchanged and writes into `server/wwwroot`.

The kiosk draws the canvas its layout picks (1080×1920 on a portrait kiosk), scaled to the window. On Windows the window opens at 540×960, which is under 600 px wide, so it shows the **phone** layout. Maximised on a landscape screen it shows the wide layout; the 1080×1920 canvas needs a portrait screen.

---

## 8. Design decisions

1. **One catalog file as the contract.**
   - **Why:** every setting is described once (path, type, limits, words, preset values), and both the designer and the kiosk read the same file. Adding a setting is mostly a catalog change, and the editor, the validator and the normalising follow on their own.
   - **Trade-off:** the catalog has to be copied into the kiosk app and kept identical. A setting's meaning on the kiosk still needs Dart code.
2. **A self-contained design file.**
   - **Why:** the kiosk gets settings and media in one request, can cache them as one file, and keeps working offline. The same file doubles as a backup and an import format.
   - **Trade-off:** media are base64 inside JSON (about a third larger) and downloaded whole, even when only a colour changed.
3. **Normalise on read, not migrate on save.**
   - **Why:** a design file from an older designer still opens, because a missing setting takes its preset's value. Old files never need a migration step.
   - **Trade-off:** a renamed setting looks like a new one; its old value is not carried over without explicit code.
4. **Four colours, shades worked out.**
   - **Why:** a restaurant owner picks four colours, not 25. The derived shades keep the screens consistent, and a colour chosen by hand is never overwritten.
   - **Trade-off:** fine control over a single shade is in All settings, not in the guided step.
5. **A pure core layer, checked by a script.**
   - **Why:** logic in plain functions is fast to test (the designer's 618 logic tests run in seconds), and the components stay thin. The layer check keeps it that way.
   - **Trade-off:** some logic is passed through the session rather than called from where it is shown.
6. **One mutable draft per open design.**
   - **Why:** fields write in place and the preview reads in place, with one change signal. There is no copying between components and no state library.
   - **Trade-off:** changes must go through the session's tick, and "dirty" is a JSON comparison of the whole draft.
7. **Manual save.**
   - **Why:** the owner decides when a version is real. A half-finished change is never what a kiosk downloads, and the leave guard prevents losing work.
   - **Trade-off:** one more click, and work is lost if the browser crashes before saving.
8. **Plain files, same-machine writes.**
   - **Why:** no database or accounts to set up; a backup is a folder copy. Writing only from the server's own computer is a simple safe default for a shop.
   - **Trade-off:** no users, roles or history, and no concurrent editing; not meant for the internet.
9. **A host check on every change.**
   - **Why:** a loopback check alone does not stop DNS rebinding (section 4.3): a page on another site can point its name at `127.0.0.1`. Its requests still carry that name as the `Host`, so changes are accepted only under the server's own names.
   - **Trade-off:** with remote edits on, the server's network names must be listed in `Designer:EditHosts`.
10. **A read gate, and media that never change.**
   - **Why:** on Windows a save (a move over the file) fails while the file is open, so reads and saves of a design never overlap; and a media id always means the same bytes, so a file a kiosk is playing is never replaced.
   - **Trade-off:** reads of design files are serialised (each for a few milliseconds); a media file can only be replaced by uploading it again under a new id; an upload holds the gate while it writes (section 9).
11. **Media removed when a design is deleted, after a day.**
   - **Why:** a delete is the only moment a file can lose its last design, so there is no background job to run or schedule; the 24-hour grace keeps uploads from an editing session that has not saved yet. The delete holds the gate from listing the media in use to removing the rest, so no save can slip in between.
   - **Trade-off:** an upload that is never saved stays until some design is deleted; a file that could not be deleted waits for the next delete.
12. **The catalog is the single source of truth for limits.**
   - **Why:** the designer's validator, the kiosk and the simulator read a setting's default, min and max from `catalog.json` (`catalogSeconds` on both sides), so a value the designer accepts is the value the kiosk uses. The three copies of the file are one file, which a designer test checks.
   - **Trade-off:** changing a limit changes the kiosk's behaviour for existing designs (a value out of range takes the bound).
13. **One currency rule per place.**
   - **Why:** on screens, the riyal sign follows the Saudi Central Bank's *Saudi Riyal Symbol Guidelines*, "Usage Rules" (page 17 of the PDF): the symbol is positioned to the left of the numeral, with a space between them, its height aligned with the text and its direction matching the text ([guidelines page](https://www.sama.gov.sa/en-US/Currency/SRS/Pages/Guideline.aspx), [PDF](https://www.sama.gov.sa/ar-sa/Currency/SRS/Documents/Guidelines.pdf)). The receipt uses text, not the sign, because a thermal printer's font has no riyal sign. It is modeled on the simplified tax invoice, but its QR code is only a sample, so it is not a valid invoice. Its fields follow ZATCA's *Guideline for Tax Invoicing and Records under VAT Provisions* (Version 3, May 2026; [PDF](https://zatca.gov.sa/en/HelpCenter/guidelines/Documents/Guideline-for-Tax-Invoicing-and-Records-under-VAT-Provisions.pdf)): §4.2.1 asks for every field in Arabic and accepts both kinds of digits and official currency codes as part of the Arabic; §4.2.2 asks for the tax in Saudi riyals; §4.2.4 asks for the VAT rounded to the nearest halala (`vatIncluded`); §4.3.2 lists what a simplified invoice must show (date; the supplier's name, address and tax number; the goods; the amount; the tax or a statement that it is included), which `receiptKind` requires before printing one.
   - **Trade-off:** the screens and the receipt write amounts differently, on purpose; the rule is written twice (Dart and TypeScript) and kept equal by tests.
14. **Arabic-Indic digits in Arabic.**
   - **Why:** an Arabic screen reads in Arabic-Indic digits: the designer's Arabic UI writes amounts with `localNumber` (with a thousands mark) and sizes with `localDigits` (without: ١٠٨٠×١٩٢٠), and the kiosk writes every number a customer reads with `kx.number()`.
   - **Exceptions, on purpose:** the receipt (Latin, decision 13), the staff screens (technical values: times, addresses, PINs, versions), the order number (it matches the printed receipt), values someone types (a port, an IP address) and format names in the catalog (H.264, ESC/POS, USB, JPG/PNG, MP4).
   - **Trade-off:** the same number reads differently on the screen and on the receipt.
15. **Money in whole halalas.**
   - **Why:** sums of prices in floating point drift (0.10 has no exact binary value), and a drifted amount can round the wrong way; an `int` of halalas adds up exactly, and riyals appear only where an amount is written (section 5.10).
   - **Trade-off:** every price in the code is written in halalas (`2400` for 24.00), and anything that reads amounts must know the unit.
16. **One hold of the gate per change.**
   - **Why:** a change that reads a design and writes the next version must not let another write in between, or it undoes that write (a lost save, a deleted design back, a copy's media removed). `ChangeAsync` holds the gate from the read to the write (section 4.2).
   - **Trade-off:** a save waits for any read or write in progress, for a few milliseconds; inside the gate only unlocked helpers may be called, which a check of every locked section confirms.
17. **The flow's state changes only through its methods.**
   - **Why:** the screens read one object; if they could set its fields, a change could skip `notifyListeners` and leave other screens showing old state. Private fields with getters make every change go through a method that notifies (section 5.9).
   - **Trade-off:** a getter beside each private field, and a method for every change a screen asks for.
18. **Formatters and CI, with every version pinned.**
   - **Why:** one layout per language ends formatting differences in reviews, and CI runs the formatters' checks, the linter, the layer check and the three suites on every push, so a break is seen before it is merged. Exact versions (packages, actions, Node, Flutter, .NET SDK) make a run repeatable.
   - **Trade-off:** pinned versions are updated by hand. TypeScript stays on 6.0 because Angular 22 and typescript-eslint accept nothing newer (section 9).

---

## 9. Limitations and possible next steps

**Limitations:**
- **No accounts or history.** The server has no sign-in, roles, version history or undo across saves. It is meant for a trusted local network.
- **Demo menu and payment.** The kiosk's menu comes from `menu_data.dart`, and the card reader is a demo. The designer's preview types the same menu again (`simulator/sim-demo.ts`); both lists are checked against `test-fixtures/demo-menu.json`, so they cannot drift apart unnoticed. Real menus and real readers would plug in behind the data and `PaymentDevice` seams.
- **Pull, not push.** Kiosks load a design when staff ask, and keep the last one. Nothing tells a kiosk that a design changed.
- **Two palette implementations.** The TypeScript and Dart palette, `normalize` and receipt-kind rules are kept equal by one file of shared test cases (`test-fixtures/design-rules.json`), not by shared code. The same holds for the money and digits rules and `catalogSeconds`, written in Dart for the kiosk and in TypeScript for the simulator.
- **Whole-file downloads.** Every load fetches all media again, even when only a text changed.
- **An upload holds the store's gate while it writes.** `PutMediaAsync` writes the file (up to 100 MB) inside the gate, so while a large video is written, kiosks' media requests and design reads wait. The known fix: write the upload to a temporary file outside the gate, and take the gate only to check whether the id is already kept and for the final move into place.
- **TypeScript 7 is not taken yet.** Angular 22 and typescript-eslint both require TypeScript below 6.1, so the designer stays on 6.0 until they accept 7.
- **Table ordering is inferred from the window.** `tableOrdering` follows the frame (compact: under 600 px wide, or a landscape window under 600 px tall), not a setting of the design, so a very small kiosk screen would behave as a phone (no idle timers) and a phone in a wide browser window as a kiosk.
- **Reads are open to any name.** Kiosks read designs and media from anywhere on the network and under any host name, by design. So a page on another site rebound to the server's address could read (not change) designs. Behind a reverse proxy, the proxy must pass the original `Host` and client address, or the write checks see the proxy's.
- **A design file is held in memory.** Importing or downloading a design file builds it whole in memory (media in base64), up to the 200 MB body limit; streaming it is a possible next step.
- **A design with more than about 150 MB of media cannot travel as a file.** Its download works, but base64 makes the file a third larger than its media, so the file is over the 200 MB body limit and opening it again is refused (413). Keeping media under about 150 MB per design avoids it; a warning in the designer before the download, or streaming the import, would remove it.
- **Server messages are in English.** The store's error messages come back in English; the designer shows them as they are, also in Arabic.
- **Small hotspots on a phone on its side.** The designer's device diagram draws its hotspots at the diagram's scale (some under 44 px at 844×390); each has a full-size switch in the list beside it.
- **Fonts on first run.** Fonts come from Google Fonts on first use; without a network, the system fonts are used until the next start with a connection.

**Possible next steps:**
- Version history and restore on the server, plus optional sign-in for remote editing.
- A "design changed" notice or periodic check on the kiosk, and download by media id so unchanged files are reused.
- Generating the Dart palette rules and the catalog copy from one source in the build.
- Splitting `KioskFlow` further, as R2 did: a `StaffFlow` (PIN, staff screens) and a `MenuFlow` (categories, add-ons).
- More end-to-end tests that load a saved design into the kiosk and compare it with the preview.
