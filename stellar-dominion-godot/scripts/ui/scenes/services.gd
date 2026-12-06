class_name Services
extends RefCounted
## Alles, was die Szenen von der App bekommen (JS: `Services`). Der Standardkonstruktor ist reine Datenhaltung ohne Datei-E/A:
## Klang, Einstellungen, Fortschritt und Szenenwechsel sind Null-Objekte, Zeichenmittel fehlen. Die App baut ihre Instanz mit
## `Services.create(...)` vollständig auf, Tests mit `Services.for_tests()` (echte Zeichenmittel, Null-Objekt-Ports).
## Danach werden die Felder nicht mehr ersetzt.

var sounds: UiSounds = UiSounds.new()
var music: MusicPort = MusicPort.new()
var mission_audio: MissionAudioPort = MissionAudioPort.new()
var settings: SettingsPort = SettingsPort.new()
var progress: ProgressPort = ProgressPort.new()
var scenes: SceneNavigator = SceneNavigator.new()
## Zustand des Zeigers, den der Eingabeübersetzer der App pflegt (Spielfeld-Cursor, Kantenscrollen)
var input: InputState = InputState.new()
## Gemeinsame Zeichenmittel (einmal geladen)
var font: PixelFont
var painter: UiPainter
var sprites: SpriteBank
var cursors: UiCursors
var icons: SpriteAtlas
## Alle Missionen in Kampagnenreihenfolge
var missions: Array = MissionDefs.MISSIONS
## Zeigt der Titel zuerst „Taste drücken“ (Web: der Browser gibt den Ton erst nach einer Eingabe frei)?
var start_gate: bool = false
## Bleiben Einstellungen und Fortschritt über den Neustart erhalten?
var storage_persistent: bool = true


## Baut die Dienste der App: lädt die Zeichenmittel (Dateien!) und übernimmt die Ports unverändert.
## `storage_ok`: konnten Einstellungen und Fortschritt gespeichert werden (sonst warnen Titel und Optionen).
static func create(ui_sounds: UiSounds, ui_music: MusicPort, ui_mission_audio: MissionAudioPort, ui_settings: SettingsPort,
		ui_progress: ProgressPort, navigator: SceneNavigator, input_state: InputState, with_start_gate: bool,
		storage_ok: bool) -> Services:
	var services := _with_drawing_tools()
	services.sounds = ui_sounds
	services.music = ui_music
	services.mission_audio = ui_mission_audio
	services.settings = ui_settings
	services.progress = ui_progress
	services.scenes = navigator
	services.input = input_state
	services.start_gate = with_start_gate
	services.storage_persistent = storage_ok
	return services


## Dienste für Tests ohne eigene Ports: echte Zeichenmittel, alle Ports sind Null-Objekte. Tests mit Klang-Rekorder o. Ä. rufen `create` auf.
static func for_tests() -> Services:
	return _with_drawing_tools()


static func _with_drawing_tools() -> Services:
	var services := Services.new()
	services.font = PixelFont.new()
	services.painter = UiPainter.new(services.font)
	services.sprites = SpriteBank.new()
	services.cursors = UiCursors.new()
	services.icons = SpriteAtlas.load_atlas("icons")
	return services


## Missions-Definition zu einer Id; bei unbekannter Id Fehlermeldung und leeres Dictionary.
func mission(id: int) -> Dictionary:
	for m: Dictionary in missions:
		if int(m["id"]) == id:
			return m
	push_error("Unbekannte Mission: %d" % id)
	return {}
