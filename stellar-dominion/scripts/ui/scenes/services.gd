class_name Services
extends RefCounted
## Alles, was die Szenen von der App bekommen (JS: `Services`): die Ports (`ports`: Klang, Ansagen, Einstellungen, Fortschritt,
## Szenenwechsel, Zeigerzustand) als eigenes Objekt (Komposition) plus die gemeinsamen Zeichenmittel und Schalter. Der
## Standardkonstruktor ist reine Datenhaltung ohne Datei-E/A: alle Ports sind Null-Objekte, Zeichenmittel fehlen. Die App baut ihre
## Instanz mit `Services.create(...)` vollständig auf, Tests mit `Services.for_tests()` (echte Zeichenmittel, Null-Objekt-Ports).
## Danach werden die Felder nicht mehr ersetzt.

## Wie startet der Titel?
enum TitleStart {
	## Direkt mit dem Menü
	DIRECT,
	## Zuerst „Taste drücken“ (Web: der Browser gibt den Ton erst nach einer Eingabe frei)
	WAIT_FOR_INPUT,
}

## Konnten Einstellungen und Fortschritt gespeichert werden?
enum Storage {
	PERSISTENT,
	## Speichern schlug fehl (Titel und Optionen warnen)
	NOT_PERSISTENT,
}

## Die Schnittstellen nach außen (Klang, Musik, Einsatzklang, Ansagen, Einstellungen, Fortschritt, Szenenwechsel, Zeiger)
var ports: ServicePorts = ServicePorts.new()
## Gemeinsame Zeichenmittel (einmal geladen)
var font: PixelFont
var painter: UiPainter
var sprites: SpriteBank
var cursors: UiCursors
var icons: SpriteAtlas
## Alle Missionen in Kampagnenreihenfolge (einmal gebaut)
var missions: Array[MissionInfo] = []
## „Taste drücken“-Sperre vor dem Titel (Web); der Titel hebt sie auf
var start_gate: StartGate = StartGate.new()
## Bleiben Einstellungen und Fortschritt über den Neustart erhalten?
var storage_persistent: bool = true


func _init() -> void:
	missions = MissionInfo.build_all()


## Baut die Dienste der App: lädt die Zeichenmittel (Dateien!) und hält die Ports unverändert (dasselbe Objekt).
## `title_start`: ob der Titel auf eine Eingabe wartet (Web). `storage`: ob Einstellungen und Fortschritt gespeichert werden
## konnten (sonst warnen Titel und Optionen).
static func create(ports: ServicePorts, title_start: TitleStart, storage: Storage) -> Services:
	var services := _with_drawing_tools()
	services.ports = ports
	services.start_gate = StartGate.new(title_start == TitleStart.WAIT_FOR_INPUT)
	services.storage_persistent = storage == Storage.PERSISTENT
	return services


## Dienste für Tests ohne eigene Ports: echte Zeichenmittel, alle Ports sind Null-Objekte. Tests mit Klang-Rekorder o. Ä. rufen `create` auf.
static func for_tests() -> Services:
	return _with_drawing_tools()


static func _with_drawing_tools() -> Services:
	var services := Services.new()
	services.font = PixelFont.new()
	services.painter = UiPainter.new(services.font)
	services.sprites = SpriteBank.new()
	services.cursors = UiCursors.new()
	services.icons = SpriteAtlas.load_atlas("icons")
	return services


## Die Mission zu einer Id oder `null` (ohne Meldung), z. B. für „nächste Mission“.
func find_mission(id: int) -> MissionInfo:
	for m in missions:
		if m.id == id:
			return m
	return null


## Die Mission zu einer Id; bei unbekannter Id Fehlermeldung und die erste Mission als Ersatz (die Szenen brauchen immer eine).
func mission(id: int) -> MissionInfo:
	var found := find_mission(id)
	if found == null:
		push_error("Unbekannte Mission: %d" % id)
		return missions[0]
	return found
