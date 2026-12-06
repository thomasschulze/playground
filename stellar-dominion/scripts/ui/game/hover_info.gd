class_name HoverInfo
extends RefCounted
## Was gerade unter dem Zeiger liegt: Tile-Position, sichtbare Entity (oder null), Shift-Taste.

var tile: Vector2 = Vector2(-1.0, -1.0)
var target: Entity = null
var shift: bool = false
