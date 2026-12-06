shader_type canvas_item;
render_mode blend_add, unshaded;
// Falling rain streaks as a full-screen sheet (cheap alternative to particles).
uniform vec4 tint : source_color = vec4(0.6, 0.7, 0.9, 1.0);
uniform float strength = 0.25;
uniform float speed = 9.0;

float hash(float n) { return fract(sin(n) * 43758.5453); }

void fragment() {
	vec2 p = floor(FRAGCOORD.xy);
	float col = floor((p.x + p.y * 0.25) / 3.0);
	float off = hash(col) * 300.0;
	float y = mod(p.y + TIME * speed * 30.0 + off, 90.0);
	float a = step(y, 6.0) * step(0.6, hash(col * 1.7)) * strength;
	COLOR = vec4(tint.rgb * a, 1.0);
}
