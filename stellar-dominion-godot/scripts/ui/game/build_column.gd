class_name BuildColumn
extends RefCounted
## Zustands- und Logikseite einer scrollbaren Spalte von Bau-Icons in der Seitenleiste (Gebäude oder Einheiten;
## Port der Logik von ui/game/BuildColumn.js und der Klickwirkung aus Sidebar.js). Das Zeichnen übernimmt die Ansicht.
## Die Optionen stammen aus `sim.build_options(player)`; Klicks werden über den übergebenen `issue`-Weg (GameController) zu Befehlen.

## Icon-Größe in Pixeln (wie `ICON_W/ICON_H` der Grafik)
const ICON_W := 64
const ICON_H := 40

## Wirkung eines Klicks (Rückgabe von `click_option`).
const CLICK_NONE := &"none"
const CLICK_ERROR := &"error"
const CLICK_BUILD := &"build"
const CLICK_CANCEL := &"cancel"
const CLICK_PLACE := &"place"

## Bereich der Spalte: `x`, `y`, `rowH`, `rows` (siehe `Layout.grid_column`)
var rect: Dictionary
## Welche Optionen gehören in die Spalte: `(option: BuildOption) -> bool`
var filter: Callable
var title: String
var offset: int = 0
var options: Array[BuildOption] = []


func _init(column_rect: Dictionary, option_filter: Callable, column_title: String) -> void:
	rect = column_rect
	filter = option_filter
	title = column_title


## Standardspalten der Seitenleiste: Gebäude und Einheiten.
static func create_default_columns() -> Array[BuildColumn]:
	var structures := BuildColumn.new(Layout.grid_column(0), func(o: BuildOption) -> bool: return o.is_structure(), "GEBÄUDE")
	var units := BuildColumn.new(Layout.grid_column(1), func(o: BuildOption) -> bool: return not o.is_structure(), "EINHEITEN")
	return [structures, units]


## Aktualisiert die Optionsliste (verfügbare Einträge zuerst).
func set_options(all: Array[BuildOption]) -> void:
	var available: Array[BuildOption] = []
	var locked: Array[BuildOption] = []
	for o in all:
		if not bool(filter.call(o)):
			continue
		if o.prerequisites_met:
			available.append(o)
		else:
			locked.append(o)
	options = available + locked
	offset = maxi(0, mini(offset, max_offset()))


func max_offset() -> int:
	return maxi(0, options.size() - int(rect["rows"]))


## Scrollt um `dir` Zeilen; liefert, ob sich etwas bewegt hat.
func scroll(dir: int) -> bool:
	var before := offset
	offset = maxi(0, mini(max_offset(), offset + dir))
	return before != offset


## Option an einem Bildschirmpunkt oder null.
func hit(px: float, py: float) -> BuildOption:
	var rx: float = rect["x"]
	var ry: float = rect["y"]
	if px < rx or px >= rx + ICON_W or py < ry:
		return null
	var row_h: float = rect["rowH"]
	var row := floori((py - ry) / row_h)
	if row >= int(rect["rows"]) or fposmod(py - ry, row_h) >= ICON_H:
		return null
	var i := offset + row
	return options[i] if i < options.size() else null


## Bildschirmrechteck einer Option (für Tooltips) oder leeres Rechteck, wenn nicht sichtbar.
func rect_of(option: BuildOption) -> Rect2i:
	var i := -1
	for k in options.size():
		if options[k].item == option.item:
			i = k
			break
	i -= offset
	if i < 0 or i >= int(rect["rows"]):
		return Rect2i()
	return Rect2i(int(rect["x"]), int(rect["y"]) + i * int(rect["rowH"]), ICON_W, ICON_H)


## Wirkung eines Klicks auf eine Option: Links baut oder startet das Platzieren, Rechts bricht ab (wie Sidebar.js).
## `issue`: `(cmd: Dictionary) -> bool` gibt einen Befehl für den lokalen Spieler aus (`GameController.issue`, der einzige Befehlsweg).
## `place`: `(item: String) -> void` startet die Platzierung (`GameController.start_placement`).
## Liefert die Wirkung (`CLICK_*`).
static func click_option(option: BuildOption, button: int, issue: Callable, sounds: UiSounds, announcer: MissionAudioPort,
		place: Callable) -> StringName:
	var item := option.item
	if button == 2:
		if option.is_queued():
			issue.call({ "type": Protocol.Command.CANCEL, "item": item })
			announcer.announce(VoiceLines.CANCELLED)
			return CLICK_CANCEL
		return CLICK_NONE
	if button != 0:
		return CLICK_NONE
	if not option.prerequisites_met:
		sounds.error()
		return CLICK_ERROR
	if option.ready:
		sounds.click()
		place.call(item)
		return CLICK_PLACE
	if not option.can_queue:
		sounds.error()
		return CLICK_ERROR
	sounds.click()
	issue.call({ "type": Protocol.Command.BUILD, "item": item })
	return CLICK_BUILD


## Wartet das fertige Gebäude `item` noch auf Platzierung? (Für `PlacementMode.still_ready`.)
static func structure_ready(sim: SimView, player: int, item: String) -> bool:
	for o in sim.build_options(player):
		if o.item == item and o.ready:
			return true
	return false


## Deutsche Tooltip-Zeile, warum ein Eintrag gerade nicht eingereiht werden kann (leer, wenn kein Hinweis nötig).
static func blocked_text(option: BuildOption) -> String:
	var blocked := option.blocked_by
	if blocked == Protocol.BlockedBy.PREREQUISITES:
		var names: Array[String] = []
		for t in option.missing:
			names.append(String(BuildingDefs.BUILDINGS.get(t, {}).get("name", t)))
		return "Benötigt: " + ", ".join(names)
	if blocked == Protocol.BlockedBy.QUEUE_FULL:
		return "Bauschleife voll"
	if blocked == Protocol.BlockedBy.STRUCTURE_IN_PROGRESS and not option.is_queued():
		return "Ein anderes Gebäude ist in Arbeit"
	return ""
