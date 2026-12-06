class_name DialogBridge
extends Node
## Adapter between the game and Dialogic: starts the timelines the game logic asks for and hands
## signal events of the timelines ([signal arg="…"]) back to the game as dialog signals.
## Dialogic stays a presentation detail – the logic only knows timeline and signal names.

const TIMELINES := "res://content/dialogic/timelines/%s.dtl"

signal started(timeline: String)
signal ended(timeline: String)

var current := ""


func _ready() -> void:
	Session.dialog_requested.connect(start)
	Dialogic.signal_event.connect(_on_signal_event)
	Dialogic.timeline_ended.connect(_on_timeline_ended)


var is_active: bool:
	get: return not current.is_empty()


func start(timeline: String) -> void:
	if is_active:
		return
	current = timeline
	started.emit(timeline)
	Dialogic.start(TIMELINES % timeline)


func _on_signal_event(argument: Variant) -> void:
	Session.handle_dialog_signal(str(argument))


func _on_timeline_ended() -> void:
	var finished := current
	current = ""
	ended.emit(finished)
