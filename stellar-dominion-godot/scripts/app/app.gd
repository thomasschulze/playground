extends Node
## Autoload "App": Composition Root. Hält später Settings, Fortschritt, Audio und den Szenenwechsel.
## Phase 1: nur Kommandozeilen-Schalter (`--shot=…`, `--mission=…`, `--tick=…`, `--out=…`).

var cmdline: Dictionary = {}


func _ready() -> void:
	cmdline = parse_args(OS.get_cmdline_user_args())


## `--key=value` und `--flag` → Dictionary (Flags erhalten den Wert `true`).
static func parse_args(args: PackedStringArray) -> Dictionary:
	var result := {}
	for arg in args:
		if not arg.begins_with("--"):
			continue
		var body := arg.substr(2)
		var eq := body.find("=")
		if eq < 0:
			result[body] = true
		else:
			result[body.substr(0, eq)] = body.substr(eq + 1)
	return result
