class_name UiAudioPort
extends RefCounted
## Schmale Klang-Schnittstelle der UI-Logik (ersetzt das `audio`-Objekt des JS). Die Basisklasse tut nichts; die Szene
## übergibt einen Adapter, der diese Aufrufe an den echten Audiodienst weiterreicht. Tests zeichnen die Aufrufe auf.

## Untertitel einer gesprochenen Ansage (Priorität ab 1 gehört ins Nachrichtenprotokoll). Der Adapter sendet es.
@warning_ignore("unused_signal")
signal subtitle(text: String, priority: int)


func ui_select() -> void:
	pass


func ui_click() -> void:
	pass


func ui_hover() -> void:
	pass


func ui_confirm() -> void:
	pass


func ui_error() -> void:
	pass


func ui_ack_move() -> void:
	pass


func ui_ack_attack() -> void:
	pass


## Ansagen-Schlüssel (`VoiceLines.*`, z. B. `VoiceLines.CANNOT_PLACE`).
func say_voice(_key: String) -> void:
	pass


## Tipp-Klick der Einsatzbesprechung.
func ui_typing() -> void:
	pass


## Startet ein Musikstück (`"menu"`, `"galaxy"`, `"briefing"`, `"victory"`, `"defeat"` oder ein Biom).
func play_music(_key: String, _fade: float = 1.5) -> void:
	pass


func stop_music(_fade: float = 1.0) -> void:
	pass


func play_sfx(_sfx_name: String, _volume: float = 1.0) -> void:
	pass


## Spiel-Klang für eine Mission: Der Adapter erzeugt den Klang-Director für den hörenden Spieler;
## `get_view_tiles: () -> Rect2` liefert den Kameraausschnitt in Tiles.
func begin_mission_audio(_player: int, _get_view_tiles: Callable) -> void:
	pass


## Gibt ein Sim-Ereignis an den Klang-Director (nicht beim stillen Vorspulen aufrufen).
func mission_event(_event: Dictionary) -> void:
	pass


## Einmal pro Frame, auch während der Pause.
func update_mission_audio() -> void:
	pass


func end_mission_audio() -> void:
	pass
