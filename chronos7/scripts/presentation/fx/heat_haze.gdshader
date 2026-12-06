shader_type canvas_item;
render_mode unshaded;
// Wobbles what is behind it (lava glow, hot air). Uses the screen texture, snapped to pixels.
uniform sampler2D screen_tex : hint_screen_texture, filter_nearest;
uniform float strength = 0.004;

void fragment() {
	vec2 uv = SCREEN_UV;
	float w = sin(uv.y * 90.0 + TIME * 4.0) * cos(uv.x * 40.0 + TIME * 2.3);
	uv.x += w * strength * UV.y;
	COLOR = texture(screen_tex, uv);
}
