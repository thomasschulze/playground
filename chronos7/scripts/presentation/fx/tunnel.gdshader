shader_type canvas_item;
// Time tunnel for the jump: white composite and cyan holo rings with amber marker lights rushing past, a bright light at the far end.
// Pixelated and quantized with an ordered dither. `progress` 0..1 drives speed, twist and the white-out.
uniform float progress = 0.0;
uniform vec4 ring_a : source_color = vec4(0.28, 0.79, 0.82, 1.0);
uniform vec4 ring_b : source_color = vec4(0.72, 0.75, 0.79, 1.0);
uniform vec4 deep : source_color = vec4(0.03, 0.02, 0.07, 1.0);
uniform float pixel = 2.0;
uniform float time_offset = 0.0;

void fragment() {
	vec2 res = 1.0 / SCREEN_PIXEL_SIZE;
	vec2 cell = floor(FRAGCOORD.xy / pixel) * pixel;
	vec2 p = (cell - res * 0.5) / res.y;
	float t = TIME + time_offset;
	float r = length(p);
	float a = atan(p.y, p.x) / 6.2832 + 0.5;
	float speed = 0.8 + progress * progress * 7.0;
	float depth = 0.22 / max(r, 0.012);
	float z = depth + t * speed;
	float ring = fract(z * 1.2);
	float seg = fract(a * 18.0 + depth * (0.15 + progress * 0.6) + t * 0.2);
	vec3 col = mix(ring_b.rgb, ring_a.rgb, step(0.5, fract(z * 0.6)));
	col *= mix(0.45, 1.0, step(0.1, seg) * step(seg, 0.92));
	col *= mix(0.35, 1.0, step(0.12, ring));
	float rivet = step(0.94, ring) * step(0.45, fract(seg * 2.0)) * step(fract(seg * 2.0), 0.55);
	col = mix(col, vec3(1.0, 0.78, 0.35), rivet);
	float near = smoothstep(0.95, 0.25, r);
	col = mix(deep.rgb, col, 0.25 + 0.75 * near);
	float glow = smoothstep(0.28, 0.0, r);
	col = mix(col, mix(ring_a.rgb, vec3(1.0), 0.65), glow * (0.7 + 0.3 * progress));
	float white = smoothstep(0.82, 1.0, progress);
	float d = mod(floor(cell.x / pixel) + floor(cell.y / pixel) * 2.0, 4.0) / 4.0 - 0.375;
	col = floor(col * 7.0 + d + 0.5) / 7.0;
	COLOR = vec4(mix(col, vec3(1.0), white), 1.0);
}
