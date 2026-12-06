shader_type canvas_item;
render_mode blend_add, unshaded;
// Pixelated, slowly shimmering god rays. Put on a Polygon2D/ColorRect covering the beam; UV.y runs along it.
uniform vec4 tint : source_color = vec4(0.6, 0.7, 1.0, 1.0);
uniform float strength = 0.15;
uniform float angle = 0.4;
uniform float speed = 0.2;
uniform float pixel = 2.0;

float hash(float n) { return fract(sin(n) * 43758.5453); }

void fragment() {
	vec2 p = floor(FRAGCOORD.xy / pixel) * pixel;
	float along = dot(p, vec2(sin(angle), cos(angle)));
	float across = dot(p, vec2(cos(angle), -sin(angle)));
	float rays = 0.55 + 0.45 * sin(across * 0.09 + TIME * speed * 3.0) * sin(across * 0.033 - TIME * speed);
	float fade = clamp(1.0 - UV.y * 0.9, 0.0, 1.0);
	float dither = step(0.5, fract((p.x + p.y) / (pixel * 2.0)));
	float a = strength * rays * fade;
	a = floor(a * 24.0 + dither * 0.5) / 24.0;
	COLOR = vec4(tint.rgb * a, 1.0);
}
