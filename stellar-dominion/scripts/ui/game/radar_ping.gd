class_name RadarPing
extends RefCounted
## Ein Alarm-Ping auf dem Radar der Seitenleiste: Kachelposition und Restzeit.

## Kachelposition (Tile-Koordinaten)
var tile: Vector2
## Restsekunden bis zum Verschwinden
var time_left: float


func _init(tile_position: Vector2, seconds: float) -> void:
	tile = tile_position
	time_left = seconds
