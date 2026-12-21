// What the kiosk needs from the platform it runs on, in one place: a device
// (Windows, Android) or a browser (the web demo). The screens and the flow
// ask [host]; neither checks the platform itself.

import 'package:video_player/video_player.dart';

import '../design/design_source.dart' show LocalStore;
import '../design/kiosk_design.dart' show DesignMedia;
import 'host_io.dart' if (dart.library.js_interop) 'host_web.dart' as platform;

/// A welcome video ready to play, and whatever it holds that must be let go with it.
class HostVideo {
  HostVideo(this.controller, [this._release]);

  final VideoPlayerController controller;
  final void Function()? _release;

  /// Stops the player and frees what the video was played from.
  Future<void> dispose() async {
    try {
      await controller.dispose();
    } finally {
      _release?.call();
    }
  }
}

abstract class KioskHost {
  /// Android: the built-in card reader can run here.
  bool get isAndroid;

  /// A desktop app the staff can close from the staff menu.
  bool get canCloseApp;

  /// Ends the app (only where [canCloseApp]).
  void closeApp();

  /// Designs can be loaded from the designer server here. Not in a browser:
  /// it would need the server to allow the page's origin (CORS), and an http
  /// server address is blocked from an https page.
  bool get serverDesigns;

  /// The language the page's address asks for (`?lang=ar` or `?lang=en`), in place of the
  /// design's starting language for this visit; null without one, and always on a device.
  String? get askedLanguage;

  /// Where the kiosk keeps its settings and the last design loaded.
  LocalStore createStore();

  /// A player for the welcome video [m].
  Future<HostVideo> video(DesignMedia m);
}

/// "ar" or "en" when [address] asks for it with `?lang=`, else null.
String? languageAsked(Uri address) => RegExp(r'(?:^|&)lang=(ar|en)(?=&|$)').firstMatch(address.query)?.group(1);

/// The platform the app runs on. Tests may replace it.
KioskHost host = platform.platformHost();
