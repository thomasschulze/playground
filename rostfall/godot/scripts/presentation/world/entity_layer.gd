class_name EntityLayer
extends Node2D
## Nach Tiefe sortierte Ebene (y_sort): stehende Props, Akteure und sterbende Gegner. Verwaltet die Views.

var views := {}  # Actor → ActorView
var _prop_views: Array[PropView] = []
var _ghosts: Array[GhostView] = []
var _atlas: ArtAtlas
var _effects: Effects
var _level: Level


func _init(atlas: ArtAtlas, effects: Effects) -> void:
	_atlas = atlas
	_effects = effects
	y_sort_enabled = true


func load_level(level: Level) -> void:
	_level = level
	for c in get_children():
		c.queue_free()
		remove_child(c)
	views.clear()
	_prop_views.clear()
	_ghosts.clear()
	for pr in level.props:
		if pr.get("dead", false):
			continue
		var pv := PropView.new(pr, _atlas)
		if pv.art["ground"]:
			pv.free()
			continue
		_prop_views.append(pv)
		add_child(pv)


## View eines Akteurs; legt ihn bei Bedarf an (Befehl mit Seiteneffekt).
func ensure_view(actor: Actor) -> ActorView:
	var v: ActorView = views.get(actor)
	if v == null:
		v = ActorView.new(actor, _atlas, _effects)
		views[actor] = v
		add_child(v)
	return v


## View eines Akteurs oder null, wenn es keinen gibt (legt nichts an).
func find_view(actor: Actor) -> ActorView:
	return views.get(actor)


func has_view(actor: Actor) -> bool:
	return views.has(actor)


## Entfernt den View eines gestorbenen Gegners und blendet ihn als Geist aus.
func start_ghost(actor: Actor) -> void:
	var v := find_view(actor)
	if v == null:
		return
	var art := _atlas.actor(_atlas.actor_key(actor))
	var g := GhostView.new(art["frames"]["attack"], Vector2(v.px + 16 - art["w"] / 2.0, v.py + 33 - art["h"]), Vector2(art["w"], art["h"]), v.facing)
	_ghosts.append(g)
	add_child(g)
	remove_view(actor)


func remove_view(actor: Actor) -> void:
	var v := find_view(actor)
	if v != null:
		views.erase(actor)
		v.queue_free()


func update(dt: float, time: float) -> void:
	for a in _level.actors:
		if not a.alive and a.kind != "player":
			continue
		ensure_view(a).update(dt, time, _level)
	for pv in _prop_views:
		var pr := pv.prop
		var shown: bool = not pr.get("dead", false) and _level.is_explored_at(pr["x"], pr["y"])
		pv.visible = shown
		if shown:
			pv.update(time)
	var keep: Array[GhostView] = []
	for g in _ghosts:
		if g.advance(dt):
			keep.append(g)
		else:
			g.queue_free()
	_ghosts = keep


func prop_views() -> Array[PropView]:
	return _prop_views
