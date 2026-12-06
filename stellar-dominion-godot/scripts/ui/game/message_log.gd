class_name MessageLog
extends RefCounted
## Ausblendendes Nachrichtenprotokoll unten links im Spielfeld: Missionshinweise, Warnungen, Zielmeldungen und Untertitel
## der Ansage (Port der Logik von ui/game/MessageLog.js; das Zeichnen übernimmt die Ansicht).

const MAX_MESSAGES := 5
## Umbruchbreite in Pixeln, die der Umbruch-Callback bekommt.
const WRAP_W := 300

## Art → Farbe und Lebensdauer in Sekunden.
const KIND_STYLE := {
	Protocol.MessageKind.HINT: { "color": Color("#5fd6ea"), "life": 16.0 },
	Protocol.MessageKind.OBJECTIVE: { "color": Color("#f2b544"), "life": 12.0 },
	Protocol.MessageKind.WARNING: { "color": Color("#ec4a38"), "life": 10.0 },
	Protocol.MessageKind.VOICE: { "color": Color("#e8e2d0"), "life": 6.0 },
	Protocol.MessageKind.INFO: { "color": Color("#8a949e"), "life": 6.0 },
}

## Die Einträge, älteste zuerst.
var messages: Array[MessageEntry] = []

var _wrap: Callable


## `wrap`: `(text: String, width: int) -> PackedStringArray` (z. B. `PixelFont.wrap_text`); ohne Callback bleibt der Text eine Zeile.
func _init(wrap: Callable = Callable()) -> void:
	_wrap = wrap


## Farbe (`color`) und Lebensdauer (`life`) einer Art; unbekannte Arten sehen aus wie `INFO`.
static func style_of(kind: StringName) -> Dictionary:
	return KIND_STYLE.get(kind, KIND_STYLE[Protocol.MessageKind.INFO])


## Fügt eine Nachricht hinzu; gleicher Text innerhalb von 3 s wird zusammengeführt.
func add(text: String, kind: StringName = Protocol.MessageKind.INFO) -> void:
	var style := style_of(kind)
	var life: float = style["life"]
	var dup := -1
	for i in messages.size():
		if messages[i].text == text:
			dup = i
			break
	if dup >= 0 and life - messages[dup].time_left < 3.0:
		return
	if dup >= 0:
		messages.remove_at(dup)
	# ein neuer Tutorial-Hinweis löst den vorigen ab
	if kind == Protocol.MessageKind.HINT:
		for m in messages:
			if m.kind == Protocol.MessageKind.HINT:
				m.time_left = minf(m.time_left, 1.5)
	var lines := PackedStringArray([text])
	if _wrap.is_valid():
		lines = _wrap.call(text, WRAP_W)
	messages.append(MessageEntry.new(text, kind, life, lines))
	while messages.size() > MAX_MESSAGES:
		messages.pop_front()


## Untertitel einer Ansage-Zeile; nur Zeilen ab Priorität 1 erscheinen im Protokoll.
func add_subtitle(text: String, priority: int) -> void:
	if priority >= 1:
		add(text, Protocol.MessageKind.VOICE)


func update(dt: float) -> void:
	for m in messages:
		m.time_left -= dt
	messages = messages.filter(func(m: MessageEntry) -> bool: return m.time_left > 0.0)
