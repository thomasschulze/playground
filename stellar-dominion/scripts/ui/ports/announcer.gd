class_name Announcer
extends RefCounted
## Ansagen und Einzelklänge außerhalb des Einsatzklangs: gesprochene Zeilen (Landung, Fehlermeldungen beim Bauen und Platzieren)
## und einmalige Effekte (Triebwerk der Landung). Null-Objekt-Basisklasse; die App liefert den Adapter auf den echten Audiodienst,
## Tests zeichnen die Aufrufe auf. Szenen und Modi bekommen nur diesen Port, nie den Einsatzklang (`MissionAudioPort`).


## Sagt eine Zeile an (Schlüssel aus `VoiceLines`, z. B. `VoiceLines.CANNOT_PLACE`).
func announce(_line: String) -> void:
	pass


## Spielt einen Einzelklang (Schlüssel aus `SfxNames`), z. B. das Triebwerk der Landung.
func play_effect(_sfx_name: String, _volume: float = 1.0) -> void:
	pass
