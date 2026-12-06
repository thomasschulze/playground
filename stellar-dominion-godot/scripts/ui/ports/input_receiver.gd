class_name InputReceiver
extends RefCounted
## Empfänger der Spielfeld-Ereignisse des Eingabeübersetzers (`InputMapper`). Das Ereignisschema steht in
## `InputMapper.make_event`. Die Basisklasse verbraucht nichts; `GameController` überschreibt `handle`.


## Verarbeitet ein Ereignis (Dictionary im Schema des `InputMapper`); true = verbraucht.
func handle(_ev: Dictionary) -> bool:
	return false
