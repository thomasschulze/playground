class_name SfxNames
extends RefCounted
## Namen aller Soundeffekte (Schlüssel von `assets/audio/manifest.json`, `sfx`), eine Konstante je Effekt.
## Von Hand gepflegt, aber gegen das Manifest geprüft (`tests/test_audio.gd`: jede Konstante gibt es im Manifest und umgekehrt).
## Liegt in `data`, damit auch ui/app Namen statt Literalen benutzen können (die Schichten audio/ui kennen einander nicht).

# Oberfläche
const CLICK := "click"
const MENU_HOVER := "menu_hover"
const MENU_CONFIRM := "menu_confirm"
const SELECT := "select"
const ACK_MOVE := "ack_move"
const ACK_ATTACK := "ack_attack"
const ERROR := "error"
const TYPING := "typing"
# Spielereignisse
const BUILD_PLACE := "build_place"
const CONSTRUCT_TICK := "construct_tick"
const READY := "ready"
const DEPLOY := "deploy"
const SELL := "sell"
const REPAIR := "repair"
const CAPTURE := "capture"
const CREDITS := "credits"
const POWER_DOWN := "power_down"
const ALARM := "alarm"
const HARVEST := "harvest"
# Waffen (Namen stehen in `WeaponDefs.WEAPONS[...]["sound"]`)
const RIFLE := "rifle"
const MG := "mg"
const CANNON := "cannon"
const HEAVY_CANNON := "heavyCannon"
const ROCKET := "rocket"
const MISSILE := "missile"
const PLASMA := "plasma"
# Einschläge, Zerstörung, Tod
const IMPACT_SMALL := "impact_small"
const EXPLOSION_SMALL := "explosion_small"
const EXPLOSION_MEDIUM := "explosion_medium"
const EXPLOSION_LARGE := "explosion_large"
const BUILDING_COLLAPSE := "building_collapse"
const UNIT_DEATH_INFANTRY := "unit_death_infantry"
# Bestie und Landungsschiff
const BEAST_ROAR := "beast_roar"
const BEAST_RUMBLE := "beast_rumble"
const DROPSHIP_ENGINE := "dropship_engine"
const DROPSHIP_LAND := "dropship_land"
