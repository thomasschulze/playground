class_name CockpitLogic
extends RefCounted
## The cockpit of CHRONOS-7: time dial, resonator core, jump lever and hatch.
## Dial hotspots are named "ziel-<destination id>" for every destination on the dial.

const REFUSALS := {
	MachineResult.Refusal.UNKNOWN_DESTINATION: "Diese Taste ist nicht belegt.",
	MachineResult.Refusal.ALREADY_HERE: "Da bist du gerade. Ein Sprung an denselben Ort wäre reine Energieverschwendung.",
	MachineResult.Refusal.VISITED: "CHRONOS-7 verweigert: Dort warst du schon. Ein zweiter Besuch riskiert ein Zeitparadoxon.",
	MachineResult.Refusal.NEEDS_FULL_CORE: "Gesperrt. Für die Heimreise braucht der Kern alle drei Resonatoren.",
	MachineResult.Refusal.NO_DESTINATION: "Der Hebel rührt sich nicht. Erst ein Ziel am Zeitwahlrad einstellen.",
	MachineResult.Refusal.NO_CHARGE: "Der Hebel klackt ins Leere. Der Kern hat keine Ladung – ohne Energie kein Sprung.",
	MachineResult.Refusal.CORE_FULL: "Alle drei Kammern sind belegt.",
	MachineResult.Refusal.ALREADY_INSERTED: "Der steckt schon.",
}


static func dial_hotspot_id(destination_id: String) -> String:
	return "ziel-%s" % destination_id


static func scenes(destinations: Array[Destination]) -> Array[SceneDef]:
	var specs: Array = [
		{"id": "fenster", "name": "Außenmonitor",
			"look": func(ctx: ActionContext) -> void: ctx.say(ctx.machine.location.window_text)},
		{"id": "anzeigen", "name": "Chronometer",
			"look": func(ctx: ActionContext) -> void:
				var here := ctx.machine.location
				ctx.say("Die Zeitanzeige über den Oszilloskopen: %s, %s. Die grünen Leuchtspuren zittern nervös." % [here.label, here.year_label])},
		{"id": "kern", "name": "Resonanzkern",
			"look": func(ctx: ActionContext) -> void:
				ctx.say("Der Resonanzkern hinter den drei runden Sichtfenstern: %d von %d Kammern belegt, Ladung für %d Sprung." % [ctx.machine.slots.size(), ctx.machine.slot_count, ctx.machine.charge]),
			"use": "Die drei Kammern hinter den Sichtfenstern sind für Resonatoren gedacht – Energiequellen aus anderen Epochen.",
			"accepts_item": func(view: StateView, item_id: String) -> bool: return view.item(item_id).is_resonator,
			"on_accepted_item": _insert_resonator},
		{"id": "hebel", "name": "Sprunghebel",
			"look": "Der Sprunghebel mit dem bernsteinfarbenen Griff. Darunter leuchtet ein Holo-Schriftzug: „SPRUNG – nur mit Ziel und Ladung ziehen!“",
			"use": _pull_lever},
		{"id": "luke", "name": "Aussteigen",
			"exit": func(view: StateView) -> String: return view.machine.location.arrival_scene_id,
			"exit_direction": HotspotDef.ExitDirection.LEFT},
	]
	for destination in destinations:
		if destination.is_on_dial:
			specs.append(_dial_button(destination))
	return [SceneDef.new("cockpit", "Cockpit", specs)]


static func _dial_button(destination: Destination) -> Dictionary:
	return {
		"id": dial_hotspot_id(destination.id),
		"name": "Zeitwahl: %s (%s)" % [destination.label, destination.year_label],
		"look": "Eine Holo-Taste am Zeitwahlfeld: %s, %s." % [destination.label, destination.year_label],
		"use": func(ctx: ActionContext) -> void:
			var result := ctx.control.select(destination.id)
			if result.ok:
				ctx.say("Ziel eingestellt: %s (%s). Die Lampe blinkt grün." % [destination.label, destination.year_label])
			else:
				ctx.say(REFUSALS[result.reason]),
	}


static func _insert_resonator(ctx: ActionContext, item_id: String) -> void:
	var result := ctx.control.insert_resonator(item_id)
	if not result.ok:
		ctx.say(REFUSALS[result.reason])
		return
	ctx.remove_item(item_id)
	var home_hint := " Alle Kammern leuchten – die Heimkehr ist freigeschaltet!" if result.filled == ctx.machine.slot_count else ""
	ctx.say("Der %s rastet mit einem satten Klonk ein. Der Kern glüht: Ladung für einen Sprung.%s" % [ctx.item(item_id).name, home_hint])


static func _pull_lever(ctx: ActionContext) -> void:
	var result := ctx.control.engage()
	if not result.ok:
		ctx.say(REFUSALS[result.reason])
	elif not result.destination.arrival_text.is_empty():
		ctx.say(result.destination.arrival_text)
