/// Western digits as Arabic-Indic ones ("12" → "١٢").
String arabicDigits(String s) {
  const d = '٠١٢٣٤٥٦٧٨٩';
  return s.replaceAllMapped(RegExp(r'\d'), (m) => d[int.parse(m.group(0)!)]);
}
