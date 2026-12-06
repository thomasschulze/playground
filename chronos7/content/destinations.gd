class_name ChronosDestinations
extends RefCounted
## Places and times CHRONOS-7 can reach. Dial rows appear in this order.


static func all() -> Array[Destination]:
	var lab := Destination.new("lab", "Labor", "2026", 2026)
	lab.arrival_scene_id = "lab"
	lab.window_text = "Der Außenmonitor zeigt das Labor. Von hier drinnen wirkt es seltsam klein."

	var urwald := Destination.new("urwald", "Urwald", "150 Mio. v. Chr.", -150_000_000).on_dial("URWALD", "-150 MIO")
	urwald.arrival_scene_id = "urwald.lichtung"
	urwald.arrival_text = "Ein Ruck, ein Blitz – dann Dampf und Gekreische. Keine Vögel: Flugsaurier! Willkommen im Jura, 150 Millionen Jahre vor deiner Geburt. Der Kern ist leer."
	urwald.window_text = "Riesige Farne, ein rauchender Vulkan, Flugsaurier am Himmel. Draußen ist es feucht und warm."

	var burg := Destination.new("burg", "Burg Rabenfels", "1347", 1347).on_dial("BURG", "1347")
	burg.arrival_scene_id = "burg.hof"
	burg.arrival_text = "Donner rollt über dicke Mauern. Burg Rabenfels, im Jahr 1347 – mitten in einem Gewitter. Der Kern ist leer."
	burg.window_text = "Die Außenkamera zeigt Regen und Dächer. Im Blitzlicht zeichnen sich Burgzinnen ab."

	var station := Destination.new("station", "Station Aurelia", "2287", 2287).on_dial("STATION", "2287")
	station.arrival_scene_id = "station.bucht"
	station.arrival_text = "Kurz schwerelos, dann setzt künstliche Schwerkraft ein. Station Aurelia, 2287 – draußen dreht sich ein fremder Planet. Der Kern ist leer."
	station.window_text = "Sterne, so weit das Auge reicht, und ein blau-grüner Planet. Kein Oben, kein Unten."

	var home := Destination.new("home", "Heimkehr", "2026", 2026).on_dial("HEIMKEHR", "2026")
	home.window_view_id = "lab"
	home.is_final = true
	home.requires_full_core = true

	return [lab, urwald, burg, station, home]
