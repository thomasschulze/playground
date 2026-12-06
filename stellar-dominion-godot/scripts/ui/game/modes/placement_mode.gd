class_name PlacementMode
extends InteractionMode
## Platzieren eines fertigen Gebäudes aus der Seitenleiste.

var item: String
## `() -> bool`: ist das Gebäude noch fertig und wartet auf Platzierung?
var still_ready: Callable


func _init(context: ModeContext, structure: String, ready_check: Callable) -> void:
	super(context)
	item = structure
	still_ready = ready_check


func mode_name() -> StringName:
	return &"place"


## Obere linke Kachel des Fußabdrucks, zentriert auf den Zeiger.
func footprint(hover: HoverInfo) -> Vector2i:
	var size: Array = BuildingDefs.BUILDINGS[item]["size"]
	return Vector2i(floori(hover.tile.x - float(size[0]) / 2.0 + 0.5), floori(hover.tile.y - float(size[1]) / 2.0 + 0.5))


func placement(hover: HoverInfo) -> Dictionary:
	var f := footprint(hover)
	return { "item": item, "tx": f.x, "ty": f.y, "valid": ctx.world.can_place(ctx.player, item, f.x, f.y), "player": ctx.player }


func cursor(hover: HoverInfo) -> StringName:
	return UiCursors.Kind.PLACE if placement(hover)["valid"] else UiCursors.Kind.NOPE


func click(hover: HoverInfo) -> void:
	var p := placement(hover)
	if not p["valid"]:
		ctx.sounds.error()
		ctx.announcer.announce(VoiceLines.CANNOT_PLACE)
		return
	ctx.issue.call({ "type": Protocol.Command.PLACE, "item": item, "tx": p["tx"], "ty": p["ty"] })
	ctx.set_mode.call(NormalMode.new(ctx))


func expired() -> bool:
	return not bool(still_ready.call())
