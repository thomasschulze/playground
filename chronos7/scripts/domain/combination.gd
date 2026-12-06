class_name Combination
extends RefCounted
## Recipe for combining two carried items. Without `result_id` it only produces a remark.

var first_id: String
var second_id: String
var result_id: String
var text: String


func _init(first: String, second: String, result: String, text_: String) -> void:
	first_id = first
	second_id = second
	result_id = result
	text = text_


func matches(a: String, b: String) -> bool:
	return (a == first_id and b == second_id) or (a == second_id and b == first_id)


var produces_item: bool:
	get: return not result_id.is_empty()
