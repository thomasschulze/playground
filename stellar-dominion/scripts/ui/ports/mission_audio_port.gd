class_name MissionAudioPort
extends RefCounted
## Einsatzklang (Soundtrack einer Mission): der Klang-Director, der Sim-Ereignisse in Effekte, Ansagen und Musik-Intensität übersetzt,
## und das Signal für Ansagen-Untertitel. Nur das Spielmodell kennt diesen Port; Einzelansagen und -effekte laufen über `Announcer`.
## Null-Objekt-Basisklasse; die App liefert den Adapter auf den echten Audiodienst.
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
