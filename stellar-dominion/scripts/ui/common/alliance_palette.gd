class_name AlliancePalette
extends RefCounted
## Das Allianzblau (Teamrampe `"blue"` der Grafikpalette) für eroberte Planeten, ihre Fähnchen und Beschriftungen in Galaxiekarte,
## Missionswahl und Nachbesprechung – benannte Stufen statt Rohfarben in den Szenen.

const TEAM := "blue"

## Dunkler Rand des eroberten Planeten (Rampenstufe 1).
static var ring: Color = GfxPalette.team_color_of(TEAM, 1)
## Schattenstreifen des Fähnchens (Stufe 2).
static var flag_shadow: Color = GfxPalette.team_color_of(TEAM, 2)
## Körper des eroberten Planeten (Stufe 3).
static var body: Color = GfxPalette.team_color_of(TEAM, 3)
## Fähnchen und Statuszeile „Erobert“ (Stufe 4).
static var flag: Color = GfxPalette.team_color_of(TEAM, 4)
## Heller Text (Planetenname, Meldung der Nachbesprechung; Stufe 5).
static var label: Color = GfxPalette.team_color_of(TEAM, 5)
