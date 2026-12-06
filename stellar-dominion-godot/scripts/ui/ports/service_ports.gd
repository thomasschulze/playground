class_name ServicePorts
extends RefCounted
## Die Schnittstellen, die die Oberfläche von außen bekommt: Klang, Musik, Einsatzklang, Ansagen, Einstellungen, Fortschritt,
## Szenenwechsel und der gemeinsame Zeigerzustand. Alle Felder sind Null-Objekte, bis jemand echte Adapter einsetzt
## (die App) oder einen Rekorder (Tests). `Services.ports` hält eine Instanz für alle Szenen; der Spielbildschirm bekommt daraus
## seine eigenen `GameScreenPorts`.

var sounds: UiSounds = UiSounds.new()
var music: MusicPort = MusicPort.new()
var mission_audio: MissionAudioPort = MissionAudioPort.new()
var announcer: Announcer = Announcer.new()
var settings: SettingsPort = SettingsPort.new()
var progress: ProgressPort = ProgressPort.new()
var scenes: SceneNavigator = SceneNavigator.new()
## Zustand des Zeigers, den der Eingabeübersetzer der App pflegt (Spielfeld-Cursor, Kantenscrollen)
var input: InputState = InputState.new()
