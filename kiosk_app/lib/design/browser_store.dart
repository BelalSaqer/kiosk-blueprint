// The kiosk's small files in the browser's localStorage (the web demo): the
// settings (design choice, PIN, last order number) survive a reload, as they
// survive a restart on a device.

import 'dart:js_interop';

import 'design_source.dart' show LocalStore;

class BrowserStore implements LocalStore {
  static const _prefix = 'kiosk.';

  @override
  Future<String?> read(String name) async {
    try {
      return _localStorage.getItem('$_prefix$name');
    } catch (_) {
      return null; // storage turned off in this browser: the defaults
    }
  }

  @override
  Future<void> write(String name, String content) async => _localStorage.setItem('$_prefix$name', content);
}

@JS('localStorage')
external _Storage get _localStorage;

extension type _Storage._(JSObject _) implements JSObject {
  external String? getItem(String key);
  external void setItem(String key, String value);
}
