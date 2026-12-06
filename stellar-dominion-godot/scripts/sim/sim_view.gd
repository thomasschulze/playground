class_name SimView
extends RefCounted
## Lesende Sicht auf die Simulation (CONTRACT.md §1–§2): Read-Model-Getter und Abfragen, aber keine Steuerung.
## gfx, audio-nahe Leser und die UI-Lesekomponenten (Auswahl, Hover, Kamera …) tippen auf diesen Typ; nur wer die
## Sim antreibt (`SimulationApi`: step/issue/drain_events) braucht mehr.
##
## Begriffe: `player` = Spielerindex 0..n-1 (Befehle, Nebel, Baumodell); `owner` = Besitzer-Id einer Entity
## (Spielerindex oder `Const.NEUTRAL` = -1). Koordinaten sind, wo nicht anders vermerkt, Tile-Koordinaten als float
## (Tile-Mitte = Ganzzahl + 0.5); `tx`/`ty` sind ganzzahlige Tile-Indizes. Pixel kennt die Sim nicht.
##
## Ehrliche Grenze: Die Getter liefern die LEBENDEN Sim-Objekte (keine Kopien, für Tempo); sie sind per Konvention
## schreibgeschützt. Sim-interne Dienste (emit, add_unit, Systeme, rng …) sind nicht erreichbar.

## Platzhalter für `units_in_rect`: Einheiten aller Besitzer (definiert in `Const`, damit `SimWorld` `SimView` nicht kennen muss).
const OWNER_ANY := Const.OWNER_ANY

var _w: SimWorld

## Anzahl der bisherigen Ticks.
var tick: int:
	get: return _w.tick
## Spielzeit in Sekunden (`tick * TICK_DT`).
var time: float:
	get: return _w.time
var map: GameMap:
	get: return _w.map
var players: Array[PlayerState]:
	get: return _w.players
var units: Array[Unit]:
	get: return _w.units
var buildings: Array[Building]:
	get: return _w.buildings
var projectiles: Array[Projectile]:
	get: return _w.projectiles
var mission: MissionState:
	get: return _w.mission
## Je Spieler die Zähler (`PlayerStats`: `units_built`, `units_lost`, … `harvested`; `to_dict()` liefert die JS-Schlüssel).
var stats: Array[PlayerStats]:
	get: return _w.stats


func _init(world: SimWorld) -> void:
	_w = world


## Lebende Einheit oder Gebäude mit der Id, sonst null.
func get_entity(id: int) -> Entity:
	return _w.get_entity(id)


## Oberste Einheit (Luft zuerst) oder Gebäude am Tile-Punkt (x, y) (float), sonst null.
func pick(x: float, y: float) -> Entity:
	return _w.pick(x, y)


## Einheiten, deren sichtbare Position im Tile-Rechteck (x0,y0)-(x1,y1) (float) liegt; `owner` filtert, `OWNER_ANY` = alle.
func units_in_rect(x0: float, y0: float, x1: float, y1: float, owner: int = OWNER_ANY) -> Array[Unit]:
	return _w.units_in_rect(x0, y0, x1, y1, owner)


## Kann `player` Struktur `item` mit Ecke oben links auf dem Tile (tx, ty) (ganzzahlig) platzieren?
func can_place(player: int, item: String, tx: int, ty: int) -> bool:
	return _w.can_place(player, item, tx, ty)


## Baumodell der Seitenleiste für `player`: ein `BuildOption` je erlaubtem Eintrag (Gebäude zuerst).
func build_options(player: int) -> Array[BuildOption]:
	return _w.build_options(player)


## Kann die Einheit (Id) jetzt entfalten?
func can_deploy(unit_id: int) -> bool:
	return _w.can_deploy(unit_id)


## Darf die Einheit (Id) das Ziel (Id) mit ihrer Waffe angreifen?
func can_attack(unit_id: int, target_id: int) -> bool:
	return _w.can_attack(unit_id, target_id)


## Kann die Einheit (Id) das Ziel (Id) betreten/besetzen (Transport, Einnehmen)?
func can_enter(unit_id: int, target_id: int) -> bool:
	return _w.can_enter(unit_id, target_id)


## Sind zwei Besitzer verfeindet? Gleiche Besitzer nie, `Const.NEUTRAL` gegen jeden, sonst nach Bündnis (`team`).
func are_enemies(owner_a: int, owner_b: int) -> bool:
	return _w.are_enemies(owner_a, owner_b)


## Mittelpunkt der Basis von `owner` in Tile-Koordinaten (float; Bauhof/HQ, sonst Struktur, sonst Startzone).
func base_center(owner: int) -> Vector2:
	return _w.base_center(owner)


## Ist der Tile-Punkt (x, y) (float, wird abgerundet) für `player` gerade sichtbar?
func is_visible(player: int, x: float, y: float) -> bool:
	return _w.is_visible(player, x, y)


## Hat `player` den Tile-Punkt (x, y) (float, wird abgerundet) schon erkundet?
func is_explored(player: int, x: float, y: float) -> bool:
	return _w.is_explored(player, x, y)


## Darf `player` die Entity sehen? Die Sichtbarkeitsregel (Nebel) an einer Stelle: Eigene und verbündete Entities immer;
## sonst Gebäude, sobald ihre Mitte erkundet ist (sie bleiben danach sichtbar), und Einheiten nur auf einem gerade
## sichtbaren Feld (die Einheitenposition wird auf die Karte geklemmt). Ein Spieler ohne Nebelzustand (ungültiger Index,
## Zuschauer) sieht alles. Weltansicht, Minikarte und Zeigerauswahl rufen alle diese Regel.
func can_see(player: int, entity: Entity) -> bool:
	if player < 0 or player >= _w.players.size() or not _w.are_enemies(entity.owner, player):
		return true
	var fog := _w.players[player].fog
	var map := _w.map
	if entity.is_building:
		var b := entity as Building
		var ex := mini(map.w - 1, b.tx + (b.w >> 1))
		var ey := mini(map.h - 1, b.ty + (b.h >> 1))
		return fog.explored[ey * map.w + ex] != 0
	var tx := clampi(floori(entity.x), 0, map.w - 1)
	var ty := clampi(floori(entity.y), 0, map.h - 1)
	return fog.visible[ty * map.w + tx] != 0


## Zeigt das Radar (Minikarte) die Entity als Punkt? Wie `can_see`, aber getauchte feindliche Einheiten (Bestien unter dem Sand)
## bleiben auch im sichtbaren Bereich unmarkiert.
func is_marked_on_radar(player: int, entity: Entity) -> bool:
	if not can_see(player, entity):
		return false
	if entity.is_building:
		return true
	var unit := entity as Unit
	return not (unit.submerged and player >= 0 and player < _w.players.size() and _w.are_enemies(unit.owner, player))
