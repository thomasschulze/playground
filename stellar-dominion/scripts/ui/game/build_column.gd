class_name BuildColumn
extends RefCounted
## Zustands- und Logikseite einer scrollbaren Spalte von Bau-Icons in der Seitenleiste (Gebäude oder Einheiten;
## Port der Logik von ui/game/BuildColumn.js). Das Zeichnen übernimmt die Ansicht.
## Die Optionen stammen aus `sim.build_options(player)`; die Wirkung eines Klicks liegt im `GameController` (`click_build_option`).

## Icon-Größe in Pixeln (wie `ICON_W/ICON_H` der Grafik)
const ICON_W := 64
const ICON_H := 40

## Lage der Spalte im Bau-Raster (siehe `Layout.grid_column`)
var rect: GridColumnRect
## Welche Optionen gehören in die Spalte: `(option: BuildOption) -> bool`
var filter: Callable
var title: String
var offset: int = 0
var options: Array[BuildOption] = []


func _init(column_rect: GridColumnRect, option_filter: Callable, column_title: String) -> void:
	rect = column_rect
	filter = option_filter
	title = column_title


## Standardspalten der Seitenleiste: Gebäude und Einheiten.
static func create_default_columns() -> Array[BuildColumn]:
	var structures := BuildColumn.new(Layout.grid_column(Layout.Column.STRUCTURES), func(o: BuildOption) -> bool: return o.is_structure(), "GEBÄUDE")
	var units := BuildColumn.new(Layout.grid_column(Layout.Column.UNITS), func(o: BuildOption) -> bool: return not o.is_structure(), "EINHEITEN")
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
	return maxi(0, options.size() - rect.rows)


## Scrollt um `dir` Zeilen; liefert, ob sich etwas bewegt hat.
func scroll(dir: int) -> bool:
	var before := offset
	offset = maxi(0, mini(max_offset(), offset + dir))
	return before != offset


## Option an einem Bildschirmpunkt oder null.
func hit(px: float, py: float) -> BuildOption:
	var rx := float(rect.bounds.position.x)
	var ry := float(rect.bounds.position.y)
	if px < rx or px >= rx + ICON_W or py < ry:
		return null
	var row_h := float(rect.row_h)
	var row := floori((py - ry) / row_h)
	if row >= rect.rows or fposmod(py - ry, row_h) >= ICON_H:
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
	if i < 0 or i >= rect.rows:
		return Rect2i()
	return Rect2i(rect.row_origin(i), Vector2i(ICON_W, ICON_H))
