class_name SimOptions
extends RefCounted
## Optionsschlüssel von `Sim.create_world` (wertgleich zum JS-Vertrag). Liegt bei `MissionSetup`, damit der Missionsaufbau
## `Sim` (die Fassade darüber) nicht kennen muss; öffentlich sind sie als `Sim.OPT_*`.

## Schwierigkeit: `"easy"` | `"normal"` | `"hard"` (Standard `"normal"`).
const DIFFICULTY := "difficulty"
## `bool`: auch Spieler 0 wird von einer KI gespielt (Soak-Tests, Demo-Modus; Standard false).
const AI_FOR_HUMAN := "aiForHuman"
const KNOWN: Array[String] = [DIFFICULTY, AI_FOR_HUMAN]
