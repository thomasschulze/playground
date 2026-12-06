class_name GameScreenPorts
extends RefCounted
## Die Schnittstellen, die das `GameScreenModel` von außen braucht (statt der ganzen `Services`-Tasche). Alle Felder haben
## Null-Objekt-Vorgaben, außer `painter` (für Pausenmenü und Textumbruch): Tests setzen nur, was sie prüfen.

var sounds: UiSounds = UiSounds.new()
var music: MusicPort = MusicPort.new()
var mission_audio: MissionAudioPort = MissionAudioPort.new()
var settings: SettingsPort = SettingsPort.new()
var progress: ProgressPort = ProgressPort.new()
var navigator: SceneNavigator = SceneNavigator.new()
var input: InputState = InputState.new()
## Zeichenmittel (der Pixel-Font steckt darin: `painter.font`)
var painter: UiPainter
## Weltansicht (Effekte, Radar); Null-Objekt ohne Renderer
var world_view: WorldViewPort = WorldViewPort.new()


func _init(ui_painter: UiPainter) -> void:
	painter = ui_painter
