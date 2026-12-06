class_name Nav
extends RefCounted
## Navigationsziel und Pfad einer Einheit (`unit.nav`).

var goal: int = -1
var path := PackedInt32Array()
## Pfad wurde berechnet (auch wenn leer)
var has_path: bool = false
var idx: int = 0
var needs_path: bool = true
var wait: float = 0.0
var repaths: int = 0
var avoid: bool = false
## Luftziel (nur Flieger)
var has_air: bool = false
var air_x: float = 0.0
var air_y: float = 0.0
