class_name EndingScene
extends MenuScene
## Kampagnen-Epilog: Alle eroberten Planeten ziehen vorbei, der Epilogtext läuft ein, dann rollt der Abspann.
## Kehrt danach zum Titel zurück (JS: `EndingScene`).

const TEXT_TIME := 12.0
const EPILOGUE: Array[String] = [
	"Mit dem Fall der Kommandozitadelle bricht das Vorg-Imperium zusammen.",
	"Acht Welten tragen nun die Farben der Terranischen Allianz.",
	"Die Randwelten sind frei – und Ihr Name, Kommandant, wird in den Sternenkarten weiterleben.",
]

var lines: Array[String] = []

var _planets: Array[PlanetSprite] = []
var _credits_height: float = 400.0


func _init(scene_services: Services, _params: Dictionary = {}) -> void:
	super._init(scene_services, 51, 6.0, 120)
	for para in EPILOGUE:
		lines.append_array(services.font.wrap_text(para, 480))
		lines.append("")
	for m: Dictionary in services.missions:
		_planets.append(add_planet(String(m["biome"]), 34, PlanetOptions.with_seed(int(m["id"]) * 13)))
	escape_target = SceneNames.TITLE
	_update_planets()


func enter() -> void:
	services.ports.music.play("menu")


func update(dt: float) -> void:
	super.update(dt)
	_update_planets()
	if time > TEXT_TIME + 40.0:
		services.ports.scenes.go_to(SceneNames.TITLE)


func _update_planets() -> void:
	var span := PlanetSprite.span_for(34)
	for i in _planets.size():
		var x := 50.0 + i * 77.0
		var y := 70.0 + sin(time + i) * 4.0
		_planets[i].place_at(Vector2(GfxMath.js_round(x - span / 2.0), GfxMath.js_round(y - span / 2.0)), time * 0.2 + i)
		_planets[i].visible = time < TEXT_TIME


func _paint_foreground(canvas: CanvasItem) -> void:
	var font := services.font
	if time < TEXT_TIME:
		for i in _planets.size():
			Frames.draw_pixel_circle(canvas, 50.0 + i * 77.0, 70.0 + sin(time + i) * 4.0, 21, AlliancePalette.body)
		font.draw(canvas, "SIEG DER ALLIANZ", Vector2(320, 120), UiPainter.shadowed("amber").with_align(HORIZONTAL_ALIGNMENT_CENTER).with_scale(3))
		var left := floori(time * 40.0)
		for i in lines.size():
			if left <= 0:
				break
			font.draw(canvas, lines[i].substr(0, left), Vector2(80, 170 + i * 12), UiPainter.plain("text"))
			left -= lines[i].length()
	else:
		_credits_height = CreditsBlock.draw(canvas, services.painter, Layout.SCREEN_H - (time - TEXT_TIME) * 22.0)


func on_unhandled_event(ev: UiInputEvent) -> bool:
	if ev.kind == UiInputEvent.Kind.POINTER_DOWN and time < TEXT_TIME:
		time = TEXT_TIME
		return true
	return false
