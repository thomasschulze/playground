class_name AirUnitRenderer
extends EntityRenderer
## Zeichnet Flieger (Einheiten in der Luft): Schatten am Boden (`draw_shadow`, versetzt um die Höhe) und die Einheit selbst
## angehoben um die Flughöhe, mit Mündungsfeuer. Die Welt zeichnet erst alle Schatten, dann alle Flieger.


func draw_shadow(canvas: CanvasItem, entity: Entity, origin: Vector2i) -> void:
	var u := entity as Unit
	var f := GfxMath.facing_index(u.facing, Const.VEHICLE_FACINGS)
	var x := roundf(u.x * Const.TILE - origin.x + u.z * 8.0)
	var y := roundf(u.y * Const.TILE - origin.y + u.z * 8.0)
	_ctx.bank.air_shadow(u.type, f).draw(canvas, Vector2(x, y))


func draw(canvas: CanvasItem, entity: Entity, origin: Vector2i) -> void:
	var u := entity as Unit
	var color_name := _ctx.color_name_of(u.owner)
	var f := GfxMath.facing_index(u.facing, Const.VEHICLE_FACINGS)
	var x := roundf(u.x * Const.TILE - origin.x)
	var y := roundf(u.y * Const.TILE - origin.y - GfxMath.altitude_px(u.z))
	_ctx.bank.vehicle(u.type, color_name, f, int(_ctx.time * 12.0) % 2, 0, _ctx.crystal_key).draw(canvas, Vector2(x, y))
	if u.fire_flash > 0.0:
		var l := float(UnitVisuals.unit_visual(u.type)["barrel"])
		EffectsSystem.draw_muzzle(canvas, roundf(x + cos(u.facing) * l), roundf(y + sin(u.facing) * l), u.facing, 1)
