class_name TravelEffect
extends CanvasLayer
## The jump: a pixel time tunnel, a rolling year counter landing on the destination year and a white-out.
## `covered` fires at the peak so the scene below can be swapped unseen; `finished` when it has faded.

signal covered
signal finished

const DURATION := 3.4

var _rect: ColorRect
var _year: Label
var _place: Label
var playing := false


func _ready() -> void:
	layer = 20
	visible = false
	_rect = ColorRect.new()
	_rect.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var mat := ShaderMaterial.new()
	mat.shader = load("res://scripts/presentation/fx/tunnel.gdshader")
	_rect.material = mat
	_rect.mouse_filter = Control.MOUSE_FILTER_STOP
	add_child(_rect)
	_year = PixelUI.label("", PixelUI.FONT_OUTLINE, PixelUI.LIGHT)
	_year.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_year.size = Vector2(160, 16)
	_year.scale = Vector2(3, 3)
	_year.position = Vector2(0, 104)
	add_child(_year)
	_place = PixelUI.label("", PixelUI.FONT_OUTLINE, PixelUI.CYAN)
	_place.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_place.size = Vector2(480, 16)
	_place.position = Vector2(0, 156)
	add_child(_place)


## Plays the effect; `progress_override` >= 0 freezes it at that point (screenshots).
func play(origin: Destination, destination: Destination, progress_override := -1.0) -> void:
	playing = true
	visible = true
	_place.text = ""
	var mat := _rect.material as ShaderMaterial
	var t := 0.0
	var swapped := false
	while t < DURATION:
		var p := t / DURATION if progress_override < 0.0 else progress_override
		mat.set_shader_parameter("progress", p)
		if p < 0.72:
			_year.text = _rolling(origin, destination, p)
		else:
			_year.text = destination.display_year
			_place.text = destination.label.to_upper()
		_year.modulate.a = clampf((0.92 - p) * 8.0, 0.0, 1.0) if p > 0.85 else 1.0
		if p >= 0.86 and not swapped:
			swapped = true
			covered.emit()
		if progress_override >= 0.0:
			return
		await get_tree().process_frame
		t += get_process_delta_time()
	if not swapped:
		covered.emit()
	var fade := create_tween()
	fade.tween_property(_rect, "modulate:a", 0.0, 0.5)
	_year.text = ""
	_place.text = ""
	await fade.finished
	_rect.modulate.a = 1.0
	visible = false
	playing = false
	finished.emit()


## The counter between the two years: eases out, so it races first and settles on the target.
func _rolling(origin: Destination, destination: Destination, p: float) -> String:
	var eased := 1.0 - pow(1.0 - p / 0.72, 3.0)
	return Destination.format_year(lerpf(origin.year, destination.year, eased))
