class_name JsMath
extends RefCounted
## JavaScript-Zahlensemantik für den 1:1-Port (siehe docs/GODOT_MIGRATION.md §5).
## GDScript-int hat 64 Bit, JS rechnet bitweise mit 32 Bit und sonst mit Doubles.

const TWO32 := 4294967296
const TWO32_F := 4294967296.0


## `x >>> 0`: vorzeichenlose 32 Bit.
static func u32(x: int) -> int:
	return x & 0xFFFFFFFF


## `x | 0`: vorzeichenbehaftete 32 Bit.
static func i32(x: int) -> int:
	x &= 0xFFFFFFFF
	return x - TWO32 if x >= 0x80000000 else x


## `x >>> n` (n in 0..31).
static func ushr(x: int, n: int) -> int:
	return (x & 0xFFFFFFFF) >> n


## `Math.imul(a, b)`: 32-Bit-Produkt, über 16-Bit-Hälften, damit nichts über 64 Bit hinausläuft.
static func imul(a: int, b: int) -> int:
	a &= 0xFFFFFFFF
	b &= 0xFFFFFFFF
	var ah := a >> 16
	var al := a & 0xFFFF
	var bh := b >> 16
	var bl := b & 0xFFFF
	return i32((((ah * bl + al * bh) & 0xFFFF) << 16) + al * bl)


## ToInt32 für einen Double (`x | 0` bei Fließkommazahlen, auch jenseits von 2^53 und negativ).
static func to_int32(f: float) -> int:
	if is_nan(f) or is_inf(f):
		return 0
	var m := fmod(f - fmod(f, 1.0), TWO32_F)
	if m < 0.0:
		m += TWO32_F
	return i32(int(m))


## `Math.round`: Halbe werden aufgerundet (auch bei negativen Zahlen: −2,5 → −2). Ergebnis als int.
static func round(x: float) -> int:
	return int(floor(x + 0.5))


## `Math.round` mit Double-Ergebnis (für Fälle wie `Math.round(v * 10) / 10`).
static func round_f(x: float) -> float:
	return floor(x + 0.5)


## `Math.trunc` / `x | 0` für kleine Werte.
static func trunc_i(x: float) -> int:
	return int(x)


## JS-`%`: Vorzeichen des Dividenden (bei int wie GDScript-`%`, bei float `fmod`).
static func mod(a: float, b: float) -> float:
	return fmod(a, b)


## `Math.sign`.
static func sign_i(x: float) -> int:
	return 1 if x > 0.0 else (-1 if x < 0.0 else 0)


## String einer Zahl wie JS `String(n)`: ganze Zahlen ohne ".0", sonst `str(float)` (≈ 14 signifikante Stellen – für Anzeigewerte wie 0,45 oder 1,6 identisch; keine volle JS-Rundreise).
static func num_str(x: Variant) -> String:
	if x is int:
		return str(x)
	var f: float = x
	if f == floor(f) and absf(f) < 1e15:
		return str(int(f))
	return str(f)
