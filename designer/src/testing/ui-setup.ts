// Set up before every component test file (angular.json, "test"): TestBed itself is started by Angular's runner.
import 'fake-indexeddb/auto';

// The first Intl use of a locale loads its data; loading them here keeps that outside every test's timeout.
for (const locale of ['ar-EG', 'en-GB']) new Intl.NumberFormat(locale).format(1);
