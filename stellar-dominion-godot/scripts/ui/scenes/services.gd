class_name Services
extends RefCounted
## Alles, was die Szenen von der App bekommen (JS: `Services`). Die App baut genau eine Instanz; Tests bauen eine mit
## Attrappen (`UiAudioPort`, `ProgressPort`, `SceneNavigator` tun nichts).

var audio: UiAudioPort = UiAudioPort.new()
var settings: SettingsPort = SettingsPort.new()
var progress: ProgressPort = ProgressPort.new()
var scenes: SceneNavigator = SceneNavigator.new()
## Gemeinsame Zeichenmittel (einmal geladen)
var font: PixelFont
var painter: UiPainter
var sprites: SpriteBank
var cursors: UiCursors
var icons: SpriteAtlas
## Zustand des Zeigers, den der Eingabeübersetzer der App pflegt (Spielfeld-Cursor, Kantenscrollen)
var input: InputState = InputState.new()
## Alle Missionen in Kampagnenreihenfolge
var missions: Array = MissionDefs.MISSIONS
## Zeigt der Titel zuerst „Taste drücken“ (Web: der Browser gibt den Ton erst nach einer Eingabe frei)?
var start_gate: bool = false
## Bleiben Einstellungen und Fortschritt über den Neustart erhalten?
var storage_persistent: bool = true


func _init() -> void:
	font = PixelFont.new()
	painter = UiPainter.new(font)
	sprites = SpriteBank.new()
	cursors = UiCursors.new()
	icons = SpriteAtlas.load_atlas("icons")


## Missions-Definition zu einer Id (leeres Dictionary, wenn unbekannt).
func mission(id: int) -> Dictionary:
	for m: Dictionary in missions:
		if int(m["id"]) == id:
			return m
	return {}
