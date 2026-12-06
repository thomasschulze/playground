shader_type canvas_item;
render_mode blend_add, unshaded;
// Drifting dithered fog bank.
uniform vec4 tint : source_color = vec4(0.5, 0.55, 0.7, 1.0);
uniform float strength = 0.12;
uniform float speed = 0.05;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
	vec2 i = floor(p); vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

void fragment() {
	vec2 p = floor(FRAGCOORD.xy / 2.0);
	float n = noise(p * 0.03 + vec2(TIME * speed, 0.0)) * 0.6 + noise(p * 0.07 - vec2(TIME * speed * 1.7, 0.0)) * 0.4;
	float d = step(0.5, fract((p.x + p.y) * 0.5));
	float a = floor((n * strength * (1.0 - UV.y * 0.3)) * 20.0 + d * 0.5) / 20.0;
	COLOR = vec4(tint.rgb * a, 1.0);
}
