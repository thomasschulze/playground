class_name MusicPort
extends RefCounted
## Musikwahl der Szenen (Titel, Galaxie, Briefing, Nachbesprechung, Biom-Musik im Spiel). Null-Objekt-Basisklasse;
## die App liefert den Adapter auf den echten `MusicPlayer`.


## Startet ein Musikstück (`"menu"`, `"galaxy"`, `"briefing"`, `"victory"`, `"defeat"` oder ein Biom) mit Überblendung.
func play(_track: String, _fade: float = 1.5) -> void:
	pass


func stop(_fade: float = 1.0) -> void:
	pass
