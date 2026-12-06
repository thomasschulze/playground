class_name VoiceBackend
extends RefCounted
## Schnittstelle eines Sprach-Ausgabewegs des Ansagers (TTS oder gebackener Chirp).


## Kann dieser Weg gerade sprechen?
func is_ready() -> bool:
	return false


## Beginnt die Ausgabe. `volume` 0..1 (linear). `on_end` wird aufgerufen, wenn die Ausgabe endet (auch bei Abbruch durch
## das System). Rückgabe: erwartete Dauer in Sekunden (Sicherheitsfrist des Ansagers) oder -1, wenn nichts gestartet wurde.
func speak(_key: String, _text: String, _volume: float, _on_end: Callable) -> float:
	return -1.0


func cancel() -> void:
	pass
