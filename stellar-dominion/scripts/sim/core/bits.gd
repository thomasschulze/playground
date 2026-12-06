class_name Bits
extends RefCounted
## JS-Ganzzahlsemantik für die Sim (GDScript-`int` hat 64 Bit). Werte werden als *unsigned 32 Bit* geführt
## (`u32`), `i32` bildet das vorzeichenbehaftete JS-Verhalten von `x | 0` nach.

const MASK := 0xFFFFFFFF


## `x >>> 0`
static func u32(x: int) -> int:
	return x & MASK


## `x | 0` (signed 32 Bit)
static func i32(x: int) -> int:
	x &= MASK
	return x - 0x100000000 if x >= 0x80000000 else x


## `Math.imul(a, b)` als unsigned 32 Bit (untere 32 Bit des 64-Bit-Produkts; Überlauf wrapt).
static func imul(a: int, b: int) -> int:
	return (a * b) & MASK


## `Math.round`: rundet .5 nach +∞ (anders als `round()` in Godot).
static func js_round(v: float) -> float:
	return floorf(v + 0.5)


static func js_round_i(v: float) -> int:
	return int(floorf(v + 0.5))
