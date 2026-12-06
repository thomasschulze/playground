class_name BuildTooltip
extends RefCounted
## Baut den Tooltip einer Bauoption der Seitenleiste (`SidebarTooltip`) aus dem Read-Model `BuildOption`: Überschrift mit Kosten,
## Beschreibung, Blockadegrund, Energiebilanz und Bedienhinweis. Alle Angaben stammen aus der Option und `Names`, nicht aus den
## Definitionstabellen.


## Tooltip für `option`, verankert in der Höhe `anchor_y` (Oberkante des Icons).
static func for_option(option: BuildOption, anchor_y: int = 0) -> SidebarTooltip:
	var tip := SidebarTooltip.new(anchor_y, "%s  ·  %d CR" % [option.display_name, option.cost])
	if option.description != "":
		tip.add_line(option.description, "text")
	var blocked := blocked_text(option)
	if blocked != "":
		tip.add_line(blocked, "red")
	if option.power != 0:
		tip.add_line("Energie +%d" % option.power if option.power > 0 else "Energiebedarf %d" % -option.power, "green" if option.power > 0 else "amberDim")
	tip.add_line("Linksklick: platzieren" if option.ready else "Linksklick: bauen  ·  Rechtsklick: abbrechen", "grey")
	return tip


## Deutsche Tooltip-Zeile, warum ein Eintrag gerade nicht eingereiht werden kann (leer, wenn kein Hinweis nötig).
static func blocked_text(option: BuildOption) -> String:
	var blocked := option.blocked_by
	if blocked == Protocol.BlockedBy.PREREQUISITES:
		var names: Array[String] = []
		for t in option.missing:
			names.append(Names.of(t))
		return "Benötigt: " + ", ".join(names)
	if blocked == Protocol.BlockedBy.QUEUE_FULL:
		return "Bauschleife voll"
	if blocked == Protocol.BlockedBy.STRUCTURE_IN_PROGRESS and not option.is_queued():
		return "Ein anderes Gebäude ist in Arbeit"
	return ""
