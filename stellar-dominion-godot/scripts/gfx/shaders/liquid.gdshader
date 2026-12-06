shader_type canvas_item;
// Animierte Wasser-/Lava-/Säureschicht: Muster-Streifen (8 Frames à 96 px) maskiert auf Flüssigkeitspixel
// (Port von gfx/terrain/LiquidAnimator.js). Gezeichnet wird die Maske; das Muster hängt an Weltpixeln.

uniform sampler2D pattern : filter_nearest, repeat_disable;
uniform vec2 view_origin = vec2(0.0);
uniform int frame = 0;
varying vec2 world_pos;

void vertex() {
	world_pos = VERTEX + view_origin;
}

void fragment() {
	float mask = texture(TEXTURE, UV).a;
	ivec2 p = ivec2(floor(mod(world_pos, 96.0)));
	vec4 c = texelFetch(pattern, ivec2(p.x + frame * 96, p.y), 0);
	COLOR = vec4(c.rgb, c.a * mask);
}
