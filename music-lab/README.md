# Musik-Labor

Der prozedurale Musikgenerator des Spiels STELLAR DOMINION als kleine Weboberfläche: Parameter ändern, anhören, als WAV oder Track-JSON exportieren.
Reines Web Audio, keine Samples, kein Build-Schritt.

## Start

```sh
cd music-lab
python3 -m http.server 8080      # oder: npm start
```

Dann `http://localhost:8080` im Browser öffnen und auf „Abspielen“ klicken (Audio startet erst nach einem Klick).
Die Seite braucht einen Webserver, weil sie ES-Module lädt; `file://` funktioniert nicht.

## Bedienung

- **Kopfzeile:** Track-Vorlage (13 Tracks des Spiels), Abspielen/Stopp, Seed und „Generieren“ (neuer zufälliger Seed), Intensität und Lautstärke (live), Pegelanzeige, aktuelle Sektion und Takt.
  Export: WAV (ganzer Track oder nahtlose Schleife), Track-JSON, JSON laden, Vorlage zurücksetzen.
- **Track:** Tempo, Grundton, Tonleiter, Akkordfolge (Stufen je Takt), Pegel, Echo, Schleife.
- **Schichten:** Bass, Pad, Arpeggio, Lead, Schlagzeug – an/aus, Instrument, Muster, Oktave, Lead-Dichte und -Tonraum, Schwelle „nur ab Intensität“.
- **Form:** Sektionen mit Takten und aktiven Schichten, verschieben, hinzufügen, entfernen.
- **Schlagzeug-Raster:** 16 Schritte je Stimme, Klick wechselt Schlag → Akzent → leer. Eigene Muster als Kopie anlegen.
- **Instrumente:** Oszillatoren, Hüllkurve, Filter, Vibrato, Echo-Anteil. „Anspielen“ hört das Instrument allein.

Änderungen starten die Wiedergabe neu; der letzte Stand liegt im `localStorage` des Browsers.

## Wie die Musik entsteht

Fest vorgegeben (Daten): Tempo, Tonart, Tonleiter, Akkordfolge, Schlagzeugmuster, Instrumente, Form.
Nach Regeln aus einem Seed erzeugt (xorshift32): Lead-Melodie (`generatePhrase`/`varyPhrase`), zufällige Arpeggios, Hi-Hat-Lautstärken.
Bei gleichem Track, Seed und gleicher Intensität kommt immer dieselbe Musik heraus (die Samples stimmen bis auf Rundungsrauschen von etwa 1e-7 überein). Im Spiel wurde bei jedem Abspielen ein neuer Seed genutzt, in der Godot-Version wurde einmal mit festen Seeds gerendert.

Die Intensität schaltet Schichten zu: Lead ab `minIntensity`, Kampf-Muster ab 0,6.

## Export

- **WAV:** 16 Bit, Stereo, 44,1 / 32 / 22,05 kHz wählbar, über dieselbe Masterkette wie die Wiedergabe (Kompressor und Limiter), Spitze auf 0,98 begrenzt.
  Das Rendern läuft im Browser schneller als in Echtzeit, braucht bei langen Tracks aber einige Sekunden bis Minuten (in einer Software-Umgebung ohne GPU bis zu einer Minute); mit 22,05 kHz geht es schneller.
  „Nahtlose Schleife“ rendert Intro plus einen Schleifendurchlauf ohne Echo-Naht.
- **JSON:** Track-Spec, Seed und Intensität; geänderte Instrumente und Muster stehen unter `presets` und `drumPatterns`.

## Tests

```sh
npm test      # node --test tests/*.test.js, reine Theorie-Tests ohne Web Audio
```

Herkunft des Codes: siehe `src/README.md`.
