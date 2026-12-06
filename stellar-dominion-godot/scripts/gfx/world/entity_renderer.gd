class_name EntityRenderer
extends RefCounted
## Gemeinsame Schnittstelle der Entity-Zeichner (Gebäude, Fahrzeuge, Infanterie, Bestien, Flieger, Overlays): Jeder Zeichner
## bekommt einen `RenderContext` und zeichnet auf Aufruf eine Entity. Die Basisklasse zeichnet nichts.

var _ctx: RenderContext


func _init(context: RenderContext) -> void:
	_ctx = context


## Zeichnet `entity` auf `canvas`; `origin` ist die obere linke Ecke der Kamera in Weltpixeln.
func draw(_canvas: CanvasItem, _entity: Entity, _origin: Vector2i) -> void:
	pass
