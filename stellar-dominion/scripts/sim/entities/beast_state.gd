class_name BeastState
extends RefCounted
## Verhalten einer Bestie. mode: roam | digest | hunt | surface | rest

var mode: StringName = &"digest"
var timer: float = 0.0
var scan: float = 0.0
var victim_id: int = 0
var speed_mul: float = 1.0
var hurt: bool = false
