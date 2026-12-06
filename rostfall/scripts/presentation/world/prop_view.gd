class_name PropView
extends Node2D
## Ein stehendes Prop (nicht-Bodendekor): Schatten + aktueller Animationsframe. Sortierschlüssel = Kachelmitte.

const TILE := Const.TILE

var prop: Dictionary
var art: Dictionary
var _atlas: ArtAtlas
var _frame_index := -1
var _opened := false


func _init(p_prop: Dictionary, p_atlas: ArtAtlas) -> void:
	prop = p_prop
	_atlas = p_atlas
	art = _atlas.prop(prop["type"], int(prop["id"]))
	position = Vector2(int(prop["x"]) * TILE + 16, int(prop["y"]) * TILE + 16)


## Aktuelle Art (geöffnete Truhe hat eine eigene Grafik).
func current_art() -> Dictionary:
	if prop["type"] == "truhe" and prop.get("opened", false):
		return _atlas.prop("truhe_open", 0)
	return art


func frame_index(time: float) -> int:
	var a := current_art()
	if a["fps"] > 0.0:
		return int(floor(time * a["fps"] + int(prop["id"]))) % a["frames"].size()
	return 0


func update(time: float) -> void:
	var opened: bool = prop.get("opened", false)
	var f := frame_index(time)
	if f != _frame_index or opened != _opened:
		_frame_index = f
		_opened = opened
		queue_redraw()


func _draw() -> void:
	var a := current_art()
	var tex: Texture2D = a["frames"][maxi(0, _frame_index)]
	draw_set_transform(Vector2(0, 12), 0.0, Vector2(1.0, 4.0 / minf(14.0, a["w"] / 2.2)))
	draw_circle(Vector2.ZERO, minf(14.0, a["w"] / 2.2), Color(4.0 / 255.0, 6.0 / 255.0, 14.0 / 255.0, 0.38))
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	draw_texture(tex, Vector2(-a["w"] / 2.0, 16.0 - a["h"]))
