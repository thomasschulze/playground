class_name SpriteBank
extends RefCounted
## Zugriff auf die gebackenen Sprites mit derselben Aufrufform wie die JS-`SpriteBank`
## (Schlüsselschema: tools/bake/sprites_page.js). Alle Methoden liefern `AtlasFrame` (oder `null`, wenn es ihn nicht gibt).

const VEHICLE_FACINGS := 16
const INFANTRY_FACINGS := 8
## Quadratische Mauer-Maske: 1 = N, 2 = O, 4 = S, 8 = W (wie im JS).
var units: SpriteAtlas
var buildings: SpriteAtlas
var fx: SpriteAtlas
var _biome := "desert"
var _explosions: Dictionary = {}


func _init() -> void:
	units = SpriteAtlas.load_atlas("units")
	buildings = SpriteAtlas.load_atlas("buildings")
	fx = SpriteAtlas.load_atlas("fx")


## Biom für die Staubfarbe (`smoke(r, "dust")`).
func set_biome(biome: String) -> void:
	_biome = biome


func vehicle(type: String, team: String, facing: int, frame: int = 0, variant: int = 0, crystal: String = "cyan") -> AtlasFrame:
	var key := "v/%s/%s/%d/%d/%d" % [type, team, facing, frame, variant]
	if variant > 0:
		key += "/" + crystal
	return units.frame(key)


func air_shadow(type: String, facing: int) -> AtlasFrame:
	return units.frame("as/%s/%d" % [type, facing])


func has_turret(type: String) -> bool:
	return bool((units.meta.get("hasTurret", {}) as Dictionary).get(type, false))


## Höhe des Turmdrehpunkts über dem Boden in Pixeln.
func turret_lift(type: String) -> int:
	return int((units.meta.get("turretLift", {}) as Dictionary).get(type, 0))


func turret(type: String, team: String, facing: int) -> AtlasFrame:
	return units.frame("t/%s/%s/%d" % [type, team, facing])


func infantry(type: String, team: String, dir: int, frame: int) -> AtlasFrame:
	return units.frame("i/%s/%s/%d/%d" % [type, team, dir, frame])


func building(type: String, team: String, damaged: bool = false, powered: bool = true, crystal: String = "cyan") -> AtlasFrame:
	return buildings.frame("b/%s/%s/%d/%d/%s" % [type, team, 1 if damaged else 0, 1 if powered else 0, crystal])


## Drehende Gebäudeteile: turret, rturret, radar, citadel.
func head(type: String, team: String, facing: int) -> AtlasFrame:
	return buildings.frame("h/%s/%s/%d" % [type, team, facing])


func wall(team: String, mask: int, damaged: bool = false) -> AtlasFrame:
	return buildings.frame("w/%s/%d/%d" % [team, mask, 1 if damaged else 0])


func crystal(key: String, level: int, variant: int) -> AtlasFrame:
	return fx.frame("c/%s/%d/%d" % [key, level, variant])


func spring(key: String) -> AtlasFrame:
	return fx.frame("s/%s" % key)


func projectile(type: String, facing: int) -> AtlasFrame:
	return fx.frame("p/%s/%d" % [type, facing])


## Alle Frames einer Explosion der Größe 1..4.
func explosion(size: int) -> Array[AtlasFrame]:
	var s := clampi(size, 1, 4)
	if _explosions.has(s):
		return _explosions[s]
	var out: Array[AtlasFrame] = []
	var i := 0
	while fx.has_frame("e/%d/%d" % [s, i]):
		out.append(fx.frame("e/%d/%d" % [s, i]))
		i += 1
	_explosions[s] = out
	return out


## Rauchwolke mit Radius 1..10; Ton: "smoke", "concrete" oder "dust" (Biomfarbe).
func smoke(radius: int, tone: String = "smoke") -> AtlasFrame:
	var t := "dust_" + _biome if tone == "dust" else tone
	return fx.frame("sm/%d/%s" % [clampi(radius, 1, 10), t])


func scorch(radius: int, variant: int = 0) -> AtlasFrame:
	return fx.frame("sc/%d/%d" % [clampi(radius, 3, 12), variant % 4])


func beast_head(frame: int) -> AtlasFrame:
	return fx.frame("bh/%d" % frame)


func beast_segment(radius: int) -> AtlasFrame:
	return fx.frame("bs/%d" % radius)


func beast_mound(frame: int) -> AtlasFrame:
	return fx.frame("bm/%d" % frame)
