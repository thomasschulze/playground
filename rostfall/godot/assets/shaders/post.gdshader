shader_type canvas_item;
// Vignette, Treffer-Rot und Puls bei wenig LP (Renderer.drawPost).
uniform vec2 view_size = vec2(640.0, 360.0);
uniform float hurt = 0.0;
uniform float low_hp = 0.0;

vec4 over(vec4 dst, vec3 col, float a) {
	return vec4(mix(dst.rgb, col, a), 1.0);
}

float ring(float d, float r0, float r1) {
	return clamp((d - r0) / (r1 - r0), 0.0, 1.0);
}

void fragment() {
	vec2 p = FRAGCOORD.xy;
	float d = length(p - view_size * 0.5);
	float mn = min(view_size.x, view_size.y);
	float mx = max(view_size.x, view_size.y);
	// Wir zeichnen nur Overlay-Alpha (Premultiplied-frei): Farbe + Alpha der Summe.
	vec3 col = vec3(2.0, 4.0, 10.0) / 255.0;
	float a = 0.62 * ring(d, mn * 0.35, mx * 0.72);
	if (hurt > 0.0) {
		float ha = 0.55 * hurt * ring(d, mn * 0.25, mx * 0.7);
		col = mix(col, vec3(220.0, 20.0, 20.0) / 255.0, ha / max(a + ha - a * ha, 0.0001));
		a = a + ha - a * ha;
	}
	if (low_hp > 0.0) {
		float la = low_hp * ring(d, mn * 0.3, mx * 0.7);
		col = mix(col, vec3(180.0, 10.0, 10.0) / 255.0, la / max(a + la - a * la, 0.0001));
		a = a + la - a * la;
	}
	COLOR = vec4(col, a);
}
