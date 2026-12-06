class_name SpriteBank
extends RefCounted
## Zugriff auf die gebackenen Sprites mit derselben Aufrufform wie die JS-`SpriteBank`
## (Schlüsselschema: tools/bake/sprites_page.js). Alle Methoden liefern einen `AtlasFrame`; für einen unbekannten Schlüssel
## den Platzhalter des Atlas (siehe `SpriteAtlas.frame`).
## `color_name` ist der Farbname eines Spielers (`"blue"`, `"red"` …, siehe `GfxPalette.TEAM_RAMPS`) und nicht zu verwechseln
## mit dem Bündnis (`PlayerState.team`); `crystal` ist die Kristallfarbe der Karte.

## Rauchton einer Wolke. `DUST` nimmt die Staubfarbe des Bioms (`set_biome`).
enum SmokeTone { SMOKE, CONCRETE, DUST }

var units: SpriteAtlas
var buildings: SpriteAtlas
var fx: SpriteAtlas
var _biome := "desert"
var _explosions: Dictionary = {}


func _init() -> void:
	units = SpriteAtlas.load_atlas("units")
	buildings = SpriteAtlas.load_atlas("buildings")
	fx = SpriteAtlas.load_atlas("fx")


## Biom für die Staubfarbe (`smoke(r, SmokeTone.DUST)`).
func set_biome(biome: String) -> void:
	_biome = biome


func vehicle(type: String, color_name: String, facing: int, frame: int = 0, variant: int = 0, crystal: String = "cyan") -> AtlasFrame:
	var key := "v/%s/%s/%d/%d/%d" % [type, color_name, facing, frame, variant]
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


func turret(type: String, color_name: String, facing: int) -> AtlasFrame:
	return units.frame("t/%s/%s/%d" % [type, color_name, facing])


func infantry(type: String, color_name: String, dir: int, frame: int) -> AtlasFrame:
	return units.frame("i/%s/%s/%d/%d" % [type, color_name, dir, frame])


func building(type: String, color_name: String, damaged: bool = false, powered: bool = true, crystal: String = "cyan") -> AtlasFrame:
	return buildings.frame("b/%s/%s/%d/%d/%s" % [type, color_name, 1 if damaged else 0, 1 if powered else 0, crystal])


## Drehende Gebäudeteile: turret, rturret, radar, citadel.
func head(type: String, color_name: String, facing: int) -> AtlasFrame:
	return buildings.frame("h/%s/%s/%d" % [type, color_name, facing])


## Mauer; `mask`: Nachbarn gleicher Besitzer als Bits, 1 = N, 2 = O, 4 = S, 8 = W (wie im JS).
func wall(color_name: String, mask: int, damaged: bool = false) -> AtlasFrame:
	return buildings.frame("w/%s/%d/%d" % [color_name, mask, 1 if damaged else 0])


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


## Rauchwolke mit Radius 1..10 (Atlas-Schlüssel `sm/<radius>/<ton>`; Staub heißt dort `dust_<biom>`).
func smoke(radius: int, tone: SmokeTone = SmokeTone.SMOKE) -> AtlasFrame:
	var tone_key: String
	match tone:
		SmokeTone.CONCRETE:
			tone_key = "concrete"
		SmokeTone.DUST:
			tone_key = "dust_" + _biome
		_:
			tone_key = "smoke"
	return fx.frame("sm/%d/%s" % [clampi(radius, 1, 10), tone_key])


func scorch(radius: int, variant: int = 0) -> AtlasFrame:
	return fx.frame("sc/%d/%d" % [clampi(radius, 3, 12), variant % 4])


func beast_head(frame: int) -> AtlasFrame:
	return fx.frame("bh/%d" % frame)


func beast_segment(radius: int) -> AtlasFrame:
	return fx.frame("bs/%d" % radius)


func beast_mound(frame: int) -> AtlasFrame:
	return fx.frame("bm/%d" % frame)
