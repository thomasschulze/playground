class_name PressGesture
extends RefCounted
## Tells a short click from a long press (touch: long press = look). One definition for the room
## and the inventory, so both react the same.

const LONG_PRESS_SECONDS := 0.45
## A press that moved further than this (game pixels) is a drag, never a long press.
const SLOP_PIXELS := 6.0

var _start_msec := -1
var _start_pos := Vector2.ZERO


var is_pressed: bool:
	get: return _start_msec >= 0


func press(pos: Vector2) -> void:
	_start_msec = Time.get_ticks_msec()
	_start_pos = pos


## Ends the press; returns the verb it means (LOOK for a long, still press).
func release(pos: Vector2) -> VerbResolver.Verb:
	var held := (Time.get_ticks_msec() - _start_msec) / 1000.0
	var still := pos.distance_to(_start_pos) < SLOP_PIXELS
	_start_msec = -1
	return VerbResolver.Verb.LOOK if held >= LONG_PRESS_SECONDS and still else VerbResolver.Verb.USE
