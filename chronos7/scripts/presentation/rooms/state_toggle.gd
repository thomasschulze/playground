extends CanvasItem
## Shows the node only while a progress flag is set (or, with `invert`, while it is not).
## Attached by the generated room scenes to art layers, particles and shader rects.

@export var flag := ""
@export var invert := false


func refresh(view: StateView) -> void:
	visible = view.flag(flag) != invert
