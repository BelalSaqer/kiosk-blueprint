# Changelog

Changes to Kiosk Blueprint: the designer, the server and the kiosk app.

## Unreleased

### Added

- "Device language" for **Language for each new customer**, beside Arabic and English: the kiosk starts in the system's language, or the browser's on the web (Arabic for Arabic, English for anything else). Both built-in designs and the sample design use it. Saved designs keep their language.
- `?lang=ar` and `?lang=en` in the kiosk web demo's address set the starting language for that visit, as in the designer.

### Fixed

- Each new customer starts in the kiosk's starting language at once. After an order ended or was cleared, the welcome screen used to stay in the last customer's language for another 45 seconds. A phone at the table still keeps the guest's language.

### Dependencies

- Designer: Angular 20 → 21 (with angular-eslint 21, and Vitest 3 → 4, which Angular 21's build package requires); minor and patch updates of the dev tools.

### Development

- Test coverage for all three parts: `npm run test:coverage` (designer), `flutter test --coverage` (kiosk app) and `dotnet test server.Tests --coverage` (server).
