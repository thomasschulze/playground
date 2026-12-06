shader_type canvas_item;
render_mode blend_add;
// Eine Lichtquelle: radialer Verlauf (Stopps wie Lighting.makeSprite) × optionale Sichtmaske (Wände werfen Schatten).
uniform vec4 light_color : source_color = vec4(1.0);
uniform float intensity = 1.0;
uniform float rad_frac = 0.9;
uniform bool use_mask = false;
uniform sampler2D mask : filter_linear, repeat_disable;
uniform float texel = 0.05;

float falloff(float t) {
	if (t <= 0.35) return mix(1.0, 0.62, t / 0.35);
	if (t <= 0.7) return mix(0.62, 0.2, (t - 0.35) / 0.35);
	if (t <= 1.0) return mix(0.2, 0.0, (t - 0.7) / 0.3);
	return 0.0;
}

void fragment() {
	float a = falloff(length(UV - vec2(0.5)) * 2.0 / rad_frac);
	if (use_mask) {
		float m = texture(mask, UV).r * 0.4;
		m += texture(mask, UV + vec2(texel * 0.35, 0.0)).r * 0.15;
		m += texture(mask, UV - vec2(texel * 0.35, 0.0)).r * 0.15;
		m += texture(mask, UV + vec2(0.0, texel * 0.35)).r * 0.15;
		m += texture(mask, UV - vec2(0.0, texel * 0.35)).r * 0.15;
		a *= m;
	}
	COLOR = vec4(light_color.rgb, clamp(a * intensity, 0.0, 1.0));
}
