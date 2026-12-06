extends TestCase
## Logic ↔ scene consistency: every scene of the game content has a drop-in room (room.json), every logic hotspot
## has exactly one clickable area there (and vice versa), the areas are sane, the cockpit has all
## state layers its script drives, and every Dialogic timeline/signal the logic relies on exists.

const SCREEN := Rect2(0, 0, 480, 270)
const TIMELINES := "res://content/dialogic/timelines"

var world: World


func _world() -> World:
	if world == null:
		world = World.new(ChronosContent.create())
	return world


func _areas(room: Node) -> Dictionary:
	var result := {}
	for node in room.find_children("*", "Area2D", true, false):
		var area := node as HotspotArea
		if area == null:
			continue
		check(not result.has(area.hotspot_id), "%s: Hotspot-Fläche %s doppelt" % [room.name, area.hotspot_id])
		result[area.hotspot_id] = area
	return result


func test_every_scene_has_a_room_with_matching_hotspots() -> void:
	for scene_id in _world().scene_ids():
		var path := RoomCatalog.path_for(scene_id)
		if not check(FileAccess.file_exists(path), "%s: Raum-Manifest fehlt (%s)" % [scene_id, path]):
			continue
		var room := RoomCatalog.instantiate(scene_id)
		if not check(room != null, "%s: Raum nicht baubar" % scene_id):
			continue
		check(room is RoomView, "%s: Wurzel ist keine RoomView" % scene_id)
		check_equal(room.get("scene_id"), scene_id, "%s: scene_id im Raum" % scene_id)
		var areas := _areas(room)
		var logic_ids: Array[String] = []
		for hotspot in _world().scene(scene_id).hotspots:
			logic_ids.append(hotspot.id)
			check(areas.has(hotspot.id), "%s: keine Klickfläche für Hotspot „%s“" % [scene_id, hotspot.id])
		for id in areas:
			check(logic_ids.has(id), "%s: Klickfläche „%s“ hat keine Logik" % [scene_id, id])
			var poly: PackedVector2Array = (areas[id] as HotspotArea).room_polygon()
			if check(poly.size() >= 3, "%s/%s: Polygon zu klein" % [scene_id, id]):
				var bounds := Rect2(poly[0], Vector2.ZERO)
				for p in poly:
					bounds = bounds.expand(p)
				check(bounds.get_area() >= 40.0, "%s/%s: Fläche winzig (%s)" % [scene_id, id, bounds])
				check(SCREEN.grow(16).encloses(bounds), "%s/%s: liegt außerhalb des Bildes (%s)" % [scene_id, id, bounds])
		room.free()


func test_cockpit_has_all_state_layers() -> void:
	var room := RoomCatalog.instantiate("cockpit")
	var content := ChronosContent.create()
	for destination in content.destinations:
		if destination.is_on_dial:
			check(room.has_node("art/lamp_%s" % destination.id), "Cockpit: Lampe für %s fehlt" % destination.id)
	for i in content.core_slot_count:
		check(room.has_node("art/slot_%d" % (i + 1)), "Cockpit: Kammer %d fehlt" % (i + 1))
	for destination in content.destinations:
		check(room.has_node("art/view_%s" % destination.window_view), "Cockpit: Fensterblick %s fehlt" % destination.window_view)
	check(room.has_node("art/core_glow"), "Cockpit: Kernglühen fehlt")
	room.free()


func test_room_art_layers_have_textures() -> void:
	for scene_id in _world().scene_ids():
		if not RoomCatalog.has_room(scene_id):
			continue
		var room := RoomCatalog.instantiate(scene_id)
		var sprites := room.find_children("*", "Sprite2D", true, false)
		check(sprites.size() >= 1, "%s: keine Bildebenen" % scene_id)
		for s in sprites:
			check((s as Sprite2D).texture != null, "%s/%s: Textur fehlt" % [scene_id, s.name])
		room.free()


func test_dialog_timelines_and_signals_exist() -> void:
	var needed := ["intro", "ending", "burg_wache", "burg_wache_losung", "station_drohne"]
	var signals: Array[String] = []
	for name in needed:
		var path := "%s/%s.dtl" % [TIMELINES, name]
		if not check(FileAccess.file_exists(path), "Timeline %s fehlt" % name):
			continue
		var text := FileAccess.get_file_as_string(path)
		var rx := RegEx.create_from_string("\\[signal arg=\"([^\"]+)\"\\]")
		for m in rx.search_all(text):
			signals.append(m.get_string(1))
		for line in text.split("\n"):
			var stripped := line.strip_edges()
			if stripped.contains(":") and not stripped.begins_with("-") and not stripped.begins_with("["):
				var speaker := stripped.split(":")[0]
				if speaker.is_valid_identifier():
					check(FileAccess.file_exists("res://content/dialogic/characters/%s.dch" % speaker), "%s: Figur %s fehlt" % [name, speaker])
	for sig in signals:
		check(_world().dialog_handler(sig).is_valid(), "Dialog-Signal %s hat keinen Handler" % sig)
	check(signals.has(BurgLogic.SIGNAL_PASSWORD_OK), "Losung-Signal fehlt in den Timelines")
	check(signals.has(StationLogic.SIGNAL_DRONE_FETCH), "Drohnen-Signal fehlt in den Timelines")


func test_item_icons_exist() -> void:
	for item in ChronosItems.all():
		check(ResourceLoader.exists(PixelUI.item_icon_path(item.id)), "Icon für %s fehlt" % item.id)


func test_manifests_reference_existing_files() -> void:
	for scene_id in _world().scene_ids():
		var dir := RoomCatalog.dir_for(scene_id)
		if not RoomCatalog.has_room(scene_id):
			continue
		var m := RoomBuilder.read_manifest(dir)
		check_equal(m.get("scene_id"), scene_id, "%s: scene_id im Manifest" % scene_id)
		for layer: Dictionary in m.get("layers", []):
			check(ResourceLoader.exists(dir.path_join(layer["image"])), "%s: Ebene %s fehlt" % [scene_id, layer["image"]])
			if layer.has("normal"):
				check(ResourceLoader.exists(dir.path_join(layer["normal"])), "%s: Normal-Map %s fehlt" % [scene_id, layer["normal"]])
		for l: Dictionary in m.get("lights", []):
			check(["steady", "fire", "fire_soft", "neon", "pulse", "storm", "blink"].has(l.get("flicker", "steady")),
				"%s: unbekannter Lichtmodus %s" % [scene_id, l.get("flicker")])
		for e: Dictionary in m.get("effects", []):
			check(ResourceLoader.exists(RoomBuilder.FX_DIR % e["shader"]), "%s: Shader %s fehlt" % [scene_id, e["shader"]])
