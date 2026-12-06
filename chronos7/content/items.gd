class_name ChronosItems
extends RefCounted
## Item catalogue and combinations. Icons live in res://assets/items/<id>.png (built by tools/art).


static func all() -> Array[ItemDef]:
	return [
		ItemDef.new("sicherung", "Ersatzsicherung", "Eine Schmelzsicherung, 63 Ampere. Für Zeitmaschinen eher knapp bemessen."),
		ItemDef.new("feuerstein", "Feuerstein", "Schwarz, glänzend und scharf wie ein Skalpell. Werkzeug der Wahl seit Anbeginn der Zeit."),
		ItemDef.new("farnwedel", "Farnwedel", "Ein Farnwedel, groß wie ein Regenschirm. Biegsam, aber allein ziemlich schlaff."),
		ItemDef.new("ast", "Trockener Ast", "Knochentrocken. Der brennt bestimmt wie Zunder."),
		ItemDef.new("fackel", "Fackel", "Ein brennender Ast. Licht, Wärme und ein Hauch von Steinzeit-Romantik – nur 150 Millionen Jahre zu früh."),
		ItemDef.new("liane", "Liane", "Zäh wie ein Schiffstau. Man könnte damit etwas zusammenbinden."),
		ItemDef.new("farnkescher", "Urzeit-Kescher", "Farnwedel, mit Liane zur Schlinge gebunden. Patent angemeldet: 150 Mio. v. Chr."),
		ItemDef.new("urfisch", "Urfisch", "Ein gepanzerter Urfisch. Er sieht dich an, als wüsste er, was du vorhast."),
		ItemDef.new("bernstein", "Bernstein-Resonator", "Ein Bernstein mit einem eingeschlossenen Insekt. Er vibriert leise – die Zeit selbst schwingt darin.").as_resonator(Color("f0a830")),
		ItemDef.new("zange", "Schmiedezange", "Eine lange Zange. Damit fasst der Schmied an, was er nicht anfassen will."),
		ItemDef.new("kupferdraht", "Kupferdraht", "Eine Rolle Kupferdraht, noch warm. Kupfer leitet – Strom, Wärme und vielleicht noch mehr."),
		ItemDef.new("wachplan", "Wachplan", "Dienstplan der Burgwache. Ganz unten, unterstrichen: „Losung der Nacht: Donnerwetter.“"),
		ItemDef.new("glaskolben", "Glaskolben", "Ein bauchiger, leerer Glaskolben mit Korken."),
		ItemDef.new("wasserkolben", "Kolben mit Wasser", "Der Glaskolben, randvoll mit Brunnenwasser. „Wasser im Bauch“ – das wäre geschafft."),
		ItemDef.new("leidener", "Leidener Flasche", "Wasser im Bauch, Kupfer im Hals. Ein Kondensator – rund 400 Jahre vor seiner Erfindung."),
		ItemDef.new("blitzflasche", "Blitz-Resonator", "Ein eingefangener Blitz knistert in der Flasche. Sie summt im selben Ton wie der Kern der Zeitmaschine.").as_resonator(Color("58e0f0")),
		ItemDef.new("multitool", "Multitool", "37 Funktionen, darunter Schraubendreher, Laserschneider und Dosenöffner."),
		ItemDef.new("drohne", "Wartungsdrohne", "Eine faustgroße Wartungsdrohne. Das Energiefach ist leer."),
		ItemDef.new("drohne_aktiv", "Drohne (aktiv)", "Die Drohne summt bereitwillig. „Wartungseinheit K-7. Wo darf ich hin, was darf ich holen?“"),
		ItemDef.new("mikrozelle", "Mikrozelle", "Eine Energiezelle, so groß wie ein Daumen. Reicht für 10.000 Tassen Kaffee – oder eine kleine Drohne."),
		ItemDef.new("plasmazelle", "Plasma-Resonator", "Eine Zelle voller gebändigtem Sternenfeuer. Sie pulsiert im Rhythmus der Zeit.").as_resonator(Color("e050d0")),
	]


static func combinations() -> Array[Combination]:
	return [
		Combination.new("liane", "farnwedel", "farnkescher", "Du spannst den Farnwedel in eine Schlinge aus Liane. Fertig ist der Urzeit-Kescher!"),
		Combination.new("wasserkolben", "kupferdraht", "leidener", "Du steckst den Kupferdraht durch den Korken bis ins Wasser. Wasser im Bauch, Kupfer im Hals – eine Leidener Flasche!"),
		Combination.new("glaskolben", "kupferdraht", "", "Draht in einen leeren Kolben? Laut dem Buch des Alchemisten fehlt da noch etwas im Bauch."),
		Combination.new("drohne", "mikrozelle", "drohne_aktiv", "Klick – die Mikrozelle passt. Die Drohne piepst, ihr Auge leuchtet türkis."),
		Combination.new("ast", "liane", "", "Ein Ast mit Liane dran. Sieht aus wie eine Angel ohne Haken – und ohne Sinn."),
		Combination.new("feuerstein", "ast", "", "Du schlägst den Feuerstein gegen den Ast. Ein paar Späne fliegen, aber kein Funke. Du brauchst eine richtige Hitzequelle."),
	]
