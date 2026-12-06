class_name BurgLogic
extends RefCounted
## Burg Rabenfels 1347: password for the guard (dialog), copper wire from the forge, Leyden jar on the lightning rod.

const GUARD_PASSED := "burg.wache"
const WIRE_TAKEN := "burg.draht"
const LIGHTNING_CAUGHT := "burg.blitz"
## Dialog signal emitted by the guard timeline when the right password is chosen.
const SIGNAL_PASSWORD_OK := "burg.losung_richtig"



static func scenes() -> Array[SceneDef]:
	return [
		SceneDef.new("burg.hof", "Burghof", [
			{"id": "himmel", "name": "Gewitterhimmel", "look": "Ein Gewitter tobt über der Burg. Die Blitze schlagen immer wieder in die eiserne Spitze des Turms."},
			{"id": "turm", "name": "Alchemistenturm", "look": "Der Turm des Burgalchemisten. Hinter dem runden Fenster flackert Licht – und zwischen den Zinnen ragt eine eiserne Spitze in den Sturm."},
			{"id": "turmtuer", "name": "Turmtür", "look": "Eine schwere Eichentür mit Eisenbändern und einem Ring als Klinke.", "use": _enter_tower},
			{"id": "wache", "name": "Wache",
				"visible_when": HotspotKit.visible_until(GUARD_PASSED),
				"look": "Ein Wachmann im Brustpanzer, durchnässt bis auf die Knochen. „Kein Weg in den Turm ohne die Losung der Nacht!“",
				"use": _talk_to_guard,
				"use_with": {
					"wachplan": HotspotKit.consume("wachplan", GUARD_PASSED,
						"Du hältst ihm den Wachplan unter die Nase. Er liest mit dem Finger: „Don-ner-wet-ter. Stimmt!“ Er tritt beiseite."),
					"fackel": "„Feuer? Bei dem Regen? Netter Versuch.“",
				},
				"accepts_item": func(_view: StateView, _item_id: String) -> bool: return true,
				"on_accepted_item": func(ctx: ActionContext, _item_id: String) -> void:
					ctx.say("„Bestechung? Ich bin Wache, kein Krämer! Die Losung will ich hören.“")},
			{"id": "wache_beiseite", "name": "Wache",
				"visible_when": HotspotKit.visible_after(GUARD_PASSED),
				"look": "Die Wache hat sich unter das Vordach an der Mauer gedrückt und tut so, als hätte sie dich nie gesehen.",
				"use": "„Losung war richtig. Jetzt lass mich in Ruhe frieren.“"},
			{"id": "brunnen", "name": "Brunnen",
				"look": "Ein tiefer Brunnen mit Seilwinde. Der Eimer am Seil ist voll mit Regenwasser.",
				"use": "Du trinkst einen Schluck aus dem Eimer. Mittelalterlich, mit einer feinen Note von Rost.",
				"use_with": {
					"glaskolben": HotspotKit.replace_item("glaskolben", "wasserkolben", "Du füllst den Glaskolben mit Wasser aus dem Eimer."),
					"fackel": "Zischhh. Das war knapp.",
				}},
			{"id": "fackel", "name": "Wandfackel", "look": "Eine Fackel kämpft tapfer gegen den Regen.",
				"use": "Die ist festgeschmiedet. Die Burg traut ihren Gästen nicht."},
			HotspotKit.machine_entrance("Über dem Heuwagen flimmert das Zeitportal von CHRONOS-7. Die Maschine ist mitten im Heu gelandet – weich, aber kratzig. Ein Pferd hätte das sicher anders gesehen.", "Zeitportal über dem Heuwagen"),
			HotspotKit.right_exit("burg.schmiede", "Zur Wachstube"),
		]),
		SceneDef.new("burg.schmiede", "Wachstube", [
			{"id": "esse", "name": "Esse",
				"look": HotspotKit.by_flag(WIRE_TAKEN,
					"Die Glut in der Esse knistert gemütlich vor sich hin.",
					"In der Esse der Wachstube glüht die Kohle. Mitten in der Glut liegt eine Rolle Kupferdraht – rotglühend."),
				"use": "Autsch! Viel zu heiß zum Anfassen.",
				"use_with": {
					"zange": HotspotKit.one_shot("kupferdraht", WIRE_TAKEN,
						"Mit der Zange fischst du den Kupferdraht aus der Glut und kühlst ihn zischend im Löschfass ab.",
						"Da liegt nur noch Glut."),
					"ast": "Noch eine Fackel? Die eine reicht doch.",
				}},
			{"id": "amboss", "name": "Amboss", "look": "Ein schwerer Amboss auf einem Baumstumpf. Der Waffenschmied der Wache hat ein Herz hineingeritzt.",
				"use": "Du schlägst einmal mit der Faust drauf. Es klingt wie eine Kirchenglocke mit Schnupfen."},
			{"id": "hammer", "name": "Hämmer", "look": "Hämmer in allen Größen an einem Brett. Für eine Zeitmaschine ist keiner fein genug."},
			{"id": "trog", "name": "Löschfass", "look": "Ein Fass mit trübem Wasser zum Abkühlen glühender Eisen.",
				"use": "Viel zu dreckig, um daraus etwas abzufüllen."},
			{"id": "waffen", "name": "Waffenständer", "look": "Zwei Hellebarden und ein Schild mit dem Wappen von Rabenfels. Die Wache ist gut gerüstet – nur nicht gegen Regen.",
				"use": "Lieber nicht. Wer hier mit einer Hellebarde erwischt wird, landet im Burgverlies."},
			{"id": "zange", "name": "Schmiedezange", "look": "Eine lange Zange hängt an einem Nagel neben der Esse.",
				"pick_up": {"item": "zange", "text": "Du nimmst die Schmiedezange vom Haken."}},
			{"id": "wachplan", "name": "Zettel an der Wand", "look": "Ein Zettel an der Wand über den Kisten: der Wachplan der Burg. Ganz unten steht etwas unterstrichen.",
				"pick_up": {"item": "wachplan", "text": "Du nimmst den Wachplan von der Wand. Ganz unten: „Losung der Nacht: Donnerwetter.“"}},
			HotspotKit.left_exit("burg.hof", "Zum Burghof"),
		]),
		SceneDef.new("burg.turm", "Alchemistenturm", [
			{"id": "regal", "name": "Regal", "look": "Fläschchen mit Aufschriften wie „Drachenblut“, „Mondtau“ und „NICHT TRINKEN!!!“"},
			{"id": "destille", "name": "Destille", "look": "Eine blubbernde Destille aus Kupfer über einem Kohlebecken. Es riecht nach Kräutern und Größenwahn."},
			{"id": "buch", "name": "Buch des Alchemisten", "look": "Auf dem Lesepult liegt ein aufgeschlagenes Buch: „Wer den Blitz in Glas fangen will, braucht Wasser im Bauch und Kupfer im Hals.“"},
			{"id": "glaskolben", "name": "Glaskolben", "look": "Ein bauchiger Glaskolben auf dem Tisch, leer.",
				"pick_up": {"item": "glaskolben", "text": "Du nimmst den leeren Glaskolben an dich."}},
			{"id": "blitzableiter", "name": "Blitzableiter",
				"look": HotspotKit.by_flag(LIGHTNING_CAUGHT,
					"Die eiserne Spitze glüht noch nach. Der Blitz von eben sitzt jetzt in deiner Flasche.",
					"Das untere Fenster steht offen. Draußen ragt eine Eisenspitze in den Sturm, ein Draht führt von ihr herein und endet in einer Öse am Fenstersims – als könnte man dort etwas einhängen."),
				"use": "Wenn hier gleich der Blitz einschlägt, will ich lieber nichts mit bloßen Händen halten.",
				"use_with": {
					"leidener": _catch_lightning,
					"glaskolben": "Ein leerer Kolben fängt keinen Blitz. Was stand noch im Buch des Alchemisten?",
					"wasserkolben": "Wasser im Bauch – gut. Aber es fehlt noch etwas Leitendes im Hals der Flasche.",
					"kupferdraht": "Nur ein Draht? Der Blitz würde einfach hindurchjagen. Er braucht ein Gefäß, in dem er bleiben kann.",
				}},
			HotspotKit.down_exit("burg.hof", "Wendeltreppe hinunter", "treppe"),
		]),
	]


## Dialog outcomes of this area: signal name -> Callable(ctx).
static func dialog_handlers() -> Dictionary:
	return {
		SIGNAL_PASSWORD_OK: func(ctx: ActionContext) -> void:
			if ctx.flag(GUARD_PASSED):
				return
			ctx.set_flag(GUARD_PASSED)
			ctx.say("Die Wache tritt beiseite und drückt sich fröstelnd unter das Vordach an der Mauer."),
	}


static func _talk_to_guard(ctx: ActionContext) -> void:
	var knows_password := ctx.flag(HotspotDef.picked_up_flag("wachplan"))
	ctx.start_dialog("burg_wache_losung" if knows_password else "burg_wache")


static func _enter_tower(ctx: ActionContext) -> void:
	if not ctx.flag(GUARD_PASSED):
		ctx.say("Die Wache kreuzt die Hellebarde vor der Tür. „Halt! Erst die Losung!“")
		return
	ctx.go_to("burg.turm")
	ctx.say("Du steigst die enge Wendeltreppe hinauf.")


static func _catch_lightning(ctx: ActionContext) -> void:
	ctx.play_effect(VisualEffect.Kind.LIGHTNING)
	HotspotKit.replace_item("leidener", "blitzflasche",
		"Du hängst die Flasche an die Öse. KRAWUMM! Ein Blitz fährt in die Spitze – und die Flasche glüht bläulich. Ein Blitz-Resonator!",
		LIGHTNING_CAUGHT).call(ctx)
