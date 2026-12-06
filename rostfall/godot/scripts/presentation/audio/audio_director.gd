class_name AudioDirector
extends Node
## Spielereignisse → gebackene Effekte (wireAudio in src/main.js). Hört auf GameEvents und das Fenster-Öffnen, spielt WAVs aus
## assets/generated/audio/sfx über den SFX-Bus und steuert die Musik je Gebiet. Die Logik kennt den Ton nicht.

const SFX_DIR := "res://assets/generated/audio/sfx/"
const POOL_SIZE := 10
const STEP_VARIANTS := 3

var _game: Game
var _scope := SignalScope.new()
var _pool: Array[AudioStreamPlayer] = []
var _cache := {}  # Name → AudioStream oder null (fehlt)
var _rng := RandomNumberGenerator.new()
var _music: MusicDirector
var played: Array[String] = []  ## Protokoll der letzten Effektnamen (für Tests und Fehlersuche)


func _init(game: Game) -> void:
	_game = game
	_rng.randomize()
	AudioBuses.ensure()
	for i in POOL_SIZE:
		var p := AudioStreamPlayer.new()
		p.bus = AudioBuses.SFX
		add_child(p)
		_pool.append(p)
	_music = MusicDirector.new()
	add_child(_music)
	var e := game.events
	_scope.bind(e.sfx, play)
	_scope.bind(e.hit, _on_hit)
	_scope.bind(e.miss, func(_p: Dictionary) -> void: play("miss"))
	_scope.bind(e.attack, _on_attack)
	_scope.bind(e.death, _on_death)
	_scope.bind(e.move, _on_move)
	_scope.bind(e.levelup, func(_p: Dictionary) -> void: play("levelup"))
	_scope.bind(e.alert, func(_p: Dictionary) -> void: play("alert"))
	_scope.bind(e.skillused, func(_p: Dictionary) -> void: play("skill"))
	_scope.bind(e.fx, _on_fx)
	_scope.bind(e.chestopen, func(_p: Dictionary) -> void: play("pickup"))
	_scope.bind(e.levelchanged, func(p: Dictionary) -> void: _music.start((p["level"] as Level).biome))
	_scope.bind(e.victory, func(_p: Dictionary) -> void: play("victory"))


func _exit_tree() -> void:
	_scope.release()


## Optionen aus dem Store: {sfx, music, mute, …}.
func apply_options(o: Dictionary) -> void:
	AudioBuses.apply(float(o.get("sfx", 0.6)), float(o.get("music", 0.35)), bool(o.get("mute", false)))


func play(sfx_name: String) -> void:
	var stream := _stream(sfx_name)
	played.append(sfx_name)
	if played.size() > 32:
		played.pop_front()
	if stream == null:
		return
	for p in _pool:
		if not p.playing:
			p.stream = stream
			p.play()
			return
	_pool[0].stream = stream  # alles belegt: ältesten Effekt verdrängen
	_pool[0].play()


func current_biome() -> String:
	return _music.biome()


func _stream(sfx_name: String) -> AudioStream:
	if not _cache.has(sfx_name):
		var path := SFX_DIR + sfx_name + ".wav"
		_cache[sfx_name] = load(path) if ResourceLoader.exists(path) else null
	return _cache[sfx_name]


# ------------------------------------------------------------------------------- Ereignisse

func _on_hit(p: Dictionary) -> void:
	if p.get("dot", false):
		return
	if p["target"] == _game.player:
		play("hurt")
	else:
		play("crit" if p.get("crit", false) else "hit")


func _on_attack(p: Dictionary) -> void:
	if p.get("projectile") == "zap" or p.get("element") == "elektro":
		play("zap")
	elif p.get("kind") == "ranged":
		play("shot")
	elif p.get("kind") == "throw":
		play("click")


func _on_death(p: Dictionary) -> void:
	play("robotdeath" if p["actor"].robot else "death")


func _on_move(p: Dictionary) -> void:
	if p["actor"] == _game.player and not p.get("fast", false):
		play("step_%d" % _rng.randi_range(0, STEP_VARIANTS - 1))


func _on_fx(p: Dictionary) -> void:
	if p["name"] == "blast":
		play("blast")
	elif p["name"] == "lightning":
		play("thunder")
