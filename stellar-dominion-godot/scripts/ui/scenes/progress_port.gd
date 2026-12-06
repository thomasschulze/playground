class_name ProgressPort
extends RefCounted
## Was die Szenen vom Kampagnenfortschritt brauchen (JS: `ProgressPort`). Die Basisklasse ist ein frischer Spielstand ohne
## Speicher; `CampaignProgress` (app) überschreibt alles mit echtem, gespeichertem Zustand.


## Hat der Spieler bereits Fortschritt (mehr als die erste Mission freigeschaltet oder erobert)?
func started() -> bool:
	return false


func is_unlocked(_id: int) -> bool:
	return true


func is_conquered(_id: int) -> bool:
	return false


## Beste Bewertung der Mission: 0 = nie gewonnen, 1..3 Sterne.
func best_rating(_id: int) -> int:
	return 0


## Erste freigeschaltete, noch nicht eroberte Mission.
func next_target() -> int:
	return 1


func conquer(_id: int, _rating: int = 1) -> void:
	pass


## 6-stelliger Missionscode, der im Briefing steht.
func code_for(_id: int) -> String:
	return ""


## Löst einen Code ein: freigeschaltete Mission oder -1.
func redeem_code(_code: String) -> int:
	return -1


func reset() -> void:
	pass
