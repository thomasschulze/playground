class_name Selection
extends RefCounted
## Aktuelle Auswahl und Kontrollgruppen des Spielers (Strg+1..9 / 1..9). Hält nur Ids und löst sie bei Bedarf gegen die
## Welt auf, damit tote oder eroberte Entities still herausfallen (Port von ui/game/Selection.js).

var world: SimulationApi
var player: int
## Ids als Menge (Dictionary id → true, Einfügereihenfolge bleibt erhalten)
var ids: Dictionary = {}
## Gruppennummer → Array[int]
var groups: Dictionary = {}


func _init(sim: SimulationApi, local_player: int) -> void:
	world = sim
	player = local_player


func size() -> int:
	return ids.size()


func has(id: int) -> bool:
	return ids.has(id)


## Ersetzt die Auswahl.
func set_ids(new_ids: Array) -> void:
	ids = {}
	for id in new_ids:
		ids[int(id)] = true


func clear() -> void:
	ids.clear()


## Fügt eine Id hinzu oder entfernt sie (Shift-Klick).
func toggle(id: int) -> void:
	if ids.has(id):
		ids.erase(id)
	else:
		ids[id] = true


## Ausgewählte Id-Liste (Kopie).
func id_list() -> Array[int]:
	var out: Array[int] = []
	for id: int in ids:
		out.append(id)
	return out


## Lebende ausgewählte Entities. Nebenwirkung: Ids nicht mehr existierender Entities werden entfernt
## (eroberte bleiben ausgewählt, nehmen aber keine Befehle mehr an, siehe `own_units`).
func live_entities() -> Array[Entity]:
	var out: Array[Entity] = []
	for id: int in ids.keys():
		var e := world.get_entity(id)
		if e == null:
			ids.erase(id)
			continue
		out.append(e)
	return out


## Ausgewählte Einheiten des lokalen Spielers (die, die Befehle annehmen).
func own_units() -> Array[Unit]:
	var out: Array[Unit] = []
	for e in live_entities():
		if e.kind == &"unit" and e.owner == player:
			out.append(e as Unit)
	return out


## Das einzelne ausgewählte Gebäude, falls die Auswahl genau eines ist.
func building() -> Building:
	var list := live_entities()
	if list.size() == 1 and list[0].kind == &"building":
		return list[0] as Building
	return null


## Speichert die eigenen ausgewählten Einheiten als Gruppe `n`; liefert deren Anzahl.
func assign_group(n: int) -> int:
	var own: Array[int] = []
	for u in own_units():
		own.append(u.id)
	if not own.is_empty():
		groups[n] = own
	return own.size()


## Wählt Gruppe `n`; liefert die lebenden Entities der Gruppe.
func recall_group(n: int) -> Array[Entity]:
	var alive: Array[int] = []
	var stored: Array = groups.get(n, [])
	for id: int in stored:
		var e := world.get_entity(id)
		if e != null and e.owner == player:
			alive.append(id)
	groups[n] = alive
	if not alive.is_empty():
		set_ids(alive)
	var out: Array[Entity] = []
	for id in alive:
		out.append(world.get_entity(id))
	return out
