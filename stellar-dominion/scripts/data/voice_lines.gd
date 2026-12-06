class_name VoiceLines
extends RefCounted
## Schlüssel der Ansagen des „EVA“-Sprechers (Schlüssel von `assets/audio/manifest.json`, `voice`, und von `VoiceAnnouncer.LINES`),
## eine Konstante je Ansage. Von Hand gepflegt, aber gegen Manifest und Ansagertabelle geprüft (`tests/test_audio.gd`).
## Liegt in `data`, damit auch ui/app Schlüssel statt Literalen benutzen können (die Schichten audio/ui kennen einander nicht).

const CONSTRUCTION_COMPLETE := "construction_complete"
const UNIT_READY := "unit_ready"
const UNIT_LOST := "unit_lost"
const BUILDING_LOST := "building_lost"
const BASE_UNDER_ATTACK := "base_under_attack"
const HARVESTER_UNDER_ATTACK := "harvester_under_attack"
const LOW_POWER := "low_power"
const SILOS_NEEDED := "silos_needed"
const INSUFFICIENT_FUNDS := "insufficient_funds"
const CANNOT_PLACE := "cannot_place"
const BUILDING := "building"
const TRAINING := "training"
const ON_HOLD := "on_hold"
const CANCELLED := "cancelled"
const MISSION_ACCOMPLISHED := "mission_accomplished"
const MISSION_FAILED := "mission_failed"
const REINFORCEMENTS := "reinforcements"
const LANDING := "landing"
const ENEMY_STRUCTURE_DESTROYED := "enemy_structure_destroyed"
const BUILDING_CAPTURED := "building_captured"
const BEAST_SIGHTED := "beast_sighted"
const SELECT := "select"
const ACK := "ack"
