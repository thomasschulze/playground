class_name RepairMode
extends StructureToolMode
## Reparaturwerkzeug der Seitenleiste: beschädigte eigene Gebäude schalten ihre Reparatur um.


func kind() -> Kind:
	return Kind.REPAIR


func _valid(target: Entity) -> bool:
	return super(target) and target.hp < target.max_hp


func _tool_cursor() -> UiCursors.Kind:
	return UiCursors.Kind.REPAIR


func _command_for(target: Building) -> Dictionary:
	return UiCommands.set_repair(target.id, not target.repairing)
