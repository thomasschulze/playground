class_name InputReceiver
extends RefCounted
## Empfänger der Spielfeld-Ereignisse des Eingabeübersetzers (`InputMapper`). Die Basisklasse verbraucht nichts;
## `GameController` überschreibt `handle`.


## Verarbeitet ein Ereignis; true = verbraucht.
func handle(_ev: UiInputEvent) -> bool:
	return false
