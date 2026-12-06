shader_type canvas_item;
render_mode blend_add, unshaded;
// The time portal (the machine as seen from an epoch): an additive, swirling vertical oval of light.
// Cyan core, white rim, drifting motes. Put it on a rect taller than wide; the oval fills the rect.
// Additive, so it works on any art style. Animated by TIME; pixel-stepped to sit in the 480x270 grid.
uniform vec4 tint : source_color = vec4(0.353, 0.902, 1.0, 1.0);  // #5ae6ff
uniform float intensity = 1.0;
uniform float speed = 1.0;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
	vec2 i = floor(p); vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

void fragment() {
	float t = TIME * speed;
	vec2 p = (UV - 0.5) * 2.0;                 // -1..1 over the rect → a vertical oval on a tall rect
	float r = length(p);
	float a = atan(p.y, p.x);
	// slow breathing of the whole oval
	float breathe = 1.0 + 0.03 * sin(t * 1.7);
	r /= breathe;

	// swirl: angle twisted by radius, rotating over time
	float sw = a + t * 1.3 + (1.0 - r) * 4.0;
	float bands = 0.5 + 0.5 * sin(sw * 3.0 + r * 9.0 - t * 3.0);
	float wisps = noise(vec2(cos(sw), sin(sw)) * 2.2 + vec2(r * 6.0 - t * 1.5, r * 2.0));

	// rim: bright white ring with a wobbling, noisy edge
	float rim_r = 0.80 + 0.022 * sin(a * 3.0 + t * 2.0) + 0.04 * (noise(vec2(cos(a), sin(a)) * 2.5 + vec2(t * 0.7, 0.0)) - 0.5);
	float rim = exp(-pow((r - rim_r) / 0.065, 2.0));
	float halo = exp(-pow((r - rim_r) / 0.22, 2.0)) * 0.35 * step(rim_r, r + 0.15);

	// core: cyan, swirling, brighter towards the centre but hollow-ish in the middle
	float inside = 1.0 - smoothstep(rim_r - 0.08, rim_r, r);
	float core = inside * (0.18 + 0.42 * bands * wisps + 0.35 * exp(-r * r * 6.0));

	// motes: polar grid cells spiralling inward, each blinking
	vec2 cell = vec2(floor((a + t * 0.6) * 5.0), floor((r + t * 0.25) * 9.0));
	float h = hash(cell);
	float mote = step(0.86, h) * step(fract(h * 37.0 + t * 0.8), 0.35) * step(r, 1.05) * step(0.25, r);
	float mote_shape = 1.0 - smoothstep(0.0, 0.5, length(fract(vec2((a + t * 0.6) * 5.0, (r + t * 0.25) * 9.0)) - 0.5) * 2.0);
	mote *= mote_shape;

	vec3 white = vec3(1.0);
	vec3 col = tint.rgb * core * 1.1 + mix(tint.rgb, white, 0.75) * rim * 1.2 + tint.rgb * halo
		+ mix(tint.rgb, white, 0.6) * mote * 0.9;
	float lum = max(col.r, max(col.g, col.b));

	// fade the outside; quantize with an ordered dither for a pixel feel
	vec2 px = floor(FRAGCOORD.xy);
	float d = step(0.5, fract((px.x + px.y) * 0.5)) * 0.5 + step(0.5, fract(px.y * 0.5)) * 0.25;
	float steps = 10.0;
	float q = floor(lum * intensity * steps + d) / steps;
	col = (lum > 0.0001) ? col / lum * q : vec3(0.0);
	COLOR = vec4(col, 1.0);
}
