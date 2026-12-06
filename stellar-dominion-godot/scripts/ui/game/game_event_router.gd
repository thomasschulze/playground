class_name GameEventRouter
extends RefCounted
## Verteilt die Sim-Ereignisse einer Sitzung an die Abnehmer des Spielbildschirms (JS: Ereignisfluss von GameScene.js):
## Weltansicht (Effekte) → Einsatzklang (nicht beim stillen Vorspulen) → Szenenlogik. Die Szenenlogik schreibt ins Nachrichtenprotokoll,
## sagt Fehler an und meldet Alarme und das Missionsende als Signale, die das Spielmodell an Seitenleiste, Steuerung und
## `MissionEndTracker` weiterreicht.

## Ein Angriff auf den Spieler oder eine sichtbare Bestie: Radar-Ping und Alarmposition (Leertaste springt dorthin).
signal alert_raised(pos: Vector2)
## Das eigene Landungsschiff ist gelandet: nur Alarmposition.
signal arrival_noted(pos: Vector2)
## Die Sim meldet die Niederlage mit Grund.
signal loss_reported(reason: String)

var _world: SimView
var _player: int
var _messages: MessageLog
var _world_view: WorldViewPort
var _soundtrack: MissionAudioPort
var _announcer: Announcer


func _init(world: SimView, player: int, messages: MessageLog, world_view: WorldViewPort, soundtrack: MissionAudioPort, announcer: Announcer) -> void:
	_world = world
	_player = player
	_messages = messages
	_world_view = world_view
	_soundtrack = soundtrack
	_announcer = announcer


## Verarbeitet ein Sim-Ereignis (Signatur von `GameSession.event_dispatched`). `silent`: Vorspulen, kein Klang.
func dispatch(event: Dictionary, silent: bool) -> void:
	_world_view.handle_event(event)
	if not silent:
		_soundtrack.on_event(event)
	_handle(SimEvent.new(event))


func _handle(e: SimEvent) -> void:
	match e.type:
		Protocol.Event.MESSAGE_POSTED:
			_messages.add(e.text("text"), StringName(e.text("kind", String(Protocol.MessageKind.HINT))))
		Protocol.Event.UNDER_ATTACK:
			if e.is_owned_by(_player):
				alert_raised.emit(e.pos())
		Protocol.Event.BEAST_SURFACED:
			if _world.is_visible(_player, e.x(), e.y()):
				alert_raised.emit(e.pos())
		Protocol.Event.OBJECTIVE_COMPLETED:
			var index := int(e.data.get("index", -1))
			if index >= 0 and index < _world.mission.objectives.size():
				_messages.add("Ziel erfüllt: %s" % _world.mission.objectives[index]["text"], Protocol.MessageKind.OBJECTIVE)
		Protocol.Event.DEPLOY_FAILED:
			if e.is_owned_by(_player):
				_messages.add(_deploy_failed_text(), Protocol.MessageKind.WARNING)
				_announcer.announce(VoiceLines.CANNOT_PLACE)
		Protocol.Event.DROPSHIP_LANDED:
			if e.is_owned_by(_player):
				arrival_noted.emit(e.pos())
		Protocol.Event.MISSION_LOST:
			loss_reported.emit(e.text("reason"))


## Warnung, wenn die MBF nicht entfalten kann; die Fläche kommt aus den Datentabellen.
static func _deploy_failed_text() -> String:
	var size: Array = BuildingDefs.BUILDINGS[UnitDefs.UNITS["mcv"]["deploysTo"]]["size"]
	return "Aufbau hier nicht möglich – freie, feste Fläche (%dx%d) benötigt." % [int(size[0]), int(size[1])]
