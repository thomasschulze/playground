class_name ContextOrder
extends RefCounted
## Ergebnis des `OrderResolver`: Mauszeiger und Sim-Befehle, die ein Linksklick auslöst (C&C1-Ein-Tasten-Steuerung).
## (Heißt nicht `Order`: dieser Name gehört dem Read-Model der Sim.)

## Bestätigungston des Befehls
enum Ack { NONE, MOVE, ATTACK }

## Zeigerart
var cursor: UiCursors.Kind = UiCursors.Kind.DEFAULT
## Sim-Befehle (Dictionaries wie in CONTRACT_GODOT.md), die beim Klick ausgegeben werden
var commands: Array[Dictionary] = []
## Bestätigungston, den der Klick auslöst
var ack: Ack = Ack.NONE
## Entity, die stattdessen ausgewählt wird (oder null)
var select: Entity = null


static func none(cursor_kind: UiCursors.Kind = UiCursors.Kind.DEFAULT) -> ContextOrder:
	var o := ContextOrder.new()
	o.cursor = cursor_kind
	return o


static func select_entity(e: Entity) -> ContextOrder:
	var o := ContextOrder.new()
	o.cursor = UiCursors.Kind.SELECT
	o.select = e
	return o


static func with_command(cursor_kind: UiCursors.Kind, command: Dictionary, ack_kind: Ack) -> ContextOrder:
	var o := ContextOrder.new()
	o.cursor = cursor_kind
	o.commands.append(command)
	o.ack = ack_kind
	return o


## Gibt die Befehle des Klicks aus und spielt die Quittierung (gemeinsam für Normal- und Angriffsbewegungsmodus).
func execute(ctx: ModeContext) -> void:
	for cmd in commands:
		ctx.issue_command(cmd)
	if ack == Ack.ATTACK:
		ctx.sounds.ack_attack()
	elif ack == Ack.MOVE:
		ctx.sounds.ack_move()
