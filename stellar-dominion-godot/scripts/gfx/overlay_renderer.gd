class_name OverlayRenderer
extends EntityRenderer
## Zeichnet die Bedienelemente über der Welt: Auswahlklammern, Lebensbalken, Rangstreifen und Ladeanzeige je Entity
## (nur für gewählte, überfahrene oder – bei `show_health_all` – alle) sowie die Platzierungsvorschau eines Gebäudes.

const TILE := Const.TILE
const BRACKET_COLOR := Color("#f2f4f0")


## Overlay der Entity, falls sie gewählt/überfahren ist oder alle Balken gezeigt werden sollen.
func draw(canvas: CanvasItem, entity: Entity, origin: Vector2i) -> void:
	var selected := _ctx.selection.has(entity.id)
	if not selected and _ctx.hover_id != entity.id and not _ctx.show_health_all:
		return
	if entity.is_building:
		_draw_building(canvas, entity as Building, origin, selected)
	else:
		_draw_unit(canvas, entity as Unit, origin, selected)


## Platzierungsvorschau: `placement` = `{item, tx, ty, valid, cells?, player?}` (leer = nichts zeichnen).
func draw_placement(canvas: CanvasItem, placement: Dictionary, origin: Vector2i) -> void:
	var item: String = placement["item"]
	var def: Dictionary = BuildingDefs.BUILDINGS.get(item, {})
	if def.is_empty():
		return
	var size: Array = def["size"]
	var w := int(size[0])
	var h := int(size[1])
	var x := float(int(placement["tx"]) * TILE - origin.x)
	var y := float(int(placement["ty"]) * TILE - origin.y)
	var team_color := _ctx.color_of(int(placement.get("player", 0)))
	var spr: AtlasFrame = _ctx.bank.wall(team_color, 0) if def.get("wall", false) else _ctx.bank.building(item, team_color, false, true, _ctx.crystal_key)
	spr.draw(canvas, Vector2(x, y), Color(1, 1, 1, 0.55))
	var cells: Variant = placement.get("cells")
	for j in h:
		for i in w:
			var ok: bool = cells[j * w + i] if cells != null else bool(placement["valid"])
			var cx := x + i * TILE
			var cy := y + j * TILE
			canvas.draw_rect(Rect2(cx + 1, cy + 1, TILE - 2, TILE - 2), Color(80.0 / 255, 240.0 / 255, 90.0 / 255, 0.28) if ok else Color(240.0 / 255, 60.0 / 255, 40.0 / 255, 0.38))
			var blink := int(_ctx.time * 4.0) % 2 == 0 or ok
			if not blink:
				continue
			var col := Color("#6ee26a") if ok else Color("#ec4a38")
			for r in [Rect2(cx, cy, 4, 1), Rect2(cx, cy, 1, 4), Rect2(cx + TILE - 4, cy, 4, 1), Rect2(cx + TILE - 1, cy, 1, 4),
					Rect2(cx, cy + TILE - 1, 4, 1), Rect2(cx, cy + TILE - 4, 1, 4), Rect2(cx + TILE - 4, cy + TILE - 1, 4, 1), Rect2(cx + TILE - 1, cy + TILE - 4, 1, 4)]:
				canvas.draw_rect(r, col)


func _draw_unit(canvas: CanvasItem, u: Unit, origin: Vector2i, selected: bool) -> void:
	var vis := UnitVisuals.unit_visual(u.type)
	var box: Dictionary = vis["box"]
	var lift := GfxMath.altitude_px(u.z)
	var cx := roundf(u.x * TILE - origin.x)
	var cy := roundf(u.y * TILE - origin.y - lift)
	var bw := int(box["w"])
	var bh := int(box["h"])
	var x0 := cx - float(bw >> 1)
	var y0 := cy - float(int(box["top"])) + 2.0
	if selected:
		UiPainter.draw_brackets(canvas, x0, y0, bw, bh, BRACKET_COLOR)
	UiPainter.draw_health_bar(canvas, cx - float(bw >> 1), y0 - 4.0, bw, u.hp / maxf(u.max_hp, 1.0))
	if u.rank > 0:
		for i in u.rank:
			canvas.draw_rect(Rect2(x0 + bw - 2 - i * 3, y0 + bh - 2, 2, 2), Color("#f2dc4a"))
	if vis["cargoGauge"] and selected:
		canvas.draw_rect(Rect2(cx - float(bw >> 1), y0 + bh + 1, bw, 3), Color("#0a0b10"))
		canvas.draw_rect(Rect2(cx - float(bw >> 1) + 1.0, y0 + bh + 2, roundf((bw - 2) * u.cargo_fill), 1), Color("#5fd6ea"))


func _draw_building(canvas: CanvasItem, b: Building, origin: Vector2i, selected: bool) -> void:
	var x := float(b.tx * TILE - origin.x)
	var y := float(b.ty * TILE - origin.y)
	var w := b.w * TILE
	var h := b.h * TILE
	# Mauern haben keinen hohen Sprite: Klammern und Balken sitzen knapp über dem Feld.
	var top := y - 8.0
	if not b.is_wall:
		top = y - _ctx.bank.building(b.type, _ctx.color_of(b.owner), false, true, _ctx.crystal_key).oy + 4.0
	if selected:
		UiPainter.draw_brackets(canvas, x, top, w, y + h - top, BRACKET_COLOR)
	UiPainter.draw_health_bar(canvas, x + 2.0, top - 5.0, w - 4, b.hp / maxf(b.max_hp, 1.0))
