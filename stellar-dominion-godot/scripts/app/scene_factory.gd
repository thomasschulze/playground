class_name SceneFactory
extends RefCounted
## Register aller Szenen und ihre Fabrik (JS: Registrierung der Szenen in app/App.js). `REGISTRY` ist die einzige Stelle,
## die festlegt, welche Szenen es gibt; `SceneManager`, `Boot` und die Tests leiten daraus ab.

## Szenenname (`SceneNames`) → Szenenklasse. Jede Szene hat den Konstruktor `(services: Services, params: Dictionary)`.
static var REGISTRY: Dictionary = {
	SceneNames.TITLE: TitleScene,
	SceneNames.GALAXY: GalaxyScene,
	SceneNames.BRIEFING: BriefingScene,
	SceneNames.LANDING: LandingScene,
	SceneNames.GAME: GameScene,
	SceneNames.DEBRIEF: DebriefScene,
	SceneNames.MISSION_SELECT: MissionSelectScene,
	SceneNames.OPTIONS: OptionsScene,
	SceneNames.HELP: HelpScene,
	SceneNames.CREDITS: CreditsScene,
	SceneNames.ENDING: EndingScene,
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


## Liefert die neue Szene oder `null` bei unbekanntem Namen.
static func create(scene_name: StringName, params: Dictionary, services: Services) -> UiScene:
	if not has_scene(scene_name):
		push_error("Unbekannte Szene: %s" % scene_name)
		return null
	var scene_class: GDScript = REGISTRY[scene_name]
	return scene_class.new(services, params) as UiScene
