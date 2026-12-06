class_name CameraRig
extends RefCounted
## Kamera in Weltpixeln (Renderer.update/draw): weiches Nachführen mit exponentieller Glättung, Begrenzung auf die Karte
## (mit einer Kachel Rand), ganzzahlig gerundete Position mit optionalem Wackeln.

const TILE := Const.TILE

var pos := Vector2.ZERO
var target := Vector2.ZERO


## Springt sofort auf den Spieler (Levelwechsel).
func snap_to(tile: Vector2i, vw: int, vh: int) -> void:
	pos = Vector2((tile.x + 0.5) * TILE - vw / 2.0, (tile.y + 0.5) * TILE - vh / 2.0)
	target = pos


func follow(player_px: Vector2, vw: int, vh: int, level: Level, dt: float) -> void:
	var tx := player_px.x + TILE / 2.0 - vw / 2.0
	var ty := player_px.y + TILE / 2.0 - vh / 2.0 - 8.0
	var max_x := level.w * TILE - vw
	var max_y := level.h * TILE - vh
	tx = max_x / 2.0 if max_x < 0 else clampf(tx, -TILE, max_x + TILE)
	ty = max_y / 2.0 if max_y < 0 else clampf(ty, -TILE, max_y + TILE)
	target = Vector2(tx, ty)
	var k := 1.0 - pow(0.0005, dt)
	pos += (target - pos) * k


## Ganzzahlige Kameraposition für dieses Bild (Wackeln wirkt als zufälliger Versatz).
func pixel_position(shake: float, rnd: Callable) -> Vector2:
	var j := Vector2.ZERO
	if shake > 0.0:
		j = Vector2((rnd.call() - 0.5) * shake, (rnd.call() - 0.5) * shake)
	return Vector2(roundf(pos.x + j.x), roundf(pos.y + j.y))
