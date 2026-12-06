extends TestCase
## Plays the whole adventure headlessly through the Interaction API, from the lab to the ending.

var play: Interaction
var view: StateView
var messages: Array[String] = []
var travels: Array[String] = []
var dialogs: Array[String] = []
var ending_summary: Dictionary = {}
var steps := 0
var now := 0


func _clock() -> int:
	return now


func _new_game() -> GameSession:
	var game := GameSession.create(ChronosContent.create(), _clock)
	play = game.interaction
	view = game.view
	messages.clear()
	travels.clear()
	dialogs.clear()
	game.events.message_posted.connect(func(text: String) -> void: messages.append(text))
	game.events.travel_started.connect(func(_from: Destination, to: Destination) -> void: travels.append(to.id))
	game.events.dialog_requested.connect(func(timeline: String) -> void: dialogs.append(timeline))
	game.events.game_finished.connect(func(summary: Dictionary) -> void: ending_summary = summary)
	return game


func _last() -> String:
	return messages[-1] if not messages.is_empty() else ""


## Runs one player action; it must be possible and must produce feedback unless `silent`.
func _step(label: String, performed: bool, silent := false) -> void:
	steps += 1
	check(performed, "%s: Aktion war nicht möglich (Szene %s)" % [label, view.scene_id])
	if not silent:
		check(not messages.is_empty(), "%s: keine Rückmeldung" % label)


func _says(label: String, fragment: String) -> void:
	check_contains(_last(), fragment, label)


func _in(label: String, scene_id: String) -> void:
	check_equal(view.scene_id, scene_id, label)


func _holds(label: String, item_id: String) -> void:
	check(view.has_item(item_id), "%s: sollte %s tragen" % [label, item_id])


func test_full_playthrough() -> void:
	_new_game()
	# --- Labor -------------------------------------------------------------
	_step("Notiz", play.look("notiz")); _says("Notiz", "Resonator")
	_step("Ins Cockpit ohne Strom", play.use("maschine")); _in("Cockpit", "cockpit")
	_step("Heimkehr gesperrt", play.use("ziel-home")); _says("Heimkehr", "alle drei Resonatoren")
	_step("Ziel Urwald", play.use("ziel-urwald")); _says("Ziel", "Ziel eingestellt")
	_step("Hebel ohne Ladung", play.use("hebel")); _says("Hebel", "keine Ladung")
	check_equal(view.machine.location.id, "lab", "noch im Labor")
	check(not play.use("ziel-lab"), "Labor darf nicht wählbar sein")
	_step("Aussteigen", play.use("luke"), true); _in("Aussteigen", "lab")
	_step("Werkzeugkiste", play.use("werkzeugkiste")); _holds("Werkzeugkiste", "sicherung")
	_step("Falscher Gegenstand", play.use_item_on("sicherung", "fenster")); _says("Falsch", "Ersatzsicherung")
	_step("Mit sich selbst", play.combine("sicherung", "sicherung")); _says("Selbst", "selbst")
	_step("Sicherung einsetzen", play.use_item_on("sicherung", "sicherungskasten"))
	check_equal(view.machine.charge, 1, "Ladung nach Sicherung")
	_step("Einsteigen", play.use("maschine")); _in("Einsteigen", "cockpit")
	_step("Ziel Urwald", play.use("ziel-urwald"))
	_step("Sprung", play.use("hebel"))
	check_equal(travels, ["urwald"] as Array[String], "erster Sprung")
	# --- Urwald ------------------------------------------------------------
	_step("Burg vormerken", play.use("ziel-burg")); _says("Burg", "Ziel eingestellt")
	_step("Ohne Ladung", play.use("hebel")); _says("Ladung", "keine Ladung")
	_step("Aussteigen", play.use("luke"), true); _in("Lichtung", "urwald.lichtung")
	_step("Feuerstein", play.use("feuerstein")); _holds("Feuerstein", "feuerstein")
	check(not play.use("feuerstein"), "Feuerstein ist weg")
	_step("Farnwedel", play.use("farn")); _holds("Farn", "farnwedel")
	_step("Fisch mit der Hand", play.use("bach")); _says("Bach", "schneller")
	_step("Zum Vulkan", play.use("links"), true); _in("Vulkan", "urwald.vulkan")
	_step("Ast", play.use("ast")); _holds("Ast", "ast")
	_step("Liane", play.use("liane")); _holds("Liane", "liane")
	_step("Fackel", play.use_item_on("ast", "lava")); _holds("Fackel", "fackel")
	_step("Kescher", play.combine("liane", "farnwedel")); _holds("Kescher", "farnkescher")
	_step("Zur Lichtung", play.use("rechts"), true); _in("Lichtung", "urwald.lichtung")
	_step("Fisch keschern", play.use_item_on("farnkescher", "bach")); _holds("Fisch", "urfisch")
	_step("Zur Felswand", play.use("rechts"), true); _in("Felswand", "urwald.felsen")
	_step("Echse blockiert", play.use("hoehle")); _in("Echse", "urwald.felsen")
	_step("Echse füttern", play.use_item_on("urfisch", "echse"))
	check(not view.has_item("urfisch"), "Fisch verfüttert")
	_step("Höhle", play.use("hoehle")); _in("Höhle", "urwald.hoehle")
	_step("Bernstein mit Hand", play.use("ader")); _says("Ader", "fest")
	_step("Bernstein lösen", play.use_item_on("feuerstein", "ader")); _holds("Bernstein", "bernstein")
	_step("Hinaus", play.use("hinaus"), true); _in("Hinaus", "urwald.felsen")
	_step("Lichtung", play.use("links"), true)
	_step("Maschine", play.use("maschine"), true); _in("Maschine", "cockpit")
	_step("Fackel ist kein Resonator", play.use_item_on("fackel", "kern")); _says("Kern", "Fackel")
	_step("Bernstein einsetzen", play.use_item_on("bernstein", "kern"))
	check_equal(view.machine.charge, 1, "Ladung nach Bernstein")
	_step("Aktueller Ort", play.use("ziel-urwald")); _says("Aktuell", "Da bist du gerade")
	_step("Burg wählen", play.use("ziel-burg"))
	_step("Sprung zur Burg", play.use("hebel"))
	check_equal(view.machine.location.id, "burg", "in der Burg")
	_step("Urwald gesperrt", play.use("ziel-urwald")); _says("Besucht", "Dort warst du schon")
	# --- Burg --------------------------------------------------------------
	_step("Aussteigen", play.use("luke"), true); _in("Hof", "burg.hof")
	_step("Wache blockiert", play.use("turmtuer")); _in("Tür", "burg.hof")
	_step("Wache ansprechen", play.use("wache"), true)
	check_equal(dialogs, ["burg_wache"] as Array[String], "Dialog ohne Losung")
	_step("Fackel zeigen", play.use_item_on("fackel", "wache")); _says("Fackel", "Feuer")
	_step("Zur Schmiede", play.use("rechts"), true); _in("Schmiede", "burg.schmiede")
	_step("Glut", play.use("esse")); _says("Esse", "heiß")
	_step("Zange", play.use("zange")); _holds("Zange", "zange")
	_step("Wachplan", play.use("wachplan")); _holds("Wachplan", "wachplan")
	_step("Draht", play.use_item_on("zange", "esse")); _holds("Draht", "kupferdraht")
	_step("Zum Hof", play.use("links"), true); _in("Hof", "burg.hof")
	_step("Wache mit Losung", play.use("wache"), true)
	check_equal(dialogs[-1], "burg_wache_losung", "Dialog mit Losung")
	check(play.handle_dialog_signal(BurgLogic.SIGNAL_PASSWORD_OK), "Dialogsignal verarbeitet")
	_says("Wache", "tritt beiseite")
	check(not play.use("wache"), "Wache steht nicht mehr im Weg")
	_step("In den Turm", play.use("turmtuer")); _in("Turm", "burg.turm")
	_step("Buch", play.look("buch")); _says("Buch", "Wasser im Bauch")
	_step("Glaskolben", play.use("glaskolben")); _holds("Kolben", "glaskolben")
	_step("Leerer Kolben", play.use_item_on("glaskolben", "blitzableiter")); _says("Blitzableiter", "leerer Kolben")
	_step("Zu früh kombiniert", play.combine("glaskolben", "kupferdraht")); _holds("Kolben bleibt", "glaskolben")
	_step("Treppe", play.use("treppe"), true); _in("Hof", "burg.hof")
	_step("Wasser", play.use_item_on("glaskolben", "brunnen")); _holds("Wasser", "wasserkolben")
	_step("Leidener Flasche", play.combine("kupferdraht", "wasserkolben")); _holds("Leidener", "leidener")
	_step("Wieder hinauf", play.use("turmtuer")); _in("Turm", "burg.turm")
	_step("Blitz", play.use_item_on("leidener", "blitzableiter")); _holds("Blitz", "blitzflasche")
	_step("Hinunter", play.use("treppe"), true)
	_step("Maschine", play.use("maschine"), true); _in("Cockpit", "cockpit")
	_step("Blitz einsetzen", play.use_item_on("blitzflasche", "kern"))
	check_equal(view.machine.slots, ["bernstein", "blitzflasche"] as Array[String], "zwei Kammern")
	_step("Station wählen", play.use("ziel-station"))
	_step("Sprung zur Station", play.use("hebel"))
	check_equal(view.machine.location.id, "station", "auf der Station")
	# --- Station -----------------------------------------------------------
	_step("Aussteigen", play.use("luke"), true); _in("Bucht", "station.bucht")
	_step("Tafel", play.look("tafel")); _says("Tafel", StationLogic.SECRET)
	_step("Schrank", play.use("schrank")); _holds("Multitool", "multitool")
	_step("Drohne", play.use("drohne")); _holds("Drohne", "drohne")
	_step("Kontrollraum", play.use("rechts"), true); _in("Kontrolle", "station.kontrolle")
	_step("Tür zu", play.use("reaktortuer")); _says("Tür", "Verriegelt")
	_step("Mikrozelle", play.use_item_on("multitool", "automat")); _holds("Zelle", "mikrozelle")
	_step("Terminal", play.use("terminal"), true); _in("Terminal", "station.terminal")
	_step("Falscher Code", play.use("ok")); _says("Code", "verweigert")
	for digit_press in [[1, 2], [2, 2], [3, 1], [4, 9]]:
		for i in digit_press[1]:
			_step("Ziffer", play.use("ziffer%d" % digit_press[0]), true)
	check_equal(StationLogic.code_digits(view), [2, 2, 1, 9], "Code eingegeben")
	_step("Richtiger Code", play.use("ok")); _in("Kontrolle", "station.kontrolle")
	_step("Reaktor", play.use("reaktortuer"), true); _in("Reaktor", "station.reaktor")
	_step("Zelle mit der Hand", play.use("zelle")); _says("Zelle", "Dosimeter")
	_step("Tote Drohne", play.use_item_on("drohne", "zelle")); _says("Drohne", "Energie")
	_step("Drohne aktivieren", play.combine("drohne", "mikrozelle")); _holds("aktiv", "drohne_aktiv")
	_step("Drohne schicken", play.use_item_on("drohne_aktiv", "zelle"), true)
	check_equal(dialogs[-1], "station_drohne", "Drohnen-Dialog")
	check(play.handle_dialog_signal(StationLogic.SIGNAL_DRONE_FETCH), "Drohnen-Signal")
	_holds("Plasma", "plasmazelle")
	_step("Hinaus", play.use("hinaus"), true)
	_step("Andockbucht", play.use("rechts"), true)
	_step("Maschine", play.use("maschine"), true); _in("Cockpit", "cockpit")
	_step("Heimkehr gesperrt", play.use("ziel-home")); _says("Heimkehr", "alle drei")
	_step("Plasma einsetzen", play.use_item_on("plasmazelle", "kern")); _says("Kern", "Heimkehr ist freigeschaltet")
	_step("Heimkehr wählen", play.use("ziel-home")); _says("Heim", "Ziel eingestellt")
	now = 754_000
	_step("Heimsprung", play.use("hebel"), true)
	# --- Ende --------------------------------------------------------------
	check_equal(travels, ["urwald", "burg", "station", "home"] as Array[String], "alle Sprünge")
	check(not ending_summary.is_empty(), "Ende erreicht")
	check_equal(ending_summary.get("jumps"), 4, "Sprünge")
	check_equal(ending_summary.get("seconds"), 754, "Spielzeit")
	check(int(ending_summary.get("clicks", 0)) >= steps - 2, "Klicks gezählt")
	check(not play.use("hebel"), "nach dem Ende keine Aktionen")
	check(not play.look_item("drohne_aktiv"), "nach dem Ende kein Ansehen")
	check(not play.combine("drohne_aktiv", "drohne_aktiv"), "nach dem Ende kein Kombinieren")
	check(not play.handle_dialog_signal(StationLogic.SIGNAL_DRONE_FETCH), "nach dem Ende keine Dialogsignale")
	print("  Durchgespielt: %d Schritte, %d Sprünge, %d Klicks." % [steps, ending_summary.get("jumps", 0), ending_summary.get("clicks", 0)])


func test_each_session_starts_fresh() -> void:
	_new_game()
	play.look("fenster")
	play.use("fenster")
	check_equal(_last(), "Das bringt nichts.", "Antwort-Rotation beginnt pro Sitzung neu")
	check_equal(view.scene_id, "lab", "Startszene")
	check_equal(view.machine.charge, 0, "keine Ladung")
	check(view.flag("lab.power") == false, "Flags sind strikt boolesch")
	check(not play.use("ziel-urwald"), "Cockpit-Hotspots gibt es im Labor nicht")
	check(not play.handle_dialog_signal("gibt-es-nicht"), "unbekanntes Dialogsignal")


func test_snapshot_restores_progress() -> void:
	var game := _new_game()
	play.use("werkzeugkiste")
	play.use_item_on("sicherung", "sicherungskasten")
	play.use("maschine")
	var restored := GameSession.create(ChronosContent.create(), _clock, game.snapshot())
	check_equal(restored.view.scene_id, "cockpit", "Szene")
	check_equal(restored.view.machine.charge, 1, "Ladung")
	check(restored.view.flag(LabLogic.POWER), "Strom-Flag")
	check(not restored.view.has_item("sicherung"), "Sicherung verbraucht")
