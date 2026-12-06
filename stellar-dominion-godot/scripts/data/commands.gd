class_name Commands
extends RefCounted
## Einzige Fabrik der Sim-Befehle. Liefert exakt die Dictionaries der Sim-Grenze (`Protocol.Command.*`, camelCase-Schlüssel
## in fester Reihenfolge wie in CONTRACT_GODOT.md bzw. `CommandHandler`), damit die Befehlsform an einer einzigen Stelle steht und
## die Golden Traces vergleichbar bleiben. Oberfläche, KI und `CommandHandler` bauen Befehle nur hierüber.
## Koordinaten sind Tile-Koordinaten (`x`, `y`), `tx`/`ty` ganzzahlige Tile-Indizes.


## Einheiten zu einem Punkt bewegen.
static func move(ids: Array[int], x: float, y: float) -> Dictionary:
	return { "type": Protocol.Command.MOVE, "ids": ids, "x": x, "y": y }


## Angriffsbewegung zu einem Punkt (unterwegs wird alles Feindliche bekämpft).
static func attack_move(ids: Array[int], x: float, y: float) -> Dictionary:
	return { "type": Protocol.Command.ATTACK_MOVE, "ids": ids, "x": x, "y": y }


## Ziel angreifen (bei feindlichen Gebäuden mit Eroberer: einnehmen).
static func attack(ids: Array[int], target_id: int) -> Dictionary:
	return { "type": Protocol.Command.ATTACK, "ids": ids, "targetId": target_id }


## Erntefeld bei (x, y) bearbeiten (Nicht-Ernter bewegen sich nur dorthin).
static func harvest(ids: Array[int], x: float, y: float) -> Dictionary:
	return { "type": Protocol.Command.HARVEST, "ids": ids, "x": x, "y": y }


## Gebäude betreten (andocken, reparieren lassen, einnehmen).
static func enter(ids: Array[int], target_id: int) -> Dictionary:
	return { "type": Protocol.Command.ENTER, "ids": ids, "targetId": target_id }


static func stop(ids: Array[int]) -> Dictionary:
	return { "type": Protocol.Command.STOP, "ids": ids }


## Fahrzeug `id` (MBF) zum Gebäude entfalten.
static func deploy(id: int) -> Dictionary:
	return { "type": Protocol.Command.DEPLOY, "id": id }


## Eintrag `item` in die Bauschleife einreihen.
static func build(item: String) -> Dictionary:
	return { "type": Protocol.Command.BUILD, "item": item }


## Eintrag `item` aus der Bauschleife nehmen.
static func cancel(item: String) -> Dictionary:
	return { "type": Protocol.Command.CANCEL, "item": item }


## Fertiges Gebäude `item` mit der Ecke oben links auf der Kachel `tile` setzen.
static func place(item: String, tile: Vector2i) -> Dictionary:
	return { "type": Protocol.Command.PLACE, "item": item, "tx": tile.x, "ty": tile.y }


## Gebäude `id` verkaufen.
static func sell(id: int) -> Dictionary:
	return { "type": Protocol.Command.SELL, "id": id }


## Reparatur des Gebäudes `id` ein- oder ausschalten.
static func set_repair(id: int, enabled: bool) -> Dictionary:
	return { "type": Protocol.Command.SET_REPAIR, "id": id, "enabled": enabled }
