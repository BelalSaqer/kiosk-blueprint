// KioskFlow: the kiosk's one state machine (screens, cart, payment, timers, staff). Kept in one file on
// purpose: every transition reads and writes the same state, and the screens only call it.

import 'dart:async';
import 'dart:collection';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' show WidgetsBinding;

import '../demo/menu_data.dart';
import '../design/catalog.dart';
import '../design/design_source.dart';
import '../design/json_path.dart';
import '../design/kiosk_design.dart';
import '../order/cart.dart';
import '../payment/payment_device.dart';
import '../platform/host.dart';
import 'customise_flow.dart';
import 'idle_timers.dart';
import 'payment_flow.dart';
import 'start_language.dart';

export 'customise_flow.dart' show CustomiseState;
export 'payment_flow.dart' show OrderType, PaidOrder, PayStage;

/// The kiosk's screens.
enum KScreen {
  welcome,
  menu,
  customise,
  cart,
  payment,
  confirmation,
  // Staff
  staffPin,
  staffMenu,
  status,
  loadDesign,
  builtIns,
  changePin,
}

const staffScreens = {KScreen.staffPin, KScreen.staffMenu, KScreen.status, KScreen.loadDesign, KScreen.builtIns, KScreen.changePin};

/// What the kiosk is doing: the screen, the language, the order and every
/// countdown. One tick a second drives the timers; a touch resets "idle".
///
/// The screens see this one object and read its state through getters; the
/// state changes only through its methods, which tell the screens (notifyListeners).
/// Its parts: the "no touch" watch
/// ([IdleTimers]), the card payment ([PaymentFlow]) and choosing a café drink
/// ([CustomiseFlow]); the flow ties them to the screens, the order and the log.
class KioskFlow extends ChangeNotifier {
  KioskFlow({required this._design, required this.catalog, required this.settings, required this.library}) {
    _payment = PaymentFlow(_setting);
    library.note = _note;
    _isEnglish = defaultEn;
    _timer = Timer.periodic(const Duration(seconds: 1), (_) => _tick());
  }

  final Catalog catalog;
  final KioskSettings settings;
  final DesignLibrary library;

  /// The design shown.
  KioskDesign get design => _design;
  KioskDesign _design;

  /// Seconds since start: carousels and the menu band follow it.
  final ValueNotifier<int> clock = ValueNotifier(0);
  Timer? _timer;

  final IdleTimers _idle = IdleTimers();
  late final PaymentFlow _payment;
  final CustomiseFlow _customise = CustomiseFlow();

  KScreen get screen => _screen;
  KScreen _screen = KScreen.welcome;

  /// The guest orders from their own phone at the table (the phone layout; the
  /// shell sets it from the frame). Then nothing runs out on its own: no "Still
  /// there?", no language reset, no return from the confirmation, and the
  /// receipt opens only when asked. The staff screens' timeout stays.
  bool tableOrdering = false;

  /// "Cancel this order?" is asked (the phone's cancel sheet).
  bool get cancelAsked => _cancelAsked;
  bool _cancelAsked = false;

  /// The language shown: English, else Arabic.
  bool get isEnglish => _isEnglish;
  bool _isEnglish = false;

  OrderType get orderType => _orderType;
  OrderType _orderType = OrderType.dineIn;

  final Cart cart = Cart();

  bool get soundOn => _soundOn;
  bool _soundOn = true;

  /// What happened, newest first (read only; see _note).
  List<String> get log => UnmodifiableListView(_log);
  final List<String> _log = [];

  // Menu
  int get category => _category;
  int _category = 0;
  bool get addOnsOpen => _addOnsOpen;
  bool _addOnsOpen = false;
  int get addOnsLeft => _addOnsLeft;
  int _addOnsLeft = 0;

  /// The add-ons ticked in the pop-up (read only; see toggleAddOn).
  Set<String> get addOnsPicked => UnmodifiableSetView(_addOnsPicked);
  final Set<String> _addOnsPicked = {};

  /// The product the add-ons pop-up is offering them with (the phone names it).
  Product? get addOnsFor => _addOnsFor;
  Product? _addOnsFor;

  // Café
  CustomiseState? get customise => _customise.state;

  // Payment
  PayStage get pay => _payment.stage;
  int get payLeft => _payment.left;

  /// How long the kiosk waits for a card.
  static const paySeconds = PaymentFlow.paySeconds;

  /// The staff screens go back to the welcome screen after this long without a touch.
  static const staffTimeoutSeconds = 120;

  /// The log keeps this many lines, newest first.
  static const logLines = 40;

  // Idle
  int get idleFor => _idle.idleFor;
  bool get idleWarning => _idle.warning;
  int get idleLeft => _idle.left;

  // Confirmation
  PaidOrder? get paid => _paid;
  PaidOrder? _paid;
  bool get receiptOpen => _receiptOpen;
  bool _receiptOpen = false;
  int get confirmLeft => _confirmLeft;
  int _confirmLeft = 0;
  int get confirmAge => _confirmAge;
  int _confirmAge = 0;

  // Staff
  String get pinEntry => _pinEntry;
  String _pinEntry = '';
  bool get pinWrong => _pinWrong;
  bool _pinWrong = false;

  /// After [pinTries] wrong PINs in a row the pad takes no keys for [pinLockSeconds], twice as long
  /// for each wrong PIN after that (at most 32 times), until the right one: a 4-digit PIN can't be
  /// guessed at the kiosk. Counted on the flow's clock, and kept when the PIN screen is left.
  static const pinTries = 5;
  static const pinLockSeconds = 30;
  int get pinLockLeft => _pinLockLeft;
  int _pinLockLeft = 0;
  int _pinFails = 0;
  bool get statusViaGesture => _statusViaGesture;
  bool _statusViaGesture = false;

  // ── Reading the design ──
  /// A setting of the design shown, as stored (null when missing).
  Object? _setting(String path) => getPath(_design.config, path);

  /// A number of seconds from the design, within the catalog's limits (see catalogSeconds).
  int _seconds(String path) => catalogSeconds(catalog, _design.config, path);

  /// Whether the design turns a setting on (only `true` counts).
  bool _isOn(String path) => _setting(path) == true;

  List<String> get languages {
    final l = _setting('localization.languages');
    final out = l is List
        ? [
            for (final x in l)
              if (x == 'ar' || x == 'en') x as String,
          ]
        : <String>[];
    return out.isEmpty ? const ['ar', 'en'] : out;
  }

  /// Whether a new customer starts in English (see [startsInEnglish]). Read each time: the
  /// device's language may change while the kiosk runs.
  bool get defaultEn => startsInEnglish(
    languages: languages,
    asked: host.askedLanguage,
    setting: _setting('localization.defaultLanguage'),
    device: WidgetsBinding.instance.platformDispatcher.locale,
  );

  bool get canSwitchLanguage => languages.length > 1;

  /// Whether a screen shows the language switch: the design shows one and there are two languages.
  /// Every screen with a switch asks this (the welcome screens, the café's menu, the phone's menus).
  bool get showsLanguageSwitch => canSwitchLanguage && _isOn('userScreens.welcome.showLanguageSwitch');
  bool get isCafe => _design.isCafe;
  int get idleSeconds => _seconds('kioskBehavior.idleSeconds');
  int get idleWarningSeconds => _seconds('kioskBehavior.idleWarningSeconds');

  void _note(String what) {
    final t = DateTime.now();
    String two(int x) => x.toString().padLeft(2, '0');
    _log.insert(0, '${two(t.hour)}:${two(t.minute)}:${two(t.second)}  $what');
    if (_log.length > logLines) _log.removeLast();
  }

  // ── Time ──
  void _tick() {
    clock.value++;
    _idle.count();
    var changed = false;
    if (_pinLockLeft > 0) {
      _pinLockLeft--;
      changed = true;
    }

    // While "Still there?" shows, the other countdowns wait.
    if (_idle.warning) {
      if (_idle.warningTick()) {
        _note('Order cleared after no touch');
        _toWelcome();
      }
      notifyListeners();
      return;
    }

    final watched = switch (_screen) {
      KScreen.menu || KScreen.customise || KScreen.cart => true,
      KScreen.payment => pay == PayStage.page || pay == PayStage.failed,
      _ => false,
    };
    if (watched && !tableOrdering && _idle.idleFor >= idleSeconds) {
      _idle.warn(idleWarningSeconds);
      changed = true;
    }

    if (_screen == KScreen.welcome &&
        !tableOrdering &&
        canSwitchLanguage &&
        _isEnglish != defaultEn &&
        _idle.idleFor >= _seconds('kioskBehavior.languageResetSeconds')) {
      _isEnglish = defaultEn;
      changed = true;
    }

    // On a phone the suggestion waits for the guest (see [tableOrdering]).
    if (_addOnsOpen && !tableOrdering) {
      _addOnsLeft--;
      if (_addOnsLeft <= 0) _addOnsOpen = false;
      changed = true;
    }

    if (_screen == KScreen.payment && pay == PayStage.presenting) {
      if (_payment.tick()) {
        _idle.touch();
        _note('Demo payment not completed (time ran out)');
      }
      changed = true;
    }

    if (_screen == KScreen.confirmation && !tableOrdering) {
      _confirmAge++;
      if (_receiptOpen) {
        if (_confirmAge >= _seconds('kioskBehavior.confirmationLingerSeconds')) _toWelcome();
      } else {
        _confirmLeft--;
        if (_confirmLeft <= 0) _toWelcome();
      }
      changed = true;
    }

    if (staffScreens.contains(_screen) && _idle.idleFor >= staffTimeoutSeconds) {
      _toWelcome();
      changed = true;
    }

    if (changed) notifyListeners();
  }

  /// Any touch on the screen.
  void touch() => _idle.touch();

  /// A tap on a control: its sound, when the design has one.
  void tapSound() {
    if (!_soundOn || !_isOn('kioskBehavior.tapSound')) return;
    unawaited(SystemSound.play(SystemSoundType.click).catchError((Object _) {}));
  }

  void _go(KScreen s) {
    _screen = s;
    _idle.touch();
    notifyListeners();
  }

  /// Back to the welcome screen for a new customer, in the starting language. A phone at the
  /// table keeps the guest's ([tableOrdering]), and so does the guest's own "Start over" or
  /// "Cancel order" ([keepLanguage]): the same guest is still there. Left alone, the welcome
  /// screen returns to the starting language after `languageResetSeconds`.
  void _toWelcome({bool keepLanguage = false}) {
    if (!tableOrdering && !keepLanguage) _isEnglish = defaultEn;
    cart.clear();
    _addOnsOpen = false;
    _addOnsPicked.clear();
    _customise.close();
    _payment.stage = PayStage.page;
    _payment.cancel();
    _receiptOpen = false;
    _cancelAsked = false;
    _category = 0;
    _pinEntry = '';
    _pinWrong = false;
    _screen = KScreen.welcome;
    _idle.clear();
    _soundOn = true;
  }

  // ── Welcome ──
  void setLanguage(bool english) {
    if (!languages.contains(english ? 'en' : 'ar')) return;
    _isEnglish = english;
    _idle.touch();
    notifyListeners();
  }

  void start(OrderType type) {
    _orderType = type;
    _category = 0;
    _go(KScreen.menu);
  }

  /// The guest's "Start over": the order goes, their language stays.
  void startOver() {
    _toWelcome(keepLanguage: true);
    notifyListeners();
  }

  /// The phone's "Cancel order": with items in the cart it asks first
  /// ([cancelAsked]); with an empty cart it goes straight back to the welcome.
  void askCancel() {
    if (cart.isEmpty) return cancelOrder();
    _cancelAsked = true;
    _idle.touch();
    notifyListeners();
  }

  /// "Keep ordering": the cancel sheet closes, the order stays.
  void keepOrdering() {
    _cancelAsked = false;
    notifyListeners();
  }

  /// The order is cancelled: the cart is emptied and the welcome screen shows.
  void cancelOrder() {
    _note('Order cancelled by the guest');
    _toWelcome(keepLanguage: true);
    notifyListeners();
  }

  /// The phone's back button (system or browser). It closes what is open, or
  /// steps back; from the menu it is "Cancel order" (asking when the cart has
  /// items). It never leaves the app and never empties the cart without
  /// asking. False when there is nowhere to go back to (welcome, confirmation).
  bool backPressed() {
    if (_cancelAsked) {
      keepOrdering();
      return true;
    }
    if (staffScreens.contains(_screen)) {
      switch (_screen) {
        case KScreen.staffPin || KScreen.staffMenu:
          closeStaff();
        case KScreen.status:
          _statusViaGesture ? closeStaff() : openStaff(KScreen.staffMenu);
        default:
          openStaff(KScreen.staffMenu);
      }
      return true;
    }
    switch (_screen) {
      case KScreen.menu:
        _addOnsOpen ? skipAddOns() : askCancel();
      case KScreen.cart:
        backToMenu();
      case KScreen.customise:
        customiseBack();
      case KScreen.payment:
        pay == PayStage.page ? leavePayment() : cancelCardWait();
      case KScreen.confirmation:
        if (!_receiptOpen) return false;
        closeReceipt();
      default:
        return false;
    }
    return true;
  }

  // ── Menu ──
  void pickCategory(int i) {
    _category = i;
    notifyListeners();
  }

  /// The phone's menu shows every category at once and keeps the active one
  /// itself; it records the last one tapped here without redrawing anything.
  void noteCategory(int i) => _category = i;

  void toggleSound() {
    _soundOn = !_soundOn;
    notifyListeners();
  }

  /// Adds a restaurant item; after a meal the add-ons pop-up opens.
  void addProduct(Product p) {
    cart.add(_productLine(p));
    if (!restaurantAddOnIds.contains(p.id)) {
      _addOnsOpen = true;
      _addOnsFor = p;
      _addOnsPicked.clear();
      _addOnsLeft = _seconds('userScreens.menu.addOnsSeconds');
    }
    notifyListeners();
  }

  CartLine _productLine(Product p) =>
      CartLine(key: p.id, name: p.name, art: p.art, unitPrice: p.price, kcal: p.kcal, options: [restaurantCategories[p.category].name]);

  void toggleAddOn(String id) {
    _addOnsPicked.contains(id) ? _addOnsPicked.remove(id) : _addOnsPicked.add(id);
    _addOnsLeft = _seconds('userScreens.menu.addOnsSeconds');
    notifyListeners();
  }

  void confirmAddOns() {
    for (final id in restaurantAddOnIds) {
      if (_addOnsPicked.contains(id)) cart.add(_productLine(productById(id)));
    }
    _addOnsOpen = false;
    _addOnsPicked.clear();
    notifyListeners();
  }

  void skipAddOns() {
    _addOnsOpen = false;
    _addOnsPicked.clear();
    notifyListeners();
  }

  // ── Café: one step at a time ──
  void openDrink(Drink d) {
    _customise.open(d);
    _go(KScreen.customise);
  }

  void editLine(int index) {
    if (_customise.edit(cart, index)) _go(KScreen.customise);
  }

  void pickChoice(int i) {
    if (_customise.pick(i)) notifyListeners();
  }

  bool get canContinue => _customise.canContinue;

  void customiseNext() {
    switch (_customise.next(cart)) {
      case CustomiseNext.stayed:
        return;
      case CustomiseNext.stepped:
        notifyListeners();
      case CustomiseNext.added:
        _go(KScreen.menu);
      case CustomiseNext.replaced:
        _go(KScreen.cart);
    }
  }

  void customiseBack() {
    if (_customise.state == null) return;
    if (_customise.back()) {
      notifyListeners();
    } else {
      customiseClose();
    }
  }

  void customiseClose() => _go(_customise.close() ? KScreen.cart : KScreen.menu);

  // ── Cart ──
  void openCart() {
    if (cart.isEmpty) return;
    _addOnsOpen = false;
    _go(KScreen.cart);
  }

  void backToMenu() => _go(KScreen.menu);

  void changeQty(int index, int delta) {
    if (index < 0 || index >= cart.lines.length) return;
    cart.setQty(index, cart.lines[index].qty + delta);
    if (cart.isEmpty) _screen = KScreen.menu;
    notifyListeners();
  }

  void removeLine(int index) {
    cart.remove(index);
    if (cart.isEmpty) _screen = KScreen.menu;
    notifyListeners();
  }

  // ── Demo payment ──
  void checkout() {
    if (cart.isEmpty) return;
    _payment.stage = PayStage.page;
    _go(KScreen.payment);
  }

  void payNow() {
    _payment.ask();
    _note('Demo payment started (${logAmount(cart.total)})');
    _go(KScreen.payment);
  }

  // ── The payment device ──
  /// The design's provider: 'terminal-a' (the default) or 'built-in-reader'.
  String get provider => _payment.provider;

  /// Card payment is on unless the design turns the payment device off.
  bool get cardEnabled => _payment.cardEnabled;

  /// The reader (see payment_device.dart); null: no card here, the customer pays at the cashier.
  PaymentDevice? get paymentDevice => _payment.device;

  bool get cardOn => paymentDevice != null;

  /// The card option's line, as the chosen payment device asks.
  String get cardHint => _payment.cardHint(_isEnglish);

  /// The customer presents the card: the reader answers.
  void presentCard() {
    final device = paymentDevice;
    final reading = _payment.read(cart.total, device);
    if (reading == null) return;
    notifyListeners();
    unawaited(
      reading.then((result) {
        if (result == null || _screen != KScreen.payment) return;
        if (result == PaymentResult.approved) {
          _confirm(atCashier: false);
        } else {
          _payment.stage = PayStage.failed;
          _idle.touch();
          _note('Payment ${result.name} (${device!.provider})');
          notifyListeners();
        }
      }),
    );
  }

  /// No card: the order goes through, and the customer pays at the cashier.
  void payAtCashier() {
    if (cart.isEmpty || pay != PayStage.page) return;
    _confirm(atCashier: true);
  }

  void _confirm({required bool atCashier}) {
    final number = settings.nextOrderNumber();
    _paid = PaidOrder(
      number: number,
      lines: cart.snapshot(),
      total: cart.total,
      type: _orderType,
      at: DateTime.now(),
      atCashier: atCashier,
    );
    _note(
      atCashier
          ? 'Order $number sent: pay at the cashier (${logAmount(cart.total)})'
          : 'Order $number paid (demo, ${logAmount(cart.total)})',
    );
    cart.clear();
    _payment.stage = PayStage.page;
    _confirmLeft = _seconds('kioskBehavior.confirmationReturnSeconds');
    _confirmAge = 0;
    _receiptOpen = !tableOrdering && printerOn && printMode == 'always';
    _go(KScreen.confirmation);
  }

  void retryPayment() => payNow();

  void backToOrder() {
    _payment.cancel();
    _payment.stage = PayStage.page;
    _go(KScreen.cart);
  }

  void leavePayment() {
    _payment.cancel();
    _payment.stage = PayStage.page;
    _go(KScreen.cart);
  }

  /// The card pop-up (or "declined") closes: back to the payment page, nothing charged.
  void cancelCardWait() {
    _payment.cancel();
    _payment.stage = PayStage.page;
    _go(KScreen.payment);
  }

  // ── Confirmation ──
  bool get printerOn => _isOn('hardware.printer.enabled');
  String get printMode => _setting('hardware.printer.autoPrint') == 'onRequest' ? 'onRequest' : 'always';

  void showReceipt() {
    _receiptOpen = true;
    notifyListeners();
  }

  void closeReceipt() {
    _receiptOpen = false;
    notifyListeners();
  }

  void finish() {
    _toWelcome();
    notifyListeners();
  }

  // ── "Still there?" ──
  void stillHere() {
    _idle.clear();
    notifyListeners();
  }

  // ── Staff ──
  void openStaffPin() {
    _pinEntry = '';
    _pinWrong = false;
    _go(KScreen.staffPin);
  }

  void openStatusByGesture() {
    _statusViaGesture = true;
    _note('Kiosk status opened from the logo');
    _go(KScreen.status);
  }

  void pinKey(String k) {
    if (_pinLockLeft > 0) return;
    _pinWrong = false;
    if (k == '⌫') {
      if (_pinEntry.isNotEmpty) _pinEntry = _pinEntry.substring(0, _pinEntry.length - 1);
    } else if (k == '✓') {
      if (_pinEntry == settings.pin) {
        _pinEntry = '';
        _pinFails = 0;
        _statusViaGesture = false;
        _note('Staff signed in');
        _go(KScreen.staffMenu);
        return;
      }
      _pinWrong = true;
      _pinEntry = '';
      _pinFails++;
      if (_pinFails >= pinTries) {
        _pinLockLeft = pinLockSeconds << (_pinFails - pinTries).clamp(0, 5);
        _note('Staff PIN locked for $_pinLockLeft s after $_pinFails wrong PINs');
      }
    } else if (_pinEntry.length < 8) {
      _pinEntry += k;
    }
    notifyListeners();
  }

  void openStaff(KScreen s) {
    _statusViaGesture = false;
    _go(s);
  }

  void closeStaff() {
    _toWelcome();
    notifyListeners();
  }

  /// Keeps a new staff PIN: true once it is saved. When the settings file cannot be written, the
  /// old PIN stays (in use now and after a restart alike), and the log says so.
  Future<bool> changePin(String pin) async {
    final old = settings.pin;
    settings.pin = pin;
    try {
      await settings.save();
    } catch (e) {
      settings.pin = old;
      _note('Staff PIN not changed: the settings could not be saved ($e)');
      return false;
    }
    _note('Staff PIN changed');
    return true;
  }

  /// Shows another design: back to the welcome screen in its default language. On a phone
  /// ([tableOrdering]) the guest keeps the language they chose, when the new design offers both.
  void applyDesign(KioskDesign d) {
    _design = d;
    _note('Design "${d.name}" shown (${d.origin.name})');
    _toWelcome();
    if (!canSwitchLanguage) _isEnglish = defaultEn;
    notifyListeners();
  }

  @override
  void dispose() {
    _timer?.cancel();
    _payment.cancel();
    clock.dispose();
    super.dispose();
  }
}
