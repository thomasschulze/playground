class_name MissionRating
extends RefCounted
## Bewertung (1–3 Sterne) und Kennzahlen aus den Sim-Statistiken (Port von ui/game/missionRating.js).

const RANK_TITLES: Array[String] = ["Gescheitert", "Bestanden", "Ausgezeichnet", "Legendär"]


## `stats`: `sim.stats[player]` (Schlüssel unitsBuilt, unitsLost, unitsKilled, buildingsLost, buildingsKilled …).
## Liefert 0 (Niederlage) … 3.
static func rate_mission(stats: Dictionary, won: bool) -> int:
	if not won:
		return 0
	var stars := 1
	var kills := float(stats.get("unitsKilled", 0)) + float(stats.get("buildingsKilled", 0))
	var losses := float(stats.get("unitsLost", 0)) + float(stats.get("buildingsLost", 0))
	if losses <= maxf(3.0, float(stats.get("unitsBuilt", 0)) * 0.5):
		stars += 1
	if kills >= maxf(4.0, losses * 2.0):
		stars += 1
	return stars


## Rangbezeichnung zu einer Bewertung.
static func rank_title(stars: int) -> String:
	if stars < 0 or stars >= RANK_TITLES.size():
		return ""
	return RANK_TITLES[stars]
