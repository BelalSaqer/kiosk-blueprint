import '../demo/menu_data.dart';
import '../design/catalog.dart';
import '../order/cart.dart';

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

/// What "next" did: nothing (it cannot go on yet), one step on, or the drink
/// went into the cart (as a new line, or in place of the line being edited).
enum CustomiseNext { stayed, stepped, added, replaced }

/// Choosing a café drink: the steps, the choices, and the cart line it makes.
class CustomiseFlow {
  /// The drink being chosen, if any.
  CustomiseState? state;

  void open(Drink d) => state = CustomiseState(d);

  /// Starts editing the cart's line [index]; false when it is not a café drink.
  bool edit(Cart cart, int index) {
    final c = cart.lines[index].cafe;
    if (c == null) return false;
    final d = cafeDrinks.firstWhere((x) => x.id == c.drinkId);
    state = CustomiseState(d, editIndex: index, from: c);
    return true;
  }

  /// Picks choice [i] on the current step; false when no drink is being chosen.
  bool pick(int i) {
    final c = state;
    if (c == null) return false;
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
    return true;
  }

  /// No going on without a size.
  bool get canContinue => state != null && (state!.current != 'size' || state!.size != null);

  /// One step on; from the last one, the drink goes into [cart] and the choosing ends.
  CustomiseNext next(Cart cart) {
    final c = state;
    if (c == null || !canContinue) return CustomiseNext.stayed;
    if (!c.last) {
      c.step++;
      return CustomiseNext.stepped;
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
    state = null;
    return edit != null ? CustomiseNext.replaced : CustomiseNext.added;
  }

  /// One step back; false on the first step (the caller closes instead).
  bool back() {
    final c = state;
    if (c == null || c.step == 0) return false;
    c.step--;
    return true;
  }

  /// Ends the choosing; true when a cart line was being edited.
  bool close() {
    final editing = state?.editIndex != null;
    state = null;
    return editing;
  }
}
