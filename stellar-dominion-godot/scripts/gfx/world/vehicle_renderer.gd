class_name VehicleRenderer
extends EntityRenderer
## Zeichnet Fahrzeuge am Boden: Rumpf nach Blickrichtung/Laufbild/Ladungsstufe, Turm mit Drehpunkt-Höhe und Mündungsfeuer.


func draw(canvas: CanvasItem, entity: Entity, origin: Vector2i) -> void:
	var u := entity as Unit
	var bank := _ctx.bank
	var vis := UnitVisuals.unit_visual(u.type)
	var color_name := _ctx.color_name_of(u.owner)
	var x := roundf(u.x * Const.TILE - origin.x)
	var y := roundf(u.y * Const.TILE - origin.y)
	var f := GfxMath.facing_index(u.facing, Const.VEHICLE_FACINGS)
	var frame := (int(u.anim_time * 9.0) % 3) if u.moving else 0
	var variant := mini(3, ceili(u.cargo_fill * 3.0)) if vis["cargoGauge"] else 0
	bank.vehicle(u.type, color_name, f, frame, variant, _ctx.crystal_key).draw(canvas, Vector2(x, y))
	if bank.has_turret(u.type):
		var lift := bank.turret_lift(u.type)
		var tf := GfxMath.facing_index(u.turret_facing, Const.VEHICLE_FACINGS)
		bank.turret(u.type, color_name, tf).draw(canvas, Vector2(x, y - lift))
		if u.fire_flash > 0.0:
			var l := float(vis["barrel"])
			EffectsSystem.draw_muzzle(canvas, roundf(x + cos(u.turret_facing) * l), roundf(y + sin(u.turret_facing) * l - lift - 1.0), u.turret_facing, 2)
	elif u.fire_flash > 0.0 and u.armed:
		var l2 := float(vis["barrel"])
		EffectsSystem.draw_muzzle(canvas, roundf(x + cos(u.facing) * l2), roundf(y + sin(u.facing) * l2 - 3.0), u.facing, 1)
