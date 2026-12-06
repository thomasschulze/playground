class_name PieMask
extends RefCounted
## Geometrie der „Uhrzeiger“-Fortschrittsanzeige auf Bau-Icons (Port der Berechnung von ui/game/PieMask.js).
## Liefert das Vieleck des NOCH NICHT fertigen Teils (im Uhrzeigersinn ab 12 Uhr) für `draw_polygon`; Zeichnen ist Sache der
## Ansicht. Der Fortschritt wird wie im JS in 48 Stufen gerastert. Koordinaten relativ zur linken oberen Ecke der Maske.

const STEPS := 48
## Abdunklungsfarbe (rgba(4,6,10,0.68))
const COLOR := Color(4.0 / 255.0, 6.0 / 255.0, 10.0 / 255.0, 0.68)

var w: float
var h: float
var _cache: Dictionary = {}


func _init(width: float, height: float) -> void:
	w = width
	h = height


## Gerasterte Stufe 0..STEPS zu einem Fortschritt 0..1.
static func step_of(progress: float) -> int:
	return clampi(floori(progress * STEPS), 0, STEPS)


## Vieleck des abzudunkelnden Bereichs; leer, wenn fertig (Stufe `STEPS`).
func polygon(progress: float) -> PackedVector2Array:
	var step := step_of(progress)
	if not _cache.has(step):
		_cache[step] = _build(float(step) / STEPS)
	return _cache[step]


func _build(done: float) -> PackedVector2Array:
	var pts := PackedVector2Array()
	if done >= 1.0:
		return pts
	if done <= 0.0:
		pts.append(Vector2(0.0, 0.0))
		pts.append(Vector2(w, 0.0))
		pts.append(Vector2(w, h))
		pts.append(Vector2(0.0, h))
		return pts
	var cx := w / 2.0
	var cy := h / 2.0
	pts.append(Vector2(cx, cy))
	var start := done * TAU
	pts.append(_ray_hit(start))
	# Ecken (Winkel im Uhrzeigersinn ab 12 Uhr) zwischen Start und Vollkreis
	var a := atan2(cx, cy)
	for corner_angle: float in [a, PI - a, PI + a, TAU - a]:
		if corner_angle > start:
			pts.append(_ray_hit(corner_angle))
	pts.append(Vector2(cx, 0.0))
	return pts


## Schnittpunkt des Strahls vom Mittelpunkt (Winkel im Uhrzeigersinn ab 12 Uhr) mit dem Rand.
func _ray_hit(angle: float) -> Vector2:
	var cx := w / 2.0
	var cy := h / 2.0
	var dx := sin(angle)
	var dy := -cos(angle)
	var t := INF
	if absf(dx) > 1e-9:
		t = minf(t, cx / absf(dx))
	if absf(dy) > 1e-9:
		t = minf(t, cy / absf(dy))
	return Vector2(cx + dx * t, cy + dy * t)
