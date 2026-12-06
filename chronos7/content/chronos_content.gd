class_name ChronosContent
extends RefCounted
## The complete CHRONOS-7 adventure as GameContent; call create() once per session.


static func create() -> GameContent:
	var content := GameContent.new()
	content.items = ChronosItems.all()
	content.combinations = ChronosItems.combinations()
	content.destinations = ChronosDestinations.all()
	content.scenes.append_array(LabLogic.scenes())
	content.scenes.append_array(CockpitLogic.scenes(content.destinations))
	content.scenes.append_array(UrwaldLogic.scenes())
	content.scenes.append_array(BurgLogic.scenes())
	content.scenes.append_array(StationLogic.scenes())
	content.dialog_handlers.merge(BurgLogic.dialog_handlers())
	content.dialog_handlers.merge(StationLogic.dialog_handlers())
	content.start_scene_id = "lab"
	content.origin_id = "lab"
	content.core_slot_count = 3
	content.replies = ChronosReplies.new()
	content.story = ChronosStory.texts()
	content.intro_timeline = "intro"
	content.ending_timeline = "ending"
	content.ending_scene_id = "lab"
	content.initial_values.merge(StationLogic.initial_values())
	return content
