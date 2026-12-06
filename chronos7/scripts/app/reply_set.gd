class_name ReplySet
extends RefCounted
## Default feedback when content scripts nothing specific. Content subclasses this with its texts;
## one instance per game session, so any rotation state never leaks between sessions.


func look(hotspot_name: String) -> String:
	return "%s." % hotspot_name


func use(_hotspot_name: String) -> String:
	return "Das geht nicht."


func wrong_item(item_name: String, target_name: String) -> String:
	return "%s und %s passen nicht zusammen." % [item_name, target_name]


func same_item(item_name: String) -> String:
	return "%s mit sich selbst? Nein." % item_name


func cannot_combine(first_name: String, second_name: String) -> String:
	return "%s und %s lassen sich nicht kombinieren." % [first_name, second_name]
