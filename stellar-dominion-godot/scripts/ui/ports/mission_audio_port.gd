class_name MissionAudioPort
extends RefCounted
## Einsatzklang: Klang-Director während einer Mission, Ansagen und Einzelklänge der Landung. Null-Objekt-Basisklasse;
## die App liefert den Adapter auf den echten Audiodienst.
##
## Lebenszyklus einer Mission: `begin_mission` → pro Sim-Ereignis `on_event` (nicht beim stillen Vorspulen), pro Frame `update`
## (auch während der Pause) → `end_mission`.

## Untertitel einer gesprochenen Ansage (Priorität ab 1 gehört ins Nachrichtenprotokoll). Der Adapter sendet es.
@warning_ignore("unused_signal")
signal line_spoken(text: String, priority: int)


## Der Adapter erzeugt den Klang-Director für den hörenden Spieler; `get_view_tiles: () -> Rect2` liefert den Kameraausschnitt in Tiles.
func begin_mission(_player: int, _get_view_tiles: Callable) -> void:
	pass


## Gibt ein Sim-Ereignis an den Klang-Director.
func on_event(_event: Dictionary) -> void:
	pass


func update() -> void:
	pass


func end_mission() -> void:
	pass


## Sagt eine Zeile an (Schlüssel aus `VoiceLines`, z. B. `VoiceLines.CANNOT_PLACE`).
func announce(_line: String) -> void:
	pass


## Spielt einen Einzelklang (Schlüssel aus `SfxNames`), z. B. das Triebwerk der Landung.
func play_effect(_sfx_name: String, _volume: float = 1.0) -> void:
	pass
