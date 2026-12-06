class_name SimulationApi
extends SimView
## Das einzige Steuerungsgesicht der Sim (CONTRACT.md §1–§2): die lesende `SimView` plus Takt, Befehle und Ereignisse.
##
## Umhüllt eine SimWorld und leitet nur Read-Model-Felder sowie die Vertragsabfragen/-befehle weiter. Nur Code, der
## die Sim antreibt (`GameSession` – privat –, ShotDirector, Soak-/Replay-Tests), hält eine `SimulationApi`; alle Leser
## (GameScreenModel, gfx, Auswahl, Hover, Kamera, Anzeigen) bekommen dieselbe Instanz als `SimView` (`GameSession.view`).


func _init(world: SimWorld) -> void:
	super(world)


## Schaltet genau einen TICK_DT weiter.
func step() -> void:
	_w.step()


## Sendet einen Befehl für `player` (Spielerindex); liefert, ob die Sim ihn angenommen hat.
func issue(player: int, command: Dictionary) -> bool:
	return _w.issue(player, command)


## Holt und leert die Ereignisliste seit dem letzten Aufruf (Ereignis-Dictionaries wie im JS, `type` = `Protocol.Event.*`).
func drain_events() -> Array[Dictionary]:
	return _w.drain_events()
