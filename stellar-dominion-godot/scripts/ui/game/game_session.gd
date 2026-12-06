class_name GameSession
extends RefCounted
## Eine laufende Mission: die Sim-Welt, der lokale Spieler und der Verteiler der Sim-Ereignisse an alle
## Darstellungs-Abnehmer (Port von ui/game/GameSession.js). Die Zeitsteuerung (60-Hz-Akkumulator, Tempo) liegt in der
## ui-Schicht (`GameLoop`, `GameScreenModel`); sie sagt über `run_ticks(n)`, wie viele Schritte auszuführen sind.
##
## Reihenfolge der Abnehmer wie im JS: Verbindungen zu `event_dispatched` in der Reihenfolge, in der sie hergestellt wurden
## (zuerst Renderer, dann Director/Klang, zuletzt Szenenlogik). `silent = true` beim Vorspulen (kein Klang).

signal event_dispatched(event: Dictionary, silent: bool)

var mission: Dictionary
var player: int
var difficulty: String
## Lesende Sicht auf die Sim; so sehen alle außer der Sitzung die Welt (die steuernde `SimulationApi` bleibt privat).
var view: SimView:
	get:
		return _world
## Verstrichene Spielzeit in Sekunden (Sim-Uhr; zählt auch beim Vorspulen).
var sim_time: float:
	get:
		return _world.time

var _world: SimulationApi


## `mission_def`: Eintrag aus `MissionDefs`. `existing_world` erlaubt Tests eine fertige Welt.
func _init(mission_def: Dictionary, difficulty_key: String = "normal", local_player: int = 0, existing_world: SimulationApi = null) -> void:
	mission = mission_def
	player = local_player
	difficulty = difficulty_key
	_world = existing_world if existing_world != null else Sim.create_world(mission_def, { Sim.OPT_DIFFICULTY: difficulty_key })


## Kamera für die Missionskarte, auf die Startzone des Spielers zentriert.
func create_camera() -> Camera:
	var size: int = int(mission.get("mapSize", _world.map.w))
	var camera := Camera.new(size, size, Layout.VIEW_W, Layout.VIEW_H)
	var zones := _world.map.zones
	if not zones.is_empty():
		var zone: Dictionary = zones[player] if player < zones.size() else zones[0]
		camera.center_on_tile(float(zone["x"]) + 0.5, float(zone["y"]) + 0.5)
	return camera


func create_selection() -> Selection:
	return Selection.new(_world, player)


## Gibt einen Befehl für den lokalen Spieler aus. Liefert `true`, wenn die Sim ihn angenommen hat. Als Callable
## `(command: Dictionary) -> bool` ist das der Befehlsweg des `GameController`, der den Rückgabewert weiterreicht
## (die Quittierungsklänge hängen bewusst nicht davon ab).
func issue(command: Dictionary) -> bool:
	return _world.issue(player, command)


## Führt `count` Sim-Schritte aus und verteilt die Ereignisse. Liefert die simulierten Sekunden.
func run_ticks(count: int) -> float:
	for i in count:
		_world.step()
	_dispatch(false)
	return count * Const.TICK_DT


## Führt `ticks` Schritte sofort aus (Debug-Vorspulen); Ereignisse laufen ohne Klang durch.
func fast_forward(ticks: int) -> void:
	for i in ticks:
		_world.step()
		if i % 30 == 29:
			_dispatch(true)
	_dispatch(true)


func _dispatch(silent: bool) -> void:
	for e in _world.drain_events():
		event_dispatched.emit(e, silent)


## `&"running"`, `&"won"` oder `&"lost"`.
func status() -> StringName:
	return _world.mission.status if _world.mission != null else Protocol.MissionStatus.RUNNING
