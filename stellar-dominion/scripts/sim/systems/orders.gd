class_name Orders
extends RefCounted
## Sim-interne Auftragstypen (`unit.order.type`). Aufträge sind, was eine Einheit gerade tut;
## Befehle (Protocol.Command) sind, was ein Spieler verlangt hat.

const MOVE := &"move"
const ATTACK := &"attack"
const ATTACK_MOVE := &"attackMove"
const ENTER := &"enter"
const DEPLOY := &"deploy"
const HARVEST := &"harvest"
