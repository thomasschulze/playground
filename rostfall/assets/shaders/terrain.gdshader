shader_type canvas_item;
// Gebackenes Gelände + großflächige Soft-Light-Variation (Renderer.softVariation in JS, Alpha 0,75).
uniform sampler2D variation : filter_linear, repeat_disable;
uniform float strength = 0.75;

void fragment() {
	vec4 c = texture(TEXTURE, UV);
	vec3 cb = c.rgb;
	vec3 cs = vec3(texture(variation, UV).r);
	vec3 d = mix(sqrt(cb), ((16.0 * cb - 12.0) * cb + 4.0) * cb, step(cb, vec3(0.25)));
	vec3 lo = cb - (1.0 - 2.0 * cs) * cb * (1.0 - cb);
	vec3 hi = cb + (2.0 * cs - 1.0) * (d - cb);
	vec3 b = mix(hi, lo, step(cs, vec3(0.5)));
	COLOR = vec4(mix(cb, b, strength), c.a);
}
