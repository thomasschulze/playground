class_name BeastRenderer
extends EntityRenderer
## Zeichnet die Planetenbestie: Erdhügel unter der Oberfläche, sonst drei Körpersegmente und der Kopf mit Maulbewegung.

const SEGMENTS := [[-20, 6], [-14, 7], [-8, 9]]


func draw(canvas: CanvasItem, entity: Entity, origin: Vector2i) -> void:
	var u := entity as Unit
	var bank := _ctx.bank
	var time := _ctx.time
	var x := roundf(u.x * Const.TILE - origin.x)
	var y := roundf(u.y * Const.TILE - origin.y)
	if u.submerged:
		bank.beast_mound(int(time * 8.0) % 4).draw(canvas, Vector2(x, y))
		return
	var cs := cos(u.facing)
	var sn := sin(u.facing)
	for seg: Array in SEGMENTS:
		var d: float = seg[0]
		bank.beast_segment(int(seg[1])).draw(canvas, Vector2(roundf(x + cs * d), roundf(y + sn * d)))
	var open := 3 if u.state == "eat" else int(time * 3.0) % 3
	bank.beast_head(open).draw(canvas, Vector2(x, y))
