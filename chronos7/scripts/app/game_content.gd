class_name GameContent
extends RefCounted
## Everything a game session is built from. The content layer fills one of these per session.

var scenes: Array[SceneDef] = []
var items: Array[ItemDef] = []
var combinations: Array[Combination] = []
var destinations: Array[Destination] = []
var start_scene_id := ""
var origin_id := ""
var core_slot_count := 3
var replies: ReplySet = ReplySet.new()
## Reactions to signals emitted by dialog timelines: signal name -> Callable(ctx).
var dialog_handlers: Dictionary = {}
## Free-form texts for title, intro, ending and the verb line (see content/story.gd).
var story: Dictionary = {}
## Dialog timeline played when a new game starts, and the one played after the final jump.
var intro_timeline := ""
var ending_timeline := ""
## Scene shown behind the ending dialog.
var ending_scene_id := ""
## Values a new game starts with (key -> Variant), e.g. the keypad digits.
var initial_values: Dictionary = {}
