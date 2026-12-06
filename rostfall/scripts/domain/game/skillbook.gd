class_name Skillbook
extends RefCounted
## Fertigkeiten des Spielers: Voraussetzungen, gültige Ziele, Ausführung (src/game/skillbook.js).
## Die Fallunterscheidung je Fertigkeit ist 1:1 übertragen (Handler-Registry folgt erst nach der Parität, Arch-Schuld 5).

const SkillTable = preload("res://scripts/data/skills.gd")

const NEEDS_NAMES := {"melee": "Nahkampfwaffe", "ranged": "Schusswaffe", "focus": "Hack-Gerät"}


## Alle Gegner, die der Spieler gerade ohne Bewegung im Nahkampf treffen kann.
static func adjacent_targets(game: Game) -> Array[Actor]:
	var p := game.player
	var L := game.level
	var out: Array[Actor] = []
	for a in L.actors:
		if a.kind == "enemy" and a.alive and GridOps.adjacent_ok(L, p.x, p.y, a.x, a.y):
			out.append(a)
	return out


static func skill_range(game: Game, def: Dictionary) -> int:
	var r: Variant = def.get("range")
	if r is String and r == "weapon":
		return game.player.range
	return int(r) if r != null and r != 0 else 1


## {ok: bool, reason: String}
static func can_use_skill(game: Game, id: String) -> Dictionary:
	var p := game.player
	if not SkillTable.SKILLS.has(id):
		return {"ok": false, "reason": "Unbekannt."}
	var def: Dictionary = SkillTable.SKILLS[id]
	if p.level < int(def["level"]):
		return {"ok": false, "reason": "Erst ab Stufe %d." % int(def["level"])}
	if int(p.cooldowns.get(id, 0)) > 0:
		return {"ok": false, "reason": "%s lädt noch %d Züge." % [def["name"], int(p.cooldowns[id])]}
	if def.get("needs") != null and p.weapon_cat != def["needs"]:
		return {"ok": false, "reason": "Benötigt eine %s." % NEEDS_NAMES[def["needs"]]}
	return {"ok": true, "reason": ""}


## Gültige Zielfelder (für Anzeige und Prüfung). Liefert Array[Vector2i].
static func valid_targets(game: Game, id: String) -> Array[Vector2i]:
	var p := game.player
	var L := game.level
	var def: Dictionary = SkillTable.SKILLS[id]
	var rng_ := skill_range(game, def)
	var out: Array[Vector2i] = []
	if def["target"] == "self":
		out.append(Vector2i(p.x, p.y))
		return out
	if def["target"] == "enemy":
		for a in L.actors:
			if a.kind == "enemy" and a.alive and game.visible_to_player(a):
				var ok: bool
				if rng_ <= 1:
					ok = GridOps.adjacent_ok(L, p.x, p.y, a.x, a.y)
				else:
					ok = Const.dist(a, p) <= rng_ and GridOps.has_los(L, p.x, p.y, a.x, a.y)
				if ok:
					out.append(Vector2i(a.x, a.y))
		return out
	for dy in range(-rng_, rng_ + 1):
		for dx in range(-rng_, rng_ + 1):
			var x := p.x + dx
			var y := p.y + dy
			if not L.in_bounds(x, y) or (dx == 0 and dy == 0) or L.visible[y * L.w + x] == 0:
				continue
			if id == "ansturm":
				if not (dx == 0 or dy == 0 or absi(dx) == absi(dy)):
					continue
				if not L.is_walkable(x, y) and L.actor_at(x, y) == null:
					continue
				var ray := GridOps.line(p.x, p.y, x, y).slice(1)
				var blocked := false
				for i in ray.size():
					if i < ray.size() - 1 and not L.is_free(ray[i].x, ray[i].y):
						blocked = true
						break
				if blocked:
					continue
				out.append(Vector2i(x, y))
			elif id == "rueckzug" or id == "phasensprung":
				if not L.is_free(x, y) or not GridOps.has_los(L, p.x, p.y, x, y):
					continue
				out.append(Vector2i(x, y))
			else:
				if L.is_opaque(x, y) and not L.is_walkable(x, y):
					continue
				if not GridOps.has_los(L, p.x, p.y, x, y):
					continue
				out.append(Vector2i(x, y))
	return out


static func _spell(game: Game, target: Actor, mult: float, extra: Dictionary = {}) -> Dictionary:
	var o := {"auto": true, "element": "elektro", "mult": mult, "dmg": game.player.spell, "kind": "ranged", "projectile": "zap"}
	o.merge(extra, true)
	return game.strike(game.player, target, o)


static func _enemies_in(game: Game, cx: int, cy: int, r: int, need_los: bool = true) -> Array[Actor]:
	var out: Array[Actor] = []
	for a in game.level.actors:
		if a.kind == "enemy" and a.alive and maxi(absi(a.x - cx), absi(a.y - cy)) <= r and (not need_los or GridOps.has_los(game.level, cx, cy, a.x, a.y)):
			out.append(a)
	return out


## Führt eine Fertigkeit aus; liefert false, wenn nichts passiert ist (ungültiges Ziel, keine Gegner). Kosten: immer ein Standardzug.
## `target`: Vector2i oder null (bei Fertigkeiten ohne Ziel).
static func execute_skill(game: Game, id: String, target: Variant) -> bool:
	var p := game.player
	var L := game.level
	var def: Dictionary = SkillTable.SKILLS[id]
	var tgt_actor: Actor = L.actor_at(target.x, target.y) if target != null else null
	var valid := valid_targets(game, id)
	if def["target"] != "self" and not (target != null and valid.has(Vector2i(target.x, target.y))):
		game.log_text("Ungültiges Ziel.", "warn")
		return false
	game.events.skillused.emit({"id": id, "target": target})
	if target != null and target.x != p.x:
		p.facing = 1 if target.x > p.x else -1
	match id:
		"wuchtschlag":
			game.strike(p, tgt_actor, {"mult": 1.6})
		"schrottlawine":
			game.strike(p, tgt_actor, {"mult": 2.6, "accBonus": 5})
		"tuerschlag":
			var r := game.strike(p, tgt_actor, {"mult": 0.8})
			if r["hit"] and tgt_actor.alive:
				StatusEffects.add_status(game, tgt_actor, "betaeubt", 2)
				var dx := JsMath.sign_i(tgt_actor.x - p.x)
				var dy := JsMath.sign_i(tgt_actor.y - p.y)
				if GridOps.adjacent_ok(L, tgt_actor.x, tgt_actor.y, tgt_actor.x + dx, tgt_actor.y + dy) and L.is_free(tgt_actor.x + dx, tgt_actor.y + dy):
					game.move_actor(tgt_actor, tgt_actor.x + dx, tgt_actor.y + dy, true)
		"adrenalinschub":
			game.heal(p, JsMath.round(float(p.max_hp) * 0.15))
			StatusEffects.add_status(game, p, "panzer", 4)
			game.events.fx.emit({"name": "buff", "x": p.x, "y": p.y, "color": "#ffd24a"})
			game.log_text("Adrenalin! Du fühlst dich unverwundbar. (Täuschung.)", "info")
		"wirbelhieb":
			game.events.fx.emit({"name": "whirl", "x": p.x, "y": p.y})
			var ts := adjacent_targets(game)
			if ts.is_empty():
				game.log_text("Keine Gegner in Reichweite.", "warn")
				return false
			for a in ts:
				game.strike(p, a, {"mult": 1.0})
		"ansturm":
			var ray := GridOps.line(p.x, p.y, target.x, target.y).slice(1)
			var hit: Actor = null
			for t in ray:
				var a := L.actor_at(t.x, t.y)
				if a != null and a.kind == "enemy":
					hit = a
					break
				if not L.is_free(t.x, t.y):
					break
				game.move_actor(p, t.x, t.y, true)
			if hit != null:
				var r := game.strike(p, hit, {"mult": 1.3, "kind": "melee"})
				if r["hit"] and hit.alive:
					StatusEffects.add_status(game, hit, "betaeubt", 1)
			game.pickup_here()
		"gezielter_schuss":
			game.strike(p, tgt_actor, {"mult": 1.5, "accBonus": 30})
		"betaeubungsmunition":
			var r := game.strike(p, tgt_actor, {"mult": 0.9})
			if r["hit"] and tgt_actor.alive:
				StatusEffects.add_status(game, tgt_actor, "verlangsamt", 3)
		"brandmunition":
			var r := game.strike(p, tgt_actor, {"mult": 1.0, "element": "feuer"})
			if r["hit"] and tgt_actor.alive:
				StatusEffects.add_status(game, tgt_actor, "brennen", 4)
		"praezisionsschuss":
			game.strike(p, tgt_actor, {"mult": 3.0, "auto": true, "forceCrit": true})
		"sperrfeuer":
			game.events.fx.emit({"name": "blast", "tiles": GridOps.area_tiles(target.x, target.y, 1), "element": "physisch", "delay": 0.1})
			for a in _enemies_in(game, target.x, target.y, 1):
				game.strike(p, a, {"mult": 0.8, "kind": "ranged"})
		"rueckzug":
			game.events.fx.emit({"name": "dust", "x": p.x, "y": p.y})
			game.move_actor(p, target.x, target.y, true)
			game.pickup_here()
		"elektroschock":
			_spell(game, tgt_actor, 1.3)
			var chain: Actor = null
			for a in L.actors:
				if a.kind == "enemy" and a.alive and a != tgt_actor and Const.dist(a, tgt_actor) <= 2 and GridOps.has_los(L, tgt_actor.x, tgt_actor.y, a.x, a.y):
					chain = a
					break
			if chain != null and game.rng.chance(0.5):
				game.events.projectile.emit({"from": Vector2i(tgt_actor.x, tgt_actor.y), "to": Vector2i(chain.x, chain.y), "kind": "zap", "element": "elektro"})
				var rr := Combat.roll_damage(game.rng, p, chain, {"dmg": p.spell, "mult": 0.6, "element": "elektro", "canCrit": false})
				game.damage(p, chain, maxi(1, rr["dmg"]), "elektro", {"delay": 0.15})
		"emp_puls":
			game.events.fx.emit({"name": "emp", "x": p.x, "y": p.y, "r": 2})
			for a in _enemies_in(game, p.x, p.y, 2):
				_spell(game, a, 0.7, {"kind": "ranged", "projectile": null})
				if a.alive and a.robot:
					StatusEffects.add_status(game, a, "betaeubt", 2)
		"virus":
			_spell(game, tgt_actor, 0.4)
			if tgt_actor.alive:
				StatusEffects.add_status(game, tgt_actor, "virus", 5, 1)
		"schutzfeld":
			var v: int = 20 + 3 * int(p.totals["int"])
			p.shield = float(v)
			StatusEffects.add_status(game, p, "schild", 6)
			game.events.fx.emit({"name": "buff", "x": p.x, "y": p.y, "color": "#4fd8ff"})
			game.log_text("Schutzfeld: absorbiert %d Schaden." % v, "info")
		"phasensprung":
			game.events.fx.emit({"name": "blink", "x": p.x, "y": p.y})
			game.move_actor(p, target.x, target.y, true)
			game.events.fx.emit({"name": "blink", "x": p.x, "y": p.y})
			game.pickup_here()
		"ueberlastung":
			game.events.fx.emit({"name": "blast", "tiles": GridOps.area_tiles(target.x, target.y, 2), "element": "elektro", "delay": 0.15})
			for a in _enemies_in(game, target.x, target.y, 2):
				_spell(game, a, 2.2, {"delay": 0.15})
				if a.alive and a.robot:
					StatusEffects.add_status(game, a, "betaeubt", 1)
		_:
			return false
	game.update_visibility()
	return true
