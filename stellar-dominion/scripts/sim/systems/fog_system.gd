class_name FogSystem
extends RefCounted
## Nebel des Krieges je Spieler: `visible` wird alle paar Ticks aus der Sicht der Einheiten und
## Gebäude des Spielers (und seiner Verbündeten) neu berechnet, `explored` sammelt sich an.
## Hier liegt auch die Sichtbarkeitsregel (`can_see`, `is_marked_on_radar`) und der punktweise Zugriff
## (`is_visible_at`, `is_explored_at`); `SimView`/`SimWorld` reichen sie nur durch.

const FOG_INTERVAL_TICKS := 12

var world: SimWorld
## Radius-Schlüssel → PackedInt32Array aus (x, y)-Paaren
var _offset_cache: Dictionary = {}
var _scratch := PackedByteArray()


func _init(w: SimWorld) -> void:
	world = w
	_scratch.resize(w.map.w * w.map.h)


func update() -> void:
	if world.tick % FOG_INTERVAL_TICKS != 0:
		return
	recompute()


## Erzwingt sofortige Neuberechnung für alle Spieler.
func recompute() -> void:
	for p in world.players:
		_compute_for(p)


func _offsets(radius: float) -> PackedInt32Array:
	var key := Bits.js_round_i(radius * 2.0)
	if _offset_cache.has(key):
		return _offset_cache[key]
	var list := PackedInt32Array()
	var r := float(key) / 2.0
	var rr := ceili(r)
	for y in range(-rr, rr + 1):
		for x in range(-rr, rr + 1):
			if float(x * x + y * y) <= r * r + 0.5:
				list.append(x)
				list.append(y)
	_offset_cache[key] = list
	return list


func _stamp(vis: PackedByteArray, cx: float, cy: float, radius: float) -> void:
	var w := world.map.w
	var h := world.map.h
	var offs := _offsets(radius)
	var fx := floori(cx)
	var fy := floori(cy)
	var k := 0
	while k < offs.size():
		var x := fx + offs[k]
		var y := fy + offs[k + 1]
		if x >= 0 and y >= 0 and x < w and y < h:
			vis[y * w + x] = 1
		k += 2


func _compute_for(player: PlayerState) -> void:
	var vis := _scratch
	vis.fill(0)
	for u in world.units:
		if u.dead or u.owner < 0:
			continue
		if world.players[u.owner].team != player.team:
			continue
		_stamp(vis, u.x, u.y, u.sight + 0.5)
	for b in world.buildings:
		if b.dead or b.owner < 0:
			continue
		if world.players[b.owner].team != player.team:
			continue
		_stamp(vis, b.x, b.y, float(b.def["sight"]) + float(maxi(b.w, b.h)) / 2.0)
	var fog := player.fog
	var changed := false
	for i in vis.size():
		if fog.visible[i] != vis[i]:
			fog.visible[i] = vis[i]
			changed = true
		if vis[i] != 0 and fog.explored[i] == 0:
			fog.explored[i] = 1
			changed = true
	if changed:
		fog.version += 1


## Ist der Tile-Punkt (x, y) (float, wird abgerundet) für `player` gerade sichtbar? Außerhalb der Karte: nein.
func is_visible_at(player: int, x: float, y: float) -> bool:
	return _flag_at(world.players[player].fog.visible, floori(x), floori(y))


## Hat `player` den Tile-Punkt (x, y) (float, wird abgerundet) schon erkundet? Außerhalb der Karte: nein.
func is_explored_at(player: int, x: float, y: float) -> bool:
	return _flag_at(world.players[player].fog.explored, floori(x), floori(y))


## Darf `player` die Entity sehen? Die Sichtbarkeitsregel (Nebel) an einer Stelle: Eigene und verbündete Entities immer;
## sonst Gebäude, sobald ihre Mitte erkundet ist (sie bleiben danach sichtbar), und Einheiten nur auf einem gerade
## sichtbaren Feld (die Einheitenposition wird auf die Karte geklemmt). Ein Spieler ohne Nebelzustand (ungültiger Index,
## Zuschauer) sieht alles. Weltansicht, Minikarte und Zeigerauswahl rufen alle diese Regel (über `SimView.can_see`).
func can_see(player: int, entity: Entity) -> bool:
	if player < 0 or player >= world.players.size() or not world.are_enemies(entity.owner, player):
		return true
	var fog := world.players[player].fog
	var map := world.map
	if entity.is_building:
		var b := entity as Building
		var ex := mini(map.w - 1, b.tx + (b.w >> 1))
		var ey := mini(map.h - 1, b.ty + (b.h >> 1))
		return fog.explored[ey * map.w + ex] != 0
	var tx := clampi(floori(entity.x), 0, map.w - 1)
	var ty := clampi(floori(entity.y), 0, map.h - 1)
	return fog.visible[ty * map.w + tx] != 0


## Zeigt das Radar (Minikarte) die Entity als Punkt? Wie `can_see`, aber getauchte feindliche Einheiten (Bestien unter dem Sand)
## bleiben auch im sichtbaren Bereich unmarkiert.
func is_marked_on_radar(player: int, entity: Entity) -> bool:
	if not can_see(player, entity):
		return false
	if entity.is_building:
		return true
	var unit := entity as Unit
	return not (unit.submerged and player >= 0 and player < world.players.size() and world.are_enemies(unit.owner, player))


## Steht an Tile (tx, ty) ein gesetztes Feld der Ebene? Außerhalb der Karte: nein.
func _flag_at(layer: PackedByteArray, tx: int, ty: int) -> bool:
	if not world.map.in_bounds(tx, ty):
		return false
	return layer[world.map.idx(tx, ty)] != 0
