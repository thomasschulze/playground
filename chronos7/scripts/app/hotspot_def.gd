class_name HotspotDef
extends RefCounted
## Behaviour of one clickable spot in a scene. Geometry lives in the room scene (HotspotArea with the same id).
##
## Reactions are either a String (said as narration) or a Callable taking an ActionContext.
## Build with [method HotspotDef.make] from a Dictionary with these keys:
##   id, name                       (required)
##   look, use                      String | Callable(ctx)
##   pick_up = {item, text}         hands the item out once, then the hotspot hides itself
##   exit                           scene id String | Callable(view) -> String
##   exit_direction                 ExitDirection
##   use_with = {item_id: reaction} reactions to specific items used on this hotspot
##   accepts_item                   Callable(view, item_id) -> bool, fallback for items not in use_with ...
##   on_accepted_item               ... and its reaction Callable(ctx, item_id); must come together
##   visible_when                   Callable(view) -> bool
##
## Precedence (asserted in make(), validated by World):
##   "use" verb   – exactly one of exit | use | pick_up may be given; none → the generic reply.
##   item on spot – use_with[item] wins over accepts_item/on_accepted_item; otherwise the wrong-item reply.

enum ExitDirection { NONE, LEFT, RIGHT, UP, DOWN }

const _KEYS := ["id", "name", "look", "use", "pick_up", "exit", "exit_direction", "use_with",
	"accepts_item", "on_accepted_item", "visible_when"]

var id: String
var name: String
var look: Variant = null
var use: Variant = null
var pick_up_item := ""
var pick_up_text := ""
var exit: Variant = null
var exit_direction: ExitDirection = ExitDirection.NONE
var use_with: Dictionary = {}
var accepts_item := Callable()
var on_accepted_item := Callable()
var visible_when := Callable()


## Flag set once a pick_up hotspot has handed out its item.
static func picked_up_flag(item_id: String) -> String:
	return "picked-up:%s" % item_id


static func make(spec: Dictionary) -> HotspotDef:
	for key in spec:
		assert(key in _KEYS, "Unbekannter Hotspot-Schlüssel: %s" % key)
	assert(use_reaction_count(spec) <= 1, "Hotspot %s: exit, use und pick_up schließen sich aus" % spec.get("id"))
	var hotspot := HotspotDef.new()
	hotspot.id = spec["id"]
	hotspot.name = spec.get("name", spec["id"])
	hotspot.look = spec.get("look")
	hotspot.use = spec.get("use")
	if spec.has("pick_up"):
		hotspot.pick_up_item = spec["pick_up"]["item"]
		hotspot.pick_up_text = spec["pick_up"]["text"]
	hotspot.exit = spec.get("exit")
	hotspot.exit_direction = spec.get("exit_direction", ExitDirection.NONE)
	hotspot.use_with = spec.get("use_with", {})
	hotspot.accepts_item = spec.get("accepts_item", Callable())
	hotspot.on_accepted_item = spec.get("on_accepted_item", Callable())
	hotspot.visible_when = spec.get("visible_when", Callable())
	return hotspot


## How many of the mutually exclusive "use" reactions (exit, use, pick_up) a spec defines.
static func use_reaction_count(spec: Dictionary) -> int:
	return int(spec.has("exit")) + int(spec.has("use")) + int(spec.has("pick_up"))


var is_exit: bool:
	get: return exit != null

var is_pick_up: bool:
	get: return not pick_up_item.is_empty()


func is_visible_in(view: StateView) -> bool:
	if is_pick_up and view.flag(picked_up_flag(pick_up_item)):
		return false
	return visible_when.call(view) if visible_when.is_valid() else true


func exit_target(view: StateView) -> String:
	return exit.call(view) if exit is Callable else String(exit)
