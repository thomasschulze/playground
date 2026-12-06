extends TestCase


func test_real_time_gives_one_tick_per_frame() -> void:
	var loop := GameLoop.new()
	var total := 0
	for i in 60:
		total += loop.advance(1.0 / 60.0, 1.0)
	check(absi(total - 60) <= 1, "60 Frames à 1/60 s ergeben ~60 Ticks (%d)" % total)


func test_speed_multiplies_ticks() -> void:
	var loop := GameLoop.new()
	var total := 0
	for i in 60:
		total += loop.advance(1.0 / 60.0, 2.0)
	check(absi(total - 120) <= 1, "Tempo 2 verdoppelt (%d)" % total)
	loop.reset()
	total = 0
	for i in 60:
		total += loop.advance(1.0 / 60.0, 0.5)
	check(absi(total - 30) <= 1, "Tempo 0.5 halbiert (%d)" % total)


func test_small_frames_accumulate() -> void:
	var loop := GameLoop.new()
	check_equal(loop.advance(0.01, 1.0), 0, "10 ms < 1 Tick")
	check_equal(loop.advance(0.01, 1.0), 1, "20 ms ergeben einen Tick")
	check(loop.remainder() < Const.TICK_DT, "Rest unter einem Tick")


func test_step_cap_prevents_spiral_of_death() -> void:
	var loop := GameLoop.new()
	check_equal(loop.advance(0.1, 2.0), GameLoop.MAX_STEPS_PER_FRAME, "gedeckelt auf 10 Ticks")
	check(loop.remainder() <= Const.TICK_DT, "Überhang verfällt")
	check_equal(loop.advance(0.0, 1.0), 1, "danach höchstens ein Rest-Tick")
	check_equal(loop.advance(0.0, 1.0), 0, "und dann nichts mehr")


func test_huge_frame_is_clamped() -> void:
	var loop := GameLoop.new()
	check_equal(loop.advance(5.0, 1.0), 6, "Frame-Zeit auf 0,1 s begrenzt (6 Ticks)")
	loop.reset()
	check_equal(loop.advance(-1.0, 1.0), 0, "negative Zeit zählt nicht")
	check_equal(loop.advance(0.1, 0.0), 0, "Tempo 0 hält an")
