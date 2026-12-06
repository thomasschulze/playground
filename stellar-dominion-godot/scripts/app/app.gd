extends Node
## Autoload "App": Composition Root (Port von app/App.js). Baut Einstellungen, Fortschritt, Audio, Eingabe, Szenenmanager und
## Cursor-Ebene auf, treibt pro Frame Eingabe und Szene und übersetzt Fenster-Ereignisse (Fokus, Zeiger verlässt Fenster).
## Kommandozeile (nach `--`): `--scene=<name>` (Startszene), `--mission=N`, `--back=<szene>`, `--shot=<szene>` (Screenshot-Werkzeug,
## siehe `ShotDirector`), `--fresh` (Einstellungen/Fortschritt in eigenen Dateien statt in den Spielständen).
##
## Das Spieltempo (60-Hz-Akkumulator, Tempo +/-) steckt im `GameScreenModel` (`GameLoop`); hier läuft nur die Frame-Zeit.

var cmdline: Dictionary = {}
var settings: Settings
var progress: CampaignProgress
var audio: AudioService
var services: Services
var mapper: InputMapper
var scenes: SceneManager

var _scene_host: Node2D
var _overlay: CanvasLayer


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


## Szenenparameter aus der Kommandozeile (`--mission`, `--back`); für Nachbesprechung und Ende ein Beispiel-Ergebnis.
static func scene_params(args: Dictionary, scene_name: StringName) -> Dictionary:
	var params := {}
	var mission_id := int(args.get("mission", 1))
	if [SceneNames.BRIEFING, SceneNames.LANDING, SceneNames.GAME].has(scene_name):
		params["missionId"] = mission_id
	if [SceneNames.OPTIONS, SceneNames.HELP, SceneNames.CREDITS].has(scene_name):
		params["back"] = StringName(String(args.get("back", SceneNames.TITLE)))
	if scene_name == SceneNames.DEBRIEF:
		params = {
			"missionId": mission_id, "won": not args.has("lost"), "rating": 2, "time": 754.0, "reason": "",
			"stats": { "unitsBuilt": 24, "unitsLost": 6, "unitsKilled": 31, "buildingsBuilt": 12, "buildingsLost": 1, "buildingsKilled": 7, "harvested": 12400.0 },
		}
	return params


func is_running() -> bool:
	return scenes != null


## Baut alle Dienste auf (einmalig). `ephemeral`: Einstellungen und Fortschritt in eigenen Dateien, damit Entwicklungswerkzeuge
## den echten Spielstand nicht verändern.
func setup(ephemeral: bool = false) -> void:
	if is_running():
		return
	settings = Settings.new("user://dev_settings.cfg" if ephemeral else Settings.DEFAULT_PATH)
	var ids: Array[int] = []
	for m: Dictionary in MissionDefs.MISSIONS:
		ids.append(int(m["id"]))
	progress = CampaignProgress.new(ids, "user://dev_progress.cfg" if ephemeral else CampaignProgress.DEFAULT_PATH)
	audio = AudioService.new()
	audio.name = "Audio"
	add_child(audio)
	_apply_audio_settings()
	settings.changed.connect(_on_setting_changed)
	services = Services.new()
	services.audio = AudioServicePort.new(audio)
	services.settings = settings
	services.progress = progress
	services.storage_persistent = settings.persistent and progress.persistent
	services.start_gate = OS.has_feature("web")
	mapper = InputMapper.new()
	mapper.state = services.input
	_scene_host = Node2D.new()
	_scene_host.name = "Scenes"
	add_child(_scene_host)
	scenes = SceneManager.new(_scene_host, mapper, services)
	services.scenes = scenes
	_overlay = CanvasLayer.new()
	_overlay.layer = 100
	add_child(_overlay)
	_overlay.add_child(CursorLayer.new(services, scenes))
	Input.mouse_mode = Input.MOUSE_MODE_HIDDEN


## Startet die Oberfläche mit einer Szene (Standard: Titel).
func start(first_scene: StringName = SceneNames.TITLE, params: Dictionary = {}) -> void:
	setup(cmdline.has("fresh") or cmdline.has("shot"))
	scenes.go(first_scene, params, true)


func _process(delta: float) -> void:
	if not is_running():
		return
	mapper.update(delta)
	scenes.update(delta)


func _input(event: InputEvent) -> void:
	if is_running():
		mapper.handle_input(event)


func _notification(what: int) -> void:
	if not is_running():
		return
	match what:
		NOTIFICATION_APPLICATION_FOCUS_OUT, NOTIFICATION_WM_WINDOW_FOCUS_OUT:
			mapper.focus_lost()
		NOTIFICATION_WM_MOUSE_EXIT:
			mapper.pointer_left()


func _on_setting_changed(key: String, _value: Variant) -> void:
	if ["master", "music", "sfx", "voice", "voiceEnabled"].has(key):
		_apply_audio_settings()


func _apply_audio_settings() -> void:
	var volumes := Volumes.new(float(settings.get_value("master")), float(settings.get_value("music")),
			float(settings.get_value("sfx")), float(settings.get_value("voice")))
	audio.apply_settings(volumes, bool(settings.get_value("voiceEnabled")))
