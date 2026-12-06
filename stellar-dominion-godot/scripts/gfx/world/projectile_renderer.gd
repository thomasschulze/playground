class_name ProjectileRenderer
extends RefCounted
## Zeichnet Geschosse im sichtbaren Ausschnitt: Sprite nach Typ und Flugrichtung, bei Höhe mit Bodenschatten.

var _ctx: RenderContext


func _init(context: RenderContext) -> void:
	_ctx = context


func draw(canvas: CanvasItem, origin: Vector2i) -> void:
	var view_size := _ctx.view.size
	for p in _ctx.world.projectiles:
		var x := roundf(p.x * Const.TILE - origin.x)
		var y := roundf(p.y * Const.TILE - origin.y)
		if x < -20.0 or y < -40.0 or x > view_size.x + 20.0 or y > view_size.y + 20.0:
			continue
		var lift := roundf(GfxMath.altitude_px(p.z))
		if lift > 2.0:
			canvas.draw_rect(Rect2(x - 1, y, 3, 1), Color(0, 0, 0, 0.35))
		_ctx.bank.projectile(p.type, GfxMath.facing_index(p.angle, Const.VEHICLE_FACINGS)).draw(canvas, Vector2(x, y - lift))
