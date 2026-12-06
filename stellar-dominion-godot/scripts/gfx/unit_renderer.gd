class_name UnitRenderer
extends EntityRenderer
## Zeichnet Bodeneinheiten: wählt anhand des `drawer`-Namens aus `UnitVisuals` den passenden Zeichner (Fahrzeug, Infanterie,
## Bestie). Neue Einheitenarten brauchen nur einen weiteren Eintrag in der Zuordnung, keine Verzweigung hier.

## drawer-Name (`UnitVisuals.DRAWER_*`) → `EntityRenderer`
var _by_drawer: Dictionary = {}
var _warned: Dictionary = {}


func _init(context: RenderContext) -> void:
	super(context)
	_by_drawer[UnitVisuals.DRAWER_VEHICLE] = VehicleRenderer.new(context)
	_by_drawer[UnitVisuals.DRAWER_INFANTRY] = InfantryRenderer.new(context)
	_by_drawer[UnitVisuals.DRAWER_BEAST] = BeastRenderer.new(context)


func draw(canvas: CanvasItem, entity: Entity, origin: Vector2i) -> void:
	var u := entity as Unit
	renderer_for(UnitVisuals.unit_visual(u.type)["drawer"]).draw(canvas, u, origin)


## Zeichner zu einem drawer-Namen; ein unbekannter Name meldet einmal eine Warnung und fällt auf den Fahrzeugzeichner zurück.
func renderer_for(drawer: String) -> EntityRenderer:
	var renderer: EntityRenderer = _by_drawer.get(drawer)
	if renderer != null:
		return renderer
	if not _warned.has(drawer):
		_warned[drawer] = true
		push_warning("UnitRenderer: kein Zeichner für drawer '%s' (Fahrzeugzeichner genutzt)" % drawer)
	return _by_drawer[UnitVisuals.DRAWER_VEHICLE]
