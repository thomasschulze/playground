class_name HotspotKit
extends RefCounted
## Builders for recurring hotspot patterns in the scene logic files.
## Parameter order everywhere: item ids first, then the progress flag, then the texts.


## Reaction that hands out an item exactly once (remembered in `flag`); afterwards it says `repeat_text`.
static func one_shot(item_id: String, flag: String, first_text: String, repeat_text: String) -> Callable:
	return func(ctx: ActionContext) -> void:
		if ctx.flag(flag):
			ctx.say(repeat_text)
			return
		ctx.set_flag(flag)
		ctx.add_item(item_id)
		ctx.say(first_text)


## Reaction that swaps the used item for another (branch + lava → torch); optionally sets a flag.
static func replace_item(old_id: String, new_id: String, text: String, flag := "") -> Callable:
	return func(ctx: ActionContext) -> void:
		ctx.replace_item(old_id, new_id)
		if not flag.is_empty():
			ctx.set_flag(flag)
		ctx.say(text)


## Reaction that uses up an item and sets a flag (fuse into fuse box, fish to lizard).
static func consume(item_id: String, flag: String, text: String) -> Callable:
	return func(ctx: ActionContext) -> void:
		ctx.remove_item(item_id)
		ctx.set_flag(flag)
		ctx.say(text)


## Reaction that says one of two texts depending on a progress flag.
static func by_flag(flag: String, when_set: String, when_unset: String) -> Callable:
	return func(ctx: ActionContext) -> void:
		ctx.say(when_set if ctx.flag(flag) else when_unset)


## Visibility rule: visible until the flag is set.
static func visible_until(flag: String) -> Callable:
	return func(view: StateView) -> bool: return not view.flag(flag)


## Visibility rule: visible after the flag is set.
static func visible_after(flag: String) -> Callable:
	return func(view: StateView) -> bool: return view.flag(flag)


static func exit_to(id: String, target_scene: String, label: String, direction: HotspotDef.ExitDirection) -> Dictionary:
	return {"id": id, "name": label, "exit": target_scene, "exit_direction": direction}


static func left_exit(target_scene: String, label: String, id := "links") -> Dictionary:
	return exit_to(id, target_scene, label, HotspotDef.ExitDirection.LEFT)


static func right_exit(target_scene: String, label: String, id := "rechts") -> Dictionary:
	return exit_to(id, target_scene, label, HotspotDef.ExitDirection.RIGHT)


static func down_exit(target_scene: String, label: String, id := "hinaus") -> Dictionary:
	return exit_to(id, target_scene, label, HotspotDef.ExitDirection.DOWN)


## The parked time machine: looking describes it, using it climbs into the cockpit.
static func machine_entrance(look: Variant, label := "CHRONOS-7", enter_text := "") -> Dictionary:
	return {
		"id": "maschine", "name": label, "look": look,
		"use": func(ctx: ActionContext) -> void:
			ctx.go_to("cockpit")
			if not enter_text.is_empty():
				ctx.say(enter_text),
	}
