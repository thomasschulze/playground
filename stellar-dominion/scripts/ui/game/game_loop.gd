class_name GameLoop
extends RefCounted
## Fester 60-Hz-Akkumulator (Port von GameLoop.js + dem Taktteil von GameSession.js): wandelt Frame-Zeit und Spieltempo
## in die Anzahl auszuführender Sim-Ticks um. Die Frame-Zeit wird auf 0,1 s begrenzt (großer Aussetzer nach Tab-Wechsel),
## pro Frame laufen höchstens 10 Ticks (Schutz vor der „Spirale des Todes“); der Rest über einem Tick verfällt dann.

## Größte berücksichtigte Frame-Zeit in Sekunden
const MAX_FRAME_DT := 0.1
const MAX_STEPS_PER_FRAME := 10

var _acc: float = 0.0


## Anzahl der jetzt auszuführenden Ticks bei Frame-Zeit `delta` (Sekunden) und Tempo `speed` (1 = Echtzeit).
func advance(delta: float, speed: float) -> int:
	_acc += minf(maxf(delta, 0.0), MAX_FRAME_DT) * maxf(speed, 0.0)
	var steps := 0
	while _acc >= Const.TICK_DT and steps < MAX_STEPS_PER_FRAME:
		_acc -= Const.TICK_DT
		steps += 1
	if steps == MAX_STEPS_PER_FRAME:
		_acc = minf(_acc, Const.TICK_DT)
	return steps


## Noch nicht verbrauchte Zeit in Sekunden (< 1 Tick, außer unmittelbar nach der Obergrenze).
func remainder() -> float:
	return _acc


## Verwirft den Rest (Szenenwechsel, Pause-Ende).
func reset() -> void:
	_acc = 0.0
