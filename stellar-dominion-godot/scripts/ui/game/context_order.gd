class_name ContextOrder
extends RefCounted
## Ergebnis des `OrderResolver`: Mauszeiger und Sim-Befehle, die ein Linksklick auslöst (C&C1-Ein-Tasten-Steuerung).
## (Heißt nicht `Order`: dieser Name gehört dem Read-Model der Sim.)

## Zeigerart (`default`, `move`, `attack`, `select`, `enter`, `deploy`, `harvest`, `sell`, `repair`, `place`, `nope`, `scroll-n` …)
var cursor: StringName = UiCursors.Kind.DEFAULT
## Sim-Befehle (Dictionaries wie in CONTRACT_GODOT.md), die beim Klick ausgegeben werden
var commands: Array[Dictionary] = []
## Bestätigungston: `&"move"`, `&"attack"` oder `&""`
var ack: StringName = &""
## Entity, die stattdessen ausgewählt wird (oder null)
var select: Entity = null


static func none(cursor_kind: StringName = UiCursors.Kind.DEFAULT) -> ContextOrder:
	var o := ContextOrder.new()
	o.cursor = cursor_kind
	return o


static func select_entity(e: Entity) -> ContextOrder:
	var o := ContextOrder.new()
	o.cursor = UiCursors.Kind.SELECT
	o.select = e
	return o


static func with_command(cursor_kind: StringName, command: Dictionary, ack_kind: StringName) -> ContextOrder:
	var o := ContextOrder.new()
	o.cursor = cursor_kind
	o.commands.append(command)
	o.ack = ack_kind
	return o
