extends Node
## Vorschau aller gebackenen Atlanten (Gegenstück zu stellar-dominion-js/tools/gfx-preview/sheet_units.js).
## Aufruf: godot --path . --rendering-driver opengl3 tools/sprite_sheet.tscn -- --out=/tmp/sheet.png
## Ohne `--out` bleibt das Fenster offen; mit `--out` wird gespeichert (3-fach vergrößert) und beendet.

const SCALE := 3
const SHEET_W := 1280 / SCALE
const SHEET_H := 1500


class Sheet extends Node2D:
	var units: SpriteAtlas
	var buildings: SpriteAtlas
	var fx: SpriteAtlas

	func _draw() -> void:
		draw_rect(Rect2(0, 0, SHEET_W, SHEET_H), Color("#9c6a3a"))
		for ty in range(0, SHEET_H, 24):
			for tx in range(0, SHEET_W, 24):
				if (tx / 24 + ty / 24) % 2 == 1:
					draw_rect(Rect2(tx, ty, 24, 24), Color("#a4713e"))
		var y := 14
		for team in ["blue", "red"]:
			for t in ["tank", "heavytank", "scout", "artillery", "harvester", "mcv", "gunship"]:
				for f in 16:
					var x := 14 + f * 26
					var variant := "3/cyan" if t == "harvester" else "0"
					units.frame("v/%s/%s/%d/0/%s" % [t, team, f, variant]).draw(self, Vector2(x, y))
					if bool(units.meta["hasTurret"][t]):
						var lift := int(units.meta["turretLift"][t])
						units.frame("t/%s/%s/%d" % [t, team, (f + 2) % 16]).draw(self, Vector2(x, y - lift))
				y += 26
		for team in ["blue", "red"]:
			for t in ["infantry", "rocketeer", "engineer"]:
				for d in 8:
					for fr in 6:
						units.frame("i/%s/%s/%d/%d" % [t, team, d, fr]).draw(self, Vector2(8 + (d * 6 + fr) * 8.5, y))
				y += 14
		y += 6
		units.frame("v/dropship/blue/12/1/0").draw(self, Vector2(40, y + 20))
		units.frame("v/dropship/blue/0/1/0").draw(self, Vector2(110, y + 20))
		for f in 4:
			fx.frame("bh/%d" % f).draw(self, Vector2(170 + f * 30, y + 14))
			fx.frame("bm/%d" % f).draw(self, Vector2(300 + f * 30, y + 14))
		y += 50
		var order := ["cyard", "power", "refinery", "barracks", "factory", "radar", "silo", "turret", "rturret", "techcenter", "hangar", "repairpad", "citadel"]
		for variant in [[0, 1], [1, 1], [0, 0]]:
			var x := 4
			var row_h := 0
			for t: String in order:
				var team := "red" if variant[0] == 1 else "blue"
				var spr := buildings.frame("b/%s/%s/%d/%d/cyan" % [t, team, variant[0], variant[1]])
				var s := spr.size()
				if x + s.x > SHEET_W:
					x = 4
					y += row_h + 4
					row_h = 0
				spr.draw(self, Vector2(x + spr.ox, y + spr.oy))
				var anchors: Dictionary = spr.meta.get("anchors", {})
				if anchors.has("head"):
					var a: Dictionary = anchors["head"][0]
					buildings.frame("h/%s/blue/3" % t).draw(self, Vector2(x + float(a["x"]), y + float(a["y"])))
				if anchors.has("dish"):
					var a2: Dictionary = anchors["dish"][0]
					buildings.frame("h/radar/blue/5").draw(self, Vector2(x + float(a2["x"]), y + float(a2["y"])))
				x += s.x + 2
				row_h = maxi(row_h, s.y)
			y += row_h + 6
		var wx := 4
		for m in 16:
			buildings.frame("w/blue/%d/0" % m).draw(self, Vector2(wx + 4, y + 14))
			wx += 30
		y += 40
		wx = 6
		for key in ["cyan", "amber", "magenta", "gold", "lime", "violet"]:
			for l in range(1, 4):
				for v in 2:
					fx.frame("c/%s/%d/%d" % [key, l, v]).draw(self, Vector2(wx, y + 10))
					wx += 26
			fx.frame("s/%s" % key).draw(self, Vector2(wx, y + 10))
			wx += 30
			if wx > 360:
				wx = 6
				y += 40
		y += 40
		wx = 10
		for size in range(1, 5):
			var n := 0
			while fx.has_frame("e/%d/%d" % [size, n]):
				var fr := fx.frame("e/%d/%d" % [size, n])
				fr.draw(self, Vector2(wx + fr.ox, y + 30))
				wx += fr.size().x
				n += 1
			wx = 10
			y += 2 * (fx.frame("e/%d/0" % size).size().y / 2) + 8


func _ready() -> void:
	var args := App.parse_args(OS.get_cmdline_user_args())
	var vp := SubViewport.new()
	vp.size = Vector2i(SHEET_W, SHEET_H)
	vp.transparent_bg = false
	vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	add_child(vp)
	var sheet := Sheet.new()
	sheet.units = SpriteAtlas.load_atlas("units")
	sheet.buildings = SpriteAtlas.load_atlas("buildings")
	sheet.fx = SpriteAtlas.load_atlas("fx")
	vp.add_child(sheet)
	if args.has("out"):
		await get_tree().process_frame
		await get_tree().process_frame
		await RenderingServer.frame_post_draw
		var img := vp.get_texture().get_image()
		img.resize(SHEET_W * SCALE, SHEET_H * SCALE, Image.INTERPOLATE_NEAREST)
		img.save_png(String(args["out"]))
		get_tree().quit()
	else:
		var tr := TextureRect.new()
		tr.texture = vp.get_texture()
		add_child(tr)
