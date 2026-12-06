class_name GridColumnRect
extends RefCounted
## Lage einer Bau-Spalte im Bau-Raster der Seitenleiste (`Layout.grid_column`): der Bereich, die Zeilenhöhe und die Zahl sichtbarer Zeilen.

## Bereich der ganzen Spalte in Bildschirmpixeln (Höhe = `rows * row_h`, also samt Lücke unter der letzten Zeile)
var bounds: Rect2i
## Abstand von Zeile zu Zeile in Pixeln
var row_h: int
## Anzahl sichtbarer Zeilen
var rows: int


func _init(column_bounds: Rect2i, row_height: int, row_count: int) -> void:
	bounds = column_bounds
	row_h = row_height
	rows = row_count


## Obere linke Ecke der Zeile `i` (0 = oberste sichtbare).
func row_origin(i: int) -> Vector2i:
	return Vector2i(bounds.position.x, bounds.position.y + i * row_h)
