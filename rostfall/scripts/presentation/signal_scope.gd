class_name SignalScope
extends RefCounted
## Merkt sich eigene Signalverbindungen und löst beim Abbau genau diese wieder – fremde Abonnenten desselben Signals bleiben
## unberührt (Phase 6/7: HUD, Audio und Weltansicht hören dieselben GameEvents und haben verschiedene Lebensdauern).

var _bound: Array = []  # [Signal, Callable]


func bind(sig: Signal, handler: Callable) -> void:
	sig.connect(handler)
	_bound.append([sig, handler])


func release() -> void:
	for pair: Array in _bound:
		var sig: Signal = pair[0]
		if sig.is_connected(pair[1]):
			sig.disconnect(pair[1])
	_bound.clear()
