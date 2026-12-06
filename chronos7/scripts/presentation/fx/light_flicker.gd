extends PointLight2D
## Animated light: fire, fire_soft, neon, pulse, storm (rare flashes), blink, steady.
## Optionally bound to a progress flag (on while set, or while unset with `invert`).

@export_enum("steady", "fire", "fire_soft", "neon", "pulse", "storm", "blink") var mode := "steady"
@export var flag := ""
@export var invert := false
## Peak energy of storm flashes (lights in storm mode rest at their configured energy, usually 0).
@export var peak := 2.4

var _base := 1.0
var _t := 0.0
var _noise := FastNoiseLite.new()
var _next_flash := 3.0
var _flash_t := 10.0


func _ready() -> void:
	_base = energy
	_t = randf() * 10.0
	_noise.seed = randi()
	_noise.frequency = 2.5


func refresh(view: StateView) -> void:
	if not flag.is_empty():
		enabled = view.flag(flag) != invert


func _process(delta: float) -> void:
	_t += delta
	match mode:
		"fire":
			energy = _base * (0.82 + 0.28 * _noise.get_noise_1d(_t * 6.0) + 0.06 * sin(_t * 23.0))
		"fire_soft":
			energy = _base * (0.94 + 0.08 * _noise.get_noise_1d(_t * 2.0))
		"neon":
			var dip := 0.55 if _noise.get_noise_1d(_t * 1.3) > 0.62 and fmod(_t, 0.12) < 0.06 else 1.0
			energy = _base * dip * (0.97 + 0.03 * sin(_t * 60.0))
		"pulse":
			energy = _base * (0.8 + 0.2 * sin(_t * 2.2))
		"blink":
			energy = _base if fmod(_t, 1.6) < 0.35 else 0.0
		"storm":
			_next_flash -= delta
			if _next_flash <= 0.0:
				_next_flash = randf_range(4.0, 9.0)
				_flash_t = 0.0
			_flash_t += delta
			var on := _flash_t < 0.12 or (_flash_t > 0.2 and _flash_t < 0.3)
			energy = _base + (peak if on else 0.0)
		_:
			pass

