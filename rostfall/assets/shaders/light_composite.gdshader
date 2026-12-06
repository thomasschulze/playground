shader_type canvas_item;
// Szene × Lichtpuffer (multiply) plus leichter Bloom (Lichtfarbe additiv mit 0,1).
uniform sampler2D screen_tex : hint_screen_texture, filter_nearest;
uniform sampler2D light_tex : filter_linear;
uniform float bloom = 0.1;

void fragment() {
	vec3 s = texture(screen_tex, SCREEN_UV).rgb;
	vec3 l = texture(light_tex, SCREEN_UV).rgb;
	COLOR = vec4(clamp(s * l + l * bloom, 0.0, 1.0), 1.0);
}
