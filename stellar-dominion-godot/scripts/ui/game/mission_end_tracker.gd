class_name MissionEndTracker
extends RefCounted
## Missionsende des Spielbildschirms: erkennt, wann die Sim `won`/`lost` meldet, hält Stand, Zeit seit der Erkennung und den
## Verlustgrund, und führt nach `END_DELAY` Sekunden zur Nachbesprechung (Bewertung aus den Statistiken, Kampagnenfortschritt,
## Szenenwechsel). Das Spielmodell treibt es pro Frame mit `update(dt)` und reagiert auf `ended` (Modus und Eingabe sperren).

## Das Ende wurde eben erkannt (einmal je Mission).
signal ended(status: StringName)

## Sekunden zwischen Missionsende und Nachbesprechung
const END_DELAY := 4.5

## Stand der Mission (`Protocol.MissionStatus`): `RUNNING`, solange sie läuft, sonst `WON` oder `LOST` ab der Erkennung
var status: StringName = Protocol.MissionStatus.RUNNING
## Sekunden seit der Erkennung des Endes (für das Einblenden des Banners)
var time: float = 0.0
## Grund der Niederlage (Text der Sim, leer bei Sieg oder laufender Mission)
var loss_reason: String = ""

var _session: GameSession
var _progress: ProgressPort
var _scenes: SceneNavigator
var _finished: bool = false


func _init(game_session: GameSession, progress: ProgressPort, scenes: SceneNavigator) -> void:
	_session = game_session
	_progress = progress
	_scenes = scenes


func has_ended() -> bool:
	return status != Protocol.MissionStatus.RUNNING


## Merkt sich den Grund der Niederlage (aus dem Sim-Ereignis `missionLost`).
func note_loss_reason(reason: String) -> void:
	loss_reason = reason


## Pro Frame (ohne Pause): erkennt das Ende und wechselt nach der Verzögerung zur Nachbesprechung.
func update(dt: float) -> void:
	var current := _session.status()
	if current == Protocol.MissionStatus.RUNNING:
		return
	if not has_ended():
		status = current
		time = 0.0
		ended.emit(current)
	time += dt
	if time >= END_DELAY:
		_finish()


func _finish() -> void:
	if _finished:
		return
	_finished = true
	var won := status == Protocol.MissionStatus.WON
	var stats: Dictionary = _session.world.stats[_session.player].to_dict()
	var rating := MissionRating.rate_mission(stats, won)
	var mission_id := int(_session.mission["id"])
	if won:
		_progress.conquer(mission_id, rating)
	_scenes.go_to(SceneNames.DEBRIEF, DebriefParams.new(mission_id, won, stats, rating, _session.world.time, loss_reason).to_dict())
