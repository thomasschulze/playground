class_name VisualEffect
extends RefCounted
## Visual effects content may request through ActionContext.play_effect(). Never changes game rules.

enum Kind {
	LIGHTNING,
	SCREEN_SHAKE,
	FLASH,
}
