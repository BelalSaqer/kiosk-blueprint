{{flutter_js}}
{{flutter_build_config}}

// No service worker settings: the app registers no service worker (Flutter's is
// deprecated). flutter build still writes flutter_service_worker.js, a worker
// that unregisters itself, so a browser holding an older one cleans it up.
_flutter.loader.load();
