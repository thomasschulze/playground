class_name Names
extends RefCounted
## Anzeigenamen der Einheiten- und Gebäudetypen (deutsch), nachgeschlagen in den Datentabellen. Einzige Stelle, an der
## Oberfläche und Zeichner Namen über den Typschlüssel auflösen (statt `UnitDefs`/`BuildingDefs` selbst zu durchsuchen).


## Name des Typs (`UnitDefs.UNITS` zuerst, dann `BuildingDefs.BUILDINGS`); unbekannte Typen liefern den Schlüssel selbst.
static func of(type: String) -> String:
	var def: Dictionary = UnitDefs.UNITS.get(type, BuildingDefs.BUILDINGS.get(type, {}))
	return String(def.get("name", type))
