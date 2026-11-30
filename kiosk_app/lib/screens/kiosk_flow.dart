import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

import '../demo/menu_data.dart';
import '../design/catalog.dart';
import '../design/design_source.dart';
import '../design/json_path.dart';
import '../design/kiosk_design.dart';
import '../order/cart.dart';
import '../payment/payment_device.dart';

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

const staffScreens = {
  KScreen.staffPin,
  KScreen.staffMenu,
  KScreen.status,
  KScreen.loadDesign,
  KScreen.builtIns,
  KScreen.changePin,
};

/// The demo payment's steps. Nothing is ever charged.
enum PayStage { page, presenting, processing, failed }

enum OrderType { dineIn, takeAway }

/// A drink being chosen, one step at a time (café).
class CustomiseState {
  CustomiseState(this.drink, {this.editIndex, CafeChoices? from})
      : size = from?.size,
        sugar = from?.sugar ?? cafeDefaultSugar,
        ice = from?.ice ?? cafeDefaultIce,
        extras = {...?from?.extras};

  final Drink drink;
  final int? editIndex;
  int step = 0;
  int? size;
  int sugar;
  int ice;
  final Set<int> extras;

  bool get hot => drink.category == cafeHotCategory;

  /// The steps for this drink: size, sugar, ice, then extras; a hot drink has
  /// no ice and ends on a confirmation step instead of extras.
  List<String> get steps => hot ? const ['size', 'sugar', 'confirm'] : const ['size', 'sugar', 'ice', 'extras'];
  String get current => steps[step];
  bool get last => step == steps.length - 1;

  double get unitPrice =>
      drink.price +
      (size == null ? 0 : cafeSizes[size!].price) +
      (hot ? 0 : extras.fold(0.0, (s, i) => s + cafeExtras[i].price));

  List<Words> get options => [
        if (size != null) cafeSizes[size!].name,
        cafeSugar[sugar].name,
        if (!hot) cafeIce[ice].name,
        if (!hot) for (final i in (extras.toList()..sort())) cafeExtras[i].name,
      ];

  CafeChoices get choices =>
      CafeChoices(drinkId: drink.id, size: size, sugar: sugar, ice: hot ? null : ice, extras: hot ? const {} : extras);
}

/// The order that was just paid, for the confirmation and the receipt.
class PaidOrder {
  PaidOrder({required this.number, required this.lines, required this.total, required this.type, required this.at, this.atCashier = false});
  final String number;
  /// Sent without a card: the customer pays at the cashier.
  final bool atCashier;
  final List<CartLine> lines;
  final double total;
  final OrderType type;
  final DateTime at;
  double get vat => vatIncluded(total);
}

/// What the kiosk is doing: the screen, the language, the order and every
/// countdown. One tick a second drives the timers; a touch resets "idle".
class KioskFlow extends ChangeNotifier {
  KioskFlow({required this.design, required this.catalog, required this.settings, required this.library}) {
    en = defaultEn;
    _timer = Timer.periodic(const Duration(seconds: 1), (_) => _tick());
  }

  final Catalog catalog;
  final KioskSettings settings;
  final DesignLibrary library;
  /// The design shown.
  KioskDesign design;

  /// Seconds since start: carousels and the menu band follow it.
  final ValueNotifier<int> clock = ValueNotifier(0);
  Timer? _timer;
  /// The payment waited for; a newer one (or leaving) makes an old result count for nothing.
  int _payRun = 0;
  PaymentDevice? _device;
  String? _deviceKey;

  KScreen screen = KScreen.welcome;
  bool en = false;
  OrderType orderType = OrderType.dineIn;
  final Cart cart = Cart();
  bool soundOn = true;
  final List<String> log = [];

  // Menu
  int category = 0;
  bool addOnsOpen = false;
  int addOnsLeft = 0;
  final Set<String> addOnsPicked = {};

  // Café
  CustomiseState? customise;

  // Payment
  PayStage pay = PayStage.page;
  int payLeft = paySeconds;
  /// How long the kiosk waits for a card.
  static const paySeconds = 60;
  /// The staff screens go back to the welcome screen after this long without a touch.
  static const staffTimeoutSeconds = 120;
  /// The log keeps this many lines, newest first.
  static const logLines = 40;

  // Idle
  int idleFor = 0;
  bool idleWarning = false;
  int idleLeft = 0;

  // Confirmation
  PaidOrder? paid;
  bool receiptOpen = false;
  int confirmLeft = 0;
  int confirmAge = 0;

  // Staff
  String pinEntry = '';
  bool pinWrong = false;
  bool statusViaGesture = false;

  // ── Reading the design ──
  /// A setting of the design shown, as stored (null when missing).
  Object? _setting(String path) => getPath(design.config, path);

  /// A whole number of seconds from the design, or [fallback] when it is missing or not a number.
  int _seconds(String path, int fallback) {
    final x = _setting(path);
    return x is num ? x.toInt() : fallback;
  }

  /// Whether the design turns a setting on (only `true` counts).
  bool _isOn(String path) => _setting(path) == true;

  List<String> get languages {
    final l = _setting('localization.languages');
    final out = l is List ? [for (final x in l) if (x == 'ar' || x == 'en') x as String] : <String>[];
    return out.isEmpty ? const ['ar', 'en'] : out;
  }

  bool get defaultEn {
    final langs = languages;
    if (langs.length == 1) return langs.first == 'en';
    return _setting('localization.defaultLanguage') == 'en';
  }

  bool get canSwitchLanguage => languages.length > 1;
  bool get isCafe => design.isCafe;
  int get idleSeconds => _seconds('kioskBehavior.idleSeconds', 30).clamp(5, 3600);
  int get idleWarningSeconds => _seconds('kioskBehavior.idleWarningSeconds', 10).clamp(3, 600);

  void _note(String what) {
    final t = DateTime.now();
    String two(int x) => x.toString().padLeft(2, '0');
    log.insert(0, '${two(t.hour)}:${two(t.minute)}:${two(t.second)}  $what');
    if (log.length > logLines) log.removeLast();
  }

  // ── Time ──
  void _tick() {
    clock.value++;
    idleFor++;
    var changed = false;

    if (idleWarning) {
      idleLeft--;
      if (idleLeft <= 0) {
        _note('Order cleared after no touch');
        _toWelcome();
      }
      notifyListeners();
      return;
    }

    final watched = switch (screen) {
      KScreen.menu || KScreen.customise || KScreen.cart => true,
      KScreen.payment => pay == PayStage.page || pay == PayStage.failed,
      _ => false,
    };
    if (watched && idleFor >= idleSeconds) {
      idleWarning = true;
      idleLeft = idleWarningSeconds;
      changed = true;
    }

    if (screen == KScreen.welcome && canSwitchLanguage && en != defaultEn &&
        idleFor >= _seconds('kioskBehavior.languageResetSeconds', 45).clamp(5, 3600)) {
      en = defaultEn;
      changed = true;
    }

    if (addOnsOpen) {
      addOnsLeft--;
      if (addOnsLeft <= 0) addOnsOpen = false;
      changed = true;
    }

    if (screen == KScreen.payment && pay == PayStage.presenting) {
      payLeft--;
      if (payLeft <= 0) {
        pay = PayStage.failed;
        idleFor = 0;
        _note('Demo payment not completed (time ran out)');
      }
      changed = true;
    }

    if (screen == KScreen.confirmation) {
      confirmAge++;
      if (receiptOpen) {
        if (confirmAge >= _seconds('kioskBehavior.confirmationLingerSeconds', 90).clamp(10, 3600)) _toWelcome();
      } else {
        confirmLeft--;
        if (confirmLeft <= 0) _toWelcome();
      }
      changed = true;
    }

    if (staffScreens.contains(screen) && idleFor >= staffTimeoutSeconds) {
      _toWelcome();
      changed = true;
    }

    if (changed) notifyListeners();
  }

  /// Any touch on the screen.
  void touch() => idleFor = 0;

  /// A tap on a control: its sound, when the design has one.
  void tapSound() {
    if (!soundOn || !_isOn('kioskBehavior.tapSound')) return;
    unawaited(SystemSound.play(SystemSoundType.click).catchError((Object _) {}));
  }

  void _go(KScreen s) {
    screen = s;
    idleFor = 0;
    notifyListeners();
  }

  void _toWelcome() {
    cart.clear();
    addOnsOpen = false;
    addOnsPicked.clear();
    customise = null;
    pay = PayStage.page;
    _cancelCard();
    idleWarning = false;
    receiptOpen = false;
    category = 0;
    pinEntry = '';
    pinWrong = false;
    screen = KScreen.welcome;
    idleFor = 0;
    soundOn = true;
  }

  // ── Welcome ──
  void setLanguage(bool english) {
    if (!languages.contains(english ? 'en' : 'ar')) return;
    en = english;
    idleFor = 0;
    notifyListeners();
  }

  void start(OrderType type) {
    orderType = type;
    category = 0;
    _go(KScreen.menu);
  }

  void startOver() {
    _toWelcome();
    notifyListeners();
  }

  // ── Menu ──
  void pickCategory(int i) {
    category = i;
    notifyListeners();
  }

  void toggleSound() {
    soundOn = !soundOn;
    notifyListeners();
  }

  /// Adds a restaurant item; after a meal the add-ons pop-up opens.
  void addProduct(Product p) {
    cart.add(_productLine(p));
    if (!restaurantAddOnIds.contains(p.id)) {
      addOnsOpen = true;
      addOnsPicked.clear();
      addOnsLeft = _seconds('userScreens.menu.addOnsSeconds', 15).clamp(3, 600);
    }
    notifyListeners();
  }

  CartLine _productLine(Product p) => CartLine(
        key: p.id,
        name: p.name,
        art: p.art,
        unitPrice: p.price,
        kcal: p.kcal,
        options: [restaurantCategories[p.category].name],
      );

  void toggleAddOn(String id) {
    addOnsPicked.contains(id) ? addOnsPicked.remove(id) : addOnsPicked.add(id);
    addOnsLeft = _seconds('userScreens.menu.addOnsSeconds', 15).clamp(3, 600);
    notifyListeners();
  }

  void confirmAddOns() {
    for (final id in restaurantAddOnIds) {
      if (addOnsPicked.contains(id)) cart.add(_productLine(productById(id)));
    }
    addOnsOpen = false;
    addOnsPicked.clear();
    notifyListeners();
  }

  void skipAddOns() {
    addOnsOpen = false;
    addOnsPicked.clear();
    notifyListeners();
  }

  // ── Café: one step at a time ──
  void openDrink(Drink d) {
    customise = CustomiseState(d);
    _go(KScreen.customise);
  }

  void editLine(int index) {
    final line = cart.lines[index];
    final c = line.cafe;
    if (c == null) return;
    final d = cafeDrinks.firstWhere((x) => x.id == c.drinkId);
    customise = CustomiseState(d, editIndex: index, from: c);
    _go(KScreen.customise);
  }

  void pickChoice(int i) {
    final c = customise;
    if (c == null) return;
    switch (c.current) {
      case 'size':
        c.size = i;
      case 'sugar':
        c.sugar = i;
      case 'ice':
        c.ice = i;
      case 'extras':
        c.extras.contains(i) ? c.extras.remove(i) : c.extras.add(i);
    }
    notifyListeners();
  }

  bool get canContinue => customise != null && (customise!.current != 'size' || customise!.size != null);

  void customiseNext() {
    final c = customise;
    if (c == null || !canContinue) return;
    if (!c.last) {
      c.step++;
      notifyListeners();
      return;
    }
    final line = CartLine(
      key: c.choices.key,
      name: c.drink.name,
      art: '☕',
      unitPrice: c.unitPrice,
      options: c.options,
      kcal: c.drink.kcal,
      cafe: c.choices,
    );
    final edit = c.editIndex;
    if (edit != null) {
      cart.replace(edit, line);
    } else {
      cart.add(line);
    }
    customise = null;
    _go(edit != null ? KScreen.cart : KScreen.menu);
  }

  void customiseBack() {
    final c = customise;
    if (c == null) return;
    if (c.step > 0) {
      c.step--;
      notifyListeners();
    } else {
      customiseClose();
    }
  }

  void customiseClose() {
    final edit = customise?.editIndex;
    customise = null;
    _go(edit != null ? KScreen.cart : KScreen.menu);
  }

  // ── Cart ──
  void openCart() {
    if (cart.isEmpty) return;
    addOnsOpen = false;
    _go(KScreen.cart);
  }

  void backToMenu() => _go(KScreen.menu);

  void changeQty(int index, int delta) {
    if (index < 0 || index >= cart.lines.length) return;
    cart.setQty(index, cart.lines[index].qty + delta);
    if (cart.isEmpty) screen = KScreen.menu;
    notifyListeners();
  }

  void removeLine(int index) {
    cart.remove(index);
    if (cart.isEmpty) screen = KScreen.menu;
    notifyListeners();
  }

  // ── Demo payment ──
  void checkout() {
    if (cart.isEmpty) return;
    pay = PayStage.page;
    _go(KScreen.payment);
  }

  void payNow() {
    pay = PayStage.presenting;
    payLeft = paySeconds;
    _note('Demo payment started (${money(cart.total)} SAR)');
    _go(KScreen.payment);
  }

  // ── The payment device ──
  /// The design's provider: 'terminal-a' (the default) or 'built-in-reader'.
  String get provider => _setting('hardware.payment.provider') == 'built-in-reader' ? 'built-in-reader' : 'terminal-a';

  /// Card payment is on unless the design turns the payment device off.
  bool get cardEnabled => _setting('hardware.payment.enabled') != false;

  /// The reader (see payment_device.dart); null: no card here, the customer pays at the cashier.
  PaymentDevice? get paymentDevice {
    if (!cardEnabled) return null;
    final key = provider;
    if (_deviceKey != key) {
      _device?.cancel();
      _device = choosePaymentDevice(key, android: runsOnAndroid());
      _deviceKey = key;
    }
    return _device;
  }

  bool get cardOn => paymentDevice != null;

  /// The card option's line, as the chosen payment device asks.
  String get cardHint => provider == 'built-in-reader'
      ? (en ? 'Hold your card to the kiosk' : 'قرّب البطاقة من الجهاز')
      : (en ? 'Hold your card to the payment device' : 'قرّب البطاقة من جهاز الدفع');

  void _cancelCard() {
    _payRun++;
    _device?.cancel();
  }

  /// The customer presents the card: the reader answers.
  void presentCard() {
    final device = paymentDevice;
    if (pay != PayStage.presenting || device == null) return;
    pay = PayStage.processing;
    notifyListeners();
    final run = ++_payRun;
    unawaited(device.pay(cart.total).then((result) {
      if (run != _payRun || screen != KScreen.payment || pay != PayStage.processing) return;
      if (result == PaymentResult.approved) {
        _confirm(atCashier: false);
      } else {
        pay = PayStage.failed;
        idleFor = 0;
        _note('Payment ${result.name} (${device.provider})');
        notifyListeners();
      }
    }));
  }

  /// No card: the order goes through, and the customer pays at the cashier.
  void payAtCashier() {
    if (cart.isEmpty || pay != PayStage.page) return;
    _confirm(atCashier: true);
  }

  void _confirm({required bool atCashier}) {
    final number = settings.nextOrderNumber();
    paid = PaidOrder(number: number, lines: cart.snapshot(), total: cart.total, type: orderType, at: DateTime.now(), atCashier: atCashier);
    _note(atCashier ? 'Order $number sent: pay at the cashier (${money(cart.total)} SAR)' : 'Order $number paid (demo, ${money(cart.total)} SAR)');
    cart.clear();
    pay = PayStage.page;
    confirmLeft = _seconds('kioskBehavior.confirmationReturnSeconds', 10).clamp(3, 600);
    confirmAge = 0;
    receiptOpen = printerOn && printMode == 'always';
    _go(KScreen.confirmation);
  }

  void retryPayment() => payNow();

  void backToOrder() {
    _cancelCard();
    pay = PayStage.page;
    _go(KScreen.cart);
  }

  void leavePayment() {
    _cancelCard();
    pay = PayStage.page;
    _go(KScreen.cart);
  }

  // ── Confirmation ──
  bool get printerOn => _isOn('hardware.printer.enabled');
  String get printMode => _setting('hardware.printer.autoPrint') == 'onRequest' ? 'onRequest' : 'always';

  void showReceipt() {
    receiptOpen = true;
    notifyListeners();
  }

  void closeReceipt() {
    receiptOpen = false;
    notifyListeners();
  }

  void finish() {
    _toWelcome();
    notifyListeners();
  }

  // ── "Still there?" ──
  void stillHere() {
    idleWarning = false;
    idleFor = 0;
    notifyListeners();
  }

  // ── Staff ──
  void openStaffPin() {
    pinEntry = '';
    pinWrong = false;
    _go(KScreen.staffPin);
  }

  void openStatusByGesture() {
    statusViaGesture = true;
    _note('Kiosk status opened from the logo');
    _go(KScreen.status);
  }

  void pinKey(String k) {
    pinWrong = false;
    if (k == '⌫') {
      if (pinEntry.isNotEmpty) pinEntry = pinEntry.substring(0, pinEntry.length - 1);
    } else if (k == '✓') {
      if (pinEntry == settings.pin) {
        pinEntry = '';
        statusViaGesture = false;
        _note('Staff signed in');
        _go(KScreen.staffMenu);
        return;
      }
      pinWrong = true;
      pinEntry = '';
    } else if (pinEntry.length < 8) {
      pinEntry += k;
    }
    notifyListeners();
  }

  void openStaff(KScreen s) {
    statusViaGesture = false;
    _go(s);
  }

  void closeStaff() {
    _toWelcome();
    notifyListeners();
  }

  Future<void> changePin(String pin) async {
    settings.pin = pin;
    await settings.save();
    _note('Staff PIN changed');
  }

  /// Shows another design: back to the welcome screen in its default language.
  void applyDesign(KioskDesign d) {
    design = d;
    _note('Design "${d.name}" shown (${d.origin.name})');
    _toWelcome();
    en = defaultEn;
    notifyListeners();
  }

  @override
  void dispose() {
    _timer?.cancel();
    _cancelCard();
    clock.dispose();
    super.dispose();
  }
}
