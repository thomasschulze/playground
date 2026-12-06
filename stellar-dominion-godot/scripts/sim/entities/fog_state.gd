class_name FogState
extends RefCounted
## Nebel eines Spielers: 1 = ja. `version` zählt Änderungen (für gfx).

var explored := PackedByteArray()
var visible := PackedByteArray()
var version: int = 0


func _init(n: int) -> void:
	explored.resize(n)
	visible.resize(n)
