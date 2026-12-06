class_name Protocol
extends RefCounted
## Befehle und Ereignisse der Sim (Port von src/data/protocol.js). Werte sind identisch zum JS-Original,
## damit sich Traces vergleichen lassen. Ereignisnamen stehen in der Vergangenheitsform; die vier Alarme
## beschreiben einen Zustand und werden von der Sim gedrosselt.


## Ereignistypen (`drain_events()[i]["type"]`).
class Event:
	# Kampf
	const WEAPON_FIRED := &"weaponFired"
	const WEAPON_IMPACTED := &"weaponImpacted"
	const EXPLODED := &"exploded"
	const UNIT_DIED := &"unitDied"
	const BUILDING_DESTROYED := &"buildingDestroyed"
	# Basis und Produktion
	const BUILDING_PLACED := &"buildingPlaced"
	const BUILDING_COMPLETED := &"buildingCompleted"
	const PRODUCTION_STARTED := &"productionStarted"
	const PRODUCTION_COMPLETED := &"productionCompleted"
	const UNIT_SPAWNED := &"unitSpawned"
	const HARVEST_UNLOADED := &"harvestUnloaded"
	const DEPLOYED := &"deployed"
	const DEPLOY_FAILED := &"deployFailed"
	const SOLD := &"sold"
	const CAPTURED := &"captured"
	# Alarme
	const UNDER_ATTACK := &"underAttack"
	const LOW_POWER := &"lowPower"
	const SILOS_NEEDED := &"silosNeeded"
	const INSUFFICIENT_FUNDS := &"insufficientFunds"
	# Planet und Orbit
	const BEAST_SURFACED := &"beastSurfaced"
	const BEAST_ATE := &"beastAte"
	const DROPSHIP_ARRIVED := &"dropshipArrived"
	const DROPSHIP_LANDED := &"dropshipLanded"
	const DROPSHIP_DEPARTED := &"dropshipDeparted"
	const REINFORCEMENTS_ARRIVED := &"reinforcementsArrived"
	# Mission
	const MESSAGE_POSTED := &"messagePosted"
	const OBJECTIVE_COMPLETED := &"objectiveCompleted"
	const MISSION_WON := &"missionWon"
	const MISSION_LOST := &"missionLost"
	const PLAYER_DEFEATED := &"playerDefeated"


## Alle Ereignistypen in Deklarationsreihenfolge.
const EVENT_TYPES: Array[StringName] = [
	Event.WEAPON_FIRED, Event.WEAPON_IMPACTED, Event.EXPLODED, Event.UNIT_DIED, Event.BUILDING_DESTROYED,
	Event.BUILDING_PLACED, Event.BUILDING_COMPLETED, Event.PRODUCTION_STARTED, Event.PRODUCTION_COMPLETED,
	Event.UNIT_SPAWNED, Event.HARVEST_UNLOADED, Event.DEPLOYED, Event.DEPLOY_FAILED, Event.SOLD, Event.CAPTURED,
	Event.UNDER_ATTACK, Event.LOW_POWER, Event.SILOS_NEEDED, Event.INSUFFICIENT_FUNDS,
	Event.BEAST_SURFACED, Event.BEAST_ATE, Event.DROPSHIP_ARRIVED, Event.DROPSHIP_LANDED, Event.DROPSHIP_DEPARTED,
	Event.REINFORCEMENTS_ARRIVED,
	Event.MESSAGE_POSTED, Event.OBJECTIVE_COMPLETED, Event.MISSION_WON, Event.MISSION_LOST, Event.PLAYER_DEFEATED,
]


static func is_event_type(type: StringName) -> bool:
	return EVENT_TYPES.has(type)


## Befehlstypen für `issue(player, command)`.
class Command:
	const MOVE := &"move"
	const ATTACK_MOVE := &"attackMove"
	const ATTACK := &"attack"
	const STOP := &"stop"
	const HARVEST := &"harvest"
	const ENTER := &"enter"
	const DEPLOY := &"deploy"
	const BUILD := &"build"
	const CANCEL := &"cancel"
	const PLACE := &"place"
	const SELL := &"sell"
	const SET_REPAIR := &"setRepair"


## Produktionskategorien (`build_options()[i]["category"]`).
class Category:
	const STRUCTURE := &"structure"
	const INFANTRY := &"infantry"
	const VEHICLE := &"vehicle"
	const AIR := &"air"


## Kategorien in Seitenleisten-Reihenfolge.
const CATEGORIES: Array[StringName] = [Category.STRUCTURE, Category.INFANTRY, Category.VEHICLE, Category.AIR]


## `messagePosted.kind`. `INFO` und `VOICE` sendet die Sim nie; sie gehören zur Oberfläche (Standardart, Untertitel der Ansage).
class MessageKind:
	const HINT := &"hint"
	const OBJECTIVE := &"objective"
	const WARNING := &"warning"
	const INFO := &"info"
	const VOICE := &"voice"


## `mission.status`.
class MissionStatus:
	const RUNNING := &"running"
	const WON := &"won"
	const LOST := &"lost"


## `missionLost.reason`.
class LossReason:
	const DEFEAT := &"defeat"


## Warum ein Seitenleisten-Eintrag gerade nicht eingereiht werden kann (`blockedBy`).
class BlockedBy:
	const PREREQUISITES := &"prerequisites"
	const QUEUE_FULL := &"queueFull"
	const STRUCTURE_IN_PROGRESS := &"structureInProgress"
