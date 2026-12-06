class_name SceneFactory
extends RefCounted
## Baut die Szene zu einem Namen aus `SceneNames` (JS: Registrierung der Szenen in app/App.js).


## Liefert die neue Szene oder `null` bei unbekanntem Namen.
static func create(scene_name: StringName, params: Dictionary, services: Services) -> UiScene:
	match scene_name:
		SceneNames.TITLE: return TitleScene.new(services, params)
		SceneNames.GALAXY: return GalaxyScene.new(services, params)
		SceneNames.BRIEFING: return BriefingScene.new(services, params)
		SceneNames.LANDING: return LandingScene.new(services, params)
		SceneNames.GAME: return GameScene.new(services, params)
		SceneNames.DEBRIEF: return DebriefScene.new(services, params)
		SceneNames.MISSION_SELECT: return MissionSelectScene.new(services, params)
		SceneNames.OPTIONS: return OptionsScene.new(services, params)
		SceneNames.HELP: return HelpScene.new(services, params)
		SceneNames.CREDITS: return CreditsScene.new(services, params)
		SceneNames.ENDING: return EndingScene.new(services, params)
	push_error("Unbekannte Szene: %s" % scene_name)
	return null
