class_name AudioDirector
extends Node
## Music with crossfades between areas and a small pool of sound effects.
## Missing files are skipped silently, so the game also runs before the audio is rendered.
## In the browser nothing plays before the first click or key press (autoplay rules): music asked
## for earlier is remembered and starts with that first input.

const MUSIC := {
	"lab": "res://assets/audio/music/chronos_theme.ogg",
	"cockpit": "res://assets/audio/music/chronos_theme.ogg",
	"title": "res://assets/audio/music/chronos_theme.ogg",
}
const SFX_DIR := "res://assets/audio/sfx/%s.%s"

var muted := false:
	set(value):
		muted = value
		AudioServer.set_bus_mute(AudioServer.get_bus_index("Master"), muted)

var _music: Array[AudioStreamPlayer] = []
var _active := 0
var _current_path := ""
var _sfx: Array[AudioStreamPlayer] = []
var _unlocked := not OS.has_feature("web")
var _pending_music := ""


func _ready() -> void:
	for i in 2:
		var p := AudioStreamPlayer.new()
		p.volume_db = -80.0
		add_child(p)
		_music.append(p)
	for i in 6:
		var s := AudioStreamPlayer.new()
		add_child(s)
		_sfx.append(s)


## Music for a scene id ("lab", "cockpit", "urwald.lichtung" → area); areas without a theme fade out.
func music_for_scene(scene_id: String) -> void:
	var area := scene_id.split(".")[0]
	play_music(MUSIC.get(area, ""))


func play_music(path: String, fade := 1.5) -> void:
	if not _unlocked:
		_pending_music = path
		return
	if path == _current_path:
		return
	_current_path = path
	var old := _music[_active]
	_active = 1 - _active
	var new := _music[_active]
	var tw := create_tween().set_parallel(true)
	tw.tween_property(old, "volume_db", -80.0, fade)
	if not path.is_empty() and ResourceLoader.exists(path):
		var stream := load(path) as AudioStream
		if stream is AudioStreamOggVorbis:
			(stream as AudioStreamOggVorbis).loop = true
		new.stream = stream
		new.volume_db = -40.0
		new.play()
		tw.tween_property(new, "volume_db", -6.0, fade)
	tw.chain().tween_callback(old.stop)


func play_sfx(name: String, volume_db := 0.0, pitch := 1.0) -> void:
	if not _unlocked:
		return
	var path := ""
	for ext in ["ogg", "wav"]:
		if ResourceLoader.exists(SFX_DIR % [name, ext]):
			path = SFX_DIR % [name, ext]
			break
	if path.is_empty():
		return
	for p in _sfx:
		if not p.playing:
			p.stream = load(path)
			p.volume_db = volume_db
			p.pitch_scale = pitch
			p.play()
			return


func _input(event: InputEvent) -> void:
	if _unlocked or not event.is_pressed():
		return
	if event is InputEventMouseButton or event is InputEventKey or event is InputEventScreenTouch:
		_unlocked = true
		set_process_input(false)
		play_music(_pending_music)
