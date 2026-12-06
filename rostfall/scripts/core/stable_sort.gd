class_name StableSort
extends RefCounted
## Stabile Sortierung (Merge-Sort) wie `Array.prototype.sort` in JS. `Array.sort_custom` ist in Godot nicht stabil.
## cmp(a, b) liefert < 0, 0 oder > 0 wie ein JS-Vergleich; Gleichstände behalten ihre Reihenfolge.


## Sortiert `arr` in place und gibt es zurück.
static func sort(arr: Array, cmp: Callable) -> Array:
	var n := arr.size()
	if n < 2:
		return arr
	var src := arr.duplicate()
	var dst := arr.duplicate()
	var width := 1
	while width < n:
		var i := 0
		while i < n:
			var mid := mini(i + width, n)
			var hi := mini(i + 2 * width, n)
			var l := i
			var r := mid
			var k := i
			while l < mid and r < hi:
				if float(cmp.call(src[l], src[r])) <= 0.0:
					dst[k] = src[l]
					l += 1
				else:
					dst[k] = src[r]
					r += 1
				k += 1
			while l < mid:
				dst[k] = src[l]
				l += 1
				k += 1
			while r < hi:
				dst[k] = src[r]
				r += 1
				k += 1
			i += 2 * width
		var tmp := src
		src = dst
		dst = tmp
		width *= 2
	for i in n:
		arr[i] = src[i]
	return arr
