shader_type canvas_item;
// Schleier (unerkundet, schwarz) und Nebel (erkundet, nicht sichtbar) mit gerasterten weichen Kanten.
// `corners` enthält je Gitterecke die Summe der vier angrenzenden Feldzustände (0..8, siehe FogLayer).

uniform sampler2D corners : filter_nearest, repeat_disable;
uniform vec2 view_origin = vec2(0.0);
uniform ivec2 map_tiles = ivec2(1, 1);
varying vec2 world_pos;

const float TILE_PX = 24.0;
const float BAYER[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);

void vertex() {
	world_pos = VERTEX + view_origin;
}

float corner(ivec2 c) {
	return floor(texelFetch(corners, c, 0).r * 255.0 + 0.5);
}

void fragment() {
	ivec2 p = ivec2(floor(world_pos));
	ivec2 t = clamp(p / 24, ivec2(0), map_tiles - ivec2(1));
	ivec2 l = p - t * 24;
	float a = corner(t);
	float b = corner(t + ivec2(1, 0));
	float c = corner(t + ivec2(0, 1));
	float d = corner(t + ivec2(1, 1));
	float fx = (float(l.x) + 0.5) / TILE_PX;
	float fy = (float(l.y) + 0.5) / TILE_PX;
	float v = (a * (1.0 - fx) * (1.0 - fy) + b * fx * (1.0 - fy) + c * (1.0 - fx) * fy + d * fx * fy) / 4.0;
	float th = ((BAYER[((l.y & 3) << 2) | (l.x & 3)] + 0.5) / 16.0 - 0.5) * 0.55;
	if (v + th < 0.6) {
		COLOR = vec4(0.0, 0.0, 0.0, 1.0);
	} else if (v + th < 1.6) {
		COLOR = vec4(2.0 / 255.0, 6.0 / 255.0, 14.0 / 255.0, 120.0 / 255.0);
	} else {
		discard;
	}
}
