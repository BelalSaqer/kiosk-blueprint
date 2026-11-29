// The first Intl use of a locale loads its data, and on a busy machine that once took longer than a test may.
// Loading them here keeps that outside every test's timeout.
for (const locale of ['ar-EG', 'en-GB']) new Intl.NumberFormat(locale).format(1);
