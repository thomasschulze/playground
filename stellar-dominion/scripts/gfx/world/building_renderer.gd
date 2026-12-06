class_name BuildingRenderer
extends EntityRenderer
## Zeichnet Gebäude (Port des Gebäudeteils von gfx/world/WorldRenderer.js): Rumpf (Mauern nach Nachbarschaftsmaske), Baufortschritt,
## Geschützköpfe mit Mündungsfeuer, Radarschüssel, Blinklichter, Schornstein-Glühen und Reparatur-Schraubenschlüssel.

const TILE := Const.TILE

## Mauerfelder des Besitzers je Kachel für die Nachbarschaftsmaske (einmal je Sim-Tick neu aufgebaut).
var _wall_owner_at: Dictionary = {}
var _wall_tick := -1


func draw(canvas: CanvasItem, entity: Entity, origin: Vector2i) -> void:
	var b := entity as Building
	var color_name := _ctx.color_name_of(b.owner)
	var bank := _ctx.bank
	var time := _ctx.time
	var x := float(b.tx * TILE - origin.x)
	var y := float(b.ty * TILE - origin.y)
	var damaged := b.hp / maxf(b.max_hp, 1.0) < 0.5
	var spr: AtlasFrame
	if b.is_wall:
		spr = bank.wall(color_name, wall_mask(b), damaged)
	else:
		spr = bank.building(b.type, color_name, damaged, b.powered, _ctx.crystal_key)
	if b.build_progress < 1.0:
		_draw_construction(canvas, spr, x, y, b)
		return
	spr.draw(canvas, Vector2(x, y))
	var anchors: Dictionary = spr.meta.get("anchors", {})
	if anchors.has("head"):
		var a: Dictionary = (anchors["head"] as Array)[0]
		var hx := x + float(a["x"]) - spr.ox
		var hy := y + float(a["y"]) - spr.oy
		var f := GfxMath.facing_index(b.turret_facing, Const.VEHICLE_FACINGS)
		bank.head(b.type, color_name, f).draw(canvas, Vector2(hx, hy))
		if b.fire_flash > 0.0:
			var l := float(UnitVisuals.structure_visual(b.type)["barrel"])
			EffectsSystem.draw_muzzle(canvas, roundf(hx + cos(b.turret_facing) * l), roundf(hy + sin(b.turret_facing) * l - 2.0), b.turret_facing, 2)
	if anchors.has("dish"):
		var a2: Dictionary = (anchors["dish"] as Array)[0]
		var f2 := (int(time * 5.0) % Const.VEHICLE_FACINGS) if b.powered else 4
		bank.head("radar", color_name, f2).draw(canvas, Vector2(x + float(a2["x"]) - spr.ox, y + float(a2["y"]) - spr.oy))
	if b.powered and spr.meta.has("lights"):
		for l: Dictionary in spr.meta["lights"]:
			if sin((time * float(l["rate"]) + float(l["phase"])) * PI * 2.0) <= 0.0:
				continue
			var lx := x + float(l["x"]) - spr.ox
			var ly := y + float(l["y"]) - spr.oy
			var col := Color(String(l["color"]))
			canvas.draw_rect(Rect2(lx, ly, 1, 1), col)
			var half := Color(col, 0.5)
			canvas.draw_rect(Rect2(lx - 1, ly, 3, 1), half)
			canvas.draw_rect(Rect2(lx, ly - 1, 1, 3), half)
	var glow: String = UnitVisuals.structure_visual(b.type)["glow"]
	if glow != "" and b.powered and anchors.has("glow"):
		var g: Dictionary = (anchors["glow"] as Array)[0]
		if sin(time * 4.0) > 0.0:
			canvas.draw_rect(Rect2(x + float(g["x"]) - spr.ox - 1.0, y + float(g["y"]) - spr.oy - 1.0, 3, 3), Color(glow))
	if b.repairing and int(time * 3.0) % 2 == 0:
		_draw_wrench(canvas, x + b.w * TILE / 2.0, y - 6.0)


## Nachbarschaftsmaske einer Mauer: 1 = N, 2 = O, 4 = S, 8 = W (Nachbar gleichen Besitzers).
func wall_mask(b: Building) -> int:
	var world := _ctx.world
	if _wall_tick != world.tick:
		_wall_owner_at.clear()
		for o in world.buildings:
			if o.is_wall:
				_wall_owner_at[o.ty * world.map.w + o.tx] = o.owner
		_wall_tick = world.tick
	var m := world.map.w
	return (1 if _wall_at(b.tx, b.ty - 1, b.owner, m) else 0) | (2 if _wall_at(b.tx + 1, b.ty, b.owner, m) else 0) \
		| (4 if _wall_at(b.tx, b.ty + 1, b.owner, m) else 0) | (8 if _wall_at(b.tx - 1, b.ty, b.owner, m) else 0)


func _wall_at(x: int, y: int, owner: int, map_w: int) -> bool:
	return _wall_owner_at.get(y * map_w + x, -99) == owner


func _draw_construction(canvas: CanvasItem, spr: AtlasFrame, x: float, y: float, b: Building) -> void:
	var time := _ctx.time
	var cw := spr.size().x
	var ch := spr.size().y
	var vis := maxi(1, floori(ch * b.build_progress))
	var sx := x - spr.ox
	var sy := y - spr.oy
	var region := spr.texture.region
	canvas.draw_texture_rect_region(spr.texture.atlas, Rect2(sx, sy + ch - vis, cw, vis), Rect2(region.position.x, region.position.y + ch - vis, cw, vis))
	var line_y := sy + ch - vis
	var scan := Color("#fff2b0")
	var phase := int(time * 30.0)
	for i in range(0, cw, 2):
		if (i + phase) % 6 < 3:
			canvas.draw_rect(Rect2(sx + i, line_y, 1, 1), scan)
	var fw := float(b.w * TILE)
	var fh := float(b.h * TILE)
	var gold := Color("#f2d24e")
	for i in range(0, int(fw), 4):
		canvas.draw_rect(Rect2(x + i, y, 2, 1), gold)
		canvas.draw_rect(Rect2(x + i, y + fh - 1.0, 2, 1), gold)
	for i in range(0, int(fh), 4):
		canvas.draw_rect(Rect2(x, y + i, 1, 2), gold)
		canvas.draw_rect(Rect2(x + fw - 1.0, y + i, 1, 2), gold)
	if int(time * 12.0) % 3 == 0:
		canvas.draw_rect(Rect2(sx + floorf(GfxMath.hash2(b.id, int(time * 12.0), 1) * cw), line_y - 1.0, 2, 2), Color.WHITE)


func _draw_wrench(canvas: CanvasItem, cx: float, cy: float) -> void:
	var k := Color("#0a0b10")
	canvas.draw_rect(Rect2(cx - 4, cy - 4, 9, 9), k)
	canvas.draw_rect(Rect2(cx - 3, cy - 3, 7, 7), Color("#6ee26a"))
	canvas.draw_rect(Rect2(cx - 1, cy - 2, 3, 5), k)
	canvas.draw_rect(Rect2(cx - 2, cy - 1, 5, 3), k)
	canvas.draw_rect(Rect2(cx, cy - 2, 1, 5), Color("#d0ffc8"))
	canvas.draw_rect(Rect2(cx - 2, cy, 5, 1), Color("#d0ffc8"))
