class_name MissionInfo
extends RefCounted
## Typisierte Sicht auf einen `MissionDefs`-Eintrag für Oberfläche und Spielsitzung (Anzeigedaten und Kartengröße). Die rohe
## Definition für die Sim bleibt unverändert als `def` erhalten (`Sim.create_world(info.def, …)`). Gebaut wird sie einmal
## (`build_all`, hält `Services.missions`), nicht je Szene.

var id: int
var planet: String
var title: String
var biome: String
## Anzeigename des Bioms (z. B. „Wüstenwelt“)
var biome_name: String
## Lage auf der Galaxiekarte, beide Anteile 0..1
var galaxy_pos: Vector2
## Kantenlänge der Karte in Feldern
var map_size: int
## Briefingabsätze
var briefing: PackedStringArray
## Texte der Missionsziele
var objective_texts: PackedStringArray
## Hat die Mission ein Überlebensziel („Flotte trifft ein“)?
var has_survive_objective: bool
## Kurznamen der Gegnerfraktionen in Reihenfolge der Gegner
var enemy_names: PackedStringArray
## Rohe Definition (Eintrag aus `MissionDefs.MISSIONS`) für die Sim
var def: Dictionary


static func from_def(mission_def: Dictionary) -> MissionInfo:
	var info := MissionInfo.new()
	info.def = mission_def
	info.id = int(mission_def["id"])
	info.planet = String(mission_def["planet"])
	info.title = String(mission_def["title"])
	info.biome = String(mission_def["biome"])
	info.biome_name = String((BiomeDefs.BIOMES[info.biome] as Dictionary)["name"])
	var galaxy: Dictionary = mission_def["galaxy"]
	info.galaxy_pos = Vector2(float(galaxy["x"]), float(galaxy["y"]))
	info.map_size = int(mission_def["mapSize"])
	for paragraph: String in mission_def["briefing"]:
		info.briefing.append(paragraph)
	for objective: Dictionary in mission_def["objectives"]:
		info.objective_texts.append(String(objective["text"]))
		if objective["type"] == "survive":
			info.has_survive_objective = true
	for enemy: Dictionary in mission_def["enemies"]:
		var faction: String = enemy["faction"]
		info.enemy_names.append(String((FactionDefs.FACTIONS.get(faction, { "short": faction }) as Dictionary)["short"]))
	return info


## Alle Missionen in Kampagnenreihenfolge.
static func build_all() -> Array[MissionInfo]:
	var all: Array[MissionInfo] = []
	for mission_def: Dictionary in MissionDefs.MISSIONS:
		all.append(from_def(mission_def))
	return all
