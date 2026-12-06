shader_type canvas_item;
// Sichtnebel: w×h-Textur (R = Deckkraft je Kachel), linear gefiltert → weiche Kanten.
uniform sampler2D fog_tex : filter_linear, repeat_disable;
uniform vec2 cam = vec2(0.0);
uniform vec2 level_px = vec2(1.0);

void fragment() {
	float a = texture(fog_tex, (FRAGCOORD.xy + cam) / level_px).r;
	COLOR = vec4(4.0 / 255.0, 6.0 / 255.0, 12.0 / 255.0, a);
}
