extends Node
## Autoload "App": Composition Root (Port von app/App.js). Baut Einstellungen, Fortschritt, Audio, Eingabe, Szenenmanager und
## Cursor-Ebene auf, treibt pro Frame Eingabe und Szene und übersetzt Fenster-Ereignisse (Fokus, Zeiger verlässt Fenster).
## Kommandozeile (nach `--`): `--scene=<name>` (Startszene), `--mission=N`, `--back=<szene>`, `--shot=<szene>` (Screenshot-Werkzeug,
## siehe `scripts/app/dev/shot_director.gd`), `--fresh` (Einstellungen/Fortschritt in eigenen Dateien statt in den Spielständen).
##
## Das Spieltempo (60-Hz-Akkumulator, Tempo +/-) steckt im `GameScreenModel` (`GameLoop`); hier läuft nur die Frame-Zeit.

## Einstellungen, die den Audiodienst betreffen
const AUDIO_KEYS := [SettingsPort.MASTER, SettingsPort.MUSIC, SettingsPort.SFX, SettingsPort.VOICE, SettingsPort.VOICE_ENABLED]

var cmdline: Dictionary = {}
var settings: Settings
var progress: CampaignProgress
var audio: AudioService
var services: Services
var mapper: InputMapper
var scenes: SceneManager

var _scene_host: Node2D
var _overlay: CanvasLayer
var _ephemeral: bool = false


func _ready() -> void:
	cmdline = parse_args(OS.get_cmdline_user_args())


## `--key=value` und `--flag` → Dictionary (Flags erhalten den Wert `true`).
static func parse_args(args: PackedStringArray) -> Dictionary:
	var result := {}
	for arg in args:
		if not arg.begins_with("--"):
			continue
		var body := arg.substr(2)
		var eq := body.find("=")
		if eq < 0:
			result[body] = true
		else:
			result[body.substr(0, eq)] = body.substr(eq + 1)
	return result


## Szenenparameter aus der Kommandozeile (`--mission`, `--back`). Beispieldaten für die Nachbesprechung gibt es nur im
## Entwicklungswerkzeug (`scripts/app/dev`); hier bleibt `DEBRIEF` leer.
static func scene_params(args: Dictionary, scene_name: StringName) -> Dictionary:
	var mission_id := int(args.get("mission", 1))
	if [SceneNames.BRIEFING, SceneNames.LANDING, SceneNames.GAME].has(scene_name):
		return MissionParams.to_params(mission_id)
	if [SceneNames.OPTIONS, SceneNames.HELP, SceneNames.CREDITS].has(scene_name):
		return BackParams.to_params(StringName(String(args.get("back", SceneNames.TITLE))))
	return {}


## Sind die Dienste aufgebaut (nach `setup`/`start`)?
func is_set_up() -> bool:
	return scenes != null


## Baut alle Dienste auf (einmalig). `ephemeral`: Einstellungen und Fortschritt in eigenen Dateien, damit Entwicklungswerkzeuge
## und `--fresh` den echten Spielstand nicht verändern. Ein erneuter Aufruf mit anderem Wert wird ignoriert und gewarnt.
func setup(ephemeral: bool = false) -> void:
	if is_set_up():
		if ephemeral != _ephemeral:
			push_warning("App.setup: bereits aufgebaut (ephemeral=%s), neuer Wert %s wird ignoriert" % [_ephemeral, ephemeral])
		return
	_ephemeral = ephemeral
	settings = Settings.new("user://dev_settings.cfg" if ephemeral else Settings.DEFAULT_PATH)
	var ids: Array[int] = []
	for m: Dictionary in MissionDefs.MISSIONS:
		ids.append(int(m["id"]))
	progress = CampaignProgress.new(ids, "user://dev_progress.cfg" if ephemeral else CampaignProgress.DEFAULT_PATH)
	audio = AudioService.create()
	audio.name = "Audio"
	add_child(audio)
	audio.apply_settings(_volumes_of(settings), settings.voice_enabled)
	settings.changed.connect(_on_setting_changed)
	var input := InputState.new()
	mapper = InputMapper.new(input)
	_scene_host = Node2D.new()
	_scene_host.name = "Scenes"
	add_child(_scene_host)
	scenes = SceneManager.new(_scene_host, mapper, _build_scene)
	var ports := ServicePorts.new()
	ports.sounds = ServiceUiSounds.new(audio)
	ports.music = ServiceMusicPort.new(audio)
	ports.mission_audio = ServiceMissionAudio.new(audio)
	ports.settings = settings
	ports.progress = progress
	ports.scenes = scenes
	ports.input = input
	var storage := Services.Storage.PERSISTENT if settings.last_save_succeeded and progress.last_save_succeeded else Services.Storage.NOT_PERSISTENT
	services = Services.create(ports, Services.TitleStart.WAIT_FOR_INPUT if OS.has_feature("web") else Services.TitleStart.DIRECT, storage)
	_overlay = CanvasLayer.new()
	_overlay.layer = 100
	add_child(_overlay)
	_overlay.add_child(CursorLayer.new(services, scenes))
	Input.mouse_mode = Input.MOUSE_MODE_HIDDEN


## Startet die Oberfläche mit einer Szene (Standard: Titel). `ephemeral`: siehe `setup`.
func start(first_scene: StringName = SceneNames.TITLE, params: Dictionary = {}, ephemeral: bool = false) -> void:
	setup(ephemeral)
	scenes.go_to_immediately(first_scene, params)


func _build_scene(scene_name: StringName, params: Dictionary) -> UiScene:
	return SceneFactory.create(scene_name, params, services)


func _process(delta: float) -> void:
	if not is_set_up():
		return
	mapper.update(delta)
	scenes.update(delta)


func _input(event: InputEvent) -> void:
	if is_set_up():
		mapper.handle_input(event)


func _notification(what: int) -> void:
	if not is_set_up():
		return
	match what:
		NOTIFICATION_APPLICATION_FOCUS_OUT, NOTIFICATION_WM_WINDOW_FOCUS_OUT:
			mapper.on_focus_lost()
		NOTIFICATION_WM_MOUSE_EXIT:
			mapper.on_pointer_left()


func _on_setting_changed(key: String, _value: Variant) -> void:
	if AUDIO_KEYS.has(key):
		audio.apply_settings(_volumes_of(settings), settings.voice_enabled)


static func _volumes_of(source: SettingsPort) -> Volumes:
	return Volumes.new(source.master, source.music, source.sfx, source.voice)
