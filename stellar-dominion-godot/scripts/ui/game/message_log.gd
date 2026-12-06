class_name MessageLog
extends RefCounted
## Ausblendendes Nachrichtenprotokoll unten links im Spielfeld: Missionshinweise, Warnungen, Zielmeldungen und Untertitel
## der Ansage (Port der Logik von ui/game/MessageLog.js; das Zeichnen übernimmt die Ansicht).

const MAX_MESSAGES := 5
## Umbruchbreite in Pixeln, die der Umbruch-Callback bekommt.
const WRAP_W := 300

const KIND_INFO := &"info"
const KIND_VOICE := &"voice"

## Art → Farbe und Lebensdauer in Sekunden.
const KIND_STYLE := {
	&"hint": { "color": Color("#5fd6ea"), "life": 16.0 },
	&"objective": { "color": Color("#f2b544"), "life": 12.0 },
	&"warning": { "color": Color("#ec4a38"), "life": 10.0 },
	&"voice": { "color": Color("#e8e2d0"), "life": 6.0 },
	&"info": { "color": Color("#8a949e"), "life": 6.0 },
}

## Eintrag: `text`, `kind`, `left` (verbleibende Sekunden), `lines` (umbrochene Zeilen als `PackedStringArray`).
var messages: Array[Dictionary] = []

var _wrap: Callable


## `wrap`: `(text: String, width: int) -> PackedStringArray` (z. B. `PixelFont.wrap_text`); ohne Callback bleibt der Text eine Zeile.
func _init(wrap: Callable = Callable()) -> void:
	_wrap = wrap


static func style_of(kind: StringName) -> Dictionary:
	return KIND_STYLE.get(kind, KIND_STYLE[KIND_INFO])


## Fügt eine Nachricht hinzu; gleicher Text innerhalb von 3 s wird zusammengeführt.
func add(text: String, kind: StringName = KIND_INFO) -> void:
	var style := style_of(kind)
	var life: float = style["life"]
	var dup := -1
	for i in messages.size():
		if messages[i]["text"] == text:
			dup = i
			break
	if dup >= 0 and life - float(messages[dup]["left"]) < 3.0:
		return
	if dup >= 0:
		messages.remove_at(dup)
	# ein neuer Tutorial-Hinweis löst den vorigen ab
	if kind == &"hint":
		for m in messages:
			if m["kind"] == &"hint":
				m["left"] = minf(float(m["left"]), 1.5)
	var lines := PackedStringArray([text])
	if _wrap.is_valid():
		lines = _wrap.call(text, WRAP_W)
	messages.append({ "text": text, "kind": kind, "left": life, "lines": lines })
	while messages.size() > MAX_MESSAGES:
		messages.pop_front()


## Untertitel einer Ansage-Zeile; nur Zeilen ab Priorität 1 erscheinen im Protokoll.
func add_subtitle(text: String, priority: int) -> void:
	if priority >= 1:
		add(text, KIND_VOICE)


func update(dt: float) -> void:
	for m in messages:
		m["left"] = float(m["left"]) - dt
	messages = messages.filter(func(m: Dictionary) -> bool: return float(m["left"]) > 0.0)


## Deckkraft eines Eintrags (in Viertelstufen ausgeblendet, wie im JS-Original).
static func alpha_of(message: Dictionary) -> float:
	return minf(1.0, floorf(minf(1.0, float(message["left"])) * 4.0 + 0.5) / 4.0)
