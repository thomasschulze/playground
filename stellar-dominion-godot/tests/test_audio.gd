extends TestCase
## Audio-Schicht (Phase 6): Vollständigkeit und Pegel der gebackenen Dateien, Ansager, Director (Drosselung, Pan, Intensität),
## sowie Rauchtests für Dienst, Effekt- und Musik-Player. Pegel stammen aus dem Manifest (beim Bake aus den zurückdekodierten
## OGG-Dateien gemessen, Prüfsumme je Datei hält Manifest und Dateien zusammen).

## Effekte, die Director, Oberfläche und Waffendaten referenzieren.
const REFERENCED_SFX: Array[String] = [
	SfxNames.CLICK, SfxNames.MENU_HOVER, SfxNames.MENU_CONFIRM, SfxNames.ERROR, SfxNames.TYPING, SfxNames.SELECT,
	SfxNames.ACK_MOVE, SfxNames.ACK_ATTACK, SfxNames.IMPACT_SMALL, SfxNames.EXPLOSION_SMALL, SfxNames.EXPLOSION_MEDIUM,
	SfxNames.EXPLOSION_LARGE, SfxNames.UNIT_DEATH_INFANTRY, SfxNames.BUILDING_COLLAPSE, SfxNames.BUILD_PLACE,
	SfxNames.CONSTRUCT_TICK, SfxNames.READY, SfxNames.ALARM, SfxNames.POWER_DOWN, SfxNames.CREDITS, SfxNames.DEPLOY,
	SfxNames.SELL, SfxNames.CAPTURE, SfxNames.BEAST_ROAR, SfxNames.BEAST_RUMBLE, SfxNames.DROPSHIP_ENGINE, SfxNames.DROPSHIP_LAND,
]
const BATTLE_THRESHOLD := 0.6

var _manifest: AudioManifest


func _load() -> AudioManifest:
	if _manifest == null:
		_manifest = AudioManifest.load_default()
	return _manifest


func test_manifest_loads() -> void:
	var m := _load()
	check(m.loaded, "manifest.json und music.json lesbar")
	check(m.sfx.size() >= 30, "SFX-Einträge vorhanden (%d)" % m.sfx.size())
	check(not m.voice.is_empty(), "Stimmen-Einträge vorhanden")


func test_unreadable_manifest_names_the_path() -> void:
	var good := _load()
	check_equal(good.load_error, "", "kein Fehlertext bei geladenem Manifest")
	var missing := AudioManifest.new()
	check(not missing.load_from("res://gibt_es_nicht/manifest.json", AudioManifest.MUSIC_META_PATH), "fehlendes Manifest wird nicht geladen")
	check(not missing.loaded, "loaded bleibt false")
	check(missing.load_error.begins_with("Audio-Manifest nicht lesbar: "), "Meldung beginnt mit dem Grund (%s)" % missing.load_error)
	check(missing.load_error.contains("res://gibt_es_nicht/manifest.json"), "Meldung nennt den fehlenden Pfad")
	check(not missing.load_error.contains(AudioManifest.MUSIC_META_PATH), "intakte Datei wird nicht genannt")
	var both := AudioManifest.new()
	both.load_from("res://nein_a.json", "res://nein_b.json")
	check(both.load_error.contains("nein_a.json") and both.load_error.contains("nein_b.json"), "beide Pfade genannt")


func test_every_sfx_key_has_files() -> void:
	var m := _load()
	for sfx_name: String in REFERENCED_SFX:
		check(m.has_sfx(sfx_name), "Effekt %s fehlt im Manifest" % sfx_name)
	for weapon_key: String in WeaponDefs.WEAPONS:
		var sound := String((WeaponDefs.WEAPONS[weapon_key] as Dictionary)["sound"])
		check(m.has_sfx(sound), "Waffe %s: Effekt %s fehlt" % [weapon_key, sound])
	for sfx_name: String in m.sfx:
		var paths := m.sfx_paths(sfx_name)
		check(not paths.is_empty(), "%s: keine Dateien" % sfx_name)
		for p in paths:
			check(ResourceLoader.exists(p), "%s: Datei %s nicht importiert/vorhanden" % [sfx_name, p])
		var entry := m.sfx_entry(sfx_name)
		check(float(entry["gain"]) > 0.0 and int(entry["max_voices"]) >= 1, "%s: Mix-Parameter" % sfx_name)


func _constant_values(script: GDScript) -> Array:
	var out: Array = []
	var constants := script.get_script_constant_map()
	for name_key: String in constants:
		if constants[name_key] is String:
			out.append(constants[name_key])
	return out


func test_sfx_names_match_manifest() -> void:
	var m := _load()
	var names := _constant_values(SfxNames)
	check_equal(names.size(), m.sfx.size(), "eine Konstante je Effekt im Manifest")
	for sfx_name: String in names:
		check(m.has_sfx(sfx_name), "SfxNames: %s fehlt im Manifest" % sfx_name)
	for sfx_name: String in m.sfx:
		check(names.has(sfx_name), "Manifest-Effekt %s hat keine Konstante in SfxNames" % sfx_name)


func test_voice_line_keys_match_table_and_manifest() -> void:
	var m := _load()
	var keys := _constant_values(VoiceLines)
	check_equal(keys.size(), VoiceAnnouncer.LINES.size(), "eine Konstante je Ansage")
	for key: String in keys:
		check(VoiceAnnouncer.LINES.has(key), "VoiceLines: %s fehlt in LINES" % key)
		check(m.voice.has(key), "VoiceLines: %s fehlt im Manifest" % key)


func test_voice_lines_match_baked_texts() -> void:
	var m := _load()
	var lines := VoiceAnnouncer.LINES
	check_equal(lines.size(), m.voice.size(), "Anzahl der Ansagen")
	for key: String in lines:
		if not check(m.voice.has(key), "Ansage %s fehlt im Manifest" % key):
			continue
		var line: Dictionary = lines[key]
		var texts: Array = line["text"] if line["text"] is Array else [line["text"]]
		var entry: Dictionary = m.voice[key]
		check_equal(int(entry["priority"]), int(line["priority"]), "%s: Priorität" % key)
		check_equal((entry["files"] as Array).size(), texts.size(), "%s: Anzahl der Texte" % key)
		for text: String in texts:
			var path := m.voice_path(key, text)
			check(path != "" and ResourceLoader.exists(path), "%s „%s“: Chirp-Datei fehlt" % [key, text])


func test_every_track_has_stem_files() -> void:
	var m := _load()
	var expected: Array[String] = ["menu", "galaxy", "briefing", "battle", "victory", "defeat"]
	expected.append_array(BiomeDefs.BIOMES.keys())
	for key in expected:
		check(m.has_track(key), "Track %s fehlt" % key)
	for key: String in m.track_keys():
		var meta := m.track_meta(key)
		var stems: Array = meta["stems"]
		check(not stems.is_empty(), "%s: keine Stems" % key)
		var length := 0.0
		for stem: Dictionary in stems:
			var path := AudioManifest.ROOT + String(stem["file"])
			if not check(ResourceLoader.exists(path), "%s: Stem %s fehlt" % [key, path]):
				continue
			var stream := load(path) as AudioStreamOggVorbis
			if not check(stream != null, "%s: %s ist kein OGG" % [key, path]):
				continue
			if length == 0.0:
				length = stream.get_length()
			check(absf(stream.get_length() - length) < 0.01, "%s: Stems verschieden lang (%s)" % [key, path])
		check(absf(length - float(meta["length_seconds"])) < 0.05, "%s: Länge laut music.json %s, Datei %s" % [key, meta["length_seconds"], length])
		if bool(meta["loop"]):
			check(length > 10.0, "%s: Schleife zu kurz" % key)
	# Biom-Tracks mit Kampfschichten: ruhiges und Kampf-Schlagzeug sowie Lead sind getrennte Stems.
	for biome: String in BiomeDefs.BIOMES:
		var names: Array[String] = []
		for stem: Dictionary in m.track_meta(biome)["stems"]:
			names.append(String(stem["name"]))
		for want in ["base", "drums_calm", "drums_battle", "lead"]:
			check(names.has(want), "%s: Stem %s fehlt" % [biome, want])


func test_files_are_neither_silent_nor_clipping() -> void:
	var m := _load()
	for sfx_name: String in m.sfx:
		for f: Dictionary in (m.sfx[sfx_name] as Dictionary)["files"]:
			var tag := "sfx %s" % f["path"]
			check(float(f["peak"]) >= 0.2 and float(f["peak"]) <= 1.0, "%s: Spitze %s" % [tag, f["peak"]])
			check(float(f["rms"]) > 0.01, "%s: RMS %s zu leise" % [tag, f["rms"]])
			check(float(f["audible"]) > 0.01 and float(f["audible"]) < 3.5, "%s: hörbare Dauer %s" % [tag, f["audible"]])
	for key: String in m.voice:
		for f: Dictionary in (m.voice[key] as Dictionary)["files"]:
			check(float(f["peak"]) >= 0.2 and float(f["peak"]) <= 1.0, "voice %s: Spitze %s" % [f["path"], f["peak"]])
			check(float(f["rms"]) > 0.01, "voice %s: stumm" % f["path"])
	for key: String in m.music:
		var track: Dictionary = m.music[key]
		for stem_name: String in track["stems"]:
			var f: Dictionary = track["stems"][stem_name]
			check(float(f["peak"]) >= 0.05 and float(f["peak"]) <= 1.0, "musik %s: Spitze %s" % [f["path"], f["peak"]])
			check(float(f["rms"]) > 0.005, "musik %s: RMS %s zu leise" % [f["path"], f["rms"]])
		for mix_key in ["mix_battle", "mix_calm"]:
			var mix: Dictionary = track[mix_key]
			check(float(mix["peak"]) <= 1.0 and float(mix["peak"]) > 0.1, "musik %s %s: Spitze %s" % [key, mix_key, mix["peak"]])
			check(float(mix["rms"]) > 0.01, "musik %s %s: stumm" % [key, mix_key])


func test_manifest_checksums_match_files() -> void:
	var m := _load()
	var all_files: Array[Dictionary] = []
	for sfx_name: String in m.sfx:
		for f: Dictionary in (m.sfx[sfx_name] as Dictionary)["files"]:
			all_files.append(f)
	for key: String in m.voice:
		for f: Dictionary in (m.voice[key] as Dictionary)["files"]:
			all_files.append(f)
	for key: String in m.music:
		var stems: Dictionary = (m.music[key] as Dictionary)["stems"]
		for stem_name: String in stems:
			all_files.append(stems[stem_name])
	check(all_files.size() > 100, "Dateiliste gefüllt (%d)" % all_files.size())
	for f in all_files:
		var path := AudioManifest.ROOT + String(f["path"])
		check_equal(FileAccess.get_sha256(path), String(f["sha256"]), "Prüfsumme %s" % path)


func test_total_size_within_budget() -> void:
	var total := 0
	for dir in ["sfx", "music", "voice"]:
		for file in DirAccess.get_files_at(AudioManifest.ROOT + dir):
			if file.ends_with(".ogg"):
				total += FileAccess.get_file_as_bytes(AudioManifest.ROOT + dir + "/" + file).size()
	check(total <= 6 * 1024 * 1024, "Audio-Assets %.2f MiB > 6 MiB" % (total / 1048576.0))
	check(total > 100000, "Audio-Assets vorhanden")


# ---------------------------------------------------------------- Lautstärken

func test_volumes_defaults_are_the_single_source() -> void:
	var v := Volumes.defaults()
	check_equal(v.master, Volumes.DEFAULT_MASTER, "Master")
	check_equal(SettingsPort.SCHEMA[SettingsPort.MASTER]["default"], Volumes.DEFAULT_MASTER, "Einstellungen: Master")
	check_equal(SettingsPort.SCHEMA[SettingsPort.MUSIC]["default"], Volumes.DEFAULT_MUSIC, "Einstellungen: Musik")
	check_equal(SettingsPort.SCHEMA[SettingsPort.SFX]["default"], Volumes.DEFAULT_SFX, "Einstellungen: SFX")
	check_equal(SettingsPort.SCHEMA[SettingsPort.VOICE]["default"], Volumes.DEFAULT_VOICE, "Einstellungen: Stimme")
	for channel: Volumes.Channel in [Volumes.Channel.MASTER, Volumes.Channel.MUSIC, Volumes.Channel.SFX, Volumes.Channel.VOICE]:
		check(v.of(channel) > 0.0 and v.of(channel) <= 1.0, "Standard im Bereich (%s)" % channel)


func test_volumes_clamp_and_copy() -> void:
	var v := Volumes.new(2.0, -1.0, 0.5, 0.25)
	check_equal(v.master, 1.0, "über 1 wird begrenzt")
	check_equal(v.music, 0.0, "unter 0 wird begrenzt")
	var c := v.copy()
	c.sfx = 0.9
	check_equal(v.sfx, 0.5, "Kopie ist unabhängig")
	check(not v.is_equal_to(c) and v.is_equal_to(v.copy()), "Vergleich")


func test_null_sink_does_nothing() -> void:
	var sink := DirectorSink.new()
	var director := SoundDirector.new(0, sink)
	director.handle_event({ "type": "exploded", "x": 1.0, "y": 1.0, "size": 2, "owner": 0 })
	director.update()
	check(not sink.say(VoiceLines.UNIT_LOST) and not sink.play_sfx_at(SfxNames.CLICK, 1.0, 0.0), "Null-Objekt: nichts passiert")


# ---------------------------------------------------------------- Director

## Aufzeichnender Sink: merkt sich alle Aufrufe des Directors; Uhr (`clock[0]`) und Ausschnitt sind frei einstellbar.
class RecordingSink:
	extends DirectorSink
	var sfx_calls: Array = []
	var says: Array = []
	var music_calls: Array = []
	var intensities: Array = []
	var clock: Array = [100.0]
	var view := Rect2(0, 0, 20, 15)

	func now() -> float:
		return clock[0]

	func view_tiles() -> Rect2:
		return view

	func play_sfx_at(sfx_name: String, volume: float, pan: float) -> bool:
		sfx_calls.append([sfx_name, volume, pan])
		return true

	func say(key: String) -> bool:
		says.append(key)
		return true

	func play_music(key: String, fade: float) -> void:
		music_calls.append([key, fade])

	func set_music_intensity(level: float) -> void:
		intensities.append(level)


class Rig:
	extends RefCounted
	var sink := RecordingSink.new()
	var director: SoundDirector
	var sfx_calls: Array:
		get:
			return sink.sfx_calls
	var says: Array:
		get:
			return sink.says
	var music_calls: Array:
		get:
			return sink.music_calls
	var intensities: Array:
		get:
			return sink.intensities
	var clock: Array:
		get:
			return sink.clock

	func _init(view: Rect2 = Rect2(0, 0, 20, 15), player: int = 0) -> void:
		sink.view = view
		director = SoundDirector.new(player, sink)

	func names() -> Array:
		return sink.sfx_calls.map(func(c: Array) -> String: return c[0])


func test_director_throttles_fire_rate() -> void:
	var rig := Rig.new()
	for i in 50:
		rig.director.handle_event({ "type": "weaponFired", "weapon": "rifle", "x": 5.0, "y": 5.0, "owner": 1 })
	check_equal(rig.sfx_calls.size(), 5, "höchstens 5 Schüsse pro 0,1 s")
	rig.clock[0] = 100.2
	for i in 50:
		rig.director.handle_event({ "type": "weaponFired", "weapon": "rifle", "x": 5.0, "y": 5.0, "owner": 1 })
	check_equal(rig.sfx_calls.size(), 10, "nach dem Zeitfenster wieder 5 Schüsse")
	check_equal(rig.names()[0], "rifle", "Waffen-Effekt aus WeaponDefs")


func test_director_culls_distant_events_and_pans() -> void:
	var rig := Rig.new(Rect2(10, 10, 20, 15))
	rig.director.handle_event({ "type": "weaponFired", "weapon": "rifle", "x": 80.0, "y": 80.0, "owner": 1 })
	check(rig.sfx_calls.is_empty(), "Schuss weit außerhalb der Hörweite wird verworfen")
	rig.director.handle_event({ "type": "exploded", "x": 12.0, "y": 12.0, "size": 4, "owner": 1 })
	rig.director.handle_event({ "type": "exploded", "x": 28.0, "y": 12.0, "size": 1, "owner": 1 })
	check_equal(rig.names(), ["explosion_large", "explosion_small"], "Explosionsgröße wählt den Effekt")
	var left: Array = rig.sfx_calls[0]
	var right: Array = rig.sfx_calls[1]
	check(float(left[2]) < 0.0 and float(right[2]) > 0.0, "Pan folgt der Lage zur Bildmitte (%s / %s)" % [left[2], right[2]])
	check(float(left[2]) >= -0.75 and float(right[2]) <= 0.75, "Pan bleibt in ±0,75")
	check(float(left[1]) <= 1.0 and float(left[1]) >= 0.15, "Lautstärke zwischen 0,15 und 1")
	# Weiter vom Bildrand = leiser
	var far := Rig.new(Rect2(0, 0, 20, 15))
	far.director.handle_event({ "type": "exploded", "x": 20.0, "y": 5.0, "size": 4, "owner": 1 })
	far.director.handle_event({ "type": "exploded", "x": 40.0, "y": 5.0, "size": 4, "owner": 1 })
	check(float((far.sfx_calls[0] as Array)[1]) > float((far.sfx_calls[1] as Array)[1]), "Abstand senkt die Lautstärke")


func test_director_announces_only_for_own_player() -> void:
	var rig := Rig.new(Rect2(0, 0, 20, 15), 0)
	rig.director.handle_event({ "type": "unitDied", "entityType": "tank", "owner": 1, "x": 3.0, "y": 3.0, "killerOwner": 0 })
	check(not rig.says.has("unit_lost"), "Verlust eines Gegners wird nicht angesagt")
	rig.director.handle_event({ "type": "unitDied", "entityType": "infantry", "owner": 0, "x": 3.0, "y": 3.0, "killerOwner": 1 })
	check(rig.says.has("unit_lost"), "eigener Verlust wird angesagt")
	check(rig.names().has("unit_death_infantry"), "Infanterie-Tod hat einen Effekt")
	rig.director.handle_event({ "type": "lowPower", "owner": 0 })
	rig.director.handle_event({ "type": "insufficientFunds", "owner": 0 })
	rig.director.handle_event({ "type": "productionCompleted", "owner": 0, "category": "structure", "item": "power" })
	rig.director.handle_event({ "type": "buildingDestroyed", "owner": 1, "killerOwner": 0, "tx": 4, "ty": 4, "w": 2, "h": 2 })
	check_equal(rig.says, ["unit_lost", "low_power", "insufficient_funds", "construction_complete", "enemy_structure_destroyed"], "Ansagen")
	check(rig.names().has("power_down") and rig.names().has("building_collapse"), "Effekte der Ereignisse")
	rig.director.handle_event({ "type": "underAttack", "owner": 0, "targetKind": "building", "x": 1.0, "y": 1.0, "isHarvester": false })
	check(rig.says.has("base_under_attack"), "Basis unter Angriff")


func test_director_drives_music() -> void:
	var rig := Rig.new()
	rig.director.update()
	check_equal(rig.intensities, [SoundDirector.CALM_INTENSITY], "ruhig zu Beginn")
	rig.director.handle_event({ "type": "weaponFired", "weapon": "rifle", "x": 5.0, "y": 5.0, "owner": 1 })
	rig.director.update()
	check_equal(rig.intensities.back(), SoundDirector.COMBAT_INTENSITY, "Kampf hebt die Intensität")
	rig.director.update()
	check_equal(rig.intensities.size(), 2, "keine Wiederholung bei gleichem Ziel")
	rig.clock[0] += SoundDirector.COMBAT_HOLD_SEC + 1.0
	rig.director.update()
	check_equal(rig.intensities.back(), SoundDirector.CALM_INTENSITY, "nach 9 s wieder ruhig")
	rig.director.handle_event({ "type": "missionWon" })
	rig.director.handle_event({ "type": "missionLost" })
	check_equal(rig.music_calls.map(func(c: Array) -> String: return c[0]), ["victory", "defeat"], "Stinger bei Missionsende")
	check(rig.says.has("mission_accomplished") and rig.says.has("mission_failed"), "Missionsende angesagt")
	rig.director.handle_event({ "type": "irgendwas" })


# ---------------------------------------------------------------- Ansager

class FakeBackend:
	extends VoiceBackend
	var spoken: Array = []
	var cancelled := 0
	var ready := true
	var on_end: Callable = Callable()
	var last_volume := -1.0

	func is_ready() -> bool:
		return ready

	func speak(key: String, text: String, volume: float, end: Callable) -> float:
		spoken.append([key, text])
		last_volume = volume
		on_end = end
		return 2.0

	func cancel() -> void:
		cancelled += 1


## Aufzeichnender `VoiceHost`: Uhr aus dem geteilten Array `clock[0]`, feste Lautstärke, `ducks` sammelt true (Beginn)/false (Ende).
class RecordingVoiceHost:
	extends VoiceHost
	var clock: Array
	var level := 1.0
	var ducks: Array = []

	func _init(shared_clock: Array) -> void:
		clock = shared_clock

	func now() -> float:
		return clock[0]

	func volume() -> float:
		return level

	func on_speak_started() -> void:
		ducks.append(true)

	func on_speak_ended() -> void:
		ducks.append(false)


func _backends(list: Array) -> Array[VoiceBackend]:
	var out: Array[VoiceBackend] = []
	for b: VoiceBackend in list:
		out.append(b)
	return out


func _announcer(backends: Array[VoiceBackend], clock: Array) -> VoiceAnnouncer:
	return VoiceAnnouncer.new(backends, RecordingVoiceHost.new(clock))


func test_voice_line_signal_fires_without_backend() -> void:
	var clock: Array = [10.0]
	var v := _announcer(_backends([]), clock)
	var lines: Array = []
	v.line_spoken.connect(func(key: String, text: String, priority: int) -> void: lines.append([key, text, priority]))
	check_equal(v.say(VoiceLines.LOW_POWER), VoiceAnnouncer.SayResult.NO_BACKEND, "ohne Backend wird nicht gesprochen")
	check_equal(lines, [["low_power", "Energie niedrig", 2]], "Untertitel trotzdem")
	check_equal(v.say(VoiceLines.LOW_POWER), VoiceAnnouncer.SayResult.COOLDOWN, "Cooldown gilt auch ohne Backend")
	check_equal(lines.size(), 1, "keine doppelte Zeile im Cooldown")
	clock[0] = 40.0
	v.say(VoiceLines.LOW_POWER)
	check_equal(lines.size(), 2, "nach dem Cooldown wieder")
	check_equal(v.say("gibt_es_nicht"), VoiceAnnouncer.SayResult.UNKNOWN_KEY, "unbekannter Schlüssel")
	check_equal(v.say("gibt_es_nicht"), VoiceAnnouncer.SayResult.UNKNOWN_KEY, "unbekannter Schlüssel (zweites Mal)")
	check_equal(v.unknown_keys(), ["gibt_es_nicht"], "unbekannter Schlüssel wird einmal gemeldet")
	check_equal(lines.size(), 2, "unbekannter Schlüssel erzeugt keinen Untertitel")


func test_voice_disabled_still_emits_subtitles() -> void:
	var clock: Array = [10.0]
	var backend := FakeBackend.new()
	var v := _announcer(_backends([backend]), clock)
	var lines: Array = []
	v.line_spoken.connect(func(key: String, _text: String, _priority: int) -> void: lines.append(key))
	v.enabled = false
	check_equal(v.say(VoiceLines.UNIT_READY), VoiceAnnouncer.SayResult.DISABLED, "ausgeschaltet")
	check_equal(lines, ["unit_ready"], "Untertitel bei ausgeschalteter Stimme")
	check(backend.spoken.is_empty(), "kein Sprechen bei ausgeschalteter Stimme")


func test_voice_host_gives_volume_and_null_host_is_silent_default() -> void:
	var clock: Array = [10.0]
	var backend := FakeBackend.new()
	var host := RecordingVoiceHost.new(clock)
	host.level = 0.4
	var v := VoiceAnnouncer.new(_backends([backend]), host)
	check_equal(v.say(VoiceLines.UNIT_READY), VoiceAnnouncer.SayResult.SPOKEN, "gesprochen")
	check_equal(backend.last_volume, 0.4, "Lautstärke kommt vom Host")
	var backend2 := FakeBackend.new()
	var v2 := VoiceAnnouncer.new(_backends([backend2]))
	check_equal(v2.say(VoiceLines.UNIT_READY), VoiceAnnouncer.SayResult.SPOKEN, "ohne Host (Null-Objekt) wird gesprochen")
	check_equal(backend2.last_volume, 1.0, "Null-Host: volle Lautstärke")
	check_equal(VoiceHost.new().now(), 0.0, "Null-Host: Uhr 0")


func test_voice_priorities_and_queue() -> void:
	var clock: Array = [10.0]
	var backend := FakeBackend.new()
	var host := RecordingVoiceHost.new(clock)
	var ducks := host.ducks
	var v := VoiceAnnouncer.new(_backends([backend]), host)
	check_equal(v.say(VoiceLines.UNIT_READY), VoiceAnnouncer.SayResult.SPOKEN, "Info wird gesprochen")
	check(v.speaking, "spricht")
	check_equal(v.say(VoiceLines.BUILDING), VoiceAnnouncer.SayResult.BUSY, "Geplauder (0) wird während einer Ansage verworfen")
	check_equal(v.say(VoiceLines.CONSTRUCTION_COMPLETE), VoiceAnnouncer.SayResult.SPOKEN, "Wichtiges (2) unterbricht Info (1)")
	check_equal(backend.cancelled, 1, "Unterbrechung bricht das Backend ab")
	check_equal(v.say(VoiceLines.INSUFFICIENT_FUNDS), VoiceAnnouncer.SayResult.QUEUED, "Info (1) wird eingereiht")
	check(VoiceAnnouncer.is_spoken_or_queued(VoiceAnnouncer.SayResult.QUEUED) and not VoiceAnnouncer.is_spoken_or_queued(VoiceAnnouncer.SayResult.COOLDOWN),
		"is_spoken_or_queued: gesprochen/eingereiht ja, Cooldown nein")
	check_equal(backend.spoken.size(), 2, "eingereihte Zeile noch nicht gesprochen")
	backend.on_end.call()
	check_equal(backend.spoken.back(), ["insufficient_funds", "Nicht genug Credits"], "eingereihte Zeile folgt")
	backend.on_end.call()
	check(not v.speaking, "ruhig am Ende")
	check_equal(ducks.back(), false, "Ducking endet")
	# Sicherheitsfrist: Backend meldet nie das Ende
	clock[0] = 100.0
	v.say("unit_ready")
	check(v.speaking, "spricht erneut")
	clock[0] = 110.0
	v.update()
	check(not v.speaking, "hängende Ansage wird per Frist beendet")


func test_voice_texts_are_german_with_variants() -> void:
	var clock: Array = [0.0]
	var backend := FakeBackend.new()
	var v := _announcer(_backends([backend]), clock)
	v.say(VoiceLines.SELECT)
	var text := String((backend.spoken[0] as Array)[1])
	check(["Bereit", "Zu Befehl", "Kommandant?"].has(text), "Variante aus der Liste (%s)" % text)
	check_equal((VoiceAnnouncer.LINES[VoiceLines.BUILDING_LOST] as Dictionary)["text"], "Gebäude verloren", "Umlaute 1:1")


func test_tts_backend_degrades_without_voices() -> void:
	var tts := TtsVoiceBackend.new()
	if not tts.is_ready():
		check(tts.speak("x", "Test", 1.0, Callable()) < 0.0, "ohne deutsche Stimme wird nichts gestartet (headless)")
		tts.cancel()


# ---------------------------------------------------------------- Dienst, Effekte, Musik (mit Szenenbaum)

func test_use_before_setup_reports_instead_of_crashing() -> void:
	var service := AudioService.new()
	service.apply_settings(Volumes.defaults(), true)
	service.set_volumes(Volumes.defaults())
	check(service.voice == null and service.manifest == null, "ohne setup() entsteht nichts nebenbei")
	service.free()
	var sfx := SfxPlayer.new()
	check(not sfx.play(SfxNames.CLICK), "Effekt-Player ohne Manifest bleibt stumm")
	sfx.free()
	var music := MusicPlayer.new()
	check(not music.play("desert"), "Musik-Player ohne Manifest bleibt stumm")
	music.free()


func test_create_builds_ready_service() -> void:
	var service := AudioService.create()
	check(service.manifest != null and service.sfx != null and service.music != null and service.voice != null, "create() baut alles sofort")
	service.apply_settings(Volumes.new(0.4, 0.4, 0.4, 0.4), false)
	check_equal(service.get_volumes().master, 0.4, "Lautstärken ohne Szenenbaum")
	service.free()


func test_service_sfx_music_and_buses() -> void:
	var service := AudioService.new()
	tree.root.add_child(service)
	service.setup()
	check(service.manifest.loaded, "Dienst lädt das Manifest")
	for bus_name: StringName in [AudioService.BUS_MASTER, AudioService.BUS_MUSIC, AudioService.BUS_SFX, AudioService.BUS_VOICE]:
		check(AudioServer.get_bus_index(bus_name) >= 0, "Bus %s existiert" % bus_name)
	check(AudioServer.get_bus_effect_count(AudioServer.get_bus_index(AudioService.BUS_MASTER)) >= 2, "Master mit Kompressor und Limiter")

	service.set_volumes(Volumes.new(0.8, 0.3, 0.5, 0.9))
	check_equal(service.get_volumes().music, 0.3, "Musiklautstärke")
	check(is_equal_approx(AudioServer.get_bus_volume_db(AudioServer.get_bus_index(AudioService.BUS_SFX)), linear_to_db(0.5)), "SFX-Bus-Pegel")
	service.set_muted(true)
	check_equal(service.effective_volume(Volumes.Channel.VOICE), 0.0, "stumm = 0")
	service.set_muted(false)
	check(is_equal_approx(service.effective_volume(Volumes.Channel.VOICE), 0.8 * 0.9), "Stimme = Master × Stimme")
	check(is_equal_approx(service.effective_volume(Volumes.Channel.MASTER), 0.8), "Master allein")
	var host := ServiceVoiceHost.new(service)
	check(is_equal_approx(host.volume(), 0.8 * 0.9), "ServiceVoiceHost: Stimmenlautstärke des Dienstes")
	check(host.now() > 0.0, "ServiceVoiceHost: Uhr des Dienstes")
	service.apply_settings(Volumes.new(0.5, 0.5, 0.5, 0.5), false)
	check_equal(service.voice.enabled, false, "apply_settings schaltet die Stimme")
	check_equal(service.get_volumes().master, 0.5, "apply_settings setzt die Lautstärken")

	check(not service.sfx.play("gibt_es_nicht"), "unbekannter Effekt")
	check(not service.sfx.play("gibt_es_nicht"), "unbekannter Effekt (zweites Mal)")
	check_equal(service.sfx.unknown_names(), ["gibt_es_nicht"], "unbekannter Effekt wird einmal gemeldet")
	# Wiedergabe braucht einen laufenden Szenenbaum (im Test-Runner ist die Wurzel in `_initialize` noch nicht im Baum);
	# dort greifen Mindestabstand und Stimmenbegrenzung.
	if service.sfx.is_inside_tree():
		check(service.sfx.play(SfxNames.CLICK), "Effekt startet")
		check(not service.sfx.play(SfxNames.CLICK), "Mindestabstand: zweiter Start sofort")
		check(service.sfx.play(SfxNames.RIFLE, 1.0, -0.5), "Effekt mit Pan")
		check(service.sfx.active_count() >= 1, "Effekte klingen")
		service.sfx.stop_all()
	else:
		check(not service.sfx.play(SfxNames.CLICK), "ohne Szenenbaum bleibt der Effekt stumm statt Fehler zu melden")

	check(service.music.play("desert", 0.1, 0.35), "Musik startet")
	check_equal(service.music.current_key, "desert", "laufender Track")
	check(service.music.play("desert"), "gleicher Track = no-op")
	var calm := service.music.stem_levels()
	check(float(calm["drums_calm"]) == 1.0 and float(calm["drums_battle"]) == 0.0 and float(calm["lead"]) == 0.0, "ruhig: nur ruhiges Schlagzeug (%s)" % calm)
	service.music.set_intensity(1.0)
	service.music._process(5.0)
	var battle := service.music.stem_levels()
	check(float(battle["drums_calm"]) == 0.0 and float(battle["drums_battle"]) == 1.0 and float(battle["lead"]) == 1.0, "Kampf: Lead und Kampf-Schlagzeug (%s)" % battle)
	check(float(battle["base"]) == 1.0, "Basis bleibt")
	check(service.music.play("victory", 0.1), "Stinger")
	service.music.stop(0.1)
	check_equal(service.music.current_key, "", "gestoppt")
	check(not service.music.play("gibt_es_nicht"), "unbekannter Track")
	check(not service.music.play("gibt_es_nicht"), "unbekannter Track (zweites Mal)")
	check_equal(service.music.unknown_keys(), ["gibt_es_nicht"], "unbekannter Track wird einmal gemeldet")

	var heard: Array = []
	service.line_spoken.connect(func(key: String, _text: String, _priority: int) -> void: heard.append(key))
	service.voice.say(VoiceLines.MISSION_ACCOMPLISHED)
	check_equal(heard, ["mission_accomplished"], "Dienst reicht line_spoken durch (Untertitel)")
	var director := service.create_director(0, func() -> Rect2: return Rect2(0, 0, 20, 15))
	director.handle_event({ "type": "missionLost" })
	check_equal(service.music.current_key, "defeat", "Director steuert die Musik")

	tree.root.remove_child(service)
	service.free()
