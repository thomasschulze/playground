class_name SceneFactory
extends RefCounted
## Register aller Szenen und ihre Fabrik (JS: Registrierung der Szenen in app/App.js). `REGISTRY` ist die einzige Stelle,
## die festlegt, welche Szenen es gibt; `SceneManager`, `Boot` und die Tests leiten daraus ab.

## Szenenname (`SceneNames`) → `SceneEntry` (Szenenklasse und Art der Parameter). Jede Szene hat den Konstruktor
## `(services: Services, params: Dictionary)`.
static var REGISTRY: Dictionary = {
	SceneNames.TITLE: SceneEntry.new(TitleScene),
	SceneNames.GALAXY: SceneEntry.new(GalaxyScene),
	SceneNames.BRIEFING: SceneEntry.new(BriefingScene, SceneEntry.Params.MISSION),
	SceneNames.LANDING: SceneEntry.new(LandingScene, SceneEntry.Params.MISSION),
	SceneNames.GAME: SceneEntry.new(GameScene, SceneEntry.Params.MISSION),
	SceneNames.DEBRIEF: SceneEntry.new(DebriefScene),
	SceneNames.MISSION_SELECT: SceneEntry.new(MissionSelectScene),
	SceneNames.OPTIONS: SceneEntry.new(OptionsScene, SceneEntry.Params.BACK),
	SceneNames.HELP: SceneEntry.new(HelpScene, SceneEntry.Params.BACK),
	SceneNames.CREDITS: SceneEntry.new(CreditsScene, SceneEntry.Params.BACK),
	SceneNames.ENDING: SceneEntry.new(EndingScene),
}

## Frühere Schreibweisen, die die Kommandozeile (`--scene=`) weiter annimmt.
const LEGACY_NAMES := {
	"missionSelect": SceneNames.MISSION_SELECT,
}


static func has_scene(scene_name: StringName) -> bool:
	return REGISTRY.has(scene_name)


## Alle bekannten Szenennamen (für Fehlermeldungen und Tests).
static func scene_names() -> Array[StringName]:
	var names: Array[StringName] = []
	for scene_name: StringName in REGISTRY:
		names.append(scene_name)
	return names


## Szenenname zu einer Eingabe der Kommandozeile (aktuelle oder frühere Schreibweise); leer, wenn unbekannt.
static func resolve(raw_name: String) -> StringName:
	if LEGACY_NAMES.has(raw_name):
		return LEGACY_NAMES[raw_name]
	var scene_name := StringName(raw_name)
	return scene_name if has_scene(scene_name) else &""


## Liefert die neue Szene oder `null` bei unbekanntem Namen oder wenn die Szene nicht gebaut werden kann (das Spiel
## braucht die Geländedateien seiner Mission); die bisherige Szene bleibt dann stehen (`SceneManager`).
static func create(scene_name: StringName, params: Dictionary, services: Services) -> UiScene:
	if not has_scene(scene_name):
		push_error("Unbekannte Szene: %s" % scene_name)
		return null
	if scene_name == SceneNames.GAME:
		var mission_id := MissionParams.from_dict(params).mission_id
		if not TerrainAssets.exists(mission_id):
			push_error("Spiel nicht startbar: Geländedateien der Mission %d fehlen (%s)" % [mission_id, TerrainAssets.directory_for(mission_id)])
			return null
	var entry: SceneEntry = REGISTRY[scene_name]
	return entry.scene_class.new(services, params) as UiScene


## Startparameter einer Szene aus der Kommandozeile (`--mission=N`, `--back=<szene>`), je nach Parameterart ihres Eintrags.
## Beispieldaten für die Nachbesprechung gibt es nur im Entwicklungswerkzeug (`scripts/app/dev`); hier bleiben Szenen ohne
## Parameterart (und unbekannte Szenen) leer.
static func params_from_args(args: Dictionary, scene_name: StringName) -> Dictionary:
	if not has_scene(scene_name):
		return {}
	match (REGISTRY[scene_name] as SceneEntry).params:
		SceneEntry.Params.MISSION:
			return MissionParams.to_params(int(args.get("mission", 1)))
		SceneEntry.Params.BACK:
			return BackParams.to_params(StringName(String(args.get("back", SceneNames.TITLE))))
	return {}
