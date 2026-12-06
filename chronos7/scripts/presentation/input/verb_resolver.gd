class_name VerbResolver
extends RefCounted
## What the pointer means. One resolve(target, verb) answers both questions the presentation asks:
## "what does the verb line / cursor show here?" (hover) and "what happens on click?" (perform()).
## Owns the carried item (an inventory item used as the cursor).

enum Verb { USE, LOOK }

signal carried_changed(item_id: String)


## What is under the pointer.
class Target:
	enum Kind { NONE, HOTSPOT, ITEM }
	var kind: Kind
	var id: String

	func _init(kind_: Kind, id_ := "") -> void:
		kind = kind_
		id = id_

	static func nothing() -> Target:
		return Target.new(Kind.NONE)

	static func hotspot(hotspot_id: String) -> Target:
		return Target.new(Kind.HOTSPOT, hotspot_id) if not hotspot_id.is_empty() else nothing()

	static func item(item_id: String) -> Target:
		return Target.new(Kind.ITEM, item_id) if not item_id.is_empty() else nothing()


## The answer: verb line, cursor, and the click action with its sound.
class Resolution:
	var label := ""
	## True while an item is carried: the verb line is drawn as a highlight.
	var highlight := false
	var cursor: GameCursor.Shape = GameCursor.Shape.NORMAL
	## Sound effect to play when the action runs ("" = none).
	var sfx := ""
	var action := Callable()

	func perform() -> void:
		if action.is_valid():
			action.call()


var carried := ""
var _session: Node


## `session` is the Session autoload (or anything with the same API).
func _init(session: Node) -> void:
	_session = session


func carry(item_id: String) -> void:
	if carried == item_id:
		return
	carried = item_id
	carried_changed.emit(carried)


func drop() -> void:
	carry("")


func resolve(target: Target, verb := Verb.USE) -> Resolution:
	var r := Resolution.new()
	var view: StateView = _session.view
	if view == null:
		return r
	r.highlight = not carried.is_empty()
	match target.kind:
		Target.Kind.ITEM:
			_resolve_item(r, target.id, verb, view)
		Target.Kind.HOTSPOT:
			var hotspot := view.visible_hotspot(target.id)
			if hotspot:
				_resolve_hotspot(r, hotspot, verb)
			else:
				_resolve_nothing(r, verb, view)
		_:
			_resolve_nothing(r, verb, view)
	return r


func _resolve_item(r: Resolution, item_id: String, verb: Verb, view: StateView) -> void:
	var item_name := view.item(item_id).name
	r.cursor = GameCursor.Shape.HOT
	r.label = item_name if carried.is_empty() or carried == item_id else _use_with(view, item_name)
	if verb == Verb.LOOK:
		r.action = func() -> void: _session.look_item(item_id)
	elif carried.is_empty():
		r.sfx = "click"
		r.action = carry.bind(item_id)
	elif carried == item_id:
		r.action = drop
	else:
		var first := carried
		r.action = func() -> void:
			drop()
			_session.combine(first, item_id)


func _resolve_hotspot(r: Resolution, hotspot: HotspotDef, verb: Verb) -> void:
	var id := hotspot.id
	r.label = hotspot.name if carried.is_empty() else _use_with(_session.view, hotspot.name)
	r.cursor = GameCursor.shape_for_exit(hotspot.exit_direction) if hotspot.is_exit and carried.is_empty() else GameCursor.Shape.HOT
	if not carried.is_empty():
		var item_id := carried
		if verb == Verb.LOOK:
			r.action = drop
		else:
			r.action = func() -> void:
				drop()
				_session.use_item_on(item_id, id)
	elif verb == Verb.LOOK:
		r.action = func() -> void: _session.look(id)
	else:
		r.sfx = "step" if hotspot.is_exit else ""
		r.action = func() -> void: _session.use(id)


func _resolve_nothing(r: Resolution, _verb: Verb, view: StateView) -> void:
	if carried.is_empty():
		return
	r.label = String(_session.story.get("use_with_pending", "%s")) % view.item(carried).name
	r.action = drop


func _use_with(view: StateView, target_name: String) -> String:
	return String(_session.story.get("use_with", "%s → %s")) % [view.item(carried).name, target_name]
