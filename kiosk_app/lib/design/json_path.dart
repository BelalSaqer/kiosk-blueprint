// Dotted paths ("a.b.c") in a design's configuration, a plain JSON tree.

/// The value at "a.b.c", or null when any step is missing or not an object.
Object? getPath(Object? root, String path) {
  Object? node = root;
  for (final part in path.split('.')) {
    if (node is! Map) return null;
    node = node[part];
  }
  return node;
}

/// Sets "a.b.c", making the objects on the way; null removes it.
void setPath(Map<String, Object?> root, String path, Object? value) {
  final parts = path.split('.');
  var o = root;
  for (var i = 0; i < parts.length - 1; i++) {
    final next = o[parts[i]];
    if (next is Map<String, Object?>) {
      o = next;
    } else {
      final made = <String, Object?>{};
      o[parts[i]] = made;
      o = made;
    }
  }
  if (value == null) {
    o.remove(parts.last);
  } else {
    o[parts.last] = value;
  }
}

/// A deep copy of a JSON value, with every map typed `Map<String, Object?>`.
Object? deepCopy(Object? v) {
  if (v is Map) {
    return <String, Object?>{for (final e in v.entries) '${e.key}': deepCopy(e.value)};
  }
  if (v is List) return [for (final x in v) deepCopy(x)];
  return v;
}

/// A JSON object as `Map<String, Object?>` (an empty map for anything else).
Map<String, Object?> asObject(Object? v) =>
    v is Map ? (deepCopy(v) as Map<String, Object?>) : <String, Object?>{};
