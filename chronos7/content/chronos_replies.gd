class_name ChronosReplies
extends ReplySet
## Default feedback texts; rotates through variants deterministically (one instance per session).

var _counters: Dictionary = {}


func look(hotspot_name: String) -> String:
	return _pick("look", [
		"%s. Nichts Auffälliges." % hotspot_name,
		"Ich sehe %s. Mehr gibt es dazu nicht zu sagen." % hotspot_name,
	])


func use(_hotspot_name: String) -> String:
	return _pick("use", ["Das bringt nichts.", "Ich wüsste nicht, wie.", "Hmm. Nein."])


func wrong_item(item_name: String, target_name: String) -> String:
	return _pick("wrong_item", [
		"%s und %s? Das passt nicht zusammen." % [item_name, target_name],
		"Ich glaube nicht, dass %s hier weiterhilft." % item_name,
		"Ich halte %s an %s. Nichts passiert." % [item_name, target_name],
	])


func same_item(item_name: String) -> String:
	return "%s mit sich selbst kombinieren? Philosophisch, aber nutzlos." % item_name


func cannot_combine(first_name: String, second_name: String) -> String:
	return _pick("cannot_combine", [
		"%s und %s wollen einfach nicht zusammenpassen." % [first_name, second_name],
		"Ich drehe %s und %s hin und her. Nichts." % [first_name, second_name],
	])


func _pick(kind: String, variants: Array) -> String:
	var next: int = _counters.get(kind, 0)
	_counters[kind] = next + 1
	return variants[next % variants.size()]
