class_name InfantryRenderer
extends EntityRenderer
## Zeichnet Infanterietrupps: je nach Truppstärke 1 bis 3 Soldaten mit festen Versätzen, Lauf-, Feuer- und Ruhebild.

const SQUAD_OFFSETS := {
	1: [[0, 1]],
	2: [[-4, -1], [4, 2]],
	3: [[-5, -3], [5, -2], [0, 4]],
}


func draw(canvas: CanvasItem, entity: Entity, origin: Vector2i) -> void:
	var u := entity as Unit
	var x := roundf(u.x * Const.TILE - origin.x)
	var y := roundf(u.y * Const.TILE - origin.y)
	var color_name := _ctx.color_name_of(u.owner)
	var count := clampi(u.squad, 1, 3)
	var offs: Array = SQUAD_OFFSETS[count]
	var dir := GfxMath.facing_index(u.facing, Const.INFANTRY_FACINGS)
	var firing := u.fire_flash > 0.0
	for i in offs.size():
		var o: Array = offs[i]
		var frame := 4 if firing else ((int(u.anim_time * 8.0) + i) % 4 if u.moving else 5)
		_ctx.bank.infantry(u.type, color_name, dir, frame).draw(canvas, Vector2(x + float(o[0]), y + float(o[1]) + 2.0))
