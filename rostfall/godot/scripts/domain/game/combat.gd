class_name Combat
extends RefCounted
## Trefferchance und Schadenswurf (src/game/combat.js). Wendet nichts an – das macht `Game.damage`.


static func hit_chance(att: Actor, def: Actor, bonus: float = 0.0) -> int:
	return clampi(JsMath.round(att.acc + bonus - float(def.dodge)), 25, 95)


## Berechnet Schaden (ohne Anwendung). Optionen: mult, flat, element, canCrit, forceCrit, dmg ([lo, hi]).
## Rückgabe {dmg: int, crit: bool}. RNG-Reihenfolge: Schaden, dann (falls erlaubt und nicht erzwungen) der Krit-Wurf.
static func roll_damage(rng: Rng, att: Actor, def: Actor, o: Dictionary = {}) -> Dictionary:
	var mult := float(o.get("mult", 1.0))
	var flat := float(o.get("flat", 0.0))
	var element: String = o.get("element", "physisch")
	var can_crit: bool = o.get("canCrit", true)
	var force_crit: bool = o.get("forceCrit", false)
	var range_dmg: Array = o["dmg"] if o.get("dmg") != null else att.dmg
	var lo := float(range_dmg[0])
	var hi := float(range_dmg[1])
	var d := (float(rng.int_in(JsMath.round(lo * 10.0), JsMath.round(hi * 10.0))) / 10.0 + flat) * mult
	var crit := false
	if can_crit and (force_crit or rng.chance(att.crit / 100.0)):
		crit = true
		d *= 1.6
	if element == "elektro" and def.robot:
		d *= 1.3
	if def.has_status("aufmerksam"):
		d *= 1.25
	var armor := StatusEffects.eff_armor(def)
	var red: float
	if element == "physisch":
		red = armor / (armor + 50.0)
	elif element == "gift":
		red = 0.0
	else:
		red = armor / (armor + 120.0)
	d *= 1.0 - red
	return {"dmg": maxi(1, JsMath.round(d)), "crit": crit}
