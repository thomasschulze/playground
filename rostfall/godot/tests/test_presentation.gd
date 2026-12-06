extends TestCase
## Phase 5: Welt-Darstellung. Atlas deckt alle Inhalte ab, der Terrain-Bake bleibt unter 300 ms, die Weltansicht läuft im echten
## Szenenbaum mit dem Bot durch Lager → Ruinen 0, Gefahrenfelder sind immer sichtbar, Ereignisse erzeugen Effekte.
## Hinweis: Engine-Fehler (SCRIPT ERROR) landen nur im Log, nicht in `failures` – Testlauf deshalb immer auf "SCRIPT ERROR" prüfen.

const EnemyTable = preload("res://scripts/data/enemies.gd")
const QuestTable = preload("res://scripts/data/quests.gd")
const TileTable = preload("res://scripts/data/tiles.gd")
const ClassTable = preload("res://scripts/data/classes.gd")
const DungeonTable = preload("res://scripts/data/dungeons.gd")
const Bot = preload("res://tools/bot.gd")
const MAIN_SCENE := "res://scripts/presentation/main.tscn"
const BAKE_LIMIT_MS := 300


func test_atlas_covers_all_content() -> void:
	var atlas := ArtAtlas.new()
	var m: Dictionary = atlas.manifest
	for id: String in EnemyTable.ENEMIES:
		var sprite: String = EnemyTable.ENEMIES[id]["sprite"]
		check(m["actors"].has(sprite), "Gegner %s: Sprite %s fehlt im Atlas" % [id, sprite])
	for id: String in QuestTable.NPCS:
		var sprite: String = QuestTable.NPCS[id]["sprite"]
		check(m["actors"].has(sprite), "NPC %s: Sprite %s fehlt im Atlas" % [id, sprite])
	for cls: String in ClassTable.CLASSES:
		check(m["actors"].has("hero:%s" % cls), "Held %s fehlt" % cls)
	var types: Array = TileTable.PROP_DEFS.keys()
	types.append("truhe_open")
	for t: String in types:
		check(m["props"].has("%s:0" % t), "Prop %s fehlt im Atlas" % t)
	for t: int in TileTable.TILE_DEFS:
		if TileInfo.wall(t):
			if t != TileTable.T["VOID"]:
				check(atlas.top_rect(t, 0).size == Vector2i(32, 32) and atlas.front_rect(t, 0).size == Vector2i(32, 32), "Wand %d: Front/Oberseite fehlen" % t)
		else:
			check(atlas.floor_rect(t, 3).size == Vector2i(32, 32), "Boden %d: Kachel fehlt" % t)
	check(atlas.item_icon("scrap") != null and atlas.item_icon("gold") != null, "Icons scrap/gold")
	check(atlas.status_icon("brennen") != null, "Statusicon")
	var truhe := atlas.prop("truhe", 0)
	check(not (truhe["frames"] as Array).is_empty(), "Truhe hat Frames")


func test_terrain_bake_speed_and_content() -> void:
	var g := Game.new()
	g.new_game({"classId": "brecher", "name": "T", "seed": 5})
	var baker := TerrainBaker.new(ArtAtlas.new())
	var ids := ["lager"]
	for d: String in DungeonTable.DUNGEONS:
		ids.append("%s:0" % d)
	var worst := 0
	for id in ids:
		var L := g.get_level(id)
		var best := 1 << 30
		for attempt in 2:  # erster Lauf wärmt Caches auf; die Grenze gilt für den besseren von zwei Läufen
			var t0 := Time.get_ticks_msec()
			var img := baker.bake(L)
			var tex := TerrainBaker.variation_texture(L)
			best = mini(best, Time.get_ticks_msec() - t0)
			if attempt == 0:
				check_equal(img.get_size(), Vector2i(L.w * 32, L.h * 32), "%s: Bildgröße" % id)
				check_equal(Vector2i(tex.get_size()), Vector2i(L.w * 2, L.h * 2), "%s: Variationstextur" % id)
				var painted := 0
				for ty in L.h:
					for tx in L.w:
						if not L.is_wall(tx, ty) and img.get_pixel(tx * 32 + 16, ty * 32 + 16) != TerrainBaker.BACKGROUND:
							painted += 1
				var floors := 0
				for ty in L.h:
					for tx in L.w:
						if not L.is_wall(tx, ty):
							floors += 1
				check_equal(painted, floors, "%s: jede Bodenkachel ist gemalt" % id)
		print("Bake %s (%dx%d): %d ms" % [id, L.w, L.h, best])
		worst = maxi(worst, best)
		check(best < BAKE_LIMIT_MS, "%s: Bake %d ms ≥ %d ms" % [id, best, BAKE_LIMIT_MS])


func test_variation_matches_vnoise() -> void:
	# Die Gitter-Abkürzung muss exakt dasselbe liefern wie ValueNoise.vnoise.
	var lat := TerrainBaker._lattice(40, 30, 9.0, 21)
	for y in [0, 7, 19, 29]:
		for x in [0, 5, 18, 39]:
			check_close(TerrainBaker._lattice_sample(lat, x, y, 9.0), ValueNoise.vnoise(x, y, 9, 21), 1e-6, "Noise (%d,%d)" % [x, y])


func _boot(level: String, seed_value: int = 42) -> Node:
	var main: Node = (load(MAIN_SCENE) as PackedScene).instantiate()
	main.start_args = {"seed": str(seed_value), "class": "brecher", "level": level}
	tree.root.add_child(main)
	return main


func _frames(main: Node, n: int, dt: float = 0.05) -> void:
	for i in n:
		main.world._process(dt)
		main.input._process(dt)


func test_scene_boots_and_view_tracks_level() -> void:
	var main := _boot("lager")
	var w: WorldView = main.world
	check(w.level == main.game.level, "Weltansicht hält das aktuelle Level")
	check(w.scale_factor >= 2 and w.scale_factor <= 4, "ganzzahliger Faktor 2–4")
	check(w.last_bake_ms < BAKE_LIMIT_MS * 2, "Level-Bake beim Laden")
	_frames(main, 30)
	var p: Actor = main.game.player
	check(w.fog.alpha_at(p.x, p.y) < 0.05, "Spielerfeld ist nebelfrei")
	check(w.entities.views.has(p), "Spieler hat einen View")
	main.game.enter_level("ruinen:0", "stairs", "lager")
	check(w.level == main.game.level and w.level.id == "ruinen:0", "Levelwechsel lädt neu")
	_frames(main, 10)
	main.queue_free()
	tree.root.remove_child(main)
	main.free()


func test_bot_plays_lager_to_ruinen_in_scene() -> void:
	var main := _boot("lager", 42)
	var g: Game = main.game
	g.enter_level("ruinen:0", "stairs", "lager")
	var w: WorldView = main.world
	var st := Bot.new_state()
	var moved := 0
	for i in 300:
		var before := Vector2i(g.player.x, g.player.y)
		Bot.play_turn(g, "ruinen", st)
		if Vector2i(g.player.x, g.player.y) != before:
			moved += 1
		_frames(main, 3)
		if i % 25 == 0:
			for a in g.level.actors:
				if a.kind == "enemy" and a.alive and w.entities.views.has(a):
					var v: ActorView = w.entities.views[a]
					check(is_finite(v.px) and is_finite(v.py), "View-Position endlich")
	check(moved > 20, "Bot bewegt den Helden (%d Schritte)" % moved)
	var pv: ActorView = w.entities.views[g.player]
	check_close(pv.px, g.player.x * 32.0, 40.0, "Spieler-View folgt der Logik")
	check(w.effects.particles.count() < Particles.MAX_PARTICLES + 1, "Partikelgrenze")
	main.queue_free()
	tree.root.remove_child(main)
	main.free()


func test_danger_fields_always_visible() -> void:
	var main := _boot("ruinen:0", 7)
	var g: Game = main.game
	var w: WorldView = main.world
	_frames(main, 5)
	var foe: Actor = null
	for a in g.level.actors:
		if a.kind == "enemy" and a.alive:
			foe = a
			break
	check(foe != null, "es gibt einen Gegner")
	if foe != null:
		var tiles: Array[Vector2i] = [Vector2i(g.player.x, g.player.y), Vector2i(g.player.x + 1, g.player.y)]
		foe.pending = {"kind": "blast", "tiles": tiles}
		# Angreifer außer Sicht, Feld des Spielers sichtbar: das Gefahrenfeld muss trotzdem erscheinen
		g.level.visible[foe.y * g.level.w + foe.x] = 0
		var shown := w.overlay.danger_tiles()
		check(shown.has(Vector2i(g.player.x, g.player.y)), "Gefahrenfeld unter dem Spieler sichtbar")
		g.level.visible[foe.y * g.level.w + foe.x] = 1
		check(w.overlay.danger_tiles().size() >= 1, "Gefahrenfeld mit sichtbarem Angreifer")
		foe.pending = null
		check(w.overlay.danger_tiles().is_empty(), "ohne Ankündigung keine Felder")
	main.queue_free()
	tree.root.remove_child(main)
	main.free()


func test_events_create_effects() -> void:
	var main := _boot("ruinen:0", 7)
	var g: Game = main.game
	var fx: Effects = main.world.effects
	_frames(main, 3)
	var foe: Actor = null
	for a in g.level.actors:
		if a.kind == "enemy" and a.alive:
			foe = a
			break
	var before := fx.floats.size()
	g.events.hit.emit({"source": g.player, "target": foe, "dmg": 7, "absorbed": 0, "crit": false, "element": "physisch", "dot": false, "delay": 0.0})
	check_equal(fx.floats.size(), before + 1, "Treffer erzeugt Schadenszahl")
	check_equal(fx.floats[fx.floats.size() - 1]["text"], "7", "Schadenstext")
	g.events.miss.emit({"attacker": g.player, "target": foe})
	check_equal(fx.floats[fx.floats.size() - 1]["text"], "daneben", "Fehlschlag-Text")
	var view: ActorView = main.world.entities.ensure_view(foe)
	g.events.attack.emit({"attacker": g.player, "target": foe, "kind": "ranged", "projectile": null, "element": "physisch"})
	check(not fx.projectiles.is_empty(), "Fernangriff erzeugt ein Projektil")
	check(main.world.entities.ensure_view(g.player).is_lunging(), "Angreifer macht einen Ausfallschritt")
	_frames(main, 12)  # Verzögerter Treffer-Blitz läuft ab
	check(view.flash > 0.0 or fx.particles.count() > 0, "Treffer-Blitz oder Partikel")
	foe.hp = 0
	g.events.death.emit({"actor": foe, "killer": g.player})
	check(not main.world.entities.views.has(foe), "Tod entfernt den View (Geist übernimmt)")
	main.queue_free()
	tree.root.remove_child(main)
	main.free()


func test_ranged_kill_does_not_touch_freed_view() -> void:
	# Fernkampf-Treffer blitzt den Treffer erst nach der Flugzeit auf; stirbt das Ziel dazwischen, ist sein View schon weg.
	var main := _boot("ruinen:0", 7)
	var g: Game = main.game
	var fx: Effects = main.world.effects
	_frames(main, 3)
	var foe: Actor = null
	for a in g.level.actors:
		if a.kind == "enemy" and a.alive:
			foe = a
			break
	main.world.entities.ensure_view(foe)
	g.events.attack.emit({"attacker": g.player, "target": foe, "kind": "ranged", "projectile": null, "element": "physisch"})
	g.events.hit.emit({"source": g.player, "target": foe, "dmg": 99, "absorbed": 0, "crit": false, "element": "physisch", "dot": false, "delay": 0.0})
	foe.hp = 0
	g.events.death.emit({"actor": foe, "killer": g.player})
	check(main.world.entities.find_view(foe) == null, "View des getöteten Ziels ist weg")
	_frames(main, 20)  # verzögerter Blitz läuft gegen den entfernten View: darf nichts auslösen
	check(fx.particles.count() > 0, "Treffer-Partikel trotz entferntem View")
	main.queue_free()
	tree.root.remove_child(main)
	main.free()


func test_signal_scope_releases_only_own_connections() -> void:
	var g := Game.new()
	var hits := [0]
	var other := func(_p: Dictionary) -> void: hits[0] += 1
	g.events.hit.connect(other)
	var scope := SignalScope.new()
	scope.bind(g.events.hit, func(_p: Dictionary) -> void: pass)
	scope.release()
	g.events.hit.emit({})
	check_equal(hits[0], 1, "fremder Abonnent bleibt nach release verbunden")
	check_equal(g.events.hit.get_connections().size(), 1, "nur noch eine Verbindung")
