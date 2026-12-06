class_name ModeContext
extends RefCounted
## Gemeinsame Abhängigkeiten der Interaktionsmodi (JS: `ModeContext`).

var world: SimulationApi
var player: int
var selection: Selection
var audio: UiAudioPort
## Gibt einen Sim-Befehl für den lokalen Spieler aus: `(cmd: Dictionary) -> void`
var issue: Callable
## Wählt Entities aus (mit Klang): `(entities: Array) -> void`
var select_entities: Callable
## Wechselt den Modus: `(mode: InteractionMode) -> void`
var set_mode: Callable
