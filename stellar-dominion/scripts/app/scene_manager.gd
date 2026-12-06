class_name SceneManager
extends SceneNavigator
## Besitzt die aktive Szene und blendet beim Wechsel über Schwarz (Port von app/SceneManager.js). Szenen entstehen über den
## Bauauftrag (`SceneFactory`); der Manager hängt sie unter `host` und verbindet sie mit dem Eingabeübersetzer.

const FADE_TIME := 0.28

var current: UiScene = null
var current_name: StringName = &""
## Abblendung 0 = klar, 1 = schwarz
var fade: float = 0.0

var _host: Node
var _mapper: InputMapper
## `(scene_name: StringName, params: Dictionary) -> UiScene`: baut eine Szene (die App bindet hier `SceneFactory` und die Dienste an)
var _build_scene: Callable
var _pending_name: StringName = &""
var _pending_params: Dictionary = {}
var _has_pending: bool = false
## +1 = blendet aus, -1 = blendet ein, 0 = ruhig
var _fade_dir: int = 0


func _init(host: Node, mapper: InputMapper, scene_builder: Callable) -> void:
	_host = host
	_mapper = mapper
	_build_scene = scene_builder


func go_to(scene_name: StringName, params: Dictionary = {}) -> void:
	_go(scene_name, params, false)


func go_to_immediately(scene_name: StringName, params: Dictionary = {}) -> void:
	_go(scene_name, params, true)


func _go(scene_name: StringName, params: Dictionary, instant: bool) -> void:
	_pending_name = scene_name
	_pending_params = params
	_has_pending = true
	if instant or current == null:
		_swap()
		fade = 0.0 if instant else 1.0
		_fade_dir = 0 if instant else -1
	else:
		_fade_dir = 1
		_mapper.set_blocked(InputMapper.BLOCK_TRANSITION, true)


## Läuft gerade ein Übergang?
func is_transitioning() -> bool:
	return _fade_dir != 0


func update(dt: float) -> void:
	if _fade_dir > 0:
		fade = minf(1.0, fade + dt / FADE_TIME)
		if fade >= 1.0:
			_swap()
			_fade_dir = -1
	elif _fade_dir < 0:
		fade = maxf(0.0, fade - dt / FADE_TIME)
		if fade <= 0.0:
			_fade_dir = 0
	if current != null:
		current.update(dt)


## Stufen der Abblendung (Achtel), wirkt „pixeliger“ als eine glatte Rampe.
func fade_alpha() -> float:
	return roundf(fade * 8.0) / 8.0


func cursor() -> UiCursors.Kind:
	return current.cursor() if current != null else UiCursors.Kind.DEFAULT


## Zeit der aktiven Szene (Cursor-Animation).
func scene_time() -> float:
	return current.time if current != null else 0.0


func _swap() -> void:
	if not _has_pending:
		return
	_has_pending = false
	# Erst bauen, dann abräumen: scheitert der Builder (unbekannter Name, Fehlermeldung kommt von ihm), bleibt die alte Szene stehen.
	var next := _build_scene.call(_pending_name, _pending_params) as UiScene
	if next == null:
		_mapper.set_blocked(InputMapper.BLOCK_TRANSITION, false)
		return
	if current != null:
		current.unbind_input(_mapper)
		current.exit()
		_host.remove_child(current)
		current.queue_free()
		current = null
	current = next
	current_name = _pending_name
	_host.add_child(current)
	current.bind_input(_mapper)
	_mapper.set_blocked(InputMapper.BLOCK_TRANSITION, false) # die neue Szene ist gebunden: Eingabe frei (auch während des Einblendens)
	current.enter()
