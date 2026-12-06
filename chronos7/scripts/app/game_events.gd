class_name GameEvents
extends RefCounted
## Everything a game session announces. The presentation listens; the domain never does.

## Narration or a character line to show as a subtitle.
signal message_posted(text: String)
signal inventory_changed(item_ids: Array[String])
signal scene_changed(scene_id: String)
## A jump started; the presentation plays the tunnel before showing further messages.
signal travel_started(origin: Destination, destination: Destination)
## A purely visual effect (see VisualEffect); never changes game rules.
signal effect_requested(effect: VisualEffect.Kind)
## Content asks for a dialog timeline (Dialogic) by name.
signal dialog_requested(timeline: String)
## Any change to flags, values, machine or inventory: views should refresh.
signal state_changed
## The game was won. Keys: jumps, clicks, seconds.
signal game_finished(summary: Dictionary)
