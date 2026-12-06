class_name UrwaldLogic
extends RefCounted
## Urwald, 150 Mio. v. Chr.: torch from lava, net from fern + vine, fish for the lizard, amber from the cave.

const FERN_TAKEN := "urwald.farn"
const FISH_CAUGHT := "urwald.fisch"
const LIZARD_FED := "urwald.echse"
const AMBER_TAKEN := "urwald.bernstein"



static func scenes() -> Array[SceneDef]:
	return [
		SceneDef.new("urwald.lichtung", "Lichtung", [
			{"id": "himmel", "name": "Abendhimmel", "look": "Flugsaurier kreisen im Abendrot über der Lichtung. Hoffentlich haben sie schon gefrühstückt."},
			{"id": "vulkan", "name": "Vulkan", "look": "Hinter den Palmen raucht ein Vulkan, Lava glüht an seiner Flanke. Links von hier muss sein Hang beginnen."},
			{"id": "bach", "name": "Fluss",
				"look": HotspotKit.by_flag(FISH_CAUGHT,
					"Der Fluss gluckert träge vor sich hin. Ohne Fisch wirkt er ein bisschen einsam.",
					"Ein träger Urwaldfluss. Dicht unter der Oberfläche zieht ein dicker Urfisch gemächlich seine Bahnen."),
				"use": "Du greifst ins Wasser. Der Fisch ist schneller. Viel schneller.",
				"use_with": {
					"farnkescher": HotspotKit.one_shot("urfisch", FISH_CAUGHT,
						"Ein eleganter Schwung – und der Urfisch zappelt im Kescher. Er guckt vorwurfsvoll.",
						"Ein Fisch genügt. Der Rest der Urzeit-Fauna soll auch noch was haben."),
					"farnwedel": "Du fuchtelst mit dem Wedel im Wasser herum. Er ist zu schlaff – man müsste ihn irgendwie aufspannen.",
					"liane": "Angeln ohne Haken? Der Fisch lacht dich aus. Lautlos, aber deutlich.",
				}},
			HotspotKit.machine_entrance("Zwischen den Farnen am Ufer flimmert das Zeitportal von CHRONOS-7. Ein neugieriger Mini-Saurier beschnuppert den leuchtenden Rand.", "Zeitportal zwischen den Farnen"),
			{"id": "saurier", "name": "Mini-Saurier",
				"look": "Ein hühnergroßer Saurier. Er hält das Portal offenbar für ein sehr großes, sehr helles Ei.",
				"use": "Er quiekt empört und hüpft einen Meter zur Seite."},
			{"id": "feuerstein", "name": "Feuerstein", "look": "Zwischen den Kieseln am Ufer liegt ein dunkler Stein mit messerscharfer, heller Kante.",
				"pick_up": {"item": "feuerstein", "text": "Du steckst den scharfkantigen Feuerstein ein."}},
			{"id": "farn", "name": "Riesenfarn",
				"look": "Riesige Farne. Blumen gibt es im Jura noch nicht – nur Grün in allen Tönen.",
				"use": HotspotKit.one_shot("farnwedel", FERN_TAKEN,
					"Du reißt einen Farnwedel ab. Er ist fast so groß wie du.",
					"Ein Wedel reicht. Der Farn sieht schon beleidigt aus.")},
			HotspotKit.left_exit("urwald.vulkan", "Zum Vulkanhang"),
			HotspotKit.right_exit("urwald.felsen", "Zur Felswand"),
		]),
		SceneDef.new("urwald.vulkan", "Vulkanhang", [
			{"id": "vulkan", "name": "Vulkan", "look": "Der Vulkan grollt wie ein Magen nach drei Tagen Fasten. Die Luft schmeckt nach Schwefel."},
			{"id": "baum", "name": "Toter Baum", "look": "Ein abgestorbener Baum auf dem Felsvorsprung, von der Hitze schwarz gedörrt.",
				"use": "Rütteln bringt nichts. Der steht schon seit hunderttausend Jahren hier."},
			{"id": "lava", "name": "Lavasee",
				"look": "Glühende Lava, von einem Lavafall gespeist. Näher als zwei Meter möchte ich da nicht ran.",
				"use": "Mit bloßen Händen? Ich hänge an meinen Fingern.",
				"use_with": {
					"ast": HotspotKit.replace_item("ast", "fackel", "Du hältst den Ast in die Lava. Fauchend fängt er Feuer – eine prächtige Fackel!"),
					"farnwedel": "Der Farn kräuselt sich zischend. Ich ziehe ihn lieber schnell zurück.",
					"urfisch": "Gegrillter Urfisch? Klingt lecker, aber jemand anderes hat vielleicht noch Verwendung für ihn.",
				}},
			{"id": "ast", "name": "Trockener Ast", "look": "Unter dem toten Baum liegt ein trockener Ast, fast einen Meter lang.",
				"pick_up": {"item": "ast", "text": "Du hebst den trockenen Ast auf."}},
			{"id": "liane", "name": "Liane", "look": "Eine zähe Liane hängt vom toten Baum herab.",
				"pick_up": {"item": "liane", "text": "Mit einem kräftigen Ruck ziehst du die Liane vom Ast."}},
			HotspotKit.right_exit("urwald.lichtung", "Zur Lichtung"),
		]),
		SceneDef.new("urwald.felsen", "Felswand", [
			{"id": "spuren", "name": "Fußspuren", "look": "Fußspuren im Schlamm. Drei Zehen. Sehr große Zehen. Sie führen in die Höhle."},
			{"id": "hoehle", "name": "Höhleneingang",
				"look": "Ein dunkler Höhleneingang im roten Fels. Tief drinnen glimmt etwas bernsteinfarben, und ein seltsames Summen weht heraus.",
				"use": _enter_cave,
				"use_with": {"fackel": _enter_cave}},
			{"id": "echse", "name": "Schnappechse",
				"visible_when": HotspotKit.visible_until(LIZARD_FED),
				"look": "Eine kniehohe Schnappechse mit sehr vielen, sehr spitzen Zähnen. Sie bewacht den Eingang und sieht hungrig aus.",
				"use": "Du machst einen Schritt auf sie zu. Sie zeigt dir zwei Reihen Zähne mehr. Du machst zwei Schritte zurück.",
				"use_with": {
					"urfisch": HotspotKit.consume("urfisch", LIZARD_FED,
						"Du wirfst den Urfisch. Die Schnappechse fängt ihn aus der Luft und trollt sich schmatzend ins Gebüsch."),
					"feuerstein": "Steine werfen? Das macht sie nur wütend. Und mich zum Abendessen.",
					"fackel": "Sie weicht vor dem Feuer zurück – und kommt sofort wieder. Sie ist eher hungrig als ängstlich.",
					"farnwedel": "Sie beschnuppert den Farn und rümpft die Schnauze. Fleischfresser.",
				}},
			HotspotKit.left_exit("urwald.lichtung", "Zur Lichtung"),
		]),
		SceneDef.new("urwald.hoehle", "Höhle", [
			{"id": "tropfsteine", "name": "Tropfsteine", "look": "Tropfsteine, gespickt mit Bernsteinkristallen. Sie wachsen einen Zentimeter in hundert Jahren. Du hast Zeit – sie hatten mehr."},
			{"id": "knochen", "name": "Knochenhaufen", "look": "Ein Haufen abgenagter Knochen. Das Esszimmer der Schnappechse.",
				"use": "Ich fasse da nichts an. Nein."},
			{"id": "ader", "name": "Bernsteinader",
				"look": HotspotKit.by_flag(AMBER_TAKEN,
					"Ein leeres Loch in der Wand. Den Bernstein hast du ja jetzt.",
					"In der Wand glimmt Bernstein. Darin ein Insekt, älter als jede Geschichte – und eine Resonanz, die deine Zähne kribbeln lässt."),
				"use": HotspotKit.by_flag(AMBER_TAKEN, "Da ist nichts mehr.", "Der Bernstein sitzt fest im Gestein. Mit den Fingernägeln komme ich nicht weit."),
				"use_with": {
					"feuerstein": HotspotKit.one_shot("bernstein", AMBER_TAKEN,
						"Mit dem Feuerstein klopfst du den Bernstein vorsichtig heraus. Er summt in deiner Hand – ein Resonator!",
						"Da ist nichts mehr zu holen."),
					"fackel": "Im Fackelschein schimmert der Bernstein noch schöner. Aber er bleibt in der Wand.",
				}},
			HotspotKit.down_exit("urwald.felsen", "Hinaus"),
		]),
	]


static func _enter_cave(ctx: ActionContext) -> void:
	if not ctx.flag(LIZARD_FED):
		ctx.say("Die Schnappechse lässt dich nicht vorbei. Sie knurrt wie ein Rasenmäher.")
	elif not ctx.has_item("fackel"):
		ctx.say("Da drin ist es stockfinster. Ohne Licht stolpere ich in den nächsten Abgrund.")
	else:
		ctx.go_to("urwald.hoehle")
		ctx.say("Mit der Fackel voran betrittst du die Höhle.")
