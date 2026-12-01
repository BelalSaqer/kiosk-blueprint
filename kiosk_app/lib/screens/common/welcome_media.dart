import 'dart:async';
import 'dart:io';

import 'package:flutter/widgets.dart';
import 'package:path_provider/path_provider.dart';
import 'package:video_player/video_player.dart';

import '../../design/kiosk_design.dart';
import '../../design/kiosk_look.dart';

/// The welcome screen's uploaded pictures and videos for the shown language,
/// as the design's media mode picks them (empty for posters or none).
List<DesignMedia> welcomeMediaFor(Kx kx) {
  final mode = kx.s('userScreens.welcome.mediaMode', kx.isCafe ? 'none' : 'posters');
  if (mode != 'images' && mode != 'video' && mode != 'mixed') return const [];
  final english = kx.isEnglish ? kx.design.mediaList(kx.v('userScreens.welcome.mediaEn')) : const <DesignMedia>[];
  final all = english.isNotEmpty ? english : kx.design.mediaList(kx.v('userScreens.welcome.media'));
  final picked = switch (mode) {
    'images' => all.where((m) => m.isImage).toList(),
    'video' => all.where((m) => m.isVideo).toList(),
    _ => all,
  };
  return picked.isEmpty ? all : picked;
}

/// Videos are played from files: each is written once to the temp folder.
class VideoFiles {
  static final Map<String, Future<File>> _files = {};

  static Future<File> of(DesignMedia m) => _files[m.id] ??= _write(m);

  static Future<File> _write(DesignMedia m) async {
    final dir = Directory('${(await getTemporaryDirectory()).path}${Platform.pathSeparator}kiosk-media');
    if (!await dir.exists()) await dir.create(recursive: true);
    final f = File('${dir.path}${Platform.pathSeparator}${m.id}.${m.extension}');
    if (!await f.exists() || await f.length() != m.bytes.length) await f.writeAsBytes(m.bytes, flush: true);
    return f;
  }
}

/// When a playing video gives way to the next file: at its end, on a player
/// error, or when it stops moving for [stallAfter]. A video that keeps
/// playing is never cut, however long it is.
class VideoWatch {
  VideoWatch({this.stallAfter = const Duration(seconds: 5)});

  final Duration stallAfter;
  Duration _last = Duration.zero;
  DateTime? _since;

  bool moveOn({required Duration position, required Duration duration, required bool error, required DateTime now}) {
    if (error) return true;
    if (duration > Duration.zero && position >= duration - const Duration(milliseconds: 150)) return true;
    final since = _since;
    if (since == null || position != _last) {
      _last = position;
      _since = now;
      return false;
    }
    return now.difference(since) >= stallAfter;
  }
}

/// A carousel of the design's pictures and videos: each picture stays its
/// seconds, a video plays muted to its end; a video that cannot play, or
/// stalls, is skipped. One video alone loops.
class WelcomeMedia extends StatefulWidget {
  const WelcomeMedia({super.key, required this.items, required this.slideSeconds, this.overlay});

  final List<DesignMedia> items;

  /// How long a picture shows: already within the catalog's limits (see Kx.seconds).
  final int slideSeconds;

  /// Drawn over the media (the restaurant's dots): the slide shown and their number.
  final Widget Function(int index, int count)? overlay;

  @override
  State<WelcomeMedia> createState() => _WelcomeMediaState();
}

class _WelcomeMediaState extends State<WelcomeMedia> {
  int _index = 0;
  Timer? _timer;
  VideoPlayerController? _video;
  int _run = 0;

  @override
  void initState() {
    super.initState();
    _show(0);
  }

  @override
  void didUpdateWidget(WelcomeMedia old) {
    super.didUpdateWidget(old);
    final same =
        old.items.length == widget.items.length &&
        [for (var i = 0; i < old.items.length; i++) old.items[i].id == widget.items[i].id].every((x) => x);
    if (!same) _show(0);
  }

  void _stop() {
    _timer?.cancel();
    _timer = null;
    final v = _video;
    _video = null;
    if (v != null) {
      v.removeListener(_onVideo);
      unawaited(v.dispose());
    }
  }

  void _show(int i) {
    _stop();
    final run = ++_run;
    if (widget.items.isEmpty) return;
    _index = i % widget.items.length;
    final m = widget.items[_index];
    if (m.isImage) {
      if (widget.items.length > 1) {
        _timer = Timer(Duration(seconds: widget.slideSeconds), () => _next(run));
      }
    } else {
      unawaited(_play(m, run));
    }
    if (mounted) setState(() {});
  }

  void _next(int run) {
    if (run == _run && mounted) _show(_index + 1);
  }

  Future<void> _play(DesignMedia m, int run) async {
    final alone = widget.items.length == 1;
    try {
      final file = await VideoFiles.of(m);
      if (run != _run || !mounted) return;
      final c = VideoPlayerController.file(file, videoPlayerOptions: VideoPlayerOptions(mixWithOthers: true));
      await c.initialize();
      if (run != _run || !mounted) {
        unawaited(c.dispose());
        return;
      }
      await c.setVolume(0);
      await c.setLooping(alone);
      _video = c;
      c.addListener(_onVideo);
      await c.play();
      if (!alone) {
        // The end shows in _onVideo; a stall or an error may send no event, so a check each second.
        final watch = VideoWatch();
        _timer = Timer.periodic(const Duration(seconds: 1), (_) {
          final v = c.value;
          if (watch.moveOn(position: v.position, duration: v.duration, error: v.hasError, now: DateTime.now())) _next(run);
        });
      }
      if (mounted) setState(() {});
    } catch (_) {
      // This video cannot play here: the next slide.
      if (!alone) _timer = Timer(const Duration(milliseconds: 300), () => _next(run));
    }
  }

  void _onVideo() {
    final c = _video;
    if (c == null || c.value.isLooping) return;
    final v = c.value;
    if (v.isInitialized && v.duration > Duration.zero && v.position >= v.duration - const Duration(milliseconds: 150)) {
      _next(_run);
    }
  }

  @override
  void dispose() {
    _run++;
    _stop();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (widget.items.isEmpty) return const SizedBox.expand();
    final m = widget.items[_index];
    Widget child;
    final video = _video;
    if (m.isImage) {
      child = Image.memory(
        m.bytes,
        key: ValueKey(m.id),
        fit: BoxFit.cover,
        gaplessPlayback: true,
        errorBuilder: (_, _, _) => const SizedBox(),
      );
    } else if (video != null && video.value.isInitialized) {
      final size = video.value.size;
      child = FittedBox(
        key: ValueKey(m.id),
        fit: BoxFit.cover,
        clipBehavior: Clip.hardEdge,
        child: SizedBox(width: size.width <= 0 ? 16 : size.width, height: size.height <= 0 ? 9 : size.height, child: VideoPlayer(video)),
      );
    } else {
      child = const SizedBox.expand();
    }
    return Stack(
      fit: StackFit.expand,
      children: [
        AnimatedSwitcher(
          duration: const Duration(milliseconds: 400),
          child: SizedBox.expand(key: ValueKey(_index), child: child),
        ),
        if (widget.overlay != null && widget.items.length > 1) widget.overlay!(_index, widget.items.length),
      ],
    );
  }
}
