class_name VoiceAnnouncer
extends RefCounted
## Deutscher Ansager („EVA“-Stil), Port von voice.js. Sprachausgabe über die Backends in Reihenfolge der Vorliebe
## (TTS mit deutscher Stimme, sonst gebackener Chirp). Wichtige Ansagen unterbrechen unwichtige, dieselbe Ansage
## ist zeitlich begrenzt. `line_spoken` feuert für jede angenommene Ansage, **auch ohne Backend und bei ausgeschalteter
## Stimme**: Untertitel stehen damit immer zur Verfügung.

## Wird für jede angenommene Ansage gesendet (Untertitel). `priority`: 0 Geplauder, 1 Info, 2 wichtig, 3 kritisch.
signal line_spoken(key: String, text: String, priority: int)

## Ergebnis von `say`: warum (oder ob) eine Zeile ausgegeben wurde.
enum SayResult {
	## Die Zeile wird jetzt gesprochen.
	SPOKEN,
	## Eine Ansage läuft; die Zeile wartet (Untertitel sofort).
	QUEUED,
	## Dieselbe Zeile wurde zu kürzlich gesagt (kein Untertitel).
	COOLDOWN,
	## Die Stimme ist ausgeschaltet; nur der Untertitel erscheint.
	DISABLED,
	## Kein Ausgabeweg konnte sprechen; der Untertitel erscheint trotzdem.
	NO_BACKEND,
	## Der Schlüssel steht nicht in `LINES` (Programmierfehler, einmalige Warnung je Schlüssel).
	UNKNOWN_KEY,
	## Eine Ansage läuft und die Zeile hat zu geringe Priorität (Geplauder wird verworfen; kein Untertitel).
	BUSY,
}

const DEFAULT_COOLDOWN := 4.0
const PENDING_MAX_AGE := 4.0

## Texte 1:1 aus voice.js. `text` ist ein String oder eine Liste von Varianten, `cooldown` in Sekunden.
const LINES := {
	VoiceLines.CONSTRUCTION_COMPLETE: { "text": "Bau abgeschlossen", "priority": 2 },
	VoiceLines.UNIT_READY: { "text": "Einheit bereit", "priority": 1 },
	VoiceLines.UNIT_LOST: { "text": "Einheit verloren", "priority": 1, "cooldown": 6.0 },
	VoiceLines.BUILDING_LOST: { "text": "Gebäude verloren", "priority": 2, "cooldown": 5.0 },
	VoiceLines.BASE_UNDER_ATTACK: { "text": "Basis wird angegriffen", "priority": 3, "cooldown": 15.0 },
	VoiceLines.HARVESTER_UNDER_ATTACK: { "text": "Erntefahrzeug wird angegriffen", "priority": 2, "cooldown": 15.0 },
	VoiceLines.LOW_POWER: { "text": "Energie niedrig", "priority": 2, "cooldown": 20.0 },
	VoiceLines.SILOS_NEEDED: { "text": "Silos benötigt", "priority": 2, "cooldown": 20.0 },
	VoiceLines.INSUFFICIENT_FUNDS: { "text": "Nicht genug Credits", "priority": 1, "cooldown": 5.0 },
	VoiceLines.CANNOT_PLACE: { "text": "Bau hier nicht möglich", "priority": 1, "cooldown": 2.0 },
	VoiceLines.BUILDING: { "text": "Baue", "priority": 0, "cooldown": 1.5 },
	VoiceLines.TRAINING: { "text": "Bilde aus", "priority": 0, "cooldown": 1.5 },
	VoiceLines.ON_HOLD: { "text": "Angehalten", "priority": 1, "cooldown": 1.5 },
	VoiceLines.CANCELLED: { "text": "Abgebrochen", "priority": 1, "cooldown": 1.5 },
	VoiceLines.MISSION_ACCOMPLISHED: { "text": "Mission erfüllt", "priority": 3, "cooldown": 10.0 },
	VoiceLines.MISSION_FAILED: { "text": "Mission gescheitert", "priority": 3, "cooldown": 10.0 },
	VoiceLines.REINFORCEMENTS: { "text": "Verstärkung eingetroffen", "priority": 2, "cooldown": 8.0 },
	VoiceLines.LANDING: { "text": "Landung eingeleitet", "priority": 2, "cooldown": 8.0 },
	VoiceLines.ENEMY_STRUCTURE_DESTROYED: { "text": "Feindliches Gebäude zerstört", "priority": 1, "cooldown": 8.0 },
	VoiceLines.BUILDING_CAPTURED: { "text": "Gebäude erobert", "priority": 2, "cooldown": 4.0 },
	VoiceLines.BEAST_SIGHTED: { "text": "Warnung: Lebensform entdeckt", "priority": 3, "cooldown": 30.0 },
	VoiceLines.SELECT: { "text": ["Bereit", "Zu Befehl", "Kommandant?"], "priority": 0, "cooldown": 2.5 },
	VoiceLines.ACK: { "text": ["Bestätigt", "Wird erledigt", "Unterwegs"], "priority": 0, "cooldown": 2.5 },
}

var _backends: Array[VoiceBackend]
var _warned_keys: Dictionary = {}
var _now: Callable
var _volume: Callable
var _on_speak_start: Callable
var _on_speak_end: Callable
var _rng := RandomNumberGenerator.new()
var _enabled := true
var _last_said: Dictionary = {}
## { key, priority, token, backend, deadline } der laufenden Ansage, leer = ruhig.
var _current: Dictionary = {}
## { key, text, at } der wartenden Ansage.
var _pending: Dictionary = {}
var _token := 0


## `now` liefert Sekunden, `volume` die lineare Stimmenlautstärke (für TTS), `on_speak_start/end` z. B. zum Absenken der Musik.
func _init(backends: Array[VoiceBackend], now: Callable, volume: Callable = Callable(),
		on_speak_start: Callable = Callable(), on_speak_end: Callable = Callable()) -> void:
	_backends = backends
	_now = now
	_volume = volume
	_on_speak_start = on_speak_start
	_on_speak_end = on_speak_end
	_rng.randomize()


## Schlüssel, die angefragt wurden, aber nicht in `LINES` stehen (je einmal; für Tests und Diagnose).
func unknown_keys() -> Array[String]:
	var out: Array[String] = []
	out.assign(_warned_keys.keys())
	return out


static func keys() -> PackedStringArray:
	return PackedStringArray(LINES.keys())


## Ob gesprochen wird; beim Ausschalten werden wartende und laufende Ansagen verworfen. (Untertitel gibt es immer.)
var enabled: bool:
	get:
		return _enabled
	set(value):
		_enabled = value
		if not _enabled:
			_pending = {}
			_interrupt()

var speaking: bool:
	get:
		return not _current.is_empty()


## Wurde die Zeile angenommen und wird (jetzt oder gleich) gesprochen?
static func is_accepted(result: SayResult) -> bool:
	return result == SayResult.SPOKEN or result == SayResult.QUEUED


## Sagt eine Zeile (`VoiceLines.*`) an; das Ergebnis nennt den Grund. Der Untertitel-Weg `line_spoken` feuert für jede angenommene
## Zeile, auch bei `DISABLED` und `NO_BACKEND`.
func say(key: String) -> SayResult:
	if not LINES.has(key):
		if not _warned_keys.has(key):
			_warned_keys[key] = true
			push_warning("VoiceAnnouncer: unbekannte Ansage '%s'" % key)
		return SayResult.UNKNOWN_KEY
	var line: Dictionary = LINES[key]
	var t: float = float(_now.call())
	var cooldown: float = float(line.get("cooldown", DEFAULT_COOLDOWN))
	if t - float(_last_said.get(key, -INF)) < cooldown:
		return SayResult.COOLDOWN
	var priority: int = int(line["priority"])
	if not _enabled:
		_last_said[key] = t
		line_spoken.emit(key, _pick_text(line), priority)
		return SayResult.DISABLED

	if not _current.is_empty():
		if priority > int(_current["priority"]):
			_interrupt()
		elif priority >= 1:
			var queue_it := _pending.is_empty()
			if not queue_it:
				var pending_line: Dictionary = LINES[String(_pending["key"])]
				queue_it = priority >= int(pending_line["priority"])
			var text := _pick_text(line)
			if queue_it:
				_pending = { "key": key, "text": text, "at": t }
			_last_said[key] = t
			line_spoken.emit(key, text, priority)
			return SayResult.QUEUED
		else:
			return SayResult.BUSY
	return SayResult.SPOKEN if _speak(key, _pick_text(line), t, false) else SayResult.NO_BACKEND


## Einmal pro Frame aufrufen: beendet hängende Ansagen (Sicherheitsfrist), startet wartende.
func update() -> void:
	if _current.is_empty():
		return
	if float(_now.call()) > float(_current["deadline"]):
		_finished(int(_current["token"]))


func _speak(key: String, text: String, t: float, already_announced: bool) -> bool:
	var line: Dictionary = LINES[key]
	var priority: int = int(line["priority"])
	_last_said[key] = t
	if not already_announced:
		line_spoken.emit(key, text, priority)
	var volume: float = float(_volume.call()) if _volume.is_valid() else 1.0
	var token := _token + 1
	for backend in _backends:
		if not backend.is_ready():
			continue
		_token = token
		var duration := backend.speak(key, text, volume, _finished.bind(token))
		if duration < 0.0:
			continue
		_current = { "key": key, "priority": priority, "token": token, "backend": backend, "deadline": t + duration + 0.5 }
		if _on_speak_start.is_valid():
			_on_speak_start.call()
		return true
	return false


func _pick_text(line: Dictionary) -> String:
	var variants: Variant = line["text"]
	if variants is Array:
		var list: Array = variants
		return String(list[_rng.randi() % list.size()])
	return String(variants)


func _interrupt() -> void:
	if _current.is_empty():
		return
	var backend: VoiceBackend = _current["backend"]
	_current = {}
	_token += 1
	backend.cancel()
	if _on_speak_end.is_valid():
		_on_speak_end.call()


func _finished(token: int) -> void:
	if _current.is_empty() or int(_current["token"]) != token:
		return
	_current = {}
	if _on_speak_end.is_valid():
		_on_speak_end.call()
	var pending := _pending
	_pending = {}
	if not pending.is_empty() and _enabled and float(_now.call()) - float(pending["at"]) < PENDING_MAX_AGE:
		_speak(String(pending["key"]), String(pending["text"]), float(_now.call()), true)
