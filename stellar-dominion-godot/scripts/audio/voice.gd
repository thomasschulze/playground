class_name VoiceAnnouncer
extends RefCounted
## Deutscher Ansager („EVA“-Stil), Port von voice.js. Sprachausgabe über die Backends in Reihenfolge der Vorliebe
## (TTS mit deutscher Stimme, sonst gebackener Chirp). Wichtige Ansagen unterbrechen unwichtige, dieselbe Ansage
## ist zeitlich begrenzt. `line_spoken` feuert für jede angenommene Ansage, **auch ohne Backend und bei ausgeschalteter
## Stimme**: Untertitel stehen damit immer zur Verfügung.

## Wird für jede angenommene Ansage gesendet (Untertitel). `priority`: 0 Geplauder, 1 Info, 2 wichtig, 3 kritisch.
signal line_spoken(key: String, text: String, priority: int)

const DEFAULT_COOLDOWN := 4.0
const PENDING_MAX_AGE := 4.0

## Texte 1:1 aus voice.js. `text` ist ein String oder eine Liste von Varianten, `cooldown` in Sekunden.
const LINES := {
	"construction_complete": { "text": "Bau abgeschlossen", "priority": 2 },
	"unit_ready": { "text": "Einheit bereit", "priority": 1 },
	"unit_lost": { "text": "Einheit verloren", "priority": 1, "cooldown": 6.0 },
	"building_lost": { "text": "Gebäude verloren", "priority": 2, "cooldown": 5.0 },
	"base_under_attack": { "text": "Basis wird angegriffen", "priority": 3, "cooldown": 15.0 },
	"harvester_under_attack": { "text": "Erntefahrzeug wird angegriffen", "priority": 2, "cooldown": 15.0 },
	"low_power": { "text": "Energie niedrig", "priority": 2, "cooldown": 20.0 },
	"silos_needed": { "text": "Silos benötigt", "priority": 2, "cooldown": 20.0 },
	"insufficient_funds": { "text": "Nicht genug Credits", "priority": 1, "cooldown": 5.0 },
	"cannot_place": { "text": "Bau hier nicht möglich", "priority": 1, "cooldown": 2.0 },
	"building": { "text": "Baue", "priority": 0, "cooldown": 1.5 },
	"training": { "text": "Bilde aus", "priority": 0, "cooldown": 1.5 },
	"on_hold": { "text": "Angehalten", "priority": 1, "cooldown": 1.5 },
	"cancelled": { "text": "Abgebrochen", "priority": 1, "cooldown": 1.5 },
	"mission_accomplished": { "text": "Mission erfüllt", "priority": 3, "cooldown": 10.0 },
	"mission_failed": { "text": "Mission gescheitert", "priority": 3, "cooldown": 10.0 },
	"reinforcements": { "text": "Verstärkung eingetroffen", "priority": 2, "cooldown": 8.0 },
	"landing": { "text": "Landung eingeleitet", "priority": 2, "cooldown": 8.0 },
	"enemy_structure_destroyed": { "text": "Feindliches Gebäude zerstört", "priority": 1, "cooldown": 8.0 },
	"building_captured": { "text": "Gebäude erobert", "priority": 2, "cooldown": 4.0 },
	"beast_sighted": { "text": "Warnung: Lebensform entdeckt", "priority": 3, "cooldown": 30.0 },
	"select": { "text": ["Bereit", "Zu Befehl", "Kommandant?"], "priority": 0, "cooldown": 2.5 },
	"ack": { "text": ["Bestätigt", "Wird erledigt", "Unterwegs"], "priority": 0, "cooldown": 2.5 },
}

var _backends: Array[VoiceBackend]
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


static func keys() -> PackedStringArray:
	return PackedStringArray(LINES.keys())


var enabled: bool:
	get:
		return _enabled
	set(value):
		set_enabled(value)

var speaking: bool:
	get:
		return not _current.is_empty()


func set_enabled(value: bool) -> void:
	_enabled = value
	if not _enabled:
		_pending = {}
		_interrupt()


## Sagt eine Zeile an. Gibt zurück, ob sie gesprochen oder eingereiht wurde (false u. a. bei Cooldown, ausgeschalteter Stimme
## oder fehlendem Backend; der Untertitel-Signalweg `line_spoken` feuert trotzdem für jede angenommene Zeile).
func say(key: String) -> bool:
	if not LINES.has(key):
		return false
	var line: Dictionary = LINES[key]
	var t: float = float(_now.call())
	var cooldown: float = float(line.get("cooldown", DEFAULT_COOLDOWN))
	if t - float(_last_said.get(key, -INF)) < cooldown:
		return false
	var priority: int = int(line["priority"])
	if not _enabled:
		_last_said[key] = t
		line_spoken.emit(key, _pick_text(line), priority)
		return false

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
			return true
		else:
			return false
	return _speak(key, _pick_text(line), t, false)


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
