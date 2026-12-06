class_name StationLogic
extends RefCounted
## Station Aurelia 2287: multitool, micro-cell from the coffee machine, door code 2219, drone fetches the plasma cell.

const LOCKER_OPEN := "station.schrank"
const CELL_TAKEN := "station.zelle"
const DOOR_OPEN := "station.offen"
const PLASMA_TAKEN := "station.plasma"
const CODE := "station.code"
const SECRET := "2219"
const DIGIT_COUNT := 4
## Dialog signal emitted when K-7 accepts the fetch order.
const SIGNAL_DRONE_FETCH := "station.drohne_holt"



## Current keypad digits, e.g. [2, 2, 1, 9].
static func code_digits(view: StateView) -> Array:
	return view.value(CODE)


## Start values of this area (merged into GameContent.initial_values).
static func initial_values() -> Dictionary:
	return {CODE: [0, 0, 0, 0]}


static func scenes() -> Array[SceneDef]:
	var terminal: Array = []
	for i in DIGIT_COUNT:
		terminal.append(_digit(i))
	terminal.append({"id": "ok", "name": "Bestätigen", "look": "Die grün leuchtende OK-Taste am Tastenfeld.", "use": _confirm_code})
	terminal.append(HotspotKit.down_exit("station.kontrolle", "Zurück", "zurueck"))
	return [
		SceneDef.new("station.bucht", "Andockbucht", [
			{"id": "fenster", "name": "Hangarfenster", "look": "Zwischen den Streben des Krangerüsts: ein blau-grüner Planet, Millionen Sterne – und dein Spiegelbild mit offenem Mund."},
			{"id": "tafel", "name": "Gedenktafel", "look": "Eine Plakette am Pfosten: „Station Aurelia – in Dienst gestellt im Jahr %s. Wir öffnen das Tor zu den Sternen.“" % SECRET},
			{"id": "schrank", "name": "Werkzeugkiste",
				"look": "Eine Werkzeugkiste auf einem Rollgestell. Ein Aufkleber: „Werkzeug bitte zurücklegen. Das gilt auch für dich, Kevin.“",
				"use": HotspotKit.one_shot("multitool", LOCKER_OPEN,
					"Du klappst den Deckel auf und nimmst ein Multitool heraus. „Universell“, verspricht die Gravur.",
					"Nur noch ein Handbuch mit 4000 Seiten. Nein danke.")},
			{"id": "drohne", "name": "Wartungsdrohne", "look": "Eine kleine Wartungsdrohne liegt neben dem Prüfstand, ausgeschaltet. Das Energiefach ist leer.",
				"pick_up": {"item": "drohne", "text": "Du steckst die leblose Drohne ein. Sie ist erstaunlich leicht."}},
			HotspotKit.machine_entrance("In der Tunnelöffnung des Triebwerksprüfstands flimmert das Zeitportal von CHRONOS-7. Die Warnlichter der Bucht blinken nervös – sie halten es offenbar für ein Shuttle.",
				"Zeitportal", "Du trittst ins Licht – und sitzt wieder im Cockpit."),
			HotspotKit.right_exit("station.kontrolle", "Zum Kontrollraum"),
		]),
		SceneDef.new("station.kontrolle", "Kontrollraum", [
			{"id": "monitor", "name": "Hauptmonitore", "look": "Drei Monitore: ein Lageplan der Station, Telemetrie, ein Balkendiagramm. Status der Crew: „Landurlaub“. Das erklärt die Stille."},
			{"id": "konsole", "name": "Konsole", "look": "Tausend Lämpchen, vier Bildschirme mit zitternden Kurven und kein einziger Knopf mit der Aufschrift „Zeitreise“."},
			{"id": "notiz", "name": "Klebezettel", "look": "Ein Zettel klebt am Pult: „Neuer Code für die Reaktortür: das Gründungsjahr der Station. Damit ihn sich ENDLICH alle merken! – Kmdt. Oyelaran“"},
			{"id": "automat", "name": "Kaffeeautomat",
				"look": HotspotKit.by_flag(CELL_TAKEN, "Rückwand ab, Fach leer, Schild dunkel. Ohne Mikrozelle ist der Automat tot. Die Crew wird mich hassen.",
					"Ein schwarzer Kaffeeautomat mit leuchtendem KAFFEE-Schild. Laut Typenschild an der Rückwand gespeist von einer Mikrozelle – genug Energie für 10.000 Tassen."),
				"use": HotspotKit.by_flag(CELL_TAKEN, "Nichts passiert.", "Er spuckt einen Becher graue Brühe aus: „Kaffee (synthetisch)“. Nein danke."),
				"use_with": {
					"multitool": HotspotKit.one_shot("mikrozelle", CELL_TAKEN,
						"Du schraubst die Rückwand ab und ziehst die Mikrozelle heraus. Der Automat seufzt elektronisch, das KAFFEE-Schild erlischt.",
						"Die Zelle hast du schon."),
				}},
			{"id": "reaktortuer", "name": "Reaktortür",
				"look": HotspotKit.by_flag(DOOR_OPEN, "Die Tür ist zur Seite geglitten. Dahinter pulsiert magentafarbenes Licht.",
					"Eine schwere Schiebetür mit Warnstreifen und der Aufschrift REAKTOR. Die Lampe darüber leuchtet rot. Links daneben ein Terminal."),
				"use": func(ctx: ActionContext) -> void:
					if ctx.flag(DOOR_OPEN):
						ctx.go_to("station.reaktor")
					else:
						ctx.say("Verriegelt. Das Terminal daneben verlangt einen Code.")},
			{"id": "terminal", "name": "Türterminal", "look": "Ein Tastenfeld mit kleinem Display, gleich neben der Reaktortür.",
				"use": func(ctx: ActionContext) -> void: ctx.go_to("station.terminal")},
			HotspotKit.right_exit("station.bucht", "Zur Andockbucht"),
		]),
		SceneDef.new("station.terminal", "Türterminal", terminal),
		SceneDef.new("station.reaktor", "Reaktorraum", [
			{"id": "kern", "name": "Fusionskern", "look": "Der Fusionskern der Station: eine Glassäule voll gleißendem Plasma, gebändigt von cyanfarbenen Magnetringen. Nicht hineinsehen. Zu spät."},
			{"id": "warnschild", "name": "Warnschild", "look": "Ein Holo-Schild flackert über den Steuerkästen: „Achtung Strahlung! Zutritt nur für Roboter und sehr Mutige.“"},
			{"id": "zelle", "name": "Plasmazelle",
				"look": HotspotKit.by_flag(PLASMA_TAKEN, "Die Halterung im Kasten ist leer. Das Strahlungsfeld flimmert weiter.",
					"In einem offenen Kasten unter den Steuerkästen steckt eine Plasmazelle, umgeben von flimmerndem Strahlungsfeld. Sie pulsiert im Takt des Kerns – ein Resonator!"),
				"use": HotspotKit.by_flag(PLASMA_TAKEN, "Da ist nichts mehr.", "Du streckst die Hand aus – dein Dosimeter kreischt. Das muss jemand erledigen, der keine Haut hat."),
				"use_with": {
					"drohne_aktiv": func(ctx: ActionContext) -> void:
						if ctx.flag(PLASMA_TAKEN):
							ctx.say("„Halterung leer. Auftrag bereits erledigt.“")
						else:
							ctx.start_dialog("station_drohne"),
					"drohne": "Du hältst die Drohne hin. Sie rührt sich nicht. Ohne Energie keine Heldentaten.",
					"multitool": "Das Multitool hat 37 Funktionen. Strahlenschutz ist keine davon.",
					"zange": "Zu kurz. Und von 1347.",
				}},
			HotspotKit.left_exit("station.kontrolle", "Hinaus", "hinaus"),
		]),
	]


static func dialog_handlers() -> Dictionary:
	return {
		SIGNAL_DRONE_FETCH: HotspotKit.one_shot("plasmazelle", PLASMA_TAKEN,
			"Die Drohne surrt ins Strahlungsfeld, greift die Plasmazelle und bringt sie dir. Ein Plasma-Resonator!",
			"„Halterung leer. Auftrag bereits erledigt.“"),
	}


static func _digit(index: int) -> Dictionary:
	return {
		"id": "ziffer%d" % (index + 1), "name": "Ziffer %d" % (index + 1),
		"look": "Eine Ziffer im Display des Türcodes. Antippen zählt sie hoch.",
		"use": func(ctx: ActionContext) -> void:
			var digits: Array = code_digits(ctx)
			digits[index] = (int(digits[index]) + 1) % 10
			ctx.set_value(CODE, digits),
	}


static func _confirm_code(ctx: ActionContext) -> void:
	if ctx.flag(DOOR_OPEN):
		ctx.say("Die Tür ist bereits offen.")
		return
	var entered := "".join(code_digits(ctx).map(func(d: Variant) -> String: return str(int(d))))
	if entered != SECRET:
		ctx.say("„Zugang verweigert.“ Das Terminal piept beleidigt.")
		return
	ctx.set_flag(DOOR_OPEN)
	ctx.go_to("station.kontrolle")
	ctx.say("Grünes Licht! „Zugang gewährt.“ Zischend gleitet die Reaktortür auf.")
