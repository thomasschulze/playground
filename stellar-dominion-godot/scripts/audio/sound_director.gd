class_name SoundDirector
extends RefCounted
## Übersetzt Sim-Ereignisse (Dictionaries mit den camelCase-Schlüsseln aus `Protocol`) in positionierte Effekte,
## Ansagen und adaptive Musik-Intensität. Port von director.js. Alle Wirkungen und Messwerte (Effekte, Ansagen, Musik, Uhr,
## Kameraausschnitt) laufen über einen `DirectorSink`, damit der Director ohne Audio-Hardware und ohne Sim-Klassen testbar bleibt.
## Einheiten: Tiles.
##
## Aufbau:   var d := SoundDirector.new(player, sink)       (Sink: `ServiceDirectorSink` im Spiel, ein Rekorder in Tests)
## Betrieb:  d.handle_events(world.drain_events())   und einmal pro Frame   d.update()

const EXPLOSION_BY_SIZE: Array[String] = [
	SfxNames.EXPLOSION_SMALL, SfxNames.EXPLOSION_SMALL, SfxNames.EXPLOSION_MEDIUM, SfxNames.EXPLOSION_LARGE, SfxNames.EXPLOSION_LARGE,
]
const FIRE_WINDOW_SEC := 0.1
const FIRE_MAX_PER_WINDOW := 5
const COMBAT_HOLD_SEC := 9.0
const CALM_INTENSITY := 0.35
const COMBAT_INTENSITY := 1.0
## Hörweiten in Tiles jenseits des sichtbaren Ausschnitts.
const RANGE_SMALL := 6.0
const RANGE_MEDIUM := 12.0
const RANGE_LARGE := 26.0
const NO_OWNER := -99

var _player: int
var _sink: DirectorSink
var _adaptive_music: bool
var _fire_times: Array[float] = []
var _last_combat := -INF
var _intensity_target := -1.0


## `player`: der hörende Spieler (Ansagen nur für seine Ereignisse). `sink`: Ausgabe, Uhr und Kameraausschnitt.
## `adaptive_music`: ob `update()` die Musik-Intensität steuert.
func _init(player: int, sink: DirectorSink, adaptive_music: bool = true) -> void:
	_player = player
	_sink = sink
	_adaptive_music = adaptive_music


## Verarbeitet ein Ereignis; unbekannte Typen werden ignoriert.
func handle_event(e: Dictionary) -> void:
	match StringName(String(e.get("type", ""))):
		Protocol.Event.WEAPON_FIRED:
			_on_weapon_fired(e)
		Protocol.Event.WEAPON_IMPACTED:
			if String(e.get("warhead", "")) == "bullet":
				_play_at(SfxNames.IMPACT_SMALL, _x(e), _y(e), RANGE_SMALL)
			else:
				_play_at(SfxNames.EXPLOSION_MEDIUM if _num(e, "splash") >= 1.0 else SfxNames.EXPLOSION_SMALL, _x(e), _y(e), RANGE_MEDIUM, 0.6)
		Protocol.Event.EXPLODED:
			var size := clampi(int(_num(e, "size")), 1, 4)
			_play_at(EXPLOSION_BY_SIZE[size], _x(e), _y(e), RANGE_LARGE if size >= 3 else RANGE_MEDIUM)
		Protocol.Event.UNIT_DIED:
			var unit_def: Dictionary = UnitDefs.UNITS.get(String(e.get("entityType", "")), {})
			if String(unit_def.get("move", "")) == "foot":
				_play_at(SfxNames.UNIT_DEATH_INFANTRY, _x(e), _y(e), RANGE_SMALL)
			if _is_mine(e, "owner"):
				_sink.say(VoiceLines.UNIT_LOST)
		Protocol.Event.BUILDING_DESTROYED:
			var c := _footprint_center(e)
			_play_at(SfxNames.BUILDING_COLLAPSE, c.x, c.y, RANGE_LARGE)
			if _is_mine(e, "owner"):
				_sink.say(VoiceLines.BUILDING_LOST)
			elif _is_mine(e, "killerOwner"):
				_sink.say(VoiceLines.ENEMY_STRUCTURE_DESTROYED)
		Protocol.Event.BUILDING_PLACED:
			if _is_mine(e, "owner"):
				var c := _footprint_center(e)
				_play_at(SfxNames.BUILD_PLACE, c.x, c.y, RANGE_MEDIUM)
		Protocol.Event.BUILDING_COMPLETED:
			if _is_mine(e, "owner"):
				_play_ui(SfxNames.CONSTRUCT_TICK)
		Protocol.Event.PRODUCTION_STARTED:
			if _is_mine(e, "owner"):
				_sink.say(VoiceLines.BUILDING if _is_structure(e) else VoiceLines.TRAINING)
		Protocol.Event.PRODUCTION_COMPLETED:
			if _is_mine(e, "owner"):
				if _is_structure(e):
					_play_ui(SfxNames.READY)
					_sink.say(VoiceLines.CONSTRUCTION_COMPLETE)
				else:
					_sink.say(VoiceLines.UNIT_READY)
		Protocol.Event.INSUFFICIENT_FUNDS:
			if _is_mine(e, "owner"):
				_play_ui(SfxNames.ERROR)
				_sink.say(VoiceLines.INSUFFICIENT_FUNDS)
		Protocol.Event.UNDER_ATTACK:
			_on_under_attack(e)
		Protocol.Event.LOW_POWER:
			if _is_mine(e, "owner"):
				_play_ui(SfxNames.POWER_DOWN)
				_sink.say(VoiceLines.LOW_POWER)
		Protocol.Event.SILOS_NEEDED:
			if _is_mine(e, "owner"):
				_sink.say(VoiceLines.SILOS_NEEDED)
		Protocol.Event.HARVEST_UNLOADED:
			if _is_mine(e, "owner"):
				_play_at(SfxNames.CREDITS, _x(e), _y(e), RANGE_SMALL, 0.8)
		Protocol.Event.DEPLOYED:
			_play_at(SfxNames.DEPLOY, _x(e), _y(e), RANGE_MEDIUM)
		Protocol.Event.DEPLOY_FAILED:
			if _is_mine(e, "owner"):
				_play_ui(SfxNames.ERROR)
				_sink.say(VoiceLines.CANNOT_PLACE)
		Protocol.Event.SOLD:
			if _is_mine(e, "owner"):
				var c := _footprint_center(e)
				_play_at(SfxNames.SELL, c.x, c.y, RANGE_MEDIUM)
		Protocol.Event.CAPTURED:
			if _is_mine(e, "owner"):
				_play_ui(SfxNames.CAPTURE)
				_sink.say(VoiceLines.BUILDING_CAPTURED)
			elif _is_mine(e, "previousOwner"):
				_sink.say(VoiceLines.BUILDING_LOST)
		Protocol.Event.BEAST_SURFACED:
			_play_at(SfxNames.BEAST_ROAR, _x(e), _y(e), RANGE_LARGE)
			if _is_audible(_x(e), _y(e), RANGE_LARGE):
				_sink.say(VoiceLines.BEAST_SIGHTED)
		Protocol.Event.BEAST_ATE:
			_play_at(SfxNames.BEAST_RUMBLE, _x(e), _y(e), RANGE_LARGE)
			if _is_mine(e, "victimOwner"):
				_sink.say(VoiceLines.UNIT_LOST)
		Protocol.Event.DROPSHIP_ARRIVED:
			_play_at(SfxNames.DROPSHIP_ENGINE, _x(e), _y(e), RANGE_LARGE)
			if _is_mine(e, "owner"):
				_sink.say(VoiceLines.LANDING)
		Protocol.Event.DROPSHIP_LANDED:
			_play_at(SfxNames.DROPSHIP_LAND, _x(e), _y(e), RANGE_LARGE)
		Protocol.Event.DROPSHIP_DEPARTED:
			if _is_mine(e, "owner"):
				_play_ui(SfxNames.DROPSHIP_ENGINE, 0.5)
		Protocol.Event.REINFORCEMENTS_ARRIVED:
			if _is_mine(e, "owner"):
				_sink.say(VoiceLines.REINFORCEMENTS)
		Protocol.Event.MESSAGE_POSTED:
			var warning := String(e.get("kind", "")) == String(Protocol.MessageKind.WARNING)
			_play_ui(SfxNames.ALARM if warning else SfxNames.TYPING, 0.6 if warning else 1.0)
		Protocol.Event.OBJECTIVE_COMPLETED:
			_play_ui(SfxNames.READY)
		Protocol.Event.MISSION_WON:
			_play_music("victory", 0.8)
			_sink.say(VoiceLines.MISSION_ACCOMPLISHED)
		Protocol.Event.MISSION_LOST:
			_play_music("defeat", 0.8)
			_sink.say(VoiceLines.MISSION_FAILED)
		_:
			pass


## Verarbeitet einen Stapel (z. B. `drain_events()`).
func handle_events(events: Array) -> void:
	for e: Dictionary in events:
		handle_event(e)


## Einmal pro Frame: steuert die adaptive Musik-Intensität (ruhig 0,35, 9 s nach dem letzten Kampfereignis wieder ruhig).
func update() -> void:
	if not _adaptive_music:
		return
	var target := COMBAT_INTENSITY if _sink.now() - _last_combat < COMBAT_HOLD_SEC else CALM_INTENSITY
	if not is_equal_approx(target, _intensity_target):
		_intensity_target = target
		_sink.set_music_intensity(target)


# ---------------------------------------------------------------- Handler mit Logik

func _on_weapon_fired(e: Dictionary) -> void:
	var weapon: Dictionary = WeaponDefs.WEAPONS.get(String(e.get("weapon", "")), {})
	var sound := String(weapon.get("sound", ""))
	if sound == "" or not _is_audible(_x(e), _y(e), RANGE_MEDIUM) or not _take_fire_slot():
		return
	if _play_at(sound, _x(e), _y(e), RANGE_MEDIUM):
		_last_combat = _sink.now()


func _on_under_attack(e: Dictionary) -> void:
	if not _is_mine(e, "owner"):
		return
	_last_combat = _sink.now()
	if bool(e.get("isHarvester", false)):
		_sink.say(VoiceLines.HARVESTER_UNDER_ATTACK)
	elif String(e.get("targetKind", "")) == "building":
		_play_ui(SfxNames.ALARM)
		_sink.say(VoiceLines.BASE_UNDER_ATTACK)


# ---------------------------------------------------------------- Hörer (Geometrie, Ausgabe)

## Abstand (Tiles) vom Punkt zum sichtbaren Rechteck; 0 auf dem Bildschirm.
func distance_to_view(x: float, y: float, view: Rect2) -> float:
	var dx := maxf(maxf(view.position.x - x, 0.0), x - view.end.x)
	var dy := maxf(maxf(view.position.y - y, 0.0), y - view.end.y)
	return sqrt(dx * dx + dy * dy)


func _is_audible(x: float, y: float, hearing_range: float) -> bool:
	return distance_to_view(x, y, _sink.view_tiles()) <= hearing_range


## Positionierter Effekt: Lautstärke fällt mit dem Abstand zum Bildrand, Pan folgt der Lage zur Bildmitte. false = zu weit weg.
func _play_at(sfx_name: String, x: float, y: float, hearing_range: float, volume: float = 1.0) -> bool:
	var view := _sink.view_tiles()
	var dist := distance_to_view(x, y, view)
	if dist > hearing_range:
		return false
	var falloff := pow(1.0 - dist / hearing_range, 1.6)
	var half_w := view.size.x / 2.0
	var pan := clampf((x - (view.position.x + half_w)) / (half_w + 4.0), -1.0, 1.0) * 0.75
	return _sink.play_sfx_at(sfx_name, volume * (0.15 + 0.85 * falloff), pan)


## Nicht positionierter Oberflächen-/Ansage-Effekt.
func _play_ui(sfx_name: String, volume: float = 1.0) -> bool:
	return _sink.play_sfx_at(sfx_name, volume, 0.0)


func _play_music(key: String, fade: float) -> void:
	_sink.play_music(key, fade)


## Feuer-Drosselung: höchstens 5 Schüsse pro 0,1 s.
func _take_fire_slot() -> bool:
	var t := _sink.now()
	while not _fire_times.is_empty() and t - _fire_times[0] > FIRE_WINDOW_SEC:
		_fire_times.pop_front()
	if _fire_times.size() >= FIRE_MAX_PER_WINDOW:
		return false
	_fire_times.append(t)
	return true


# ---------------------------------------------------------------- Ereignis-Hilfen

func _is_mine(e: Dictionary, key: String) -> bool:
	return int(e.get(key, NO_OWNER)) == _player if e.has(key) and e[key] != null else false


func _is_structure(e: Dictionary) -> bool:
	return String(e.get("category", "")) == String(Protocol.Category.STRUCTURE)


func _num(e: Dictionary, key: String) -> float:
	return float(e.get(key, 0.0))


func _x(e: Dictionary) -> float:
	return _num(e, "x")


func _y(e: Dictionary) -> float:
	return _num(e, "y")


## Mitte (Tiles) des Gebäude-Grundrisses {tx, ty, w, h}.
func _footprint_center(e: Dictionary) -> Vector2:
	return Vector2(_num(e, "tx") + _num(e, "w") / 2.0, _num(e, "ty") + _num(e, "h") / 2.0)
