class_name Entering
extends RefCounted
## Die eine Regel „Einheit darf Gebäude betreten“ (Enter-/Attack-Befehle und `can_enter` der UI).

const DOCK := &"dock"          # Ernter entlädt an eigener Raffinerie
const REPAIR := &"repair"      # Fahrzeug fährt auf eigene Reparaturplattform
const CAPTURE := &"capture"    # Techniker übernimmt feindliches Gebäude


## `DOCK`, `REPAIR`, `CAPTURE` oder `&""`, wenn die Einheit das Ziel nicht betreten kann.
static func enter_action(world: SimWorld, unit: Entity, target: Entity) -> StringName:
	if unit == null or target == null or unit.is_building or not target.is_building or target.dead:
		return &""
	var u := unit as Unit
	var own := target.owner == u.owner
	if u.is_harvester and own and (target as Building).is_dock:
		return DOCK
	if u.is_vehicle and own and (target as Building).is_repair_pad:
		return REPAIR
	if u.def.get("special") == "capture" and world.are_enemies(u.owner, target.owner):
		return CAPTURE
	return &""
