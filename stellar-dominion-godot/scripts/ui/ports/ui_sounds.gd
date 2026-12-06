class_name UiSounds
extends RefCounted
## Bedienklänge der Oberfläche: Widgets, Menüs und Spielsteuerung (Quittierungen). Die Basisklasse ist ein Null-Objekt;
## die App liefert einen Adapter auf den echten Audiodienst, Tests zeichnen die Aufrufe auf.


func hover() -> void:
	pass


func click() -> void:
	pass


func confirm() -> void:
	pass


func error() -> void:
	pass


## Tipp-Klick der Einsatzbesprechung.
func typing() -> void:
	pass


## Auswahl-Rückmeldung (Einheiten gewählt).
func select() -> void:
	pass


## Quittierung eines Bewegungs-/Stopp-/Entfaltungsbefehls.
func ack_move() -> void:
	pass


## Quittierung eines Angriffsbefehls.
func ack_attack() -> void:
	pass
