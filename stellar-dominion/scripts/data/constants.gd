class_name Const
extends RefCounted
## Globale Konstanten, von jeder Schicht nutzbar (Port von src/data/constants.js). Reine Daten, keine Logik.

## Pixelgröße einer Kartenkachel (nur Rendering; die Sim rechnet in Tile-Einheiten).
const TILE := 24

## Interne (unskalierte) Auflösung.
const SCREEN_W := 640
const SCREEN_H := 360

## Fester Sim-Schritt: immer 1 / TICKS_PER_SECOND.
const TICKS_PER_SECOND := 60
const TICK_DT := 1.0 / 60.0

## Besitzer-Id für neutrale Entities (Planetenbestien).
const NEUTRAL := -1
## Platzhalter „alle Besitzer“ für Abfragen mit Besitzerfilter (`SimView.units_in_rect`); kein gültiger Besitzer.
const OWNER_ANY := -2

## Anzahl gerenderter Richtungen für Fahrzeuge/Türme bzw. Infanterie (die Sim nutzt Radiant).
const VEHICLE_FACINGS := 16
const INFANTRY_FACINGS := 8

## Rückerstattung beim Verkaufen eines Gebäudes.
const SELL_REFUND := 0.5

## Einheiten mit Höhe z werden z * ALTITUDE_DRAW_FACTOR Tiles höher gezeichnet (und gepickt).
const ALTITUDE_DRAW_FACTOR := 0.5
