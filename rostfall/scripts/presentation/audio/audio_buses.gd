class_name AudioBuses
extends RefCounted
## AudioServer-Layout: Master → SFX und Music. Legt die Busse beim Start an, setzt Lautstärken in dB und die Stummschaltung.

const MASTER := "Master"
const SFX := "SFX"
const MUSIC := "Music"


static func ensure() -> void:
	for bus_name in [SFX, MUSIC]:
		if AudioServer.get_bus_index(bus_name) < 0:
			AudioServer.add_bus()
			var idx := AudioServer.get_bus_count() - 1
			AudioServer.set_bus_name(idx, bus_name)
			AudioServer.set_bus_send(idx, MASTER)


## Lautstärken linear 0–1; `mute` schaltet den Master stumm.
static func apply(sfx_volume: float, music_volume: float, mute: bool) -> void:
	ensure()
	AudioServer.set_bus_volume_db(AudioServer.get_bus_index(SFX), _db(sfx_volume))
	AudioServer.set_bus_volume_db(AudioServer.get_bus_index(MUSIC), _db(music_volume))
	AudioServer.set_bus_mute(AudioServer.get_bus_index(MASTER), mute)


static func _db(linear: float) -> float:
	return -80.0 if linear <= 0.001 else linear_to_db(clampf(linear, 0.0, 1.0))
