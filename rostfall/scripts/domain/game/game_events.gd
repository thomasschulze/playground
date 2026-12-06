class_name GameEvents
extends RefCounted
## Ereignisbus des Spielkerns (src/core/events.js): ein Signal je Katalog-Event. Die Darstellung, UI und Audio hängen sich
## hier ein, die Logik kennt sie nicht. Payloads sind Dictionaries mit denselben Schlüsseln wie in JS (Katalog siehe unten).
##
## Umbenannt wegen GDScript-Schlüsselwörtern: `float` → `float_text`, `ui:update` → `ui_update`.
##
##  log {text, cls, turn} · mode {from, to} · newgame {} · levelchanged {level: Level} · levelup {newLevel}
##  move {actor, from: Vector2i, to: Vector2i, fast} · attack {attacker, target, kind, projectile, element}
##  hit {source, target, dmg, absorbed, crit, element, dot, delay} · miss {attacker, target} · death {actor, killer}
##  heal {target, amount} · float_text {x, y, text, color} · bark {actor, text} · alert {actor} · spotted {} · fov {}
##  fx {name: heal|blast|shot|emp|buff|whirl|spawn|roar|dust|blink, …} · projectile {from, to, kind, element}
##  telegraph {actor, kind, tiles} · status {actor, id} · skillused {id, target} · skipturn {actor} · smash {prop}
##  itemspawn {x, y, item} · itemtaken {x, y} · chestopen {prop} · dialog {npc, actor} · bossdown {actor}
##  sfx(name: String) · save {} · autosave {} · victory {} · gameover {} · respawn {} · turn {turn} · ui_update {}

@warning_ignore_start("unused_signal")
signal alert(payload: Dictionary)
signal attack(payload: Dictionary)
signal autosave(payload: Dictionary)
signal bark(payload: Dictionary)
signal bossdown(payload: Dictionary)
signal chestopen(payload: Dictionary)
signal death(payload: Dictionary)
signal dialog(payload: Dictionary)
signal float_text(payload: Dictionary)
signal fov(payload: Dictionary)
signal fx(payload: Dictionary)
signal gameover(payload: Dictionary)
signal heal(payload: Dictionary)
signal hit(payload: Dictionary)
signal itemspawn(payload: Dictionary)
signal itemtaken(payload: Dictionary)
signal levelchanged(payload: Dictionary)
signal levelup(payload: Dictionary)
signal log(payload: Dictionary)
signal miss(payload: Dictionary)
signal mode(payload: Dictionary)
signal move(payload: Dictionary)
signal newgame(payload: Dictionary)
signal projectile(payload: Dictionary)
signal respawn(payload: Dictionary)
signal save(payload: Dictionary)
signal sfx(sfx_name: String)
signal skillused(payload: Dictionary)
signal skipturn(payload: Dictionary)
signal smash(payload: Dictionary)
signal spotted(payload: Dictionary)
signal status(payload: Dictionary)
signal telegraph(payload: Dictionary)
signal turn(payload: Dictionary)
signal ui_update(payload: Dictionary)
signal victory(payload: Dictionary)
@warning_ignore_restore("unused_signal")
