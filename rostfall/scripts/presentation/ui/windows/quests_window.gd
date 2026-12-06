class_name QuestsWindow
extends GameWindow
## Aufgabenliste (Panels.quests in JS): bereit zur Abgabe zuerst, dann aktiv, dann erledigt.

const QuestTable = preload("res://scripts/data/quests.gd")
const ORDER := [QuestLog.STATUS_READY, QuestLog.STATUS_ACTIVE, QuestLog.STATUS_DONE]

var _game: Game


func _init(game: Game) -> void:
	super("quests", "Aufgaben")
	_game = game
	min_width = 560.0


func refresh() -> void:
	clear_body()
	var ql := _game.quests
	var rows: Array[Dictionary] = []
	for id: String in QuestTable.QUESTS:
		if ql.get_state(id) == null:
			continue
		rows.append({"id": id, "status": ql.status(id)})
	rows.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return ORDER.find(a["status"]) < ORDER.find(b["status"]))
	if rows.is_empty():
		body.add_child(UiStyle.rich("[color=#8b93a4]Keine Aufgaben. Sprich mit Kommandantin Brandt im Lager – sie hat immer Arbeit und selten Kaffee.[/color]", 15, 520.0))
		return
	for r in rows:
		body.add_child(_quest_block(r["id"], r["status"], ql))
		body.add_child(UiStyle.sep())


func _quest_block(id: String, status: String, ql: QuestLog) -> Control:
	var q: Dictionary = QuestTable.QUESTS[id]
	var progress := ql.progress_of(id)
	var tag := "erledigt" if status == QuestLog.STATUS_DONE else ("abgeben" if status == QuestLog.STATUS_READY else "aktiv")
	var lines: Array[String] = ["[color=#ffd24a][b]%s[/b][/color] [color=#8b93a4]%s[/color]" % [UiStyle.escape_bbcode(q["title"]), tag], UiStyle.escape_bbcode(q["desc"])]
	var objectives: Array = q["objectives"]
	for i in objectives.size():
		var o: Dictionary = objectives[i]
		var done: bool = progress[i] >= o["count"]
		lines.append("[color=%s]• %s: [b]%d/%d[/b][/color]" % ["#7fd16a" if done else "#d8dce6", UiStyle.escape_bbcode(o["label"]), int(progress[i]), int(o["count"])])
	if status == QuestLog.STATUS_READY:
		lines.append("[color=#a8c8ff]Bereit zur Abgabe bei %s.[/color]" % UiStyle.escape_bbcode(QuestTable.NPCS[q["giver"]]["name"]))
	return UiStyle.rich("\n".join(lines), 15, 520.0)
