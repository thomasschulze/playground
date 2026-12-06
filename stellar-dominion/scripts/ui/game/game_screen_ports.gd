class_name GameScreenPorts
extends RefCounted
## Die Schnittstellen des Spielbildschirms (`GameScreenModel`): nur das, was Modell, Steuerung, Seitenleiste und Pausenmenü brauchen,
## nicht die ganze `Services`-Tasche. Alle Felder haben Null-Objekt-Vorgaben, außer `painter` (für das Pausenmenü): Tests setzen
## nur, was sie prüfen. Die Teile bekommen daraus ihre konkreten Abhängigkeiten (`PauseMenu(painter, sounds, settings, world)`,
## `CameraScroller(camera, input, settings)`); der Controller liest `sounds`, `announcer`, `input` und `settings`.

## Bedienklänge und Quittierungen (Steuerung, Seitenleiste, Pausenmenü)
var sounds: UiSounds = UiSounds.new()
## Ansagen bei Fehlern (Bauen, Platzieren, Entfalten)
var announcer: Announcer = Announcer.new()
## Einsatzklang: Lebenszyklus und Ereignisse des Klang-Directors, Untertitel (nur das Modell)
var mission_audio: MissionAudioPort = MissionAudioPort.new()
## Biom-Musik beim Start (nur das Modell)
var music: MusicPort = MusicPort.new()
## Einstellungen (Tempo, Scrollen, Optionen im Pausenmenü)
var settings: SettingsPort = SettingsPort.new()
## Kampagnenfortschritt (Missionsende)
var progress: ProgressPort = ProgressPort.new()
## Szenenwechsel (Neustart, Aufgeben, Nachbesprechung)
var scenes: SceneNavigator = SceneNavigator.new()
## Zeigerzustand (Spielfeld-Cursor, Kantenscrollen), nur lesen
var input: InputState = InputState.new()
## Zeichenmittel (Pausenmenü); gemessen und umbrochen wird über `text`, nicht über den Pixel-Font im Painter
var painter: UiPainter
## Textbreite und Zeilenumbruch (Nachrichtenprotokoll); Null-Objekt ohne Umbruch
var text: TextMetricsPort = TextMetricsPort.new()
## Weltansicht (Effekte, Radar); Null-Objekt ohne Renderer
var world_view: WorldViewPort = WorldViewPort.new()


func _init(ui_painter: UiPainter = null) -> void:
	painter = ui_painter


## Die Ports des Spielbildschirms aus den gemeinsamen `ServicePorts` (dieselben Objekte, keine Kopien) plus Zeichenmittel,
## Textmessung und Weltansicht.
static func from_services(shared: ServicePorts, ui_painter: UiPainter, text_metrics: TextMetricsPort, view: WorldViewPort) -> GameScreenPorts:
	var ports := GameScreenPorts.new(ui_painter)
	ports.sounds = shared.sounds
	ports.announcer = shared.announcer
	ports.mission_audio = shared.mission_audio
	ports.music = shared.music
	ports.settings = shared.settings
	ports.progress = shared.progress
	ports.scenes = shared.scenes
	ports.input = shared.input
	ports.text = text_metrics
	ports.world_view = view
	return ports
