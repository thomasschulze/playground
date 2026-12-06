// Ereigniskatalog (Payloads). Spielkern -> Oberfläche; alle Payloads sind Objekte.
//  log {text,cls,turn} · mode {from,to} · newgame · levelchanged {level:Level} · levelup {newLevel}
//  move {actor,from,to,fast} · attack {attacker,target,kind,projectile,element} · hit {source,target,dmg,absorbed,crit,element,dot,delay}
//  miss {attacker,target} · death {actor,killer} · heal {target,amount} · float {x,y,text,color} · bark {actor,text} · alert {actor}
//  fx {name:'heal'|'blast'|'shot'|'emp'|'buff'|'whirl'|'spawn'|'roar', ...} · projectile {from,to,kind,element}
//  dialog {npc,actor} · sfx <Name> (Audiokanal) · save · autosave · bossdown {actor} · victory · gameover · respawn · ui:update · turn {turn}
// Minimaler Event-Bus: entkoppelt Spiellogik von Darstellung, UI und Audio.
export class EventBus {
  constructor() { this.h = new Map(); }
  on(name, fn) {
    if (!this.h.has(name)) this.h.set(name, []);
    this.h.get(name).push(fn);
    return () => this.off(name, fn);
  }
  off(name, fn) {
    const a = this.h.get(name);
    if (a) this.h.set(name, a.filter((f) => f !== fn));
  }
  emit(name, payload) {
    const a = this.h.get(name);
    if (a) for (const f of a) f(payload);
    const all = this.h.get('*');
    if (all) for (const f of all) f(name, payload);
  }
}
