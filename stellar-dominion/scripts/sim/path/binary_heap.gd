class_name BinaryHeap
extends RefCounted
## Min-Heap aus Ganzzahl-Knoten mit float-Priorität (Doppel-Pushes erlaubt, A* löscht lazy).

var nodes := PackedInt32Array()
var prio := PackedFloat64Array()
var size := 0


func _init(capacity: int = 1024) -> void:
	nodes.resize(capacity)
	prio.resize(capacity)


func clear() -> void:
	size = 0


func push(node: int, priority: float) -> void:
	if size == nodes.size():
		_grow()
	var i := size
	size += 1
	while i > 0:
		var p := (i - 1) >> 1
		if prio[p] <= priority:
			break
		nodes[i] = nodes[p]
		prio[i] = prio[p]
		i = p
	nodes[i] = node
	prio[i] = priority


func pop() -> int:
	var top := nodes[0]
	size -= 1
	var n := size
	if n > 0:
		var last_node := nodes[n]
		var last_prio := prio[n]
		var i := 0
		while true:
			var l := 2 * i + 1
			if l >= n:
				break
			var r := l + 1
			var c := r if (r < n and prio[r] < prio[l]) else l
			if prio[c] >= last_prio:
				break
			nodes[i] = nodes[c]
			prio[i] = prio[c]
			i = c
		nodes[i] = last_node
		prio[i] = last_prio
	return top


func _grow() -> void:
	nodes.resize(nodes.size() * 2)
	prio.resize(prio.size() * 2)
