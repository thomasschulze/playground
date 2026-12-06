class_name HeroArt
extends RefCounted
## Prozeduraler Humanoid (humanoid/humanDetail/drawWeapon/drawOffhand/heroSpec in src/render/art/actors.js): zeichnet Helden mit sichtbarer
## Ausrüstung, außerdem die menschlichen NPCs. Ausgabe sind Bilder (Farbe + Leuchtebene) je Pose; gecacht wird über `hero_key`.
## Reine Bildberechnung, keine Nodes. Die Zahlen sind 1:1 aus JS übernommen und per Golden-Bild (tests/golden/hero) geprüft.
## `NPC_LOOK` ist nur das Prüfmuster dafür: Die Mensch-NPCs im Spiel kommen weiter aus dem gebackenen Atlas, der Generator muss sie aber
## reproduzieren können (Test `test_npc_humans_match_baked_atlas`).

const POSES := {
	"idle0": {"bob": 0}, "idle1": {"bob": 1}, "walk0": {"bob": 0, "step": -1}, "walk1": {"bob": 1, "step": 1}, "attack": {"bob": 0, "lunge": 3},
}
const SIZE := 32

const DEFAULTS := {
	"skin": "#c8906a", "hair": "#2a1d17", "cloth": "#6a5a44", "pants": "#3a3e4c", "boots": "#2a2622", "trim": "#c9a55a", "hairStyle": "short",
	"head": null, "coat": false, "backpack": null, "scarf": null, "weapon": null, "offhand": null, "plates": null, "eyes": "normal", "build": 1,
	"mask": null, "apron": null, "bald": false,
}

const NPC_LOOK := {
	"commander": {"skin": "#b88a68", "hair": "#2a2a2e", "cloth": "#4a5238", "pants": "#2c3228", "boots": "#1c1c18", "trim": "#d8b040", "hairStyle": "short", "head": "officer", "plates": "#5a6648", "scarf": "#a02a2a", "weapon": {"type": "clipboard"}},
	"engineer": {"skin": "#d0a07a", "hair": "#8a4a2a", "cloth": "#6a5a44", "pants": "#3a3e4c", "boots": "#2a2622", "trim": "#e08a2a", "hairStyle": "long", "head": "weld", "apron": "#7a5a34", "weapon": {"type": "wrench"}},
	"medic": {"skin": "#e0b8a0", "hair": "#2a1a1a", "cloth": "#d8dce4", "pants": "#586070", "boots": "#2a2a30", "trim": "#d83a3a", "hairStyle": "short", "scarf": "#d83a3a", "weapon": {"type": "tape"}},
	"trader": {"skin": "#b88a60", "hair": "#3a2a1c", "cloth": "#7a4a2a", "pants": "#3a3a32", "boots": "#2a1c14", "trim": "#d8b040", "hairStyle": "short", "head": "bowler", "backpack": "#8a6a3a", "build": 2, "weapon": null},
	"barkeep": {"skin": "#d0a07a", "hair": "#2a2a2a", "cloth": "#8a8a94", "pants": "#3a3a44", "boots": "#2a2622", "trim": "#c9a55a", "bald": true, "apron": "#d8d4c8", "build": 2, "weapon": {"type": "mug"}},
}

const WEAPON_TYPE := {"crowbar": "crowbar", "knife": "knife", "machete": "machete", "axe": "axe", "spear": "spear", "shockblade": "shockblade", "pistol": "pistol", "crossbow": "crossbow", "rifle": "rifle", "railgun": "railgun", "terminal": "terminal", "glove": "glove", "staff": "staff"}
## Körper-Icon → [Stoff, langer Mantel, Schulterplatten]
const BODY_LOOK := {"jacket": ["#6a4a30", false, null], "vest": ["#3a4048", false, "#c8a020"], "coat": ["#2a3038", true, null], "exo": ["#c8d0dc", false, "#3fb0d8"]}
const HEAD_LOOK := {"cap": "cap", "hardhat": "hardhat", "moto": "moto", "combathelm": "combat", "goggles": "goggles"}
const OFF_LOOK := {"shield": {"type": "shield", "color": "#8a6a50"}, "stopsign": {"type": "sign"}, "riot": {"type": "riot"}, "capacitor": {"type": "cap"}}
const EQUIP_SLOTS: Array[String] = ["weapon", "body", "head", "offhand", "feet"]

static var _steel: Array[Vector3] = PixelColor.make_ramp("#9aa4b4", 4)


static func _rp(c: Variant) -> Array[Vector3]:
	return PixelColor.make_ramp(c, 4)


# ------------------------------------------------------------------------------------------- Spezifikation

## Zeichenbeschreibung des Helden aus Klassenaussehen (`look`: skin, hair, cloth, trim, style) und Ausrüstung (Slot → Item mit "icon").
static func hero_spec(look: Dictionary, equipment: Dictionary) -> Dictionary:
	var s := DEFAULTS.duplicate(true)
	s["skin"] = look["skin"]
	s["hair"] = look["hair"]
	s["cloth"] = look["cloth"]
	s["trim"] = look["trim"]
	s["hairStyle"] = look["style"]
	s["pants"] = "#3a3e4c"
	s["boots"] = "#2a2622"
	var w: Variant = equipment.get("weapon")
	if w != null and WEAPON_TYPE.has(w.get("icon", "")):
		s["weapon"] = {"type": WEAPON_TYPE[w["icon"]]}
	var bd: Variant = equipment.get("body")
	if bd != null and BODY_LOOK.has(bd.get("icon", "")):
		var b: Array = BODY_LOOK[bd["icon"]]
		s["cloth"] = b[0]
		s["coat"] = b[1]
		s["plates"] = b[2]
	var hd: Variant = equipment.get("head")
	if hd != null and HEAD_LOOK.has(hd.get("icon", "")):
		s["head"] = HEAD_LOOK[hd["icon"]]
		if look["style"] == "hood":
			s["hairStyle"] = "short"
	elif look["style"] == "cap":
		s["head"] = "cap"
	var oh: Variant = equipment.get("offhand")
	if oh != null and OFF_LOOK.has(oh.get("icon", "")):
		s["offhand"] = OFF_LOOK[oh["icon"]]
	var ft: Variant = equipment.get("feet")
	if ft != null:
		var icon: String = ft.get("icon", "")
		s["boots"] = "#3a3a30" if icon == "combatboots" else ("#c8c8d0" if icon == "sneakers" else "#3a2a1c")
	return s


## Cache-Schlüssel: Aussehen (Stil und Farben) plus die Icons der fünf sichtbaren Ausrüstungsslots.
static func hero_key(look: Dictionary, equipment: Dictionary) -> String:
	var parts: Array[String] = [String(look["style"]), String(look["skin"]), String(look["hair"]), String(look["cloth"]), String(look["trim"])]
	for slot in EQUIP_SLOTS:
		var it: Variant = equipment.get(slot)
		parts.append(String(it.get("icon", "-")) if it != null else "-")
	return "|".join(parts)


# ------------------------------------------------------------------------------------------- Bilder

## Alle fünf Posen: {"frames": {pose: Image}, "glow": {pose: Image}} (Farbe und weichgezeichnete Leuchtebene).
static func build_frames(spec: Dictionary) -> Dictionary:
	var frames := {}
	var glow := {}
	for pose_name: String in POSES:
		var sp := humanoid(spec, POSES[pose_name])
		frames[pose_name] = sp.color.to_image()
		glow[pose_name] = GlowBlur.compose(sp.glow_layer)
	return {"frames": frames, "glow": glow}



# ------------------------------------------------------------------------------------------- Humanoid

static func humanoid(spec: Dictionary, pose: Dictionary = {}) -> ActorSprite:
	for key: String in spec:
		assert(DEFAULTS.has(key), "HeroArt.humanoid: unbekannter Spezifikationsschlüssel „%s“" % key)
	var o := DEFAULTS.duplicate(true)
	o.merge(spec, true)
	var sp := ActorSprite.new(SIZE, SIZE)
	var b := sp.color
	var bob: int = pose.get("bob", 0)
	var step: int = pose.get("step", 0)
	var lunge: int = pose.get("lunge", 0)
	var skin := _rp(o["skin"])
	var cloth := _rp(o["cloth"])
	var pants := _rp(o["pants"])
	var boots := _rp(o["boots"])
	var trim := _rp(o["trim"])
	var hair := _rp(o["hair"])
	var w := SIZE
	# --- Beine
	var leg_top := 21 + bob
	var lx_l := 12 + (-1 if step < 0 else 0)
	var lx_r := 17 + (1 if step > 0 else 0)
	var ly_l := -1 if step > 0 else 0
	var ly_r := -1 if step < 0 else 0
	b.shade_rect(lx_l, leg_top, 4, 7 + ly_l - bob, pants)
	b.shade_rect(lx_r, leg_top, 4, 7 + ly_r - bob, pants)
	b.shade_rect(lx_l - 1, 27 + ly_l, 6, 3, boots, 2)
	b.shade_rect(lx_r, 27 + ly_r, 6, 3, boots, 2)
	# --- Rucksack (hinter dem Körper)
	if o["backpack"] != null:
		b.shade_rect(21, 13 + bob, 4, 9, _rp(o["backpack"]), 2)
	# --- Torso
	var t_adj := 1 if int(o["build"]) > 1 else 0
	var long_coat := 8 if o["coat"] else 0
	var torso := PixelMask.poly(w, SIZE, [[11 - t_adj, 13 + bob], [21 + t_adj, 13 + bob], [20 + t_adj, 22 + bob + long_coat], [12 - t_adj, 22 + bob + long_coat]])
	b.shade_mask(torso, cloth, 3)
	if o["apron"] != null:
		b.shade_rect(13, 15 + bob, 6, 8, _rp(o["apron"]), 2)
	# Gürtel / Besatz
	b.hline(12 - t_adj, 21 + bob, 8 + 2 * t_adj, trim[1])
	b.plot(16, 21 + bob, trim[3])
	# Schulterplatten
	if o["plates"] != null:
		var plates := _rp(o["plates"])
		b.shade_rect(9 - t_adj, 12 + bob, 4, 4, plates, 2)
		b.shade_rect(19 + t_adj, 12 + bob, 4, 4, plates, 2)
		b.hline(12, 17 + bob, 8, plates[3])
	if o["scarf"] != null:
		b.shade_rect(12, 12 + bob, 8, 2, _rp(o["scarf"]), 1)
	# Arme vorne: linker (Betrachter) Arm
	b.shade_rect(9 - t_adj, 14 + bob, 3, 8, cloth, 1)
	b.shade_rect(9 - t_adj, 21 + bob, 3, 2, skin, 1)
	# rechter Arm mit Waffe (schwingt bei Angriff)
	var rx := 21 + t_adj + (1 if lunge != 0 else 0)
	var ry := 14 + bob - (1 if lunge != 0 else 0)
	b.shade_rect(rx, ry, 3, 8, cloth, 1)
	b.shade_rect(rx, ry + 7, 3, 2, skin, 1)
	# --- Kopf
	var hy := 8 + bob
	b.shade_mask(PixelMask.ellipse(w, SIZE, 16, hy, 3.8, 4.3), skin, 3)
	b.rect(15, 12 + bob, 2, 2, skin[1])
	# Gesichtsdetails
	var eyes: String = o["eyes"]
	if eyes == "visor":
		b.rect(13, hy, 7, 2, "#0a1018")
		for x in [14, 15, 18, 19]:
			sp.glow(x, hy, "#3fe0ff")
	elif eyes == "red":
		sp.glow(14, hy, "#ff3030")
		sp.glow(18, hy, "#ff3030")
	elif eyes == "green":
		sp.glow(14, hy, "#7fff6a")
		sp.glow(18, hy, "#7fff6a")
	else:
		b.plot(14, hy, "#1a1418")
		b.plot(18, hy, "#1a1418")
		b.plot(14, hy - 1, skin[0], 150)
		b.plot(18, hy - 1, skin[0], 150)
		b.plot(16, hy + 2, skin[0], 200)
	if o["mask"] != null:
		var mk := _rp(o["mask"])
		b.shade_rect(13, hy + 1, 7, 4, mk, 1)
		b.hline(13, hy + 1, 7, mk[0])
		b.plot(14, hy, "#1a1418")
		b.plot(18, hy, "#1a1418")
	# Haare
	if not o["bald"]:
		var hs: String = o["hairStyle"]
		var cut := PixelMask.rect(w, SIZE, 0, hy + 1, 32, 20)
		if hs == "short":
			b.shade_mask(PixelMask.ellipse(w, SIZE, 16, hy - 1.5, 4.2, 3.2).subtract(cut), hair, 2)
		elif hs == "long":
			b.shade_mask(PixelMask.ellipse(w, SIZE, 16, hy - 1.5, 4.4, 3.4).subtract(cut), hair, 2)
			b.shade_rect(12, hy, 2, 7, hair, 1)
			b.shade_rect(19, hy, 2, 7, hair, 1)
		elif hs == "mohawk":
			b.shade_rect(15, hy - 6, 3, 5, hair, 1)
		elif hs == "hood":
			b.shade_mask(PixelMask.ellipse(w, SIZE, 16, hy - 0.5, 5, 5).subtract(PixelMask.ellipse(w, SIZE, 16, hy + 2, 3, 3.2)), cloth, 2)
		elif hs == "cap":
			b.shade_mask(PixelMask.ellipse(w, SIZE, 16, hy - 2, 4.3, 2.8).subtract(cut), hair, 2)
	_head_gear(sp, o, hy)
	_human_detail(sp, o, skin, cloth, pants, boots, trim, hair, {"bob": bob, "ly_l": ly_l, "ly_r": ly_r, "lx_l": lx_l, "lx_r": lx_r, "hy": hy, "t_adj": t_adj, "rx": rx, "ry": ry})
	# --- Waffe / Nebenhand
	_draw_weapon(sp, o["weapon"], rx + 1, ry + 8, lunge)
	_draw_offhand(sp, o["offhand"], 9, 18 + bob)
	return sp.finish()


## Kopfbedeckung (o.head).
static func _head_gear(sp: ActorSprite, o: Dictionary, hy: int) -> void:
	var b := sp.color
	var w := SIZE
	var hg: Variant = o["head"]
	if hg == null:
		return
	var cut1 := PixelMask.rect(w, SIZE, 0, hy + 1, 32, 20)
	match String(hg):
		"cap":
			b.shade_mask(PixelMask.ellipse(w, SIZE, 16, hy - 2, 4.6, 3).subtract(cut1), _rp("#8a3a30"), 2)
			b.rect(16, hy, 6, 1, "#6a2a22")
			b.rect(17, hy + 1, 5, 1, "#4a1a16")
		"hardhat":
			b.shade_mask(PixelMask.ellipse(w, SIZE, 16, hy - 1.5, 5, 3.6).subtract(cut1), _rp("#e8c030"), 2)
			b.hline(11, hy + 1, 11, "#b8901a")
			b.vline(16, hy - 5, 3, "#fff0a0")
		"moto":
			b.shade_mask(PixelMask.ellipse(w, SIZE, 16, hy - 0.5, 5, 4.6), _rp("#4a5060"), 3)
			b.rect(12, hy, 9, 3, "#0a0e16")
			b.hline(12, hy, 9, "#6a7a90")
			b.plot(13, hy + 1, "#9fc8ff", 160)
		"combat":
			b.shade_mask(PixelMask.ellipse(w, SIZE, 16, hy - 1, 5, 4.2).subtract(PixelMask.rect(w, SIZE, 0, hy + 2, 32, 20)), _rp("#4a5a40"), 3)
			b.hline(11, hy + 2, 11, "#2a3226")
		"goggles":
			b.rect(12, hy - 1, 9, 3, "#10161e")
			for x in [13, 14, 18, 19]:
				sp.glow(x, hy, "#7fff6a")
			b.hline(11, hy, 1, "#3a2a1a")
			b.hline(21, hy, 1, "#3a2a1a")
		"weld":
			b.rect(12, hy - 3, 9, 2, "#8a8e9a")
			b.rect(13, hy - 4, 7, 1, "#aab0bc")
			b.rect(12, hy - 1, 9, 2, "#1a1e28")
			sp.glow(14, hy - 1, "#a8ff6a")
			sp.glow(18, hy - 1, "#a8ff6a")
		"officer":
			b.shade_mask(PixelMask.ellipse(w, SIZE, 16, hy - 2, 5, 2.8).subtract(PixelMask.rect(w, SIZE, 0, hy, 32, 20)), _rp("#3a4036"), 2)
			b.hline(11, hy, 11, "#1a1e18")
			b.rect(15, hy - 3, 3, 1, "#d8b040")
		"bandana":
			b.rect(12, hy - 3, 9, 2, "#a02a2a")
			b.rect(12, hy - 1, 9, 1, "#701818")
			b.rect(20, hy - 2, 3, 1, "#a02a2a")
		"bowler":
			b.shade_mask(PixelMask.ellipse(w, SIZE, 16, hy - 2, 4.2, 3.2).subtract(cut1), _rp("#5a4a3a"), 2)
			b.hline(10, hy + 1, 13, "#3a2a1c")


## Feinarbeit: Gesicht, Stoffdetails, Hände, Gürtel, Stiefel. Nur Pixel-Akzente, die Silhouette bleibt.
static func _human_detail(sp: ActorSprite, o: Dictionary, skin: Array[Vector3], cloth: Array[Vector3], pants: Array[Vector3], boots: Array[Vector3], trim: Array[Vector3], hair: Array[Vector3], g: Dictionary) -> void:
	var b := sp.color
	var bob: int = g["bob"]
	var hy: int = g["hy"]
	var t_adj: int = g["t_adj"]
	var rx: int = g["rx"]
	var ry: int = g["ry"]
	var head: Variant = o["head"]
	var plain: bool = o["eyes"] == "normal" and o["mask"] == null and not (head != null and ["moto", "goggles", "weld", "combat"].has(String(head)))
	if plain:
		b.plot(13, hy, "#e8e2d8")
		b.plot(19, hy, "#e8e2d8")  # Augenweiß
		b.hline(13, hy - 1, 2, hair[1], 210)
		b.hline(18, hy - 1, 2, hair[1], 210)  # Brauen
		b.plot(16, hy + 1, skin[0], 170)
		b.plot(16, hy + 2, skin[2], 255)  # Nase
		b.hline(15, hy + 3, 3, "#7a3a34", 190)  # Mund
		b.plot(11, hy, skin[0])
		b.plot(21, hy, skin[0])  # Ohren
	b.hline(14, hy + 5, 4, skin[0], 200)  # Hals im Schatten
	if not o["bald"] and ["short", "long", "cap"].has(String(o["hairStyle"])) and head == null:
		b.hline(14, hy - 4, 4, hair[3], 190)
		b.plot(13, hy - 3, hair[3], 150)
	# Kragen, Naht, Taschen, Knöpfe
	b.hline(14, 13 + bob, 4, cloth[3], 200)
	b.plot(16, 14 + bob, skin[1])
	b.plot(15, 14 + bob, cloth[2])
	b.plot(17, 14 + bob, cloth[2])
	b.vline(16, 15 + bob, 6, cloth[0], 130)
	b.rect(13, 16 + bob, 3, 2, cloth[0], 150)
	b.hline(13, 16 + bob, 3, cloth[3], 140)
	b.plot(12, 18 + bob, cloth[0], 150)
	b.plot(13, 19 + bob, cloth[0], 120)
	b.plot(19, 17 + bob, cloth[0], 130)
	b.plot(18, 18 + bob, cloth[0], 120)
	for yy in [16, 18, 20]:
		b.plot(16, yy + bob, trim[3], 200)
	b.hline(11, 13 + bob, 3, cloth[3], 160)  # Schulterlicht
	# Gürtel: Schnalle & Tasche
	b.rect(15, 21 + bob, 3, 2, trim[3])
	b.plot(16, 21 + bob, "#fff0b0")
	b.plot(16, 22 + bob, trim[1])
	b.rect(19 + t_adj, 21 + bob, 2, 2, boots[1])
	b.hline(19 + t_adj, 21 + bob, 2, boots[3], 180)
	# Ärmel: Bündchen, Hände mit Fingerschatten
	b.hline(9 - t_adj, 20 + bob, 3, trim[1], 230)
	b.hline(rx, ry + 6, 3, trim[1], 230)
	b.plot(9 - t_adj, 22 + bob, skin[0])
	b.plot(10 - t_adj, 23 + bob, skin[0], 200)
	b.plot(rx + 2, ry + 8, skin[0])
	b.vline(9 - t_adj, 14 + bob, 6, cloth[3], 120)
	# Hose: Mittelspalt, Kniefalten, Naht
	b.vline(16, 23 + bob, 4, "#0c0e14", 150)
	for leg: Array in [[g["lx_l"], g["ly_l"]], [g["lx_r"], g["ly_r"]]]:
		var lx: int = leg[0]
		var ly: int = leg[1]
		b.hline(lx, 24 + ly, 4, pants[0], 150)
		b.hline(lx, 25 + ly, 2, pants[3], 120)
		b.vline(lx, 22 + bob, 3, pants[3], 110)
	# Stiefel: Sohle, Kappe, Schnürung
	for boot: Array in [[int(g["lx_l"]) - 1, g["ly_l"], 6], [g["lx_r"], g["ly_r"], 6]]:
		var lx: int = boot[0]
		var ly: int = boot[1]
		b.hline(lx, 29 + ly, int(boot[2]), boots[0])
		b.plot(lx, 27 + ly, boots[3])
		b.hline(lx + 1, 27 + ly, 4, boots[2], 160)
		b.plot(lx + 2, 28 + ly, "#c8c0b0", 150)
		b.plot(lx + 3, 28 + ly, "#c8c0b0", 110)


# ------------------------------------------------------------------------------------------- Waffen

static func _draw_weapon(sp: ActorSprite, wp: Variant, hx: int, hy: int, lunge: int) -> void:
	if wp == null:
		return
	var b := sp.color
	var steel := _steel
	var lg := lunge * 1.5
	match String(wp["type"]):
		"crowbar":
			b.line(hx, hy, hx + 3 + lg, hy - 11, steel[2], 2)
			b.line(hx, hy, hx + 3 + lg, hy - 11, steel[3], 1)
			b.line(hx + 3 + lg, hy - 11, hx + 6 + lg, hy - 12, "#c8602a", 1)
			b.plot(hx - 0, hy + 1, "#3a2a22")
		"knife":
			b.line(hx, hy, hx + 2 + lg, hy - 6, "#d0d8e4", 1)
			b.line(hx, hy, hx, hy + 1, "#3a2a22", 2)
		"machete":
			b.line(hx, hy - 1, hx + 4 + lg, hy - 11, "#c8d0dc", 2)
			b.line(hx + 1, hy - 1, hx + 5 + lg, hy - 11, "#8a94a4", 1)
			b.line(hx, hy, hx, hy + 2, "#3a2a22", 2)
		"axe":
			b.line(hx, hy + 1, hx + 2 + lg, hy - 11, "#7a4a2a", 2)
			b.shade_poly([[hx + 2 + lg, hy - 12], [hx + 7 + lg, hy - 10], [hx + 6 + lg, hy - 6], [hx + 2 + lg, hy - 8]], steel, 2)
		"spear":
			b.line(hx, hy + 2, hx + 3 + lg, hy - 16, "#7a5a3a", 1)
			b.poly([[hx + 3 + lg, hy - 19], [hx + 5 + lg, hy - 15], [hx + 2 + lg, hy - 15]], "#d8e0ec")
		"shockblade":
			b.line(hx, hy - 1, hx + 4 + lg, hy - 12, "#9ae8ff", 2)
			sp.glow_layer.line(hx, hy - 1, hx + 4 + lg, hy - 12, "#3fe0ff", 1)
			b.line(hx, hy, hx, hy + 2, "#2a2a32", 2)
		"pistol":
			b.shade_rect(hx - 1, hy - 4, 6, 3, _rp("#4a4e58"), 1)
			b.rect(hx - 1, hy - 1, 2, 3, "#3a2a22")
			if lunge != 0:
				sp.glow(hx + 6, hy - 4, "#ffd070")
		"rifle":
			b.shade_rect(hx - 2, hy - 4, 10, 3, _rp("#4a4e58"), 1)
			b.rect(hx - 3, hy - 3, 3, 2, "#6a4a2a")
			b.rect(hx + 6, hy - 5, 3, 1, "#2a2e36")
			if lunge != 0:
				sp.glow(hx + 9, hy - 4, "#ffd070")
		"crossbow":
			b.shade_rect(hx - 1, hy - 4, 7, 2, _rp("#6a4a2a"), 1)
			b.line(hx + 4, hy - 8, hx + 4, hy + 1, "#aab0bc", 1)
			b.line(hx + 4, hy - 8, hx + 6, hy - 4, "#d0c8b0", 1)
			b.line(hx + 4, hy + 1, hx + 6, hy - 3, "#d0c8b0", 1)
		"railgun":
			b.shade_rect(hx - 2, hy - 5, 11, 4, _rp("#3a4458"), 1)
			for dx in [1, 4, 7]:
				sp.glow(hx + dx, hy - 4, "#3fe0ff")
			b.rect(hx - 3, hy - 3, 3, 2, "#2a2e3a")
		"terminal":
			b.shade_rect(hx - 1, hy - 5, 5, 6, _rp("#3a4458"), 1)
			sp.glow(hx, hy - 4, "#3fe0ff")
			sp.glow(hx + 1, hy - 4, "#3fe0ff")
			sp.glow(hx + 2, hy - 4, "#7fffe0")
		"glove":
			b.shade_rect(hx - 1, hy - 3, 4, 3, _rp("#2a3040"), 1)
			sp.glow(hx, hy - 2, "#3fe0ff")
			sp.glow(hx + 2, hy - 2, "#3fe0ff")
		"staff":
			b.line(hx, hy + 2, hx + 1, hy - 15, "#5a5a66", 1)
			b.disc(hx + 1.5, hy - 16, 2, "#1a2a3a")
			sp.glow(hx + 1, hy - 16, "#3fe0ff")
			sp.glow(hx + 2, hy - 16, "#7fffe0")
			sp.glow(hx + 1, hy - 17, "#7fffe0")
		"wrench":
			b.line(hx, hy, hx + 3 + lg, hy - 11, "#c0623a", 2)
			b.ellipse(hx + 3 + lg, hy - 12, 2.5, 2, "#d0d4de")
			b.plot(hx + 3 + lg, hy - 12, "#101018")
		"pipe":
			b.line(hx, hy, hx + 3 + lg, hy - 10, "#7a6a5a", 2)
			b.line(hx, hy, hx + 3 + lg, hy - 10, "#a09080", 1)
		"mug":
			b.shade_rect(hx - 1, hy - 4, 4, 4, _rp("#d0d0d8"), 1)
			b.plot(hx + 3, hy - 2, "#d0d0d8")
			b.hline(hx - 1, hy - 4, 4, "#c88a3a")
		"tape":
			b.disc(hx, hy - 2, 2.2, "#c8c8d0")
			b.plot(hx, hy - 2, "#2a2a30")
		"clipboard":
			b.shade_rect(hx - 2, hy - 6, 5, 7, _rp("#8a6a3a"), 1)
			b.rect(hx - 1, hy - 5, 3, 5, "#e8e4d8")


static func _draw_offhand(sp: ActorSprite, oh: Variant, x: int, y: int) -> void:
	if oh == null:
		return
	var b := sp.color
	match String(oh["type"]):
		"shield":
			b.shade_mask(PixelMask.ellipse(SIZE, SIZE, x - 1, y, 4.5, 6), _rp(oh.get("color", "#7a8494")), 3)
			b.vline(x - 1, y - 5, 10, "#2a2e3a")
			b.hline(x - 5, y, 9, "#2a2e3a")
			b.plot(x - 2, y - 2, "#e8e8f0")
		"sign":
			b.shade_mask(PixelMask.poly(SIZE, SIZE, [[x - 5, y - 4], [x, y - 6], [x + 1, y + 1], [x - 1, y + 6], [x - 6, y + 4]]), _rp("#b02a2a"), 2)
			b.rect(x - 4, y - 1, 4, 2, "#f0f0f0")
		"riot":
			b.shade_rect(x - 5, y - 6, 6, 13, _rp("#3a4a6a"), 2)
			b.rect(x - 4, y - 3, 4, 2, "#8ab0e0")
		"cap":
			b.shade_rect(x - 1, y + 1, 3, 3, _rp("#2a3040"), 1)
			sp.glow(x, y + 2, "#3fe0ff")
