class_name EntityClass
extends RefCounted
## Klassifikation von Einheiten- und Gebäudetypen anhand ihrer Definition (`UnitDefs.UNITS[typ]`, `BuildingDefs.BUILDINGS[typ]`),
## ohne Instanz: überall, wo nur der Typschlüssel oder ein Ereignis (`entityType`) vorliegt, und für die Flags von `Unit`/`Building`
## (die ihre Felder in `_init` aus diesen Funktionen ableiten, damit es genau eine Lesart gibt). Liegt in `data`, damit gfx und audio
## die Regeln ohne Sim-Klassen nutzen können. Leere Definition (unbekannter Typ) → alles `false`.

## Bewegungsklassen (`def["move"]`).
const MOVE_FOOT := &"foot"
const MOVE_WHEEL := &"wheel"
const MOVE_TRACK := &"track"
const MOVE_BEAST := &"beast"
const MOVE_AIR := &"air"


# ---- Einheiten ----

## Bewegungsklasse (`MOVE_*`) oder `&""` bei leerer Definition.
static func move_class(def: Dictionary) -> StringName:
	return StringName(def.get("move", ""))


static func is_air(def: Dictionary) -> bool:
	return move_class(def) == MOVE_AIR


## Infanterie (Fußtruppen).
static func is_infantry(def: Dictionary) -> bool:
	return move_class(def) == MOVE_FOOT


## Rad- oder Kettenfahrzeug.
static func is_vehicle(def: Dictionary) -> bool:
	var move := move_class(def)
	return move == MOVE_WHEEL or move == MOVE_TRACK


static func _special(def: Dictionary) -> Variant:
	return def.get("special")


static func is_harvester(def: Dictionary) -> bool:
	return _special(def) == "harvest"


## Entfaltet sich zu einem Gebäude (MBF).
static func is_deployer(def: Dictionary) -> bool:
	return _special(def) == "deploy"


## Übernimmt feindliche Gebäude (Techniker).
static func is_capturer(def: Dictionary) -> bool:
	return _special(def) == "capture"


## Planetenbestie (eigenes System).
static func is_beast(def: Dictionary) -> bool:
	return _special(def) == "beast"


static func is_dropship(def: Dictionary) -> bool:
	return _special(def) == "dropship"


## Von einem eigenen System gesteuert (Bestie, Landungsschiff): nie wählbar oder befehlbar.
static func is_scripted(def: Dictionary) -> bool:
	return def.get("scripted", false) == true


static func is_untargetable(def: Dictionary) -> bool:
	return def.get("untargetable", false) == true


# ---- Gebäude ----

## Mauer: zählt nicht als Basisgebäude (Platzierungsreichweite, Basismitte, Ziele).
static func is_wall(def: Dictionary) -> bool:
	return def.get("wall", false) == true


## Einheiten können das Gebäude überqueren (Teile des Fußabdrucks bleiben begehbar).
static func is_walkable(def: Dictionary) -> bool:
	return def.get("walkable", false) == true


## Hat einen Entladeplatz für Erntefahrzeuge (Raffinerie).
static func has_dock(def: Dictionary) -> bool:
	return def.has("dock")


## Reparaturplattform.
static func is_repair_pad(def: Dictionary) -> bool:
	return _special(def) == "repair"


## Radarstation (schaltet Minikarte und Radar frei).
static func is_radar(def: Dictionary) -> bool:
	return _special(def) == "radar"


## Bauhof oder HQ: Ankerpunkt der Basis (`SimWorld.base_center`).
static func is_base_anchor(def: Dictionary) -> bool:
	return def.get("produces") == "structure" or def.get("hq", false) == true
