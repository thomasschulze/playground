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
var _unknown := WarnOnce.new()
var _host: VoiceHost
var _rng := RandomNumberGenerator.new()
var _enabled := true
var _last_said: Dictionary = {}
## { key, priority, token, backend, deadline } der laufenden Ansage, leer = ruhig.
var _current: Dictionary = {}
## { key, text, at } der wartenden Ansage.
var _pending: Dictionary = {}
var _token := 0


## `host` liefert Uhr und Stimmenlautstärke und bekommt Beginn/Ende der Ansagen gemeldet (ohne Angabe: `VoiceHost`-Null-Objekt).
func _init(backends: Array[VoiceBackend], host: VoiceHost = VoiceHost.new()) -> void:
	_backends = backends
	_host = host
	_rng.randomize()


## Schlüssel, die angefragt wurden, aber nicht in `LINES` stehen (je einmal; für Tests und Diagnose).
func unknown_keys() -> Array[String]:
	return _unknown.keys()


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


## Wird die Zeile jetzt gesprochen oder kommt sie gleich an die Reihe (`SPOKEN`, `QUEUED`)? Alle anderen Ergebnisse
## (`COOLDOWN`, `DISABLED`, `NO_BACKEND`, `UNKNOWN_KEY`, `BUSY`) sagen nichts an; ein Untertitel kann trotzdem erscheinen (`line_spoken`).
static func is_spoken_or_queued(result: SayResult) -> bool:
	return result == SayResult.SPOKEN or result == SayResult.QUEUED


## Sagt eine Zeile (`VoiceLines.*`) an; das Ergebnis nennt den Grund. Der Untertitel-Weg `line_spoken` feuert für jede angenommene
## Zeile, auch bei `DISABLED` und `NO_BACKEND`.
func say(key: String) -> SayResult:
	if not LINES.has(key):
		_unknown.warn(key, "VoiceAnnouncer: unbekannte Ansage '%s'" % key)
		return SayResult.UNKNOWN_KEY
	var line: Dictionary = LINES[key]
	var t: float = _host.now()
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
	if _host.now() > float(_current["deadline"]):
		_finished(int(_current["token"]))


func _speak(key: String, text: String, time: float, already_announced: bool) -> bool:
	var line: Dictionary = LINES[key]
	var priority: int = int(line["priority"])
	_last_said[key] = time
	if not already_announced:
		line_spoken.emit(key, text, priority)
	var volume: float = _host.volume()
	var token := _token + 1
	for backend in _backends:
		if not backend.is_ready():
			continue
		_token = token
		var duration := backend.speak(key, text, volume, _finished.bind(token))
		if duration < 0.0:
			continue
		_current = { "key": key, "priority": priority, "token": token, "backend": backend, "deadline": time + duration + 0.5 }
		_host.on_speak_started()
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
	_host.on_speak_ended()


func _finished(token: int) -> void:
	if _current.is_empty() or int(_current["token"]) != token:
		return
	_current = {}
	_host.on_speak_ended()
	var pending := _pending
	_pending = {}
	if not pending.is_empty() and _enabled and _host.now() - float(pending["at"]) < PENDING_MAX_AGE:
		_speak(String(pending["key"]), String(pending["text"]), _host.now(), true)
