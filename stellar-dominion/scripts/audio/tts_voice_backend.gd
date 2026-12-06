class_name TtsVoiceBackend
extends VoiceBackend
## Sprachausgabe des Betriebssystems/Browsers über DisplayServer.tts_*. Bereit nur, wenn eine deutsche Stimme existiert.
## Die Stimme wird (wie in voice.js) tief und etwas schneller eingestellt.

const LANGUAGE := "de"
const PITCH := 0.72
const RATE := 1.08
const PREFERRED_NAMES := ["google", "neural", "online", "natural"]
const RETRY_SEC := 2.0

var _voice_id := ""
var _last_probe_sec := -INF
var _utterance := 0
var _on_end: Callable = Callable()
var _callbacks_registered := false


func is_ready() -> bool:
	return _pick_voice() != ""


func speak(_key: String, text: String, volume: float, on_end: Callable) -> float:
	var voice := _pick_voice()
	if voice == "":
		return -1.0
	_register_callbacks()
	_utterance += 1
	_on_end = on_end
	DisplayServer.tts_speak(text, voice, clampi(roundi(volume * 100.0), 0, 100), PITCH, RATE, _utterance, true)
	# Manche Backends melden das Ende nie: großzügige Sicherheitsfrist wie in voice.js.
	return 1.2 + text.length() * 0.11


func cancel() -> void:
	_on_end = Callable()
	if DisplayServer.has_feature(DisplayServer.FEATURE_TEXT_TO_SPEECH):
		DisplayServer.tts_stop()


## Wählt eine deutsche Stimme (bevorzugt „google/neural/online“); leer, wenn keine installiert ist.
func _pick_voice() -> String:
	if _voice_id != "":
		return _voice_id
	if not DisplayServer.has_feature(DisplayServer.FEATURE_TEXT_TO_SPEECH):
		return ""
	var now := Time.get_ticks_msec() / 1000.0
	if now - _last_probe_sec < RETRY_SEC:
		return ""
	_last_probe_sec = now
	var ids: PackedStringArray = DisplayServer.tts_get_voices_for_language(LANGUAGE)
	if ids.is_empty():
		return ""
	var chosen := ids[0]
	for voice: Dictionary in DisplayServer.tts_get_voices():
		var id := String(voice.get("id", ""))
		if not ids.has(id):
			continue
		var voice_name := String(voice.get("name", "")).to_lower()
		for hint: String in PREFERRED_NAMES:
			if voice_name.contains(hint):
				chosen = id
				break
	_voice_id = chosen
	return _voice_id


func _register_callbacks() -> void:
	if _callbacks_registered:
		return
	_callbacks_registered = true
	for event: int in [DisplayServer.TTS_UTTERANCE_ENDED, DisplayServer.TTS_UTTERANCE_CANCELED]:
		DisplayServer.tts_set_utterance_callback(event, _on_utterance_done)


func _on_utterance_done(utterance_id: int) -> void:
	if utterance_id != _utterance or not _on_end.is_valid():
		return
	var done := _on_end
	_on_end = Callable()
	done.call_deferred()
