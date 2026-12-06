class_name StableSort
extends RefCounted
## Stabile Sortierung nach einem Schlüssel (Port von JS `Array.prototype.sort`, das seit ES2019 stabil ist).
## `Array.sort_custom` ist in GDScript nicht stabil; hier wird jedes Element mit seinem Einfügeindex „dekoriert“,
## sodass bei Gleichstand immer die frühere Position gewinnt. Das ist für die Golden Traces zwingend (Reihenfolge!).


## Neue Liste der `items`, nach `key_fn(item)` auf- (oder `descending`: ab-)steigend; gleiche Schlüssel behalten ihre
## Reihenfolge. `key_fn`: `(item) -> float|int` (Schlüssel müssen mit `<` und `>` vergleichbar sein). Die Eingabe bleibt unverändert.
static func by_key(items: Array, key_fn: Callable, descending: bool = false) -> Array:
	var decorated: Array = []
	for i in items.size():
		decorated.append([key_fn.call(items[i]), i, items[i]])
	if descending:
		decorated.sort_custom(func(a: Array, b: Array) -> bool: return a[0] > b[0] or (a[0] == b[0] and a[1] < b[1]))
	else:
		decorated.sort_custom(func(a: Array, b: Array) -> bool: return a[0] < b[0] or (a[0] == b[0] and a[1] < b[1]))
	var out: Array = []
	out.resize(decorated.size())
	for k in decorated.size():
		out[k] = decorated[k][2]
	return out
