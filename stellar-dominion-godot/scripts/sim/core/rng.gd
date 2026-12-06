class_name Rng
extends RefCounted
## Deterministischer mulberry32-PRNG. Die Sim darf nur diesen benutzen, nie `randf()`.

var state: int


func _init(seed_value: int) -> void:
	state = Bits.u32(seed_value)
	if state == 0:
		state = 0x9e3779b9


## Float in [0, 1)
func next() -> float:
	state = (state + 0x6d2b79f5) & Bits.MASK
	var t := state
	t = Bits.imul(t ^ (t >> 15), t | 1)
	t = (t ^ ((t + Bits.imul(t ^ (t >> 7), t | 61)) & Bits.MASK)) & Bits.MASK
	return float((t ^ (t >> 14)) & Bits.MASK) / 4294967296.0


## Float in [a, b)
func range_f(a: float, b: float) -> float:
	return a + (b - a) * next()


## Ganzzahl in [a, b] (inklusive)
func int_range(a: int, b: int) -> int:
	return a + floori(next() * float(b - a + 1))


func pick(arr: Array) -> Variant:
	return arr[floori(next() * float(arr.size()))]


func chance(p: float) -> bool:
	return next() < p


## Gewichtete Wahl aus `[[wert, gewicht], …]`; `null` bei Gewichtssumme ≤ 0.
func weighted(entries: Array) -> Variant:
	var total := 0.0
	for e: Array in entries:
		total += float(e[1])
	if total <= 0.0:
		return null
	var r := next() * total
	for e: Array in entries:
		r -= float(e[1])
		if r < 0.0:
			return e[0]
	return (entries[entries.size() - 1] as Array)[0]


## Zwei Ganzzahlen zu einem neuen Seed mischen.
static func mix_seed(a: int, b: int) -> int:
	var h := Bits.imul(Bits.u32(a) ^ 0x85ebca6b, 0xc2b2ae35) ^ Bits.imul(Bits.u32(b), 0x27d4eb2f)
	h ^= h >> 15
	h = Bits.imul(h, 0x2c1b3c6d)
	h ^= h >> 12
	return h & Bits.MASK
