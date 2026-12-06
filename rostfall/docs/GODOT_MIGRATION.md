# ROSTFALL → Godot 4: Migrationsplan

Dieses Dokument beschreibt, wie ROSTFALL von HTML5-Canvas und JavaScript (`rostfall/src`, rund 5.900 Zeilen)
nach **Godot 4.5 mit GDScript** übertragen wird. Es richtet sich an den Agenten, der die Portierung
umsetzt. Die Phasen bauen aufeinander auf. Jede Phase endet mit grünen Tests und einem Commit.

> Kurzfassung: Die Spiellogik wird 1:1 nach GDScript portiert und mit Golden-Dumps aus der JS-Version
> geprüft, sodass gleiche Seeds gleiche Level und gleiche Kampfverläufe liefern. Die prozedurale Pixel-Art
> wird anfangs aus dem vorhandenen JS-Code in PNG-Atlanten **gebacken**, der Held wird später als
> GDScript-Generator nachgebaut. Darstellung, Licht, UI und Audio werden mit Godot-Mitteln neu gebaut.
> Die JS-Version bleibt bis zur Feature-Parität als Referenz im Repo und bleibt spielbar. In Phase 8 wird sie
> **vollständig gelöscht**, ebenso das bisherige JS-Artifact.

---

## 1. Ziele und Nicht-Ziele

**Ziele**
- Gleiches Spiel, gleiche Inhalte und gleicher Ton: Alle sichtbaren Texte bleiben deutsch und werden
  wörtlich übernommen.
- Gleiche Spielmechanik, belegt durch Golden-Tests: gleiche Seeds ergeben gleiche Level, gleiche
  Gegnerwerte, gleiche Treffer- und Schadensformeln.
- Die Fairness-Designregeln aus `rostfall/CLAUDE.md` gelten unverändert: angekündigte Angriffe,
  sichtbare Trefferchance, kostenloser Respawn, drei Schwierigkeitsgrade, Auto-Erkunden und Reisen.
- Desktop-Builds für Linux und Windows sowie ein Web-Export für das Artifact-Hosting.
- Mindestens die heutige Grafikqualität, mit besserem Licht, als Grundlage für die offenen Punkte
  „48-px-Sprites“ und „Ruinen zu dunkel“.

**Nicht-Ziele in dieser Migration**
- Keine neuen Inhalte und kein Balancing. Das folgt erst nach der Parität, siehe `CLAUDE.md`, offene
  Punkte 1 und 6.
- Kein Wechsel zu fremden Grafik-Assets. Die prozedurale Pixel-Art ist bei ROSTFALL gewollt.
  Bei CHRONOS-7 wurde sie abgelehnt, das gilt hier **nicht**.
- Keine Kompatibilität zu JS-Spielständen. Ein Import-Pfad ist optional, siehe Phase 6.

---

## 2. Festgelegte Entscheidungen

| Thema | Entscheidung | Begründung |
|---|---|---|
| Engine | **Godot 4.5.1-stable**, gleiche Version wie `chronos7/` | Bereits im Repo erprobt. Tooling für Tests und Web-Export lässt sich übernehmen. |
| Sprache | **GDScript** mit statischen Typen | C# kann in Godot 4 nicht ins Web exportiert werden. |
| Renderer | `gl_compatibility` | Nötig für den Web-Export. In CHRONOS-7 erprobt. |
| Projektort | **`rostfall/godot/`** (dort liegt `project.godot`) | Die JS-Version bleibt daneben als Referenz und als Quelle für das Backen der Grafik. |
| Logik | 1:1-Port nach `scripts/domain/...` als `RefCounted` ohne Szenenbaum | Golden-Tests gegen JS sind möglich. Logik bleibt headless testbar. |
| Events | `EventBus` wird zu `GameEvents` (RefCounted mit einem Godot-Signal je Katalog-Event) | Gleiche Entkopplung wie bisher, aber idiomatisch. |
| Daten | `src/data/*.js` wird per Konverter zu `scripts/data/*.gd` (`const`-Dictionaries) | Keine Abschreibfehler. Ganzzahlen bleiben `int`, anders als bei JSON. |
| Grafik (Phase A) | JS-Pixel-Art per Playwright in PNG-Atlanten plus `manifest.json` backen | Exakt gleicher Look, schnell spielbar. |
| Grafik (Phase B) | Held (`humanoid()` + `pixel.js`) nach GDScript portieren | Ausrüstung muss am Helden sichtbar sein. Die Kombinationen (ca. 19.000) lassen sich nicht vorab backen. |
| Gelände | Level-Bake zur Laufzeit in GDScript über die `Image`-API (`blit_rect`, `blit_rect_mask`, `PackedByteArray`) | Folgt `Renderer.bakeLevel()`. Ist schnell genug, weil `blendGround` nur eine Schwelle je Zeile oder Spalte braucht. |
| Licht | Eigener Licht-Puffer: `SubViewport` mit Umgebungsfarbe plus additive Lichtsprites, per Shader multipliziert | Folgt `lighting.js`. Vermeidet die PointLight2D-Streifen unter GL Compatibility, siehe CHRONOS-7. |
| Sicht und Nebel | FOV-Daten als kleine `ImageTexture` (w×h), weich gefiltert im Shader | Ersetzt `fogMask`/`fogBig`. |
| UI | `Control`-Szenen in nativer Auflösung, Theme mit **Pixelify Sans** (OFL, als TTF im Projekt) | Die Welt läuft in einem Pixel-`SubViewport`, die UI bleibt scharf wie das bisherige HTML-HUD. |
| Audio | SFX und Musikbausteine per OfflineAudioContext als WAV backen, Godot importiert sie mit QOA-Kompression. `MusicDirector` setzt die Musik generativ zusammen. | Gleicher Klang. Die Generativität bleibt erhalten. |
| Speichern | `user://save_v1.json` und `user://options.json`, dazu Export- und Import-Code (Base64) | Ersetzt `localStorage`. Im Web-Export landet `user://` in IndexedDB. |
| Tests | Headless-Testrunner nach dem Muster von `chronos7/tests/run_tests.gd` | Erprobt. Ausführung mit `godot --headless -s`. |
| JS-Version nach der Umstellung | **Wird gelöscht** (Phase 8): `src/`, `dist/`, `tools/` mit allen `*.mjs`, `package*.json`. Kein `legacy-js/`, die Git-History genügt. | Entscheidung der Nutzerin bzw. des Nutzers. |
| Projektwurzel nach der Umstellung | Der Inhalt von `rostfall/godot/` wird nach `rostfall/` hochgezogen (`git mv`), `rostfall/` ist dann das Godot-Projekt. | Ohne JS-Version braucht es den Unterordner nicht mehr. |
| Altes JS-Artifact | **Wird gelöscht** (Slug `cb6eeaee-5267-4c60-a8d2-b1cd66553b51`). Der Godot-Web-Build kommt als neues Artifact. | Entscheidung der Nutzerin bzw. des Nutzers. |

Weicht ein Agent von einer dieser Entscheidungen ab, muss er die Abweichung begründen und in diesem
Dokument nachtragen.

---

## 3. Zielstruktur

```
rostfall/
  src/ …                      # JS-Version (Referenz bis Phase 8, dann gelöscht)
  tools/godot/                # NEU: Brückenwerkzeuge JS → Godot (Node/Playwright)
    export_data.mjs           #   src/data/*.js → godot/scripts/data/*.gd
    export_golden.mjs         #   Golden-Dumps (RNG, Noise, Level, Skriptpartie) → godot/tests/golden/
    bake_art.mjs              #   Pixel-Art → godot/assets/generated/art/*.png + manifest.json
    bake_entry.js             #   Browser-Einstieg für bake_art (esbuild-Bundle)
    bake_audio.mjs            #   SFX/Musikbausteine → godot/assets/generated/audio/*.wav
  godot/
    project.godot
    export_presets.cfg        # Linux, Windows, Web (ohne Threads)
    assets/
      fonts/PixelifySans-*.ttf (+ OFL.txt)
      generated/art/          # gebackene Atlanten (eingecheckt, deterministisch)
      generated/audio/
      ui/theme.tres
    scripts/
      core/        constants.gd, js_math.gd, rng.gd, noise.gd, grid.gd, stable_sort.gd
      data/        classes.gd, skills.gd, status.gd, enemies.gd, items.gd, tiles.gd,
                   dungeons.gd, quests.gd, difficulties.gd        (generiert, Kopfkommentar!)
      domain/
        world/     level.gd, entities.gd (Actor, Player, make_enemy, make_npc),
                   gen/{cave,rooms,town,populate,level_generator}.gd
        game/      game.gd, game_events.gd, ai.gd, combat.gd, skillbook.gd, status_effects.gd,
                   loot.gd, quest_log.gd, navigator.gd, services.gd, save_codec.gd, stats.gd
      presentation/
        main.gd / main.tscn                 # Kompositionswurzel (entspricht src/main.js)
        world/  world_view.gd, terrain_baker.gd, actor_view.gd, prop_layer.gd,
                overlay_layer.gd (Gefahr/Pfad/Ziele/Hover), fx_layer.gd (Partikel, Floats,
                Barks, Projektile, Ringe), lighting_layer.gd + light_composite.gdshader,
                fog.gdshader, weather_layer.gd, camera_rig.gd
        art/    art_atlas.gd (lädt manifest), hero_art.gd (Phase B), pixel_buffer.gd (Phase B)
        ui/     hud.gd, minimap.gd, panels/{inventory,character,quests}.gd,
                dialogs/{npc,shop,smith,healer,inn}.gd, screens/{title,class_select,menu,
                gameover,victory}.gd, tooltip.gd, modal.gd, item_text.gd (ersetzt format.js)
        input/  input_controller.gd        # ersetzt ui/input.js
        audio/  audio_director.gd, music_director.gd
        persistence/ store.gd
    tests/
      run_tests.gd, test_case.gd
      golden/                              # von export_golden.mjs erzeugt
      test_js_math.gd, test_rng_noise.gd, test_grid.gd, test_golden_levels.gd,
      test_golden_playthrough.gd, test_combat.gd, test_quests.gd, test_saveload.gd,
      test_smoke.gd (Port von tools/smoke.mjs), test_presentation.gd
    tools/
      bot.gd                               # Port von tools/bot.mjs (headless -s)
      shot.gd                              # Screenshots: --shot=<szene> --out=<png>
      export_web.sh                        # aus chronos7 übernommen und angepasst
```

**Abhängigkeitsrichtung** (wie bisher, nur nach innen):
`core` ← `data` ← `domain/world` ← `domain/game` ← `presentation/*` ← `main.gd`.
In `domain/` kommen **kein** `Node`, **keine** Szenen, **kein** `Input` und **keine** Autoloads vor.
Erlaubt sind dort nur `RefCounted`, `Resource`-freie Daten und Signale auf `GameEvents`.

---

## 4. Zuordnung JS → Godot

| JS | Godot | Hinweise |
|---|---|---|
| `core/constants.js` | `core/constants.gd` | `TILE=32`, `SIGHT=9`, `DIRS4/8` als `const Array[Vector2i]` oder Arrays von Paaren; `dist` = Tschebyschow |
| `core/rng.js` (mulberry32, `hash2`) | `core/rng.gd` + `core/js_math.gd` | **Bit-genau**, siehe §5 |
| `core/noise.js` | `core/noise.gd` | `vnoise`, `fbm` – Golden-Stichproben |
| `core/grid.js` | `core/grid.gd` | `line`, `has_los`, `fov` (Shadowcasting), `find_path` (A*, eigener Heap), `bfs` – Rückgabe von `bfs` als `PackedInt32Array` |
| `core/events.js` | `domain/game/game_events.gd` | ein Signal je Katalog-Event, Payload zunächst `Dictionary` mit gleichen Schlüsseln |
| `data/*.js` | `data/*.gd` (generiert) | `xpForLevel` als Funktion von Hand übertragen |
| `world/level.js`, `world/entities.js` | `domain/world/*.gd` | `Uint8Array` wird zu `PackedByteArray`. `stairs` bleibt mit Schlüsseln `"x,y"` (Parität), später ggf. `Vector2i`. |
| `world/gen/*.js` | `domain/world/gen/*.gd` | Reihenfolge der RNG-Aufrufe **exakt** beibehalten |
| `game/*.js` | `domain/game/*.gd` | `Game` bleibt Fassade. Die `switch`-Logik in `skillbook`, `ai` und `status` wird zuerst 1:1 übertragen. Eine Handler-Registry kommt erst nach Parität (Arch-Schuld 5). |
| `game/saveload.js` + `ui/store.js` | `domain/game/save_codec.gd` + `presentation/persistence/store.gd` | Codec rein, Datei-I/O nur in `store.gd` |
| `render/renderer.js` (788 Z.) | aufgeteilt in `presentation/world/*` | erledigt zugleich die Arch-Schuld „renderer aufteilen“ |
| `render/lighting.js` | `lighting_layer.gd` + Shader | siehe §6.3 |
| `render/particles.js` | `fx_layer.gd` (CPU, `_draw`) | 1:1 portieren (42 Zeilen). GPUParticles2D ist nicht nötig. |
| `render/pixel.js`, `render/art/*` | Phase A: gebackene PNGs. Phase B: `art/pixel_buffer.gd`, `art/hero_art.gd` | |
| `audio/audio.js` | `audio_director.gd`, `music_director.gd` + gebackene WAVs | |
| `ui/*.js` + `style.css` | `presentation/ui/*` (Szenen + Theme) | HTML-Tooltips werden zu BBCode in `RichTextLabel` |
| `ui/input.js` | `presentation/input/input_controller.gd` + InputMap | physische Tasten (`physical_keycode`) statt `event.code` |
| `main.js` | `presentation/main.gd` | Die Kompositionswurzel baut die Abhängigkeiten **explizit** und übergibt sie, statt einen `ctx`-Service-Locator zu nutzen. |
| `tools/smoke.mjs`, `bot.mjs` | `tests/test_smoke.gd`, `tools/bot.gd` | |
| `tools/build.mjs`, `template.html` | entfällt, dafür Godot-Export und `tools/export_web.sh` | |

**Event-Katalog → Signale** (aus `src/core/events.js`, Namen in snake_case):
`alert, attack, autosave, bark, bossdown, chestopen, death, dialog, float, fov, fx, gameover, heal, hit,
itemspawn, itemtaken, levelchanged, levelup, log, miss, mode, move, newgame, projectile, respawn, save,
sfx, skillused, skipturn, smash, spotted, status, telegraph, turn, ui_update (ui:update), victory`.
Das sind alle 36 `emit(...)`-Namen in `src` (Stand dieses Plans, nachprüfbar mit
`grep -rhoE "emit\('[a-z:]+'" src | sort -u`). `itemspawn`, `itemtaken`, `skipturn`, `smash`,
`status`, `telegraph`, `spotted` und `fov` fehlen im Katalog-Kommentar. Ihre Payloads werden aus den
`emit`-Stellen abgelesen und in `game_events.gd` dokumentiert.

---

## 5. Fallstricke beim Übertragen von JS nach GDScript (Parität)

Golden-Parität hängt davon ab, dass **jede** Zufallszahl in derselben Reihenfolge gezogen und gleich
gerundet wird. Deshalb kommt zuerst `core/js_math.gd`:

- **Ganzzahl-Arithmetik:** GDScript-`int` hat 64 Bit. Folgende Hilfsfunktionen werden gebraucht:
  - `u32(x)` = `x & 0xFFFFFFFF` (entspricht `>>> 0`)
  - `i32(x)` (entspricht `| 0`): `u32` bilden, bei `>= 0x80000000` dann `- 0x100000000`
  - `imul(a, b)`: in 16-Bit-Hälften multiplizieren, sonst läuft das Produkt über 64 Bit hinaus.
    `((ah*bl + al*bh) << 16) + al*bl`, danach `i32`.
  - `ushr(x, n)` = `u32(x) >> n`
  - `hash2`: Auch `s * 2147483647 | 0` braucht `i32` auf einem 64-Bit-Produkt. Mit Golden-Werten prüfen.
- **Division:** In JS liefert `/` immer eine Fließkommazahl. In GDScript ergibt `int / int` eine
  Ganzzahl. An jeder Divisionsstelle `float()` erzwingen. `(i / w) | 0` wird zu `i / w` (int) oder
  `floori(...)`.
- **Runden:** `Math.round(-2.5)` ergibt in JS −2, `round(-2.5)` in GDScript −3. Deshalb immer
  `JsMath.round(x) = floor(x + 0.5)`. `Math.floor`, `Math.ceil` und `Math.trunc` entsprechen
  `floor`/`ceil` bzw. `int()`.
- **Modulo:** `%` bei negativen Werten wie in JS (Vorzeichen des Dividenden), bei `float` `fmod`.
  **Nicht** `posmod` verwenden.
- **Sortieren:** `Array.sort` ist in JS stabil, `sort_custom` in Godot nicht. Gleichstände gibt es
  z. B. bei der Energie-Reihenfolge in `game.tick()` (Z. 618), bei der Heilmittelwahl (Z. 455) und bei
  der Beute-Reihenfolge in `navigator.js`. Dafür `core/stable_sort.gd` (Merge-Sort mit
  Vergleichsfunktion) überall einsetzen, wo die JS-Version `.sort` nutzt.
- **Wahrheitswerte und fehlende Werte:** `a || b`, `a ?? b`, `undefined`, `0`, `''`. Für `Dictionary`
  immer `.get(key, default)` verwenden. Unbekannte Schlüssel erzeugen in Godot einen Fehler, in JS
  `undefined`.
- **Objekt-Spread / `Object.assign`:** `dict.duplicate()` + `merge(other, true)`. Actor-Felder
  explizit deklarieren (Typen!), nicht dynamisch hinzufügen.
- **Typed Arrays:** `Uint8Array` → `PackedByteArray`, `Int16Array` (BFS) → `PackedInt32Array`,
  `Float32Array` → `PackedFloat32Array`.
- **Map/Set:** `Dictionary` behält die Einfügereihenfolge wie `Map`, `Set` wird zu
  `Dictionary[key] = true`.
- **Nicht-Determinismus:** `nextUid()` nutzt `Date.now()`. UIDs werden in Golden-Vergleichen
  ignoriert. `newGame` ohne Seed nutzt die Uhrzeit, Tests geben immer einen Seed vor.
  `Math.random()` kommt nur in Darstellung und Audio vor, in der Logik nicht. Das soll so bleiben.
- **Zahlen in Texten:** deutsche Formatierung (`45 %`, Komma) wie in `ui/format.js` übernehmen.
- **Strings:** Template-Literale werden zu `"%s" % [...]` oder `"..." + str(...)`. Bei `%`-Formaten auf
  wörtliche `%`-Zeichen in Texten achten (`"45 %%"`).

---

## 6. Darstellung in Godot

### 6.1 Szenenaufbau
```
Main (Node)
├─ WorldViewportContainer (SubViewportContainer, stretch, Filter nearest)
│   └─ WorldViewport (SubViewport, 640×360 Basis, wächst mit Seitenverhältnis)
│       ├─ CameraRig (Camera2D, Glättung + Shake)
│       ├─ Terrain (Sprite2D, gebackenes Level-Image)
│       ├─ YSorted (Node2D, y_sort_enabled): Props, Bodenobjekte, Akteure (ActorView)
│       ├─ Glow (additive Glow-Frames von Akteuren/Props/LEDs)
│       ├─ Overlay (Gefahrenfelder mit Schraffur, Pfad, gültige Ziele, Hover)
│       ├─ Fx (Partikel, Projektile, Ringe, Floats, Barks)
│       ├─ LightComposite (ColorRect + Shader: Szene × Lichtpuffer, Bloom)
│       ├─ Fog (ColorRect + fog.gdshader)
│       └─ Weather (Regen, Blitz)
├─ LightViewport (SubViewport gleicher Größe, transparent=false, Clear = Ambientfarbe)
└─ UI (CanvasLayer, native Auflösung, Theme Pixelify Sans)
```
- Skalierung wie in JS: ganzzahliger Faktor 2 bis 4 (`floor(W/580)`). Die virtuelle Breite und Höhe
  folgen der Fenstergröße (`Renderer.resize()`). Das wird in `world_view.gd` nachgebaut, entweder über
  die Größe des `SubViewport` plus `stretch_shrink` oder über das `size_changed`-Signal.
- `project.godot`: `default_texture_filter=0` (nearest), `snap_2d_transforms_to_pixel=true`,
  `snap_2d_vertices_to_pixel=true`, `theme/default_font_antialiasing` nach Bedarf (Pixelfont).

### 6.2 Gelände (`terrain_baker.gd`)
Folgt `Renderer.bakeLevel()`, `blendGround()`, `softVariation()` und `stamp()` Schritt für Schritt:
1. Ein `Image` von (w·32)×(h·32) RGBA8 mit `#05060a` füllen.
2. Wände: Je nachdem, ob südlich eine Wand liegt, Oberseite oder Front aus dem Atlas per
   `blit_rect`, dann Schattenkanten mit `fill_rect` + `blend_rect`.
3. Boden: Kachel aus dem Atlas, danach `blendGround`. Die Schwelle `thr` hängt nur von `along` und der
   Richtung ab. Pro Kante werden also 32 `vnoise`-Werte berechnet, daraus entsteht eine 32×32-Maske
   als `PackedByteArray` → `Image.create_from_data` → `blit_rect_mask`.
4. AO-Verläufe als vorgefertigte Verlaufs-Images (oben 12 px, Seiten 7 px, unten 5 px) per `blend_rect`.
5. Grasbüschel über `hash2` (wenige Pixel, `set_pixel` ist hier in Ordnung).
6. `softVariation` nicht in den Pixeln backen, sondern als Shader auf dem Terrain-Sprite umsetzen:
   eine `ImageTexture` der Größe (w·2)×(h·2) mit Noise, linear gefiltert, Soft-Light-Formel im Shader
   mit α = 0,75.
7. `stamp` (Blut- und Schrottspuren) wird direkt ins Image geblittet. Die Textur wird danach per
   `ImageTexture.update()` aktualisiert.
- Ziel: weniger als 300 ms pro Level auf dem Desktop. Messen und in den Testlog schreiben.
- Server-LEDs (`serverLeds`) als animierte Punkte im Glow-Layer.

### 6.3 Licht (`lighting_layer.gd`)
- `LightViewport` wird mit der Biom-Ambientfarbe (`AMBIENT` aus `lighting.js`) gefüllt. Jede
  Lichtquelle ist ein additives `Sprite2D` (`CanvasItemMaterial.blend_mode = ADD`).
- Lichttextur wie in `makeSprite()`: radialer Verlauf × Sichtmaske der Lichtquelle (über `grid.fov`
  ab der Lichtposition, damit Wände Schatten werfen). Eine Kachelmaske von (2r+1)² Pixeln wird linear
  hochskaliert und mit dem Verlauf multipliziert. Die Texturen werden pro Licht gecacht und nur bei
  Levelwechsel neu gebaut. Das Spielerlicht wird neu gebaut, wenn sich die Position ändert.
- Flackern (`flicker`), Stirnlampe des Spielers (Intensität 0,66/0,36), Blitz-Flash und
  `flashLights` (Explosionen) übernehmen.
- Compositing: Shader auf `LightComposite` liest die Szene (`hint_screen_texture`) und
  `LightViewport.get_texture()`, rechnet `scene * light`, dazu Bloom aus hellen Lichtanteilen
  (kleiner Blur im Shader oder halbe Auflösung).
- **Kalibrierung:** Screenshots von JS und Godot für Lager, Ruinen, Fabrik und Kern nebeneinanderlegen.
  Offener Punkt 3 („Ruinen zu dunkel“, „Kern überstrahlt“) darf dabei behoben werden. Die neuen
  Werte gehören in die `AMBIENT`-Tabelle.

### 6.4 Sicht und Nebel
- `Level.visible` und `Level.explored` werden pro `fov`-Event in eine w×h-`Image` (L8/RG8) geschrieben,
  danach `ImageTexture.update()`. Der Shader sampelt linear und weich (`smoothstep`): unerkundet
  schwarz, erkundet aber nicht sichtbar abgedunkelt und entsättigt, sichtbar klar.
  Das Ein- und Ausblenden (`fogA` in JS) wird auf der CPU geglättet oder im Shader zeitlich gemischt.
- Gegner außerhalb der Sicht sind unsichtbar, Bodenobjekte und Props in erkundeten Feldern bleiben
  sichtbar wie in JS. Die Logik dazu steht in `renderer.draw()`.

### 6.5 Akteure (`actor_view.gd`)
- Entspricht `viewOf()`: Bewegungs-Queue mit Interpolation, Lunge bei Angriff, Treffer-Flash,
  Alert-Symbol, HP-Balken, Status-Icons, Ausblenden beim Tod (`ghosts`).
- Frames `idle0/idle1/walk0/walk1/attack` plus Glow-Frames aus dem Atlas. Große Bosse (`big: true`)
  mit Offset.
- Die Ankündigung von Gegnerangriffen (`actor.pending`, Gefahrenfelder) muss **immer** sichtbar
  bleiben. Das ist eine Fairness-Regel.

### 6.6 UI
- HUD: LP-, EP- und Erfahrungsbalken, Fertigkeitsleiste 1–6 mit Abklingzeit-Overlay, Schnellheilung,
  Log, Minimap, Ortsname.
- Fenster: Inventar (32 Plätze, Ausrüstungsslots, Vergleich im Tooltip), Charakter (Attributpunkte),
  Quests. Dialoge mit Brandt, Händler, Schmied, Heiler, Gasthaus und Toastbot. Titel,
  Klassenauswahl, Menü mit Optionen (SFX, Musik, Stumm, reduzierte Effekte, Export/Import),
  Game Over, Sieg mit Statistik.
- `format.js/itemTip` wird zu `item_text.gd`, das BBCode erzeugt. Farben der Seltenheiten aus
  `RARITY`.
- Inhalt und Texte übernehmen. Das Layout darf Godot-typisch angepasst werden, die
  Informationsdichte muss bleiben (Trefferchance im Tooltip!).
- Tastenbelegung als InputMap mit physischen Tasten: WASD/Pfeile, 1–6, F/Enter, X, Leertaste, I, K,
  J, Esc. Maus: Linksklick für Reise, Angriff oder Interaktion, Hover für Tooltip und Pfadvorschau.

### 6.7 Audio
- `bake_audio.mjs` rendert mit `OfflineAudioContext` (Playwright/Chromium) eine WAV-Datei je Name aus
  `AudioEngine.play()`. `step` bekommt drei Varianten.
- Musik bleibt generativ: Pro Biom werden die Pad-Akkorde je Skalenstufe (3 Oszillatoren,
  Hüllkurve 7–10 s) und die Arpeggio-Töne einzeln gebacken. Dazu kommt eine loopbare Ambience
  (Regen-Rauschen für Lager und Ruinen, Brummen für Fabrik und Kern). `music_director.gd` plant
  Pads alle 5,5–7,5 s und Arps alle 1,4–3,6 s mit gleicher Wahrscheinlichkeit (0,55) wie
  `startMusic()`.
- Busse: `Master`, `SFX`, `Music` (AudioServer-Layout). Optionen setzen die Lautstärke in dB.
  Im Web startet der Ton erst nach dem ersten Klick.
- Import als WAV mit Kompression **QOA**. Bei Platzproblemen OGG über `ffmpeg` (im Container
  vorhanden).

### 6.8 Gebackene Grafik (Phase A) – `tools/godot/bake_art.mjs`
- Mit esbuild ein Browser-Bundle aus `tools/godot/bake_entry.js` bauen, das die vorhandenen Module
  `render/art/*.js` importiert. In Chromium laden (Playwright ist vorinstalliert, `require('playwright')`)
  und alle Canvases als PNG-DataURLs an Node zurückgeben.
- Umfang (vollständig, siehe `TileAtlas`, `PropAtlas`, `BUILDERS`, `iconCanvas`):
  - Boden: 13 Funktionen × 6 Varianten. Wandfronten: 6 Arten × 6. Oberseiten: 7 Arten × 4.
  - Props: alle `BUILD`-Typen × Seed-Varianten (4 bei den Typen mit `sv`), alle Animationsframes,
    Glow-Ebenen, `ground`-Flag, `ANIM_FPS`.
  - Akteure: alle `BUILDERS`-Schlüssel (Gegner, Bosse, NPCs, Toastbot) × 5 Posen + Glow.
    Helden-Standardlooks der 3 Klassen als Phase-A-Platzhalter.
  - Icons: alle `ITEM`- und `SK`-Schlüssel (Items, Fertigkeiten, Status), 24×24.
- Ausgabe: wenige Atlas-PNGs (Packing in Zeilen genügt) plus `manifest.json` mit
  `{key → atlas, rect, frames, glow_rect, w, h, fps, ground}`. `art_atlas.gd` erzeugt daraus
  `AtlasTexture`s und `SpriteFrames`.
- Deterministisch: Zweimal backen muss bitgleiche PNGs ergeben. Falls Art-Code `Math.random`
  verwendet, im Bake-Bundle einen geseedeten Ersatz einsetzen.

### 6.9 Held als GDScript-Generator (Phase B)
- `pixel_buffer.gd` (Teilmenge von `pixel.js`: `set`, `rect`, `line`, `disc`, `ellipse`, `poly`,
  `shade`, `outline`, `Mask`, `makeRamp`, `hex`, `mix`) und `hero_art.gd` (`humanoid()`,
  `humanDetail()`, `drawWeapon()`, `drawOffhand()`, `heroSpec()`, `Sprite.rim()`/`finish()`).
  Ausgabe `Image` → `ImageTexture`, gecacht über `heroKey`.
- Golden: `bake_art.mjs` exportiert zusätzlich Referenz-PNGs für etwa 12 Ausrüstungs-Kombinationen.
  Der Test vergleicht pixelweise mit einer Toleranz von ±2 je Kanal (Rundung von
  `Uint8ClampedArray`). Glow wird nicht verglichen, er entsteht über einen Blur im Shader.
- Danach können auch NPCs und Gegner auf den Generator umgestellt werden. Das ist optional und die
  Voraussetzung für den offenen Punkt „48-px-Sprites“.

---

## 7. Phasen mit Abnahmekriterien

Jede Phase endet so: Tests grün, `godot --headless --path rostfall/godot --import` ohne Fehler,
Commit auf dem Arbeitszweig, `rostfall/CLAUDE.md` bzw. dieses Dokument aktualisiert
(Abschnitt §9 „Fortschritt“).

### Phase 0 – Werkzeuge und Gerüst
- Godot 4.5.1 installieren (siehe §8) und die Export-Templates dazu.
- `rostfall/godot/` mit `project.godot` anlegen (Name „ROSTFALL“, Features `4.5`, `GL Compatibility`,
  Nearest-Filter, Pixel-Snap, Fenster 1280×720, InputMap aus §6.6).
- Pixelify Sans (OFL) herunterladen und mit `OFL.txt` ablegen. Theme-Grundgerüst anlegen.
- Testrunner und `test_case.gd` von `chronos7/tests/` übernehmen und anpassen (nichts in `chronos7/`
  ändern!).
- **Abnahme:** `godot --headless --path rostfall/godot -s tests/run_tests.gd` läuft mit einem
  Dummy-Test grün.

### Phase 1 – Brückenwerkzeuge (JS-Seite)
- `export_data.mjs`: importiert `src/data/*.js` in Node und schreibt `scripts/data/*.gd`. Darin
  `class_name`-lose Skripte mit `const`-Dictionaries, `int` und `float` sauber getrennt, Strings
  escaped. Kopfkommentar: „GENERIERT – nicht von Hand ändern“ (gilt bis Phase 8).
- `export_golden.mjs` (läuft in Node ohne Browser, so wie `smoke.mjs`):
  - RNG: je 1.000 Werte für die Seeds 1, 777, 1234, 0xFFFFFF. Dazu `int`, `pick`, `weighted` und
    `shuffle`.
  - `hash2`/`vnoise`/`fbm`: Gitter-Stichproben, auch mit negativen Koordinaten.
  - `line`, `fov`-Sichtfelder, `findPath`-Pfade auf generierten Leveln.
  - Level-Dumps für die Seeds 777 und 1234 und **alle** Level-IDs (`lager`, `ruinen:0..2`,
    `fabrik:0..2`, `kern:0..1`): `tiles`, `variant`, `spawn`, `stairs`, `zones`, `props`, `lights`,
    `items`, Akteure (Vorlage, Position, LP, Level) – ohne UIDs.
  - Skriptpartie: festes Kommando-Skript (Schritte, Angriffe, Fertigkeiten aller 3 Klassen,
    Item-Nutzung, Treppe, Rast, Händler). Nach jedem Kommando ein Snapshot (`turn`, Spieler-LP/EP/
    Gold/Position/Cooldowns/Status, Gegner-Positionen/LP, Log-Zeilen).
- `bake_art.mjs` und `bake_audio.mjs`, siehe §6.7 und §6.8.
- **Abnahme:** Alle Werkzeuge laufen deterministisch, d. h. ein zweiter Lauf ändert keine Datei
  (`git status` sauber). `npm test` der JS-Version bleibt grün.

### Phase 2 – Kern und Daten
- `js_math.gd`, `rng.gd`, `noise.gd`, `grid.gd`, `stable_sort.gd`, `constants.gd`. Generierte Daten
  einbinden.
- **Abnahme:** `test_js_math`, `test_rng_noise` und `test_grid` stimmen exakt mit den Golden-Werten
  überein (Floats mit Toleranz 1e-12).

### Phase 3 – Welt und Generatoren
- `level.gd`, `entities.gd`, `gen/*` (cave, rooms, town, populate, Generator-Einstieg).
- **Abnahme:** `test_golden_levels` – alle Level beider Seeds identisch mit den Golden-Dumps.
  Erreichbarkeit (Treppen und Spawn verbunden) zusätzlich für 20 Zufallsseeds prüfen.

### Phase 4 – Spiellogik
- `game.gd`, `game_events.gd` und alle übrigen Module aus `src/game`.
- `test_smoke.gd` portiert `tools/smoke.mjs`, mit geseedetem Zufall statt `Math.random`.
- `tools/bot.gd` portiert `tools/bot.mjs`.
- **Abnahme:** `test_golden_playthrough` stimmt Snapshot für Snapshot überein, Smoke und Save/Load
  sind grün, der Bot erreicht mindestens die Werte der JS-Version (Ruinen Ebene 1–2).

### Phase 5 – Welt-Darstellung (spielbarer Prototyp)
- Atlas laden, `terrain_baker`, `actor_view`, Props, Overlays, Fx, Kamera, Licht, Nebel, Wetter.
- Minimaler Input: Klick-Reise, WASD, Angriff, Leertaste, X. Dazu ein Debug-HUD (LP, Log).
- `tools/shot.gd`: `--shot=<lager|ruinen:0|fabrik:1|kern:1|…> --seed=N --out=png`.
- **Abnahme:** Screenshots aller vier Biome (`xvfb-run`, siehe §8) im Vergleich mit JS-Screenshots
  (`node tools/shot.mjs`). Lesbarkeit der Sprites auf allen Böden, angekündigte Gefahrenfelder
  sichtbar, Level-Bake unter 300 ms. Ein Durchlauf Lager → Ruinen 0 per Bot-Steuerung im echten
  Szenenbaum ohne Fehler im Log.

### Phase 6 – UI, Speichern, Audio
- Alle Fenster, Dialoge und Bildschirme aus §6.6, dazu `store.gd` (Autosave bei
  `autosave`/`save`, beim Schließen über `NOTIFICATION_WM_CLOSE_REQUEST`, Export/Import-Code).
- Audio-Direktoren mit gebackenen Dateien.
- Optional: Import von JS-Exportcodes. Das Format ist nahezu gleich (`v: 3`), ein Mapping in
  `save_codec.gd` reicht.
- **Abnahme:** `test_presentation` instanziert `main.tscn` headless, klickt sich per simuliertem
  Input durch Titel → Klassenwahl → Lager → Dialog Brandt → Quest annehmen → Ruinen und prüft das
  Speichern und Laden. Screenshots von HUD, Inventar, Händler und Charakterfenster liegen vor.

### Phase 7 – Held-Generator und Feinschliff
- §6.9 umsetzen und Golden-Bildvergleich grün.
- Licht kalibrieren (Ruinen heller, Kern nicht überstrahlt). Option „reduzierte Effekte“
  (kein Bloom, weniger Partikel, kein Regen).
- **Abnahme:** Ausrüstungswechsel ist am Helden sichtbar. Screenshot-Vergleich mit JS liegt vor.

### Phase 8 – Export, Parität, Umstellung
- `export_presets.cfg` (Linux, Windows, Web ohne Threads), `tools/export_web.sh` aus CHRONOS-7
  übernehmen (gzip+Base64-Shim wegen 32-MiB-Limit).
- Paritäts-Checkliste (§10) vollständig abhaken.
- **JS-Version löschen**, aber erst wenn die Paritäts-Checkliste komplett ist: `git rm -r` für
  `rostfall/src`, `rostfall/dist`, `rostfall/tools` (inkl. `tools/godot/`), `rostfall/package.json`,
  `rostfall/package-lock.json` und die JS-Einträge in `rostfall/.gitignore`. Kein `legacy-js/`.
  Danach sind folgende Dateien die Quelle:
  - `godot/scripts/data/*.gd` (Generator-Kopfkommentare entfernen)
  - `godot/assets/generated/**` mit gebackener Grafik und Audio (Ordner ggf. in `assets/art` und
    `assets/audio` umbenennen)
  - `godot/tests/golden/**` als eingefrorene Referenzdaten für die Regressionstests. In einer README
    im Ordner vermerken, dass sie aus der gelöschten JS-Version stammen.
- **Projektwurzel hochziehen:** Den Inhalt von `rostfall/godot/` per `git mv` nach `rostfall/`
  verschieben, danach `godot --headless --path rostfall --import` und alle Tests ausführen. Pfade in
  Skripten, `export_web.sh` und Doku anpassen.
- `rostfall/CLAUDE.md` komplett auf Godot umschreiben: Befehle, Architektur, Konventionen,
  Grafik-Pipeline (gebackene PNGs + Held-Generator), Teststand, offene Punkte. Hinweise auf
  `localStorage`, `build.mjs`, esbuild und `dist/index.html` entfernen. Dieses Dokument bleibt in
  `rostfall/docs/`, bekommt aktualisierte Pfade und wird als abgeschlossen markiert.
- **Artifact:** Den Godot-Web-Build als **neues** Artifact „ROSTFALL“ veröffentlichen und den Link in
  `CLAUDE.md` eintragen. Danach das alte JS-Artifact (Slug `cb6eeaee-5267-4c60-a8d2-b1cd66553b51`,
  https://claude.ai/artifact/S81Q3Kk4QtkgfymrZcfm8k) mit `delete_artifact` löschen. Die Nutzerin bzw.
  der Nutzer hat das freigegeben, den Lösch-Dialog muss sie bzw. er trotzdem bestätigen. Ist das Tool
  nicht verfügbar, im Abschlussbericht darauf hinweisen.
- **Abnahme:** Exporte für alle drei Plattformen laufen, der Web-Build startet im Browser
  (Playwright-Check), alle Tests sind grün, und im Repo liegt kein JS-Spielcode mehr unter `rostfall/`
  (Ausnahme: eingecheckte Web-Export-Ausgaben, falls es welche gibt).

---

## 8. Umgebung (Cloud-Container)

```bash
# Godot 4.5.1 (Linux, x86_64) – github.com ist erreichbar
mkdir -p ~/godot && cd ~/godot
curl -fsSLO https://github.com/godotengine/godot/releases/download/4.5.1-stable/Godot_v4.5.1-stable_linux.x86_64.zip
unzip -o Godot_v4.5.1-stable_linux.x86_64.zip && ln -sf "$PWD/Godot_v4.5.1-stable_linux.x86_64" /usr/local/bin/godot
# Export-Templates (nur für Phase 8, ~1 GB)
curl -fsSLO https://github.com/godotengine/godot/releases/download/4.5.1-stable/Godot_v4.5.1-stable_export_templates.tpz
mkdir -p ~/.local/share/godot/export_templates/4.5.1.stable && unzip -o -j Godot_v4.5.1-stable_export_templates.tpz -d ~/.local/share/godot/export_templates/4.5.1.stable

cd /home/user/playground/rostfall/godot
godot --headless --path . --import                       # nach Asset-Änderungen
godot --headless --path . -s tests/run_tests.gd          # alle Tests
godot --headless --path . -s tools/bot.gd -- brecher ruinen 3000 42
xvfb-run -a -s "-screen 0 1280x720x24" godot --path . --rendering-driver opengl3 -- --shot=ruinen:0 --seed=777 --out=/tmp/r.png

cd /home/user/playground/rostfall
npm install && node tools/build.mjs && npm test          # JS-Referenz bleibt grün
node tools/godot/export_data.mjs && node tools/godot/export_golden.mjs
node tools/godot/bake_art.mjs && node tools/godot/bake_audio.mjs
```
- Vorhanden sind `xvfb-run`, `ffmpeg`, Mesa (llvmpipe), Node 22, Python 3 und Chromium mit Playwright.
- Wenn Godot-Downloads am Proxy scheitern: `/root/.ccr/README.md` lesen, TLS-Prüfung nie abschalten.

---

## 9. Fortschritt

Hier nach jeder Phase eintragen: Datum, Phase, Stand der Tests, Abweichungen vom Plan, offene Probleme.

| Phase | Status | Notizen |
|---|---|---|
| 0 Werkzeuge/Gerüst | **fertig** (2026-12-06) | Godot 4.5.1 headless installiert, `rostfall/godot/` mit `project.godot` (GL Compatibility, Nearest, Pixel-Snap, 1280×720, InputMap mit physischen Tasten: WASD/Pfeile/Numpad/QEZYC, 1–6, Leertaste/./Num5, F/Enter, R, X, H, G, I/K/J, Esc), Pixelify Sans + OFL (von `raw.githubusercontent.com`, `github.com/.../raw` liefert 403 am Proxy), `theme.tres`, Testrunner + `test_case.gd` aus chronos7 kopiert. Tests: 3/3 grün (Dummy-Tests). Export-Templates bewusst noch nicht geladen (Phase 8). |
| 1 Brückenwerkzeuge | **fertig** (2026-12-06) | `tools/godot/`: `export_data.mjs` (9 Datenmodule → `scripts/data/*.gd`, `xpForLevel` bleibt von Hand), `export_golden.mjs`, `bake_art.mjs` (+ `bake_entry.js`), `bake_audio.mjs` (+ `bake_audio_entry.js`). Alle laufen deterministisch (zweiter Lauf ändert nichts) **außer** den WAVs: vereinzelt weichen Samples um 1 LSB ab (Chromium-Float-Rundung), siehe Abweichungen. `npm test` grün. Details siehe unten. |
| 2 Kern/Daten | **fertig** (2026-12-06) | `scripts/core/{js_math,rng,noise,grid,stable_sort,const}.gd` (Klassen `JsMath`, `Rng`, `ValueNoise`, `GridOps`, `StableSort`, `Const`), `scripts/data/progression.gd` (`Progression.xp_for_level`). Tests: **24/24 grün** (`test_js_math`, `test_rng_noise` inkl. 6 Seeds × 1000 Werte exakt, hash2/vnoise/fbm mit großen und negativen Werten, `test_grid` mit exakter FOV-Besuchsreihenfolge, A*-Pfaden und BFS auf generierten Leveln, `test_data`). Grid-Tests laufen über `tests/support/golden_level.gd` (Level-Stub aus den Dumps); mit der echten `Level`-Klasse in Phase 3 zusätzlich wiederholen. |
| 3 Welt/Generatoren | **fertig** (2026-12-06) | `scripts/domain/world/{tile_info,level,actor,player,entities}.gd` und `gen/{cave_gen,rooms_gen,town_gen,populate,level_generator}.gd`. **Golden-Level-Test grün:** alle 9 Level × Seeds 777/1234 sowie `levels_777_bossdead` stimmen Feld für Feld (Kacheln, Varianten, Props, Akteure, Items, Lichter, Zonen, Meta) und im RNG-Zustand nach jedem Level mit JS überein. Tests: **28/28 grün** (neu: `test_golden_levels`, `test_world`). Siehe Phase-3-Notizen. |
| 4 Spiellogik | **fertig** (2026-12-06) | `scripts/domain/game/`: `game.gd` (Fassade), `game_events.gd` (36 Signale), `ai.gd` (`EnemyAi`), `combat.gd`, `skillbook.gd`, `status_effects.gd` + `status_rules.gd`, `loot.gd`, `quest_log.gd`, `navigator.gd`, `services.gd`, `save_codec.gd`, `stats.gd` (`PlayerStats`). **Golden-Playthrough grün:** alle drei Skriptpartien (1.736 + 1.875 + 1.464 Kommandos, inkl. Sieg über MAMA) stimmen Snapshot für Snapshot überein (Position, LP, Energie, Inventar, Gegnerlisten, RNG-Zustand, Protokolltexte). Tests: **38/38 grün** (neu: `test_golden_playthrough`, `test_saveload`, `test_smoke`). **Bot** (`tools/bot.gd`) liefert für Brecher/Späher/Hacker in Ruinen mit Seed 42 und 4000 Zügen **exakt** die Schlusszeile der JS-Version. Siehe Phase-4-Notizen. |
| 5 Welt-Darstellung | **fertig** (2026-12-06) | `scripts/presentation/`: `main.gd`/`main.tscn` (Kompositionswurzel), `input_controller.gd`, `debug_hud.gd`, `overlay_state.gd`, `signal_scope.gd`; `world/`: `world_view`, `world_events`, `terrain_baker`, `art_atlas`, `entity_layer`, `actor_view`, `ghost_view`, `prop_view`, `ground_layer`, `overlay_layer`, `fx_layer`, `glow_layer`, `world_ui_layer`, `lighting_layer`, `fog_layer`, `weather_layer`, `camera_rig`, `effects`, `particles`; Shader in `assets/shaders/`; Werkzeug `tools/shot.gd`. **Screenshots** aller vier Biome gegen JS: mittlere Helligkeit ≤ 2 % Abweichung, mittlere Pixelabweichung 1,4–4,7 von 255 (`docs/screenshots/phase5/cmp_*.png`, links JS, rechts Godot). **Bake** (bester von zwei Läufen): Lager ≈ 95–130 ms, Ruinen 0 ≈ 170–210 ms, Fabrik/Kern ≈ 55–65 ms (< 300 ms). **Sprite-Lesbarkeit** auf allen vier Böden per Aufstellung (`lineup_*.png`), **Gefahrenfelder** sichtbar (`danger_ruinen0.png`, Test `test_danger_fields_always_visible`). **Bot** spielt 300 Züge Lager → Ruinen 0 im echten Szenenbaum ohne Log-Fehler. Tests: **47/47 grün** (neu: `test_presentation` mit 9 Tests). Siehe Phase-5-Notizen. |
| 6 UI/Speichern/Audio | **fertig** (2026-12-06) | `scripts/presentation/ui/`: `ui_style`, `item_text` (BBCode-Ersatz für `format.js`), `hover_text` (Tooltip mit **Trefferchance** und Angriffswarnung), `tooltip_layer`, `game_window`, `window_manager` (genau ein Fenster), `ui_director` (Fensterrouting, Spielstart, Respawn, Sieg); `ui/hud/{hud,hotbar,minimap,stat_bar}`; `ui/windows/{inventory,character,quests,npc_dialog,title,menu,game_over,victory}_window`. `persistence/store.gd` (Spielstand-Datei atomar, Export-/Import-Code, Optionen; Autosave bei `autosave`/`save`, beim Fensterschließen). `audio/{audio_buses,audio_director,music_director}.gd` (gebackene WAVs, Busse Master/SFX/Music). `main.gd` verdrahtet alles explizit; `debug_hud.gd` entfällt. `SaveCodec.parse_json`, stille Fehlerpfade. **Screenshots** `docs/screenshots/phase6/` (`hud_lager`, `hud_ruinen`, `title`, `inventory`, `character`, `merchant_schorsch`, `merchant_brandt`, `menu`); `tools/shot.gd --window=title\|inventory\|character\|quests\|menu\|dialog:<npc>`. Tests: **58/58 grün** (neu: `test_presentation_ui` mit 12 Tests: Titel → Klassenwahl → Lager → Dialog Brandt → Quest annehmen → Ruinen → Speichern/Laden, Fenstertasten/Esc/Eingabemodi, Game Over, Store/Export-Code/Optionen, Autosave-Ereignisse, HUD, Tooltip-Trefferchance, Audio-Ereigniszuordnung, gebackene Audiodateien, Demo-Spiel überschreibt keinen Spielstand). `npm test` (JS) grün. Siehe Phase-6-Notizen. |
| 7 Held/Feinschliff | **fertig** (2026-12-06) | `scripts/presentation/art/`: `pixel_color`, `pixel_mask`, `pixel_buffer`, `actor_sprite`, `glow_blur` (Port von `pixel.js`/`Sprite`) und `hero_art` (`humanoid`, Kopfbedeckungen, Feinarbeit, 17 Waffen, Nebenhand, `hero_spec`, `hero_key`), `hero_sprites` (Cache über 12 Aussehen); `ArtAtlas.actor_art(actor)` liefert den Helden mit aktueller Ausrüstung, `ActorView`/HUD benutzen es. **Golden-Bildvergleich:** 12 Kombinationen × 5 Posen stimmen mit der JS-Version überein (größte Kanalabweichung **1**, Toleranz ±2), dazu reproduziert der Generator die 5 gebackenen Mensch-NPCs (Test `test_npc_humans_match_baked_atlas`). Held-Frames (5 Posen) ≈ 140–190 ms pro Ausrüstungswechsel, danach gecacht. **Licht:** Umgebungsfarben von Ruinen/Fabrik/Kern angehoben (Messung `tools/light_stats.py`, Screenshots `docs/screenshots/phase7/light_*_vorher_nachher.png`). **Option „Weniger Effekte“** wirkt (kein Bloom, kein Regen, kein Wackeln, keine Blitze, halb so viele Partikel) und ist im Menü wieder sichtbar. Tests: **67/67 grün** (neu: `test_hero_art` mit 7 Tests, 2 Tests in `test_presentation_ui`). `npm test` (JS) grün. Siehe Phase-7-Notizen. |
| 8 Export/Umstellung | **fertig** (2026-12-06) | **Teil 1 fertig:** `godot/export_presets.cfg` (Linux, Windows, Web ohne Threads), `godot/tools/export_web.sh` (aus CHRONOS-7, gzip+Base64-Shim). Exporte laufen: Linux 72 MB, Windows 99 MB, Web 14 MB (größte Einzeldatei 11,8 MB < 32 MiB). Web-Build per Playwright geprüft (Titel, Klassenwahl, Neues Spiel, Bewegung, Inventar; keine Konsolenfehler), Linux-Build startet unter xvfb. **Fund:** Im Web fehlen Systemschriften – 12 Symbolzeichen (✕ ▲ ▼ ▪ ⚠ ⚔ ◐ ◓ ▣ ▾ ○ ◇) erschienen als Hex-Kästchen. Behoben mit `assets/fonts/SymbolsSubset.ttf` (DejaVu-Ausschnitt, 16 KB) als Fallback in `assets/fonts/ui_font.tres` (Theme, `UiStyle.FONT`, `WorldUiLayer.FONT`); das Auto-Erkunden-Zeichen ⌖ (nicht in DejaVu) ist jetzt ◎. **Teil 2 (8b):** Paritäts-Checkliste §10 abgehakt (neuer `tests/test_parity.gd`, 12 Tests). Tests **79/79 grün**, `npm test` grün. **8c:** JS-Version gelöscht (`src`, `dist`, `tools/*.mjs`, `tools/godot`, `package*.json`), Projektwurzel hochgezogen (`godot/*` → `rostfall/`), `assets/generated/{art,audio}` → `assets/{art,audio}`, Generator-Kopfkommentare in `scripts/data/*.gd` ersetzt, `tests/golden/README.md` (Herkunft der Referenzdaten), `CLAUDE.md`/`README.md` auf Godot umgeschrieben, `docs/.gdignore` und `build/.gdignore`. Tests **79/79 grün** am neuen Ort, Exporte Linux/Windows/Web laufen, Web-Build per Playwright geprüft. **Artifact:** neues Godot-Web-Artifact „ROSTFALL“ veröffentlicht (https://claude.ai/artifact/ENL7X2yLYxPh58nK8u9cdS); das alte JS-Artifact (Slug `cb6eeaee-…`) ist für dieses Konto per API nicht auffindbar (`not found`) und konnte nicht gelöscht werden – bitte manuell löschen, falls es noch existiert. Die Kommentare „Port von src/….js“ in den Skripten blieben als Herkunftshinweis (Dateien nur noch in der Git-History). |

### Phase-1-Notizen (Formate, Abweichungen)

- **Golden-Dateien** in `godot/tests/golden/` sind `*.json.gz` (spart 12 MB → 1 MB). Lesen in GDScript:
  `FileAccess.get_buffer(...).decompress_dynamic(-1, FileAccess.COMPRESSION_GZIP).get_string_from_utf8()` → `JSON.parse_string`
  (geprüft). **Achtung:** Godots JSON liefert *alle* Zahlen als `float`, Ganzzahlen für Vergleiche mit `int()` umwandeln.
  `save_<klasse>.txt` sind Export-Codes (Base64, JS-Format `v: 3`) des Endzustands der Skriptpartien.
  Inhalt: `rng`, `noise`, `misc` (`xpForLevel`, `tierFor`), `levels_777`/`levels_1234` (alle 9 Level-IDs; Generator-RNG
  `new RNG(seed)` wird über alle Level geteilt, Reihenfolge `lager, ruinen:0-2, fabrik:0-2, kern:0-1`; `rngAfter` = Zustand danach),
  `levels_777_bossdead` (RNG-Seed 778, `bossKilled` alle wahr), `grid` (line/hasLOS/fov-Besuchsreihenfolge/findPath/bfs auf 4 Leveln),
  `loot` (makeItem/randomGear/rollLoot mit RNG-Zustand je Schritt), `playthrough_{brecher,spaeher,hacker}`.
- **Skriptpartie:** Datei enthält `commands` (Kommandos mit Parametern, vom JS-Treiber vorab aufgezeichnet – die Godot-Seite spielt sie
  nur nach, sie braucht keine Strategie) und `snapshots` (Index 0 = nach `newGame`, danach je Kommando eines). Kommandos: `cheat`
  (`level`, `gold`, `hp`), `enter`, `teleport`, `step`, `explore`, `travel` (startTravel + travelStep bis fertig), `attack` (x,y),
  `skill` (id, optional x,y), `wait`, `rest`, `quickheal`, `useitem` (Inventar-Index, optional Ziel), `equip`/`drop` (Inventar-Index),
  `interact`, `point`, `accept`, `turnin`, `buy` (Index in `[...consumables, ...gear]`), `sell`, `upgrade`, `heal_service`,
  `rest_service`, `respawn`. Referenzimplementierung: `apply()` in `export_golden.mjs`. Snapshot-Felder: `t` Zug, `m` Modus, `L` Level-ID,
  `rng` RNG-Zustand (`g.rng.s`), `p` = [x,y,hp,maxHp,energy,xp,level,gold,shield,points], `cd`, `st`, `inv`, `eq`, `en`
  (Gegner: tpl,x,y,hp,state,energy,#Status,#Gefahrenfelder), `gi` (Bodenobjekte), `ks` (Kills), `q`, `log` (neue Logzeilen).
  Abgedeckt: alle 3 Klassen und Fertigkeiten, Bosse Abrissmeister/Gerd/MAMA (Hacker-Partie endet mit Sieg), Tod/Respawn, Händler,
  Schmied, Heiler, Rast, Quests, Truhen, zerschlagbare Props, Wurfgegenstände. `Date.now` ist im Export auf einen festen Wert gesetzt,
  damit auch UIDs (nicht verglichen!) deterministisch sind.
- **Atlanten:** `godot/assets/generated/art/{tiles,props,actors,icons}.png` + `manifest.json`. Schlüssel: `floors["<tile>:<variante>"]`
  (6 Varianten), `fronts["<art>:<v>"]` (6), `tops["<art>:<v>"]` (4), `wallKinds` (Kachel-ID → Wandart), `leds` (Serverwand-LEDs je Variante),
  `props["<typ>:<sv>"]` ({w,h,ground,fps,frames[],glow[]; glow = null, wenn leer}), `actors["<sprite>"]` und `hero:<klasse>` / `hero_title:<klasse>`
  ({w,h,frames{pose},glow{pose}}), `icons["item:<icon>"|"skill:<icon>"]`, `iconUse` (Item-/Skill-/Status-ID → Icon). Rechtecke sind `[x,y,w,h]`
  im jeweiligen Atlas; identische Bilder teilen sich ein Rechteck. Referenzbilder des Helden (12 Kombinationen, 5 Posen nebeneinander)
  liegen in `godot/tests/golden/hero/` mit `hero_combos.json`.
- **Audio:** `godot/assets/generated/audio/{sfx,music}/*.wav` (16 Bit mono) + `audio_manifest.json`. SFX 44,1 kHz (`step_0..2`, ohne
  Zufallsfrequenz), Musik: je Biom 5 Pad-Akkorde (`pad_<biom>_<stufe>`, 8,6 s, 11,025 kHz, tiefpassgefiltert) und 5 Arpeggio-Töne
  (`arp_<biom>_<stufe>`, 22,05 kHz), Schleifen `rain` (4 s), `hum_fabrik`/`hum_kern` (5 s, nahtlos). Gesamt 6 MB. Die Pad-Länge ist fest
  8,6 s statt zufällig 7–10 s. Der `music_director` darf Variation über Lautstärke und Tonhöhe (`pitch_scale`) erzeugen.
- **Abweichung Audio-Determinismus:** In Chromium sind einzelne Samples (≈ 1 von 100.000) zwischen zwei Läufen um 1 LSB verschieden.
  Das ist inhaltlich irrelevant, führt aber dazu, dass `git status` nach erneutem Backen vereinzelt WAVs als geändert zeigt.
  Alle anderen Werkzeuge sind bitgleich.
- **Pfad `rostfall/` Brückenwerkzeuge nutzen `playwright`:** `require('playwright')` funktioniert im Container, Fallback ist
  `/opt/node-tools/node_modules/playwright`.

### Phase-2-Notizen (Stolpersteine, gelten für alle weiteren Phasen)

- **`hash2` rechnet mit Doubles:** Bei Seeds > ~4 Mio. überschreitet `s * 2147483647` die 2^53-Grenze, JS rundet dann. `Rng.hash2` nutzt
  deshalb `float`-Arithmetik und `JsMath.to_int32(float)` (Modulo 2^32 in float). Wer Ganzzahlen verwendet, bricht die Parität bei großen Seeds.
- **Namen:** Rng-Methoden heißen `int_in`, `float_in` (statt `int`/`float`), `chance`, `pick`, `shuffle`, `weighted`; Zustand `s`.
  `Noise` ist in Godot eine eingebaute Klasse, deshalb `ValueNoise`. Preload-Konstanten dürfen keine nativen Klassennamen tragen (`TileData` → Fehler).
- **GDScript hat kein `trunc`/`truncf`:** `f - fmod(f, 1.0)` verwenden bzw. `int(f)` (schneidet zur 0 hin ab, wie `| 0`, nur im int64-Bereich).
- **`Godot-JSON`** parst Dezimalzahlen nicht exakt (letzte Stellen) und liefert alle Zahlen als `float`: RNG-Werte über `roundi(v * 2^32)` und
  Zähler (`Rng.s`) vergleichen, andere Floats mit 1e-12.
- **Compiler-Eigenheit:** Ein Ternary auf einer `const`-Dictionary (`Tiles.T["X"] if Tiles.T.has("X") else 0`) ließ das Parsen ewig hängen. Solche Konstrukte vermeiden.
- `JsMath.num_str` gibt Anzeigezahlen wie JS aus (ganze Zahlen ohne `.0`); volle JS-Rundreise (`0.1+0.2`) wird nicht nachgebildet (`str(float)` hat ~14 Stellen).
- Ein hängender `godot --headless -s`-Lauf ist fast immer ein Parse-Problem: mit `timeout 60` starten.

---

### Phase-3-Notizen

- Level-Klasse `Level` (Arrays als `PackedInt32Array`/`Array`, Spawn als `Vector2i`); Akteure/Spieler als typisierte Klassen mit snake_case-Feldern (`level_dump.gd` bildet sie für den Vergleich auf die JS-Namen ab). UIDs der Akteure kommen aus `Entities.next_uid()` (wie `Date.now`-freier JS-Zähler).
- **Abweichung/Altfehler (bewusst mitportiert, Parität geht vor):** Der JS-Generator liefert für einzelne Zufallsseeds ein Level mit nicht begehbarem Spawn (`ruinen:0` Seed 2081490/1789812, `ruinen:2` Seed 8008708) oder unerreichbarem Nordtor des Lagers (26,0) (Seeds 16089513/15893898). Mit `node` gegengeprüft; `test_world` kennt diese Fälle (`KNOWN_JS_DEFECTS`). **Offen für nach der Paritätsabnahme:** Generator korrigieren und Golden neu erzeugen.
- Performance: ~60 ms je Level (180 Level in 11 s im Test) – für das Spiel unkritisch (Level werden beim Betreten erzeugt).
- Grid-Tests (FOV, A*, BFS) laufen weiterhin über den Level-Stub; die Golden-Level-Dumps decken die echte `Level`-Klasse über den Generator ab. Eine Wiederholung der Grid-Tests direkt auf `Level` folgt mit dem Playthrough-Test in Phase 4 (dort läuft alles auf echten Leveln).

### Phase-4-Notizen

- **Struktur:** wie im Plan (§3). `Game` bleibt Fassade und hält `events` (`GameEvents`), `quests`, `nav`. Die Logik kennt weder Nodes noch Szenen. Hilfen: `tests/support/playthrough.gd` (`Playthrough.apply/snapshot`, gleiches Kommando- und Snapshot-Format wie `export_golden.mjs`), `tools/bot.gd` (Aufruf: `godot --headless --path godot -s tools/bot.gd -- brecher ruinen 4000 42`; ein 4000-Züge-Lauf dauert ca. 1–3 min).
- **Abweichungen vom Plan (begründet):**
  - Signal `float` heißt `float_text` (Schlüsselwort), `ui:update` heißt `ui_update`. `Game.log` heißt `log_text` (eingebaute Funktion `log`). Das Signal selbst heißt weiter `log`.
  - Boss-Bark beim Wüten: JS vergleicht `a.boss === 'mama'`, aber `a.boss` ist dort `true` (nie `'mama'`) – MAMA sagte also immer „Überstunden!“. Der Port prüft die Vorlage (`t.boss == "mama"`) und lässt MAMA „Jetzt reicht's!“ sagen (offensichtlich gemeint; kein Einfluss auf RNG oder Kampf).
  - `Game.strike` liefert bei Fehlschlag jetzt auch `dmg/crit/killed` (0/false/false) – kein Einfluss auf den Spielverlauf. `Skillbook.execute_skill` liefert `bool` (JS: `true`/Zahl, die Zahl kam nie vor).
  - `adjacent_ok` und `area_tiles` liegen jetzt in `GridOps` (nicht mehr in `EnemyAi`/`Game`), `speed_of`/`eff_armor` in `StatusRules` (Review CA-001, rein verschoben).
- **Speichern (`SaveCodec`):** Format = JS-Format (`v: 3`, camelCase), **JS-Export-Codes lassen sich importieren** (die drei Golden-Codes werden geladen und ergeben exakt den Endzustand der Skriptpartie). Umgekehrt (Godot-Code → JS) geht **nicht**: Godots JSON-Parser liest etwa jede siebte Gleitkommazahl um 1 ULP falsch, deshalb schreibt der Codec nicht-ganzzahlige Zahlen als `"~<16 Hex-Ziffern>"` (IEEE-Bits). Damit ist Laden bit-genau; ein Test spielt 300 Kommandos nach dem Laden mit dem Original weiter und vergleicht jeden Snapshot. Vor dem Laden prüft `SaveCodec.validate` den Aufbau (kaputte Codes lassen das Spiel unberührt). Datei-I/O folgt in Phase 6 (`store.gd`).
- **Architektur-Review (arxitect:architecture-review, 3 Reviewer):** Schichtung sauber (kein Node/Szene in `domain/`, `world/` kennt `game/` nicht, `core`/`data` kennen nichts darüber). OO-Design und Clean Architecture: APPROVED (0 kritisch). API-Design: CHANGES_REQUESTED wegen einer kritischen Stelle (Laden ohne Validierung) – behoben (`SaveCodec.validate`, atomar vor dem ersten Schreibzugriff, plus Test). Umgesetzt außerdem: reine Regeln aus dem Zyklus um `Game` gelöst, `Game.has_session/reset_runtime_state/dispose`, `Level.stairs_at`, `Navigator.cancel/is_travelling/travel_goal`, Konstanten für Modus/Quest-Status/Erkunden-Ergebnis, `kill_prop`/`remove_actor` statt Direktzugriff.
- **Architektur-Schulden für NACH der Paritätsabnahme** (würden Namen/Formen ändern, von denen Golden, Signale oder Speicherformat abhängen): `Game` aufteilen (Inventar-Aktionen, Fortschritt, Zugplaner; Muster wie `Navigator`); Handler-Registry für Fertigkeiten/KI/Status mit schmalem Kontext statt ganzem `Game` (Arch-Schuld 5); Boss-/Prop-/Drop-Regeln datengetrieben (`boss_werk`, `"heinz"`, Smash-/Truhen-Tabellen); Signale umbenennen (snake_case, einheitliche Zeitform) und typisierte Payload-Klassen; Enums statt Strings (`mode`, `state`, `kind`); `ActionResult`-Rückgabe mit Ablehnungsgrund; `Item`/`Prop`-Klassen mit `to_dict`; Eigenschaften umbenennen (`level`→`current_level`, `stats`→`run_stats`, `range`→`attack_range`, `cd`→`ability_cooldowns`); `can_*`-Abfragen in `Services`/`QuestLog`; `Game.restore()` statt Feldzugriffen im Codec; `WeakRef` für die Rückverweise; Seed-/UID-Quellen injizierbar.
- **Offen:** `new_game` ohne Seed nutzt die Uhrzeit (Präsentation sollte den Seed vorgeben). Das Ausrüsten/`spend_point`/`drop_item` prüfen den Modus nicht (wie JS).

### Phase-5-Notizen

- **Struktur:** wie in §6. Die Weltansicht (`WorldView`, Control) baut `SubViewportContainer` (ganzzahliger Faktor 2–4) → `SubViewport` mit Gelände, Boden-Props, Overlays, Entitäten (y-sortiert), Fx → Lichtkomposit → Nebel → Glow/Weltbeschriftung → Wetter → Post. `LightingLayer` ist ein eigener SubViewport (Umgebungsfarbe + additive Lichtquellen mit Radialverlauf × Sichtmaske); der Komposit-Shader rechnet `scene * licht + 0.1 * licht`. Eingabe und HUD kennen die Ansicht nur noch für `screen_to_tile`; Zeiger-/Zielzustand liegt in `OverlayState` (RefCounted, wird in `main.gd` angelegt, nur der `InputController` schreibt).
- **Abweichungen vom Plan (begründet):**
  - **Eigene `CameraRig` statt `Camera2D`:** JS glättet die Kamera selbst und rundet auf ganze Pixel; mit `Camera2D` wäre Pixel-Snap und Shake-Verhalten schwer 1:1 zu halten.
  - **Zap-/Plasma-Blitze und Server-LEDs** werden additiv im `GlowLayer` gezeichnet (nach dem Licht) statt wie in JS davor – sieht gleich aus, spart einen Zusatzpass.
  - **Gefahrenfelder** werden gezeichnet, wenn der Angreifer **oder** das Feld sichtbar ist (JS: nur Angreifer). Bewusst eine Obermenge – die Fairness-Regel wird nie schwächer; Test `test_danger_fields_always_visible`.
  - **`ActorView.facing`:** die Ansicht schreibt nie `actor.facing` (Präsentation ändert keinen Spielzustand), sondern führt eine eigene Blickrichtung, die `actor.facing` folgt.
  - **Debug-HUD** (`debug_hud.gd`) statt echter Oberfläche: Kopfzeile, Hover-Info mit Trefferchance und Gefahrenhinweis, Hinweistext, letzte 8 Logzeilen. Das echte HUD folgt in Phase 6.
  - **Regen** nur in `lager` und `ruinen` (`RAIN_BIOMES`), Flag liegt einmal in `Effects.rain_enabled`.
  - **Visuelle Zufallszahlen** kommen aus eigenen `RandomNumberGenerator`n, nie aus dem Spiel-`Rng`; JS-`setTimeout` ist durch `Effects.after(delay, callable)` ersetzt.
  - **Bake-Werkzeug:** `tools/godot/bake_entry.js` kennt jetzt `truhe_open`; `manifest.json` und `props.png` neu erzeugt. `tools/bot.gd` in `new_state`/`play_turn` zerlegt, damit der Bot auch im Szenenbaum läuft (Schlusszeile unverändert).
- **Godot-Stolpersteine (für Phase 6+):** `blit_rect_mask` braucht eine Maske in Größe des Quellbilds (Bodenkachel vorher mit `get_region` ausschneiden). `:=` scheitert an Variant-Ausdrücken – Typ ausschreiben. `Array.filter` in typisierte Arrays ist unzuverlässig. `Node2D` hat kein `y_sort_origin` (Pivot-Knoten nehmen). Ein `SubViewport` unter einem dehnenden Container darf nicht von Hand in der Größe gesetzt werden. **Testrunner:** `_initialize` wartet jetzt einen Frame (`await process_frame`), sonst läuft `_ready` hinzugefügter Szenen nicht; ein Parse-Fehler in einer Testdatei ließ den Lauf früher bis zum Timeout hängen (jetzt Fehlermeldung); `-- <Teil des Dateinamens>` führt nur passende Testdateien aus. **Engine-Fehler (`SCRIPT ERROR`) landen nur im Log, nicht in `failures`** – Testlauf deshalb immer auch auf „SCRIPT ERROR“ prüfen.
- **Architektur-Review (arxitect:architecture-review, 3 Reviewer):** 0 kritische Schichtverstöße (Domäne kennt keine Presentation, Presentation schreibt keinen Spielzustand, `main.gd` ist saubere Kompositionswurzel mit explizit verdrahteten Abhängigkeiten). Alle drei: CHANGES_REQUESTED. **Umgesetzt:**
  - `WorldEvents.disconnect_all()` löschte *alle* Abonnenten der GameEvents → `SignalScope` merkt nur eigene Verbindungen (auch in `WorldView`, `InputController`, `DebugHud`; Test `test_signal_scope_releases_only_own_connections`).
  - Verzögerter Treffer-Blitz griff nach dem Tod des Ziels auf einen freigegebenen View → View wird beim Auslösen nachgeschlagen (Test `test_ranged_kill_does_not_touch_freed_view`).
  - Untypisiertes Overlay-Dictionary als Rückkanal → typisierter `OverlayState`; HUD braucht die Weltansicht nicht mehr.
  - `EntityLayer.view_of` (legt als Nebenwirkung an) → `ensure_view`/`find_view`; `ActorView.hit_flash/show_alert/face_toward/is_lunging` statt Schreibzugriffen auf Felder.
  - `LightingLayer.update` von 9 auf 2 Parameter (Effekte/Entitäten per Konstruktor, Gegnerlichter selbst gesammelt).
  - `InputController`: typisierte `Targeting`-/`Followup`-Klassen, `approach` privat, `_hover_tile` entfernt, Skill-Index abgesichert, sprechende Namen (`cancel_targeting`, `is_targeting`, `is_exploring`).
  - Regen-Flag nur noch in `Effects`.
- **Architektur-Schulden (nach der Paritätsabnahme bzw. Phase 6/7):**
  - *Phase 6:* `InputController` weiter teilen (`AutoDriver` für Reise/Erkunden/Anlaufen, `ClickResolver` ohne Szenenbaum testbar, Eingabemodus-Stapel Spiel/Zielmodus/Fenster statt `enabled`); `Game.plan_approach` statt eigener Pfadregel im Controller (Gefahr zweier Wahrheiten mit `Navigator.plan_path`); Signale wie `hover_actor_changed` für das echte HUD; `ArtAtlas` liefert typisierte `PropArt`/`ActorArt` statt Dictionaries; Partikel-Options-Dictionary (`burst`) validieren (unbekannte Schlüssel melden); `TerrainLayer` aus `WorldView` herauslösen (Baker, Bild, Textur, `stamp`) und `PostFxLayer` (Low-HP-Puls).
  - *Phase 7:* `FxRecipes`-Registry statt 60-Zeilen-`match` in `WorldEvents._run_fx`; `AmbientEmitter` statt `Effects.ambient`; Biome als Daten (`data/biomes.gd`: Ambientfarbe, Regen, Musik) und Lagerschilder als Leveldaten (`level.signs`) statt fester Kacheln in `WorldUiLayer`; `ViewFrame`-Wert statt loser `vw/vh/cam`; Simulation aus `_draw` (Regenstep, Funken über Bodenitems) in `update(dt)` verschieben, ein einheitliches Tickmodell; `sfx` aus der Präsentation (Donner, „deny“) über einen eigenen Kanal statt `game.events.sfx`; typisierte Effekt-Records; Einheitenbenennung in `Effects` (`radius_px`/`radius_tiles`, `Vector2` statt Einzelwerten); `ValueNoise.smooth` öffentlich machen (der Baker ruft derzeit `_smooth`).
- **Offen:** Der Test `test_scene_boots…` prüft Szenenaufbau und Levelwechsel, nicht jedes Pixel – für Optik gelten die Screenshots in `docs/screenshots/phase5/`. Die Kamera-Glättung und das Licht sind nur per Screenshot gegen JS abgeglichen (Zahlenwerte oben). Der Bot-Lauf im Szenenbaum prüft Endlichkeit der View-Positionen, Partikelgrenze und Bewegung, nicht die Darstellung jedes Zuges.

### Phase-6-Notizen

- **Struktur:** `presentation/ui` (Fenster, HUD, Tooltip), `presentation/persistence/store.gd`, `presentation/audio`. Die Oberfläche ist komplett in Code gebaut (keine `.tscn` außer `main.tscn`), Theme `assets/ui/theme.tres` + `UiStyle`. Abhängigkeiten laufen explizit über Konstruktoren (`Hud(game, atlas, tip)`, `UiDirector(game, services, store, atlas, tip, windows, hud)`, `InputController(game, world, state, windows)`, `AudioDirector(game)`), Signalverbindungen über `SignalScope`. Eingabemodus ist abgeleitet: offenes Fenster > Zielmodus > Spiel (`InputController._accepts_input`), kein `enabled`-Flag. `main.gd` ist die einzige Stelle, die alles verdrahtet.
- **Abweichungen vom Plan (begründet):**
  - **Demo-Spiel unter dem Titel:** `main.gd` startet (Seed 777) ein Spiel im Menümodus unter dem Titelbild. Autosave wird deshalb erst *danach* gebunden – das Architektur-Review fand, dass sonst jeder Start den echten Spielstand überschrieb (Test `test_demo_game_under_title_does_not_overwrite_save`).
  - **Spielstand** liegt als Datei (`user://rostfall_save.json`, geschrieben über `.tmp` + Umbenennen) statt `localStorage`; Optionen in `user://rostfall_options.json`. JS-Exportcodes bleiben importierbar; `SaveCodec.decode` toleriert Leerraum und fehlendes Padding wie `atob`.
  - **Option „Weniger Effekte“** wird gespeichert, ist im Menü aber **bis Phase 7 ausgeblendet** (der Schalter hätte nichts bewirkt).
  - **Fenster dürfen Spielbefehle geben** (Rucksack, Charakter, Dialoge über `Game`/`Services`/`QuestLog`), melden aber Spielstart, Laden, Moduswechsel und Titel per Signal an den `UiDirector` (Doku in `GameWindow`/`UiDirector` entsprechend korrigiert).
  - Tooltip-Text steht in `HoverText`/`ItemText` (statische, szenenfreie Funktionen) – gut testbar, ersetzt das HTML-Escaping aus `format.js` durch `UiStyle.escape_bbcode`.
- **Godot-Stolpersteine:** In `SaveCodec` verdeckt die Konstante `OK` (= `""`) das globale `Error.OK` – dort `Error.OK` schreiben. `JSON.parse_string` loggt bei kaputtem Text einen Engine-Fehler, `JSON.new().parse()` nicht. `Marshalls.base64_to_utf8` loggt bei ungültigem Base64 → vorher prüfen. `NOTIFICATION_WM_CLOSE_REQUEST` ist `Node.NOTIFICATION_WM_CLOSE_REQUEST` (nicht `MainLoop`). Ein `var x := …` aus Variant-Ausdruck bricht den Parser (Warnung = Fehler) → Typ ausschreiben. Properties mit Setter (`min_width`) wirken erst, wenn sie *nach* der Basis-`_init` gesetzt werden; ohne Setter blieb der Wert wirkungslos.
- **Architektur-Review (arxitect, 3 Reviewer, 1 Iteration + Nacharbeit):** Schichtung bestätigt (Domäne ohne Nodes, explizite Abhängigkeiten, `SignalScope`, ein Fenster). Behoben: Demo überschreibt Spielstand (kritisch), `GameWindow.min_width` wirkungslos (Setter), `ClassTable.MAX_LEVEL` doppelt, `AudioDirector` kannte `WindowManager` (jetzt in `main._wire`), Manifest-Parsefehler, nicht atomares Schreiben, irreführende Fehlermeldung beim Code-Import („Der Code ist ungültig.“ / „Der Spielstand ist beschädigt.“), `close(notify: bool)` → `close()`/`close_silently()`, Default-Zweig in `UiDirector.toggle`, `SaveCodec.OK` an den Anfang, toter Options-Schalter.
- **Architektur-Schulden (bewusst auf Phase 7/8 verschoben):**
  - `SaveCodec.load_into` zweiphasig (erst lokale Objekte bauen, dann `Game.restore(snapshot)`); heute prüft `validate` nur den Aufbau, tief verschachtelte Fehler in *manipulierten* Codes könnten das Spiel halb geladen lassen. Dazu `newgame`/`gameloaded`-Ereignis, damit `Hud` das Log selbst zurücksetzt (`UiDirector`/`main` rufen `reset_log`+`refresh` an drei Stellen).
  - `Store` aufteilen (`SaveStore` + `OptionsStore` ohne `Game`, `save()` mit Fehlergrund statt `bool`, Optionen nicht bei jedem Slider-Tick schreiben); typisiertes `GameOptions` statt Dictionary (Schlüssel `sfx`/`music`/`mute`/`reduced` → `sfx_volume`/…), `Game.new_game(class_id, hero_name, difficulty_id, seed)` statt JS-Dictionary.
  - Fachregeln aus der UI in die Domäne: Quest-`minLevel` (`QuestLog.available`), Respawn-Gebühr (`Game.respawn_gold_loss()`), Schmied-„aufrüstbar“ (`Services.can_upgrade`), Wurfziele (`Game.throw_targets`), Rast-Ablehnungsgrund.
  - `UiDirector` teilen (Fensterrouting vs. `SessionFlow` für Neu/Laden/Import/Respawn/Titel; Fensterfabriken als Registry), `NpcDialog` in Rollen-Panels (`ShopPanel`, `SmithPanel` …) und gemeinsame `QuestBlock`/`CodeBox`-Widgets, `GameWindow.refresh()` als Template-Methode (`_build()`), Texte (`GREET`, `DEATH`, `TAGS`, `HELP`) nach `data/`.
  - Benennung: Signale einheitlich `*_requested` (heute teils `*_pressed`), `targeting_changed` → `skill_targeting_changed`, Fenster-IDs/Aktionen als Konstanten, Palette als `Color` + `bb()`-Helfer, `ItemText` → `TooltipText`, `StatBar`-Setter, `Hud.set_targeting_skill` statt Zugriff auf `hud.hotbar`.
  - `InputController` weiter teilen (`TargetingMode`, `ClickResolver`/`Game.interaction_at`, `AutoDriver`) – bereits aus Phase 5 vermerkt.
- **Offen:** Lesbarkeit des HUD-Logs bei sehr schmalen Fenstern (Log ist 370 px breit, die Leiste mittig); Minimap-Farben nur gegen JS-Screenshots grob geprüft; Audio klingt nur im echten Fenster – headless prüft der Test Zuordnung und Dateien, nicht den Klang.

### Phase-7-Notizen

- **Held-Generator:** 1:1-Port von `humanoid`/`humanDetail`/`drawWeapon`/`drawOffhand`/`heroSpec`. Farben sind `Vector3` (0–255, Doubles), Zeichenfunktionen runden beim Schreiben wie `Uint8ClampedArray` (`PixelBuffer.round_to_byte`: Halbe zur geraden Zahl). Polygone laufen über `Array` aus `[x, y]` statt `Vector2` (Float32 würde die Kanten verschieben). Das Ergebnis ist praktisch bitgleich zu JS (Abweichung ≤ 1). Die Leuchtebene (`GlowBlur`: Gauß 3 px/1 px + scharf) ist eine Näherung der Canvas-Filterkette und wird nicht pixelgenau verglichen.
- **Abweichungen vom Plan (begründet):**
  - **Gebackene Helden bleiben** für Titel und Klassenwahl (`ArtAtlas.baked_hero`); im Spiel zeichnet der Generator. NPCs und Gegner bleiben gebacken – der Generator reproduziert die Mensch-NPCs nur als Prüfmuster (`HeroArt.NPC_LOOK`). Die Umstellung aller Sprites (Voraussetzung für 48-px-Figuren) ist weiterhin optional.
  - **Licht:** Die Messung ergab, dass die Umgebungsfarbe nur den Rand und das Erinnerte beeinflusst (die sichtbare Fläche liegt im Stirnlampenlicht). Ruinen 0: mittlere Helligkeit 91,2 → 91,7, Kern 0: 41,4 → 42,7, Fabrik 0: 76,2 → 77,5; überstrahlte Pixel bleiben ≤ 0,2 %. Die Wirkung ist also bewusst klein; Stirnlampe (0,66/0,36) blieb unverändert (JS-Parität). Wer die Ruinen deutlich heller will, muss `LightingLayer._add`-Radien/Intensitäten oder den Nebel anfassen – das ist ein Designentscheid für die Spielprobe.
  - **„Weniger Effekte“** war in JS gespeichert, aber **nie gelesen** (toter Schalter). In Godot wirkt er jetzt; der Menütext bleibt wörtlich („Weniger Effekte (Blitze, Wackeln)“).
- **Godot-Stolpersteine:** `Image.set_pixel` und `PixelBuffer.plot` verhalten sich verschieden (Überschreiben/0–1 gegenüber Mischen/0–255) – deshalb der Name `plot`. `Color` als Farbargument wird jetzt erkannt (vorher stilles Schwarz). Neue `class_name`s brauchen `--import`. Ein Bake-Test kann unter Last (parallele Läufe) die 300-ms-Grenze reißen; allein läuft er mit ≈ 205 ms.
- **Architektur-Review (arxitect, OO + API):** Schichtung bestätigt (Generator ohne Nodes, nur `HeroSprites` erzeugt Texturen). Behoben: `PixelColor.hex` mit Farbprüfung, `clamp8` → `round_to_byte`, `set_pixel` → `plot`, `inb` → `in_bounds`, `shade` → `shade_mask`, `ActorSprite.b/g` → `color/glow_layer`, `ArtAtlas`: `actor_key` entfernt, `baked_hero`/`hero_build_count`, `ActorView` ohne Spezialfall, Schnellpfad im Cache (kein Schlüsselaufbau pro Bild), `hero_key` enthält jetzt auch die Look-Farben, Spezifikationsschlüssel werden geprüft (`assert`), `WeatherLayer.advance(raining)`.
- **Architektur-Schulden (Phase 8 oder später):**
  - Typisierte `HeroSpec`/`HumanSpec` (Enums für Haar, Augen, Waffe, Kopfbedeckung; snake_case statt `hairStyle`), `Pose`-Wert, `ActorArt`-Klasse statt `{w, h, frames, glow}`-Dictionary; `HeroArt` in `HeroSpec`/`HumanoidPainter`/`HeldItemPainter` teilen; `NPC_LOOK` in eine Testdatei.
  - `rim()` nach `PixelBuffer`, Farb-Strings pro Primitiv einmal auflösen, Rampen in Konstanten (Zeichenzeit ≈ 150 ms pro Ausrüstungswechsel; Vorwärmen oder Thread möglich, Texturen nur im Hauptthread).
  - Option-Schlüssel (`"reduced"`) als Konstante/`GameOptions`; `Particles.add` verwirft über einen Zähler (kann mit zwei Quellen aliasen) – Zufall oder pro Quelle zählen.
  - Aus Phase 6 weiter offen: zweiphasiges `SaveCodec.load_into`, `Store` teilen, Fachregeln aus der UI in die Domäne, `UiDirector`/`NpcDialog`/`InputController` teilen, einheitliche Signalnamen.
- **Offen:** Der Held wird bei der ersten Ausrüstung einer neuen Kombination synchron gezeichnet (kurzer Ruckler, ≈ 0,15 s). Die Ruinen sind nach Messung nicht „dunkel“, sondern wirken durch Nebel/Sichtgrenze so (siehe Licht).

## 10. Paritäts-Checkliste (vor der Umstellung)

Abgehakt am 2026-12-06. „Beleg“ nennt den Test bzw. das Werkzeug, das den Punkt prüft (`tests/test_parity.gd` zählt die Daten nach und
probiert die Dienste durch; die übrigen Tests sind Ports bzw. Golden-Vergleiche aus den Phasen 2–7).

- [x] 3 Klassen mit je 6 Fertigkeiten (Stufe 1–10), Zielauswahl `self/enemy/tile/line`, AoE-Vorschau – Beleg: `test_parity` (Daten, Zielmodus mit Flächenradius), `test_smoke` (alle Fertigkeiten im Zufallslauf)
- [x] 3 Dungeons, 8 Ebenen, Lager. Treppen, Rückkehr setzt Dungeons zurück. – Beleg: `test_parity`, `test_golden_levels` (alle Ebenen bitgleich zu JS), `test_smoke`
- [x] 12 Gegnertypen, 3 Bosse mit Mechaniken, Beschwörung, Barks, Rudel- und Alarmverhalten – Beleg: `test_parity` (Zählung + KI-Typen), `test_golden_playthrough` (Kampfskript bitgleich), Bot
- [x] Angekündigte Angriffe und Gefahrenfelder, Trefferchance im Tooltip – Beleg: `test_danger_fields_always_visible`, `test_hover_text_shows_hit_chance_and_danger`
- [x] Statuseffekte (Blutung, Gift, Brennen, Virus, Betäubung, Verlangsamung, Buffs) mit Icons – Beleg: `test_parity` (10 Effekte, Icons für Status und Fertigkeiten), `test_atlas_covers_all_content`
- [x] Loot: Seltenheiten, Affixe, Relikt-Namen, Gold, Truhen, zerschlagbare Props – Beleg: `test_parity` (5 Seltenheiten, Relikte), Golden-Playthrough (Loot-Rolle), `test_smoke`
- [x] Inventar (32), Ausrüstung (7 Slots), Vergleich, Werfen, Schnellheilung, Fallenlassen – Beleg: `test_parity`, UI-Tests (Inventarfenster, Vergleich im Tooltip)
- [x] NPCs: Quests (6), Händler (Kauf/Verkauf), Schmied (+1 bis +5), Heiler, Gasthaus/Rast – Beleg: `test_parity` (Kauf, Verkauf, genau +5, Heilen, Rast, Quest annehmen), UI-Tests (Dialoge)
- [x] Schwierigkeitsgrade, Respawn mit Goldverlust, Game Over, Sieg mit Statistik – Beleg: `test_parity` (alle drei Grade: Game Over, Respawn, Goldverlust, Sieg durch MAMA)
- [x] Auto-Erkunden, Reisen per Klick, Abbruch beim Sichten von Gegnern, Warten – Beleg: `test_parity`, `test_bot_plays_lager_to_ruinen_in_scene`, Bot (Godot und JS liefern für Brecher/Seed 7 dasselbe Ergebnis: Zug 2997, Stufe 4, 65 Kills)
- [x] Speichern, Laden, Autosave, Export/Import-Code, Optionen – Beleg: `test_saveload` (inkl. JS-Codes), `test_presentation_ui` (Store, Optionen, Demo überschreibt nichts)
- [x] Licht je Biom, Regen und Blitz, Partikel, Floats, Bildschirmwackeln, Hurt-Flash, Minimap – Beleg: Screenshots `docs/screenshots/phase5`–`phase7`, `test_events_create_effects`, `test_reduced_effects_option_takes_effect`
- [x] SFX für alle Ereignisse, generative Musik je Biom – Beleg: `test_presentation_ui` (alle SFX vorhanden, Audio-Director), `test_parity` (Pads/Arps für 4 Biome)
- [x] Tastenbelegung vollständig (WASD, 1–6, F, X, Leertaste, I/K/J, Esc), Maussteuerung – Beleg: `test_parity` (alle Eingabeaktionen), `test_presentation_ui` (Tasten, Klicks)

---

## 11. Risiken und Gegenmittel

| Risiko | Gegenmittel |
|---|---|
| Golden-Parität scheitert an einem RNG-Detail | `export_golden.mjs` kann für die Skriptpartie zusätzlich einen RNG-Zähler je Snapshot ausgeben. So lässt sich der erste abweichende Aufruf eingrenzen. |
| GDScript-Performance bei Level-Bake oder FOV | Image-Blits statt `set_pixel`, Packed Arrays, Lichttexturen cachen. Notfalls einzelne Funktionen in Shader verschieben. |
| Web-Export groß (~38 MB wasm) gegenüber 264 KB heute | Wie bei CHRONOS-7 mit gzip+Base64. Das alte JS-Artifact wird trotzdem gelöscht, das ist entschieden. |
| JS-Version wird gelöscht, bevor alles Nötige übernommen ist | Löschen erst in Phase 8 nach vollständiger Paritäts-Checkliste. Golden-Daten und gebackene Assets sind dann längst eingecheckt und brauchen die JS-Version nicht mehr. |
| Andere Sessions pushen ins selbe Repo | Nur `rostfall/` ändern, nie `stellar-dominion/` oder `chronos7/`. Vor jedem Push `git fetch` und mergen, nie force-pushen. |
| Umfang zu groß für eine Session | Phasen sind einzeln committbar. Der Fortschritt steht in §9, damit ein Folgeagent nahtlos weitermacht. |
