import 'dart:async';

import 'package:flutter/widgets.dart';

import '../../design/kiosk_look.dart';
import '../../design/kiosk_type.dart';
import '../../flow/kiosk_flow.dart';
import '../../widgets/kiosk_widgets.dart';
import 'staff_parts.dart';

/// A new staff PIN (4 to 8 digits), typed twice; kept on this device.
class ChangePin extends StatefulWidget {
  const ChangePin({super.key, required this.flow});
  final KioskFlow flow;

  @override
  State<ChangePin> createState() => _ChangePinState();
}

class _ChangePinState extends State<ChangePin> {
  String _first = '';
  String _entry = '';
  bool _repeat = false;
  String? _message;
  bool _bad = false;
  bool _done = false;
  bool _saving = false;

  /// Saves the PIN typed twice; "changed" only once it is saved.
  Future<void> _save(String pin) async {
    final kx = KxScope.of(context);
    final saved = await widget.flow.changePin(pin);
    if (!mounted) return;
    setState(() {
      _saving = false;
      if (saved) {
        _message = kx.L('✓ تغيّر الرقم السري', '✓ The PIN is changed');
        _bad = false;
        _done = true;
      } else {
        _message = kx.L('تعذّر حفظ الرقم السري؛ الرقم القديم ما زال يعمل', 'The PIN could not be saved: the old PIN still works');
        _bad = true;
        _first = '';
        _entry = '';
        _repeat = false;
      }
    });
  }

  void _key(String k) {
    final kx = KxScope.of(context);
    String? toSave;
    setState(() {
      _message = null;
      if (_done || _saving) return;
      if (k == '⌫') {
        if (_entry.isNotEmpty) _entry = _entry.substring(0, _entry.length - 1);
      } else if (k == '✓') {
        if (_entry.length < 4) {
          _message = kx.L('من ٤ إلى ٨ أرقام', 'Use 4 to 8 digits');
          _bad = true;
        } else if (!_repeat) {
          _first = _entry;
          _entry = '';
          _repeat = true;
        } else if (_entry != _first) {
          _message = kx.L('الرقمان مختلفان، ابدأ من جديد', 'The two PINs differ: start again');
          _bad = true;
          _first = '';
          _entry = '';
          _repeat = false;
        } else {
          toSave = _entry;
          _saving = true;
        }
      } else if (_entry.length < 8) {
        _entry += k;
      }
    });
    if (toSave case final pin?) unawaited(_save(pin));
  }

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    return OpsPage(
      title: kx.L('تغيير الرقم السري', 'Change PIN'),
      subtitle: kx.L('يُحفظ على هذا الجهاز فقط', 'Kept on this device only'),
      actions: [
        OpsButton(
          key: const ValueKey('pin-change-back'),
          label: _done ? kx.L('تم', 'Done') : kx.L('رجوع', 'Back'),
          main: true,
          onTap: () => widget.flow.openStaff(KScreen.staffMenu),
        ),
      ],
      children: [
        Center(
          child: Text(
            _repeat ? kx.L('أعد كتابة الرقم الجديد', 'Type the new PIN again') : kx.L('الرقم السري الجديد', 'New PIN'),
            style: Ops.t(kx, KType.bodyLarge.em, w: FontWeight.w700),
          ),
        ),
        Center(child: PinDots(filled: _entry.length)),
        if (_message != null) OpsStrip(_message!, kind: _bad ? 'bad' : 'good'),
        SizedBox(height: KGap.m.em),
        Center(child: PinPad(onKey: _key)),
      ],
    );
  }
}
