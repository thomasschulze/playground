shader_type canvas_item;
// GLSL-Port von `renderPlanet` (gfx/planet.js): Kugelscheibe mit 3D-Wertrauschen, Rampen-Quantisierung und Bayer-Dithering.
// Der Ganzzahl-Hash ist exakt (uint wickelt mod 2^32); nur die Float-Rechnung kann an Schwellen um ein Pixel abweichen.
// Geprüft gegen tests/golden/planets/*_64.png (tools/check_planets.sh).

uniform float planet_size = 64.0;   // Durchmesser in px
uniform float pad = 8.0;            // Rand um die Scheibe (ceil(size*0.08)+2)
uniform float rot = 0.0;            // Drehung (rad)
uniform int seed_value = 13;
uniform int biome_kind = 0;         // 0 sonst, 1 ice, 2 moon
uniform bool clouds = false;
uniform bool atmosphere = true;
uniform bool glow_liquid = false;
uniform vec3 sky = vec3(0.63, 0.75, 1.0);
uniform vec3 crystal = vec3(1.0);
uniform vec3 ground[8];
uniform vec3 rough[8];
uniform vec3 rock[8];
uniform vec3 mountain[8];
uniform vec3 liquid[8];
uniform int n_ground = 7;
uniform int n_rough = 7;
uniform int n_rock = 7;
uniform int n_mountain = 8;
uniform int n_liquid = 6;

const vec3 LIGHT_DIR = vec3(-0.6211190222681673, -0.420758047342952, 0.6611912172532104);
const float BAYER[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);

float bayer(int x, int y) {
	return (BAYER[((y & 3) << 2) | (x & 3)] + 0.5) / 16.0;
}

float hash2(int x, int y, int s) {
	uint h = uint(x) * 374761393u + uint(y) * 668265263u + uint(s) * 1442695041u;
	h = (h ^ (h >> 13u)) * 1274126177u;
	h = h ^ (h >> 16u);
	return float(h) / 4294967296.0;
}

float hash3(int x, int y, int z, int s) {
	return hash2(x + int(uint(z) * 1013904223u), y ^ int(uint(z) * 1664525u), s);
}

float smooth_t(float t) {
	return t * t * (3.0 - 2.0 * t);
}

float value_noise3(vec3 p, int s) {
	ivec3 i = ivec3(floor(p));
	vec3 f = vec3(smooth_t(p.x - float(i.x)), smooth_t(p.y - float(i.y)), smooth_t(p.z - float(i.z)));
	float c000 = hash3(i.x, i.y, i.z, s);
	float c100 = hash3(i.x + 1, i.y, i.z, s);
	float c010 = hash3(i.x, i.y + 1, i.z, s);
	float c110 = hash3(i.x + 1, i.y + 1, i.z, s);
	float c001 = hash3(i.x, i.y, i.z + 1, s);
	float c101 = hash3(i.x + 1, i.y, i.z + 1, s);
	float c011 = hash3(i.x, i.y + 1, i.z + 1, s);
	float c111 = hash3(i.x + 1, i.y + 1, i.z + 1, s);
	float a = mix(mix(c000, c100, f.x), mix(c010, c110, f.x), f.y);
	float b = mix(mix(c001, c101, f.x), mix(c011, c111, f.x), f.y);
	return mix(a, b, f.z);
}

float fbm3(vec3 p, int s, int octaves) {
	float sum = 0.0;
	float amp = 0.5;
	float norm = 0.0;
	float f = 1.0;
	for (int i = 0; i < octaves; i++) {
		sum += value_noise3(p * f, s + i * 31) * amp;
		norm += amp;
		amp *= 0.5;
		f *= 2.0;
	}
	return sum / norm;
}

vec3 ramp_pick(int which, int idx) {
	if (which == 0) { return ground[clamp(idx, 0, n_ground - 1)]; }
	if (which == 1) { return rough[clamp(idx, 0, n_rough - 1)]; }
	if (which == 2) { return rock[clamp(idx, 0, n_rock - 1)]; }
	if (which == 3) { return mountain[clamp(idx, 0, n_mountain - 1)]; }
	return liquid[clamp(idx, 0, n_liquid - 1)];
}

int ramp_len(int which) {
	if (which == 0) { return n_ground; }
	if (which == 1) { return n_rough; }
	if (which == 2) { return n_rock; }
	if (which == 3) { return n_mountain; }
	return n_liquid;
}

vec4 shade(vec2 uv) {
	float S = planet_size + pad * 2.0;
	int x = int(floor(uv.x * S));
	int y = int(floor(uv.y * S));
	float R = planet_size * 0.5;
	float c0 = S * 0.5;
	float dx = (float(x) + 0.5 - c0) / R;
	float dy = (float(y) + 0.5 - c0) / R;
	float d2 = dx * dx + dy * dy;
	if (d2 > 1.0) {
		if (atmosphere && d2 < 1.16) {
			float lit = max(0.0, -(dx * LIGHT_DIR.x + dy * LIGHT_DIR.y) / sqrt(d2));
			float a = (1.0 - (sqrt(d2) - 1.0) / 0.077) * (0.25 + lit * 0.75);
			if (a > 0.08 && a + (bayer(x, y) - 0.5) * 0.3 > 0.25) {
				return vec4(sky, min(220.0, floor(a * 230.0 + 0.5)) / 255.0);
			}
		}
		return vec4(0.0);
	}
	float cr = cos(rot);
	float sr = sin(rot);
	float seedf = float(seed_value);
	float nz = sqrt(1.0 - d2);
	float X = dx * cr + nz * sr;
	float Z = -dx * sr + nz * cr;
	float Y = dy;
	float e = fbm3(vec3(X * 1.7 + seedf, Y * 1.7, Z * 1.7), seed_value, 5);
	float det = fbm3(vec3(X * 6.0, Y * 6.0 + seedf, Z * 6.0), seed_value + 3, 2);
	int ramp;
	float base;
	float lat = abs(Y);
	if (e < 0.4) { ramp = 4; base = glow_liquid ? 0.55 + (0.4 - e) * 2.0 : 0.35 + e; }
	else if (e < 0.5) { ramp = 0; base = 0.45 + det * 0.3; }
	else if (e < 0.57) { ramp = 1; base = 0.4 + det * 0.4; }
	else if (e < 0.64) { ramp = 2; base = 0.45 + det * 0.3; }
	else { ramp = 3; base = 0.4 + (e - 0.64) * 2.0 + det * 0.25; }
	if (biome_kind == 1 && lat > 0.72) { ramp = 3; base = 0.85; }
	if (biome_kind == 2 && det > 0.66) { base -= 0.25; }
	bool sparkle = e > 0.5 && e < 0.53 && det > 0.62;
	float diff = max(0.0, dx * LIGHT_DIR.x + dy * LIGHT_DIR.y + nz * LIGHT_DIR.z);
	float light = 0.12 + diff * 1.05;
	float v = base * light + (bayer(x, y) - 0.5) * 0.12;
	if (clouds) {
		float cl = fbm3(vec3(X * 2.6 + rot * 0.4, Y * 4.2, Z * 2.6), seed_value + 9, 4);
		if (cl > 0.58) {
			float c = clamp(floor((0.35 + diff * 0.75) * 255.0 + 0.5), 0.0, 255.0);
			if (cl > 0.62 || bayer(x, y) > 0.5) {
				return vec4(c / 255.0, c / 255.0, min(255.0, c + 10.0) / 255.0, 1.0);
			}
		}
	}
	int n = ramp_len(ramp);
	int idx = int(floor(v * float(n)));
	if (glow_liquid && ramp == 4 && diff < 0.25) { idx = max(idx, int(floor(float(n) * 0.55))); }
	vec3 col = ramp_pick(ramp, idx);
	if (sparkle && diff > 0.2) { col = crystal; }
	return vec4(col, 1.0);
}

void fragment() {
	// COLOR trägt hier die Farbe des Knotens (modulate) mal der weißen Textur: damit lässt sich der Planet abdunkeln/ausblenden.
	COLOR = shade(UV) * COLOR;
}
