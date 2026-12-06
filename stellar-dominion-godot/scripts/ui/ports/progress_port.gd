class_name ProgressPort
extends RefCounted
## Was die Szenen vom Kampagnenfortschritt brauchen (JS: `ProgressPort`). Die Basisklasse ist ein frischer Spielstand ohne
## Speicher; `CampaignProgress` (app) überschreibt alles mit echtem, gespeichertem Zustand.

## Ergebnis von `try_redeem_code` bei ungültigem Code.
const NO_MISSION := -1


## Hat der Spieler bereits Fortschritt (mehr als die erste Mission freigeschaltet oder erobert)?
func has_started() -> bool:
	return false


## Sind alle Missionen erobert?
func is_complete() -> bool:
	return false


func is_unlocked(_id: int) -> bool:
	return true


func is_conquered(_id: int) -> bool:
	return false


## Beste Bewertung der Mission: 0 = nie gewonnen, 1..3 Sterne.
func best_rating(_id: int) -> int:
	return 0


## Erste freigeschaltete, noch nicht eroberte Mission.
func next_mission_id() -> int:
	return 1


## Markiert eine Mission als gewonnen (`rating` 1..3 Sterne) und schaltet die nächste frei.
func conquer(_id: int, _rating: int) -> void:
	pass


## 6-stelliger Missionscode, der im Briefing steht.
func code_for(_id: int) -> String:
	return ""


## Löst einen Code ein: Id der freigeschalteten Mission oder `NO_MISSION`.
func try_redeem_code(_code: String) -> int:
	return NO_MISSION


func reset() -> void:
	pass
