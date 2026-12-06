class_name CrystalFieldRenderer
extends RefCounted
## Zeichnet die Rohstofffelder der Karte: Kristalle (Stufe nach Restmenge, Variante nach Kachelhash, gelegentliches Funkeln)
## und die Energiequellen (Springs) im sichtbaren Ausschnitt.

const TILE := Const.TILE

var _ctx: RenderContext


func _init(context: RenderContext) -> void:
	_ctx = context


func draw(canvas: CanvasItem, origin: Vector2i) -> void:
	var world := _ctx.world
	var bank := _ctx.bank
	var time := _ctx.time
	var view_size := _ctx.view.size
	var map := world.map
	var tx0 := maxi(0, floori(float(origin.x) / TILE) - 1)
	var ty0 := maxi(0, floori(float(origin.y) / TILE) - 1)
	var tx1 := mini(map.w - 1, floori((origin.x + view_size.x) / TILE) + 1)
	var ty1 := mini(map.h - 1, floori((origin.y + view_size.y) / TILE) + 1)
	var sparkle: Array = GfxPalette.RAMPS["energy"]
	for ty in range(ty0, ty1 + 1):
		for tx in range(tx0, tx1 + 1):
			var amt := map.resource[ty * map.w + tx]
			if amt == 0:
				continue
			var level := 3 if amt > 650 else (2 if amt > 280 else 1)
			var hv := GfxMath.hash2(tx, ty, 31)
			var spr := bank.crystal(_ctx.crystal_key, level, int(floorf(hv * 4.0)))
			var x := float(tx * TILE - origin.x)
			var y := float(ty * TILE - origin.y)
			spr.draw(canvas, Vector2(x, y))
			var ph := fposmod(time * 0.6 + hv * 7.0, 1.0)
			if ph < 0.08:
				var tips: Array = spr.meta["tips"]
				var tip: Array = tips[int(floorf(hv * 13.0)) % tips.size()]
				var sx := x + float(tip[0]) - spr.ox
				var sy := y + float(tip[1]) - spr.oy
				canvas.draw_rect(Rect2(sx, sy - 2, 1, 5), Color(String(sparkle[6])))
				canvas.draw_rect(Rect2(sx - 2, sy, 5, 1), Color(String(sparkle[6])))
				canvas.draw_rect(Rect2(sx - 1, sy - 1, 3, 3), Color(String(sparkle[5])))
				canvas.draw_rect(Rect2(sx, sy, 1, 1), Color.WHITE)
	for s in map.springs:
		var x := float(s.x * TILE - origin.x)
		var y := float(s.y * TILE - origin.y)
		if x < -30.0 or y < -30.0 or x > view_size.x + 30.0 or y > view_size.y + 30.0:
			continue
		bank.spring(_ctx.crystal_key).draw(canvas, Vector2(floorf(x), floorf(y)))
		if sin(time * 3.0 + s.x) > 0.6:
			canvas.draw_rect(Rect2(floorf(x) + 12.0, floorf(y) + 4.0, 1, 1), Color.WHITE)
