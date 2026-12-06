class_name DisplaySettings
extends RefCounted
## Grafikoptionen → Fenster (Anzeigemodus, Fenstergröße, VSync, UI-Größe, Weltzoom). Nutzt ausschließlich die eingebauten
## Window-/DisplayServer-Funktionen von Godot; die Oberfläche skaliert über `content_scale_factor` (Stretch-Modus canvas_items).

const UI_SIZES: Array[float] = [0.85, 1.0, 1.25, 1.5, 1.75]
const UI_SIZE_NAMES: Array[String] = ["Klein", "Normal", "Groß", "Sehr groß", "Riesig"]
const WINDOW_SIZES: Array[Vector2i] = [Vector2i(1280, 720), Vector2i(1600, 900), Vector2i(1920, 1080), Vector2i(2560, 1440)]
const ZOOM_NAMES: Array[String] = ["Auto", "2×", "3×", "4×"]
const DISPLAY_NAMES: Array[String] = ["Fenster", "Vollbild"]


static func ui_scale(options: Dictionary) -> float:
	return UI_SIZES[clampi(int(options.get("ui_size", 2)), 0, UI_SIZES.size() - 1)]


## Weltzoom: 0 = automatisch aus der Fensterbreite, sonst fester ganzzahliger Faktor (Option 1–3 → 2×–4×).
static func world_zoom(options: Dictionary) -> int:
	var z := clampi(int(options.get("zoom", 0)), 0, 3)
	return 0 if z == 0 else z + 1


## Wendet alle Grafikoptionen an. Ohne Fenster (Kopfloser Lauf) passiert nichts außer dem UI-Faktor.
static func apply(window: Window, options: Dictionary) -> void:
	window.content_scale_factor = ui_scale(options)
	if DisplayServer.get_name() == "headless":
		return
	DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_ENABLED if bool(options.get("vsync", true)) else DisplayServer.VSYNC_DISABLED)
	var fullscreen := int(options.get("display", 0)) == 1
	var is_full := window.mode == Window.MODE_FULLSCREEN
	if fullscreen and not is_full:
		window.mode = Window.MODE_FULLSCREEN
	elif not fullscreen:
		if is_full:
			window.mode = Window.MODE_WINDOWED
		var wanted := WINDOW_SIZES[clampi(int(options.get("resolution", 0)), 0, WINDOW_SIZES.size() - 1)]
		var usable := DisplayServer.screen_get_usable_rect(window.current_screen).size
		wanted = Vector2i(mini(wanted.x, usable.x), mini(wanted.y, usable.y))
		if window.size != wanted:
			window.size = wanted
			window.move_to_center()
