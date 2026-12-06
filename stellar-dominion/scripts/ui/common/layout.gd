class_name Layout
extends RefCounted
## Bildschirmaufteilung des Spiels (Port von ui/game/layout.js): Spielfeld links, Seitenleiste rechts.

const SCREEN_W := Const.SCREEN_W
const SCREEN_H := Const.SCREEN_H
const VIEW_W := 496
const VIEW_H := Const.SCREEN_H
const SIDEBAR_X := 496
const SIDEBAR_W := 144

## Seitenleisten-Bereiche in Bildschirmpixeln.
const HEADER := Rect2i(SIDEBAR_X, 0, SIDEBAR_W, 18)
const RADAR := Rect2i(SIDEBAR_X + 4, 21, 136, 112)
const BUTTONS_Y := 137
const BUTTONS_H := 14
const POWER := Rect2i(SIDEBAR_X + 3, 156, 6, 186)
## Bau-Raster: zwei Spalten (Gebäude | Einheiten).
const GRID_X := SIDEBAR_X + 11
const GRID_Y := 156
const GRID_COL_W := 64
const GRID_GAP := 2
const GRID_ROW_H := 41
const GRID_ROWS := 4
const SCROLL_Y := 322
const SCROLL_H := 14
const FOOTER_Y := 340
const FOOTER_H := 20

## Abstand vom Spielfeldrand (Pixel), ab dem die Karte scrollt.
const EDGE_SCROLL_MARGIN := 4


## Spalten des Bau-Rasters.
enum Column { STRUCTURES, UNITS }


## Lage der Bau-Spalte `column`.
static func grid_column(column: Column) -> GridColumnRect:
	var bounds := Rect2i(GRID_X + int(column) * (GRID_COL_W + GRID_GAP), GRID_Y, GRID_COL_W, GRID_ROWS * GRID_ROW_H)
	return GridColumnRect.new(bounds, GRID_ROW_H, GRID_ROWS)
