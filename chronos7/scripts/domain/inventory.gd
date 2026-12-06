class_name Inventory
extends RefCounted
## Ordered set of item ids the player carries. Pure data, no engine dependencies.

var _items: Array[String] = []


func has(item_id: String) -> bool:
	return _items.has(item_id)


## Adds the item once; adding an item that is already carried changes nothing.
func add(item_id: String) -> void:
	if not _items.has(item_id):
		_items.append(item_id)


## Removes the item; removing an item that is not carried changes nothing.
func remove(item_id: String) -> void:
	_items.erase(item_id)


## A copy of the carried item ids in pick-up order.
func list() -> Array[String]:
	return _items.duplicate()


func restore(item_ids: Array) -> void:
	_items.clear()
	for id in item_ids:
		add(String(id))
