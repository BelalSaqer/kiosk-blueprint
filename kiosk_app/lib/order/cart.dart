import '../design/catalog.dart' show Words;

export 'money.dart';

/// The café choices a line was made with, kept so it can be edited.
class CafeChoices {
  const CafeChoices({required this.drinkId, this.size, this.sugar, this.ice, this.extras = const {}});
  final String drinkId;
  final int? size;
  final int? sugar;
  final int? ice;
  final Set<int> extras;

  String get key => '$drinkId|$size|$sugar|$ice|${(extras.toList()..sort()).join(',')}';
}

/// One line of the order.
class CartLine {
  CartLine({
    required this.key,
    required this.name,
    required this.art,
    required this.unitPrice,
    this.options = const [],
    this.qty = 1,
    this.kcal,
    this.cafe,
  });

  /// Lines with the same key are the same thing and add up.
  final String key;
  final Words name;
  final String art;

  /// In halalas, like every amount (see money.dart).
  final int unitPrice;
  final List<Words> options;
  final int? kcal;
  final CafeChoices? cafe;
  int qty;

  int get total => unitPrice * qty;
}

/// VAT inside a price that includes it: total × 15 ÷ 115, rounded to the nearest
/// halala, in whole numbers (total and VAT in halalas, total ≥ 0). It is never
/// exactly half a halala: 30 × total is a multiple of 10 and 115 is not.
int vatIncluded(int total) => (total * 30 + 115) ~/ 230;

/// The customer's order.
class Cart {
  final List<CartLine> lines = [];

  int get count => lines.fold(0, (n, l) => n + l.qty);
  int get total => lines.fold(0, (s, l) => s + l.total);
  int get vat => vatIncluded(total);
  bool get isEmpty => lines.isEmpty;

  int qtyOf(String key) => lines.where((l) => l.key == key).fold(0, (n, l) => n + l.qty);

  /// How many of a café drink the cart holds, whatever its choices (each choice is a line of its own).
  int drinkCount(String drinkId) => lines.where((l) => l.cafe?.drinkId == drinkId).fold(0, (n, l) => n + l.qty);

  /// Adds a line, or more of the same one.
  void add(CartLine line) {
    for (final l in lines) {
      if (l.key == line.key) {
        l.qty += line.qty;
        return;
      }
    }
    lines.add(line);
  }

  /// Puts [line] where line [index] was (an edited drink); merges with a same line.
  void replace(int index, CartLine line) {
    if (index < 0 || index >= lines.length) return add(line);
    line.qty = lines[index].qty;
    lines.removeAt(index);
    final same = lines.indexWhere((l) => l.key == line.key);
    if (same >= 0) {
      lines[same].qty += line.qty;
    } else {
      lines.insert(index, line);
    }
  }

  void setQty(int index, int qty) {
    if (index < 0 || index >= lines.length) return;
    if (qty <= 0) {
      lines.removeAt(index);
    } else {
      lines[index].qty = qty;
    }
  }

  void remove(int index) => setQty(index, 0);
  void clear() => lines.clear();

  /// A copy, so a paid order keeps its lines after the cart is cleared.
  List<CartLine> snapshot() => [
    for (final l in lines)
      CartLine(key: l.key, name: l.name, art: l.art, unitPrice: l.unitPrice, options: l.options, qty: l.qty, kcal: l.kcal, cafe: l.cafe),
  ];
}
