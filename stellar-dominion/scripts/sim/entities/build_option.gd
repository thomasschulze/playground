class_name BuildOption
extends RefCounted
## Ein Eintrag des Seitenleisten-Baumodells (`SimView.build_options`): was ein Spieler gerade bauen könnte und warum nicht.
## Schreibgeschützte Momentaufnahme (wird bei jedem Abruf neu erzeugt); Abbildung auf das JS-Original:
## prerequisitesMet → prerequisites_met, canQueue → can_queue, blockedBy → blocked_by.

## Typ-Schlüssel der Einheit oder des Gebäudes
var item: String
## `Protocol.Category.*`: Kategorie der Produktionsschlange
var category: StringName
## Anzeigename (deutsch)
var display_name: String
## Kosten in Credits
var cost: int
## Kurzbeschreibung (deutsch, leer wenn die Definition keine hat)
var description: String = ""
## Energiebilanz: positiv erzeugt, negativ verbraucht (Gebäude; 0 bei Einheiten und neutralen Gebäuden)
var power: int = 0
## Alle Strukturvoraussetzungen (inkl. Hersteller) stehen
var prerequisites_met: bool
## Strukturtypen, die noch fehlen (leer, wenn `prerequisites_met`)
var missing: Array[String] = []
## Ein `build`-Befehl würde jetzt angenommen
var can_queue: bool
## `Protocol.BlockedBy.*` oder `&""` (= nicht blockiert)
var blocked_by: StringName = &""
## Anzahl der Einträge dieses Typs in der Warteschlange
var queued: int = 0
## Baufortschritt 0..1 (nur für das Element an der Spitze der Schlange)
var progress: float = 0.0
## Struktur fertig und wartet auf Platzierung
var ready: bool = false
## Spitze der Schlange wartet auf Credits oder Hersteller
var paused: bool = false


func _init(item_key: String, item_category: StringName) -> void:
	item = item_key
	category = item_category


## Gehört der Eintrag zur Strukturspalte?
func is_structure() -> bool:
	return category == Protocol.Category.STRUCTURE


## Läuft oder wartet ein Exemplar in der Schlange?
func is_queued() -> bool:
	return queued > 0
