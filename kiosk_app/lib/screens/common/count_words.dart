// How many items or drinks, in words: one form for one, in Arabic also for two,
// and the plural for more; and the calories. Every screen that says a count uses these.

import '../../design/kiosk_look.dart';

/// "1 item", "3 items"; in Arabic with its number forms (صنف واحد، صنفان، ٣ أصناف، ١١ صنفًا).
String itemsText(Kx kx, int n) {
  if (kx.isEnglish) return n == 1 ? '1 item' : '$n items';
  if (n == 1) return 'صنف واحد';
  if (n == 2) return 'صنفان';
  return '${kx.number(n)} ${n <= 10 ? 'أصناف' : 'صنفًا'}';
}

/// "660 kcal"; in Arabic "٦٦٠ سعرة", as on the phone.
String kcalText(Kx kx, int kcal) => '${kx.number(kcal)} ${kx.L('سعرة', 'kcal')}';

/// "1 drink", "2 drinks"; in Arabic with its number forms (مشروب واحد، مشروبان، ٣ مشروبات، ١١ مشروبًا).
String drinksText(Kx kx, int n) {
  if (kx.isEnglish) return n == 1 ? '1 drink' : '$n drinks';
  if (n == 1) return 'مشروب واحد';
  if (n == 2) return 'مشروبان';
  return '${kx.number(n)} ${n <= 10 ? 'مشروبات' : 'مشروبًا'}';
}
