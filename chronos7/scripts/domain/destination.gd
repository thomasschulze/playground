class_name Destination
extends RefCounted
## A place and time CHRONOS-7 can reach.
## `dial_label`/`dial_year_label` empty means the destination is not on the cockpit dial (e.g. the origin).

var id: String
var label: String
## Year for narration, e.g. "150 Mio. v. Chr.".
var year_label: String
## Numeric year (negative = BC); the travel counter interpolates between these.
var year: int
var dial_label := ""
var dial_year_label := ""
## Scene the player steps into when leaving the machine here.
var arrival_scene_id := ""
## Narration after a jump to this destination.
var arrival_text := ""
## What the cockpit porthole shows while parked here.
var window_text := ""
## Reaching this destination ends the game.
var is_final := false
## Only selectable once every resonator slot of the core is filled.
var requires_full_core := false
## Which cockpit window picture (room layer view_<id>) shows while parked here; empty = own id.
var window_view_id := ""


func _init(id_: String, label_: String, year_label_: String, year_: int) -> void:
	id = id_
	label = label_
	year_label = year_label_
	year = year_


## Short year for displays (dial label if any, e.g. "-150 MIO", else the year label), upper case.
var display_year: String:
	get: return (dial_year_label if not dial_year_label.is_empty() else year_label).to_upper()

var window_view: String:
	get: return window_view_id if not window_view_id.is_empty() else id


## Display format for any year on the travel counter: millions get the "MIO" suffix like the dial.
static func format_year(value: float) -> String:
	if absf(value) >= 1000000.0:
		return "%d MIO" % roundi(value / 1000000.0)
	return str(roundi(value))


var is_on_dial: bool:
	get: return not dial_label.is_empty()


## Fluent setter for the dial row; returns self.
func on_dial(row_label: String, row_year_label: String) -> Destination:
	dial_label = row_label
	dial_year_label = row_year_label
	return self
