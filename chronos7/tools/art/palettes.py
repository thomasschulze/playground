"""Curated per-area palettes (hand-picked, hue-shifted ramps: shadows drift to violet/blue, lights to warm).

Every room layer is quantized onto its area palette with ordered dithering, so an area always reads
as one coherent, limited-colour picture. Exported as .gpl + swatch PNG to art_src/palettes/.
"""
from pixelkit.palette import Palette, Ramp

INK = "#07060d"

# --- Labor 2026, Nacht: blau-violette Schatten, Bernsteinlicht der Lampe, Türkis des Monitors, Messing ---
LAB = Palette("chronos_lab", [
    Ramp("night", ["#0b0a17", "#15142a", "#211f40", "#2e3158", "#414872", "#5b6690", "#8090b4"]),
    Ramp("wood", ["#170d14", "#2b1820", "#462720", "#643b27", "#865532", "#aa7442", "#cf9c5c"]),
    Ramp("brass", ["#1c1014", "#3a2018", "#64381c", "#925a24", "#bf8a34", "#e3b85a", "#fbe5a0"]),
    Ramp("hull", ["#22252d", "#3a3e47", "#5a5f69", "#878c96", "#b8bdc5", "#e2e5ea"]),
    Ramp("steel", ["#14141e", "#25273a", "#3c3f55", "#5c6075", "#878ca0", "#bfc4d2"]),
    Ramp("cyan", ["#0c2636", "#124a64", "#1d8098", "#3fc0cc", "#a2f0e8", "#effff8"]),
    Ramp("green", ["#123020", "#2a6a3a", "#5cb854", "#bff07c"]),
    Ramp("red", ["#3a1018", "#7a2026", "#d0443a", "#ff8a5c"]),
    Ramp("paper", ["#a89e8c", "#d8cfb8", "#f2ecd8"]),
    Ramp("amber", ["#ffc45c", "#ffe8a0", "#fff8e0"]),
], extras=[INK])

# --- Cockpit (Platzhalter, neue Richtung): dunkles Glas, weiß-graue Verbundwerkstoffe, Cyan/Amber-Holo ---
COCKPIT = Palette("chronos_cockpit", [
    Ramp("dark", ["#07080c", "#0e1016", "#161a22", "#20252f", "#2d3340"]),
    Ramp("panel", ["#0b0c11", "#14161d", "#1d2029", "#282c37", "#363b48"]),
    Ramp("hull", ["#1a1d24", "#2b2f39", "#41464f", "#5e636d", "#868b95", "#b7bcc4", "#e4e7ec"]),
    Ramp("trim", ["#0f1117", "#1b1f28", "#2b313d", "#434b59", "#66707f", "#97a1af"]),
    Ramp("steel", ["#181a26", "#2c3042", "#474c62", "#6c7288", "#a0a6b8", "#d8dce6"]),
    Ramp("cyan", ["#06222e", "#0c4a5e", "#1a8aa0", "#40c8d6", "#a6f2f0", "#effffd"]),
    Ramp("amber", ["#3a2208", "#8a5410", "#e09a28", "#ffd27a"]),
    Ramp("red", ["#40101a", "#86202a", "#d84438", "#ff9468"]),
    Ramp("green", ["#14361e", "#2e7a3c", "#68cc58", "#cbf888"]),
    Ramp("glass", ["#0a121c", "#122234", "#1e3850"]),
], extras=[INK, "#eef3f6"])

# --- Fensterblicke im Cockpit (eigene Palette, damit jede Epoche ihre Farben behält) ---
WINDOWS = Palette("chronos_windows", [
    Ramp("night", ["#0b0a17", "#15142a", "#211f40", "#2e3158", "#414872", "#5b6690"]),
    Ramp("sunset", ["#3a1430", "#7a2438", "#c4483a", "#f08a3c", "#ffc860", "#fff0b0"]),
    Ramp("jungle", ["#0c1a14", "#16301e", "#24502a", "#3e7a32", "#6aa83c"]),
    Ramp("storm", ["#06080e", "#0e1424", "#1a2440", "#2c3a62", "#7c90c8", "#e8f0ff"]),
    Ramp("space", ["#05030c", "#120a26", "#24124a", "#44207a", "#7a3cb0", "#c47ae0"]),
    Ramp("planet", ["#1c2a4a", "#2c5a8a", "#58a0c8", "#b0e4f0"]),
    Ramp("warm", ["#ffc45c", "#ffe8a0"]),
], extras=[INK, "#ffffff"])

# --- Urwald −150 Mio.: feuchtes Grün, Lavaglut, Abendhimmel ---
URWALD = Palette("chronos_urwald", [
    Ramp("sky", ["#2a1236", "#5a1e40", "#a03a3c", "#e0703a", "#ffb05a", "#ffe6a0"]),
    Ramp("leaf", ["#08140e", "#10261a", "#1c3e22", "#2e5e2a", "#4c8434", "#7cae44", "#b8d860"]),
    Ramp("rock", ["#120e14", "#241c22", "#3a2e30", "#56443e", "#78604e", "#a08466"]),
    Ramp("lava", ["#3a0a08", "#8a1e0a", "#e0480e", "#ff9a28", "#fff070"]),
    Ramp("water", ["#0c2030", "#18445a", "#2e7a8a", "#7cc8c0"]),
    Ramp("amber", ["#7a3c08", "#c87818", "#f0a830", "#ffe08a"]),
], extras=[INK, "#f4ecd8"])

# --- Burg 1347: Gewitternacht, kalter Stein, warmes Fackel- und Essenlicht ---
BURG = Palette("chronos_burg", [
    Ramp("storm", ["#05060e", "#0c1020", "#161c34", "#222b4a", "#343f66", "#4c5a86", "#8ea0d0"]),
    Ramp("stone", ["#141018", "#221c26", "#342c36", "#4a3e46", "#64545a", "#857078"]),
    Ramp("wood", ["#1a0e0c", "#2e1a12", "#4a2c18", "#6c4220", "#94602c"]),
    Ramp("fire", ["#5a1408", "#a83010", "#e8661a", "#ffa830", "#ffe070", "#fff8d0"]),
    Ramp("red", ["#3c0e16", "#721c22", "#a83030"]),
    Ramp("glass", ["#2a6a6a", "#58b8b0", "#b0f0e8"]),
], extras=[INK, "#e8dcc0", "#f8f4e8"])

# --- Station 2287: kühles Neon, Magenta-Plasma, Stahl ---
STATION = Palette("chronos_station", [
    Ramp("space", ["#04030a", "#0c0a1c", "#161634", "#22264c", "#343c6a"]),
    Ramp("steel", ["#14161e", "#232836", "#363d50", "#4e576e", "#707c94", "#a0acc0", "#d8e0ec"]),
    Ramp("cyan", ["#08303c", "#0e5c6c", "#18a0aa", "#4ae0dc", "#b4fff4"]),
    Ramp("magenta", ["#2c0a30", "#5c1462", "#a02aa0", "#e050d0", "#ffa8f0"]),
    Ramp("amber", ["#5a2e08", "#b06814", "#f0a830", "#ffe08a"]),
    Ramp("red", ["#3a0c14", "#8a1c24", "#f04a40"]),
    Ramp("green", ["#14402a", "#30a050", "#90f080"]),
], extras=[INK, "#ffffff"])

# --- Item-Icons: gemeinsame Palette über alle Epochen ---
ITEMS = Palette("chronos_items", [
    Ramp("steel", ["#14141e", "#2c3042", "#4e546a", "#7c8298", "#b4bacb", "#eef0f6"]),
    Ramp("wood", ["#1e1010", "#3e2416", "#663e20", "#946030", "#c08c4c", "#e4bc7c"]),
    Ramp("leaf", ["#0e2214", "#1e4422", "#3a7030", "#68a43c", "#b0d860"]),
    Ramp("amber", ["#5a2408", "#a8541a", "#f0a830", "#ffd870", "#fff4c0"]),
    Ramp("copper", ["#3a1410", "#7a3018", "#c06030", "#f0a060"]),
    Ramp("cyan", ["#0c3040", "#167080", "#30b8c8", "#58e0f0", "#c8fff8"]),
    Ramp("magenta", ["#3a0c3a", "#801c7c", "#e050d0", "#ffb0f4"]),
    Ramp("red", ["#3a0c14", "#9a2028", "#e84838"]),
    Ramp("paper", ["#a89878", "#d8ccb0", "#f4ecd8"]),
    Ramp("glass", ["#1c3448", "#3a6888", "#8cc4dc", "#e0f6ff"]),
], extras=[INK])

AREAS = {"lab": LAB, "cockpit": COCKPIT, "urwald": URWALD, "burg": BURG, "station": STATION, "items": ITEMS,
         "windows": WINDOWS}
