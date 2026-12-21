// The kiosk in a browser (the web demo): settings in localStorage, no design
// server, welcome videos from Blob URLs, no app to close.

import 'dart:js_interop';

import 'package:video_player/video_player.dart';

import '../design/browser_store.dart';
import '../design/design_source.dart' show LocalStore;
import '../design/kiosk_design.dart' show DesignMedia;
import 'host.dart';

KioskHost platformHost() => WebHost();

class WebHost implements KioskHost {
  @override
  bool get isAndroid => false;

  @override
  bool get canCloseApp => false;

  @override
  void closeApp() {}

  @override
  bool get serverDesigns => false;

  /// Never saved: the address keeps it, so a reload does too.
  @override
  final String? askedLanguage = languageAsked(Uri.base);

  @override
  LocalStore createStore() => BrowserStore();

  /// The video's bytes as a Blob URL (not a data URI, so a large video is never
  /// one huge string), revoked when the player is disposed.
  @override
  Future<HostVideo> video(DesignMedia m) async {
    final blob = _Blob(<JSAny>[m.bytes.toJS].toJS, _BlobOptions(type: m.contentType));
    final url = _URL.createObjectURL(blob);
    return HostVideo(
      VideoPlayerController.networkUrl(Uri.parse(url), videoPlayerOptions: VideoPlayerOptions(mixWithOthers: true)),
      () => _URL.revokeObjectURL(url),
    );
  }
}

extension type _BlobOptions._(JSObject _) implements JSObject {
  external factory _BlobOptions({String type});
}

@JS('Blob')
extension type _Blob._(JSObject _) implements JSObject {
  external factory _Blob(JSArray<JSAny> parts, _BlobOptions options);
}

@JS('URL')
extension type _URL._(JSObject _) implements JSObject {
  external static String createObjectURL(_Blob blob);
  external static void revokeObjectURL(String url);
}
