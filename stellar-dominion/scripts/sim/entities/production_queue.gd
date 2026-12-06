class_name ProductionQueue
extends RefCounted
## Eine Produktionswarteschlange eines Spielers (je Kategorie).

var items: Array[String] = []
var spent: float = 0.0
var ready: bool = false
var paused: bool = false
