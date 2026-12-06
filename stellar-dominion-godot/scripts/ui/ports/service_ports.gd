class_name ServicePorts
extends RefCounted
## Die Schnittstellen, die die Oberfläche von außen bekommt: Klang, Musik, Einsatzansagen, Einstellungen, Fortschritt,
## Szenenwechsel und der gemeinsame Zeigerzustand. Alle Felder sind Null-Objekte, bis jemand echte Adapter einsetzt
## (die App) oder einen Rekorder (Tests). Basis von `Services` (alle Szenen) und `GameScreenPorts` (Spielbildschirm).

var sounds: UiSounds = UiSounds.new()
var music: MusicPort = MusicPort.new()
var mission_audio: MissionAudioPort = MissionAudioPort.new()
var settings: SettingsPort = SettingsPort.new()
var progress: ProgressPort = ProgressPort.new()
var scenes: SceneNavigator = SceneNavigator.new()
## Zustand des Zeigers, den der Eingabeübersetzer der App pflegt (Spielfeld-Cursor, Kantenscrollen)
var input: InputState = InputState.new()


## Übernimmt alle Ports von `other` (dieselben Objekte, keine Kopien).
func take_ports_from(other: ServicePorts) -> void:
	sounds = other.sounds
	music = other.music
	mission_audio = other.mission_audio
	settings = other.settings
	progress = other.progress
	scenes = other.scenes
	input = other.input
