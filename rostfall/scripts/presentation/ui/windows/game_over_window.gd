class_name GameOverWindow
extends GameWindow
## Game-Over-Bildschirm (Screens.gameOver in JS). Nicht per Esc schließbar; die Entscheidung geht als Signal an den UiDirector.

const DEATH: Array[String] = [
	"Du bist tot. Die Maschinen schreiben dir eine automatisierte Beileidskarte. Mit Rechtschreibfehlern.",
	"Das war kein Kampf, das war ein Lehrfilm: „Wie man es nicht macht“.",
	"Dein Schutzengel hat gekündigt. Grund: „Unzumutbare Arbeitsbedingungen“.",
	"Game Over. Aber keine Sorge – die Roboter haben dein Ableben mit 5 Sternen bewertet.",
	"Du liegst am Boden. Eine Schrottratte prüft vorsichtig, ob du noch Reste hast.",
	"Dein Gegner schreibt in sein Logbuch: „Tag 4012: Wieder ein Mensch überschätzt.“",
	"Letzte Worte: „Das kriege ich schon …“ Das war leider eine Lüge.",
	"Doc Kleber seufzt am Funk: „Ich hole die Pflaster. Die großen.“",
]

signal wake_requested



func _init(game: Game, rng: RandomNumberGenerator) -> void:
	super("gameover", "", false)
	dismissable = false
	min_width = 560.0
	var loss := floori(float(game.player.gold) * float(game.diff["goldLoss"]))
	var head := UiStyle.label("Zerlegt", Color(UiStyle.BAD), 40)
	head.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	body.add_child(head)
	body.add_child(UiStyle.rich(UiStyle.escape_bbcode(DEATH[rng.randi() % DEATH.size()]), 17, 520.0))
	var fee := " Bearbeitungsgebühr: %d Schrauben." % loss if loss > 0 else " Diesmal ohne Gebühr."
	body.add_child(UiStyle.rich("[color=#8b93a4]Du wachst im Lager auf.%s[/color]" % fee, 15, 520.0))
	var b := UiStyle.button("Im Lager aufwachen", true, true)
	b.pressed.connect(func() -> void: wake_requested.emit())
	body.add_child(b)
