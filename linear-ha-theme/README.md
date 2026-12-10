# Linear-Theme für Home Assistant

Ein ruhiges, flaches Theme im Stil von [Linear](https://linear.app): fast schwarze bzw. fast weiße Flächen,
feine Rahmen statt Schatten, ein einziger Akzent in Linear-Indigo (`#5e6ad2`) und die Syntaxfarben des
Linear-Editors im YAML- und Template-Editor.

Die Farben stammen aus dem offiziellen [Linear-Theme für VS Code](https://github.com/linear/linear-vscode-theme)
(MIT-Lizenz, siehe `LICENSE-linear-vscode-theme.txt`).

| Dunkel | Hell |
| --- | --- |
| ![Dashboard dunkel](screenshots/dunkel-dashboard.png) | ![Dashboard hell](screenshots/hell-dashboard.png) |
| ![Code-Editor dunkel](screenshots/dunkel-code-editor.png) | ![Automation dunkel](screenshots/dunkel-automation.png) |

## Enthaltene Themes

| Theme | Verhalten |
| --- | --- |
| **Linear** | wechselt automatisch zwischen hell und dunkel, je nach Gerät oder Profileinstellung |
| **Linear Dark** | immer dunkel |
| **Linear Light** | immer hell |
| **Linear Kiosk** | wie **Linear**, aber mit engeren Abständen für kleine Kiosk-Bildschirme (Smartphone) |
| **Linear Kiosk Tablet** | wie **Linear**, mit größerer Schrift, höheren Zeilen und großer Uhrzeit für 10-Zoll-Tablets |

Alle fünf stecken in einer Datei: `themes/linear.yaml`.

## Installation

1. Kopiere `themes/linear.yaml` in den Ordner `themes` deiner Home-Assistant-Konfiguration
   (z. B. `/config/themes/linear.yaml`). Gibt es den Ordner noch nicht, lege ihn an.
2. Trage in `configuration.yaml` ein, falls noch nicht vorhanden:

   ```yaml
   frontend:
     themes: !include_dir_merge_named themes
   ```

3. Starte Home Assistant neu oder führe die Aktion **Frontend: Themes neu laden** (`frontend.reload_themes`) aus.
4. Wähle das Theme in deinem **Profil** unter **Theme** aus. Bei **Linear** stellst du dort zusätzlich
   *Automatisch*, *Hell* oder *Dunkel* ein.

Als Standard für alle Benutzer:

```yaml
action: frontend.set_theme
data:
  name: Linear
```

## Kiosk-Dashboards für Smartphone und Tablet (Kiosk Satellite)

Zwei fertige Dashboards für ein Wanddisplay im Querformat mit
[Kiosk Satellite](https://github.com/jxlarrea/kiosk-satellite):

| Datei | Gerät | Theme |
| --- | --- | --- |
| `dashboards/kiosk-smartphone.yaml` | Smartphone im Querformat, z. B. Galaxy A7 | **Linear Kiosk** |
| `dashboards/kiosk-tablet.yaml` | 10-Zoll-Tablet im Querformat, z. B. Galaxy Tab A7 (10,4") oder Galaxy Tab S6 Lite | **Linear Kiosk Tablet** |

Beide haben dieselben fünf Screens:

| Screen | Inhalt |
| --- | --- |
| **Home** | Uhr mit Wochentag und Datum, Wetter mit Vorhersage, Schalter **Heizung**, **Klimaanlage** mit Solltemperatur und an/aus |
| **Wohnzimmer** | Ecobee-Thermostat, Thermometer mit Verlauf über 24 Stunden, Werte von Thermometer und Thermostat |
| **Flur** | Ecobee-Thermostat, Temperatur und Sollwert vom Thermostat |
| **Samis Zimmer** | Ecobee-Thermostat, Temperatur und Sollwert vom Thermostat, Licht mit Helligkeitsregler |
| **Schlafzimmer** | Ecobee-Thermostat, Thermometer mit Verlauf über 24 Stunden, Werte von Thermometer und Thermostat |

Auf dem Tablet ist Platz für mehr: Die Klimaanlage hat dort die große Thermostat-Karte, und jeder Raum zeigt den
Verlauf als großes Diagramm. In Flur und Samis Zimmer sind das Ist- und Solltemperatur des Thermostats.

**Tablet** (1333 × 800)

| Home | Wohnzimmer |
| --- | --- |
| ![Tablet Home](screenshots/tablet-dunkel-home.png) | ![Tablet Wohnzimmer](screenshots/tablet-dunkel-wohnzimmer.png) |
| ![Tablet Samis Zimmer](screenshots/tablet-dunkel-samis-zimmer.png) | ![Tablet Home hell](screenshots/tablet-hell-home.png) |

**Smartphone** (800 × 360)

| Home | Wohnzimmer |
| --- | --- |
| ![Kiosk Home](screenshots/kiosk-dunkel-home.png) | ![Kiosk Wohnzimmer](screenshots/kiosk-dunkel-wohnzimmer.png) |
| ![Kiosk Samis Zimmer](screenshots/kiosk-dunkel-samis-zimmer.png) | ![Kiosk Home hell](screenshots/kiosk-hell-home.png) |

- **Kein Scrollen:** Jeder Screen passt auf einen Bildschirm. Getestet mit Home Assistant 2026.12, Smartphone bei
  800 × 360 und 915 × 412 Pixeln, Tablet bei 1333 × 800 und 1280 × 800 Pixeln (Galaxy Tab A7 und Tab S6 Lite haben
  2000 × 1200 Bildpunkte, im Browser sind das je nach Anzeigegröße etwa 1280 bis 1333 × 800).
- **Funktioniert im Kiosk-Modus:** Oben in jedem Screen ist eine eigene Navigationsleiste. Sie braucht weder die
  Kopfzeile noch die Tabs von Home Assistant und funktioniert deshalb auch, wenn Kiosk Satellite beides ausblendet.
- **Heizung mit einem Tipp:** Die Kachel **Heizung** zeigt deine Heizungs-Automation (Platzhalter
  `automation.heizung`). Ein Tipp irgendwo auf die Kachel aktiviert oder deaktiviert die Automation, die Kachel zeigt
  an, ob sie gerade aktiv ist.
- **Eigenes Theme pro Ansicht:** Die Dashboards setzen **Linear Kiosk** bzw. **Linear Kiosk Tablet** pro Ansicht.
  Der Rest von Home Assistant behält dein normales Theme.
- **Nur Standardkarten:** Uhr, Markdown (Datum), Wetter, Thermostat, Verlaufsdiagramm und Kacheln. Es braucht keine
  Zusatzkarten aus HACS.

### Dashboard anlegen

1. `themes/linear.yaml` wie oben installieren (enthält auch **Linear Kiosk** und **Linear Kiosk Tablet**).
2. **Einstellungen → Dashboards → Dashboard hinzufügen → Neues Dashboard von Grund auf**, Titel z. B.
   „Kiosk Tablet“, Adresse `kiosk-tablet` (für das Smartphone: „Kiosk Smartphone“, `kiosk-smartphone`).
3. Dashboard öffnen → Stift → **⋮ → Raw-Konfigurationseditor**, den Inhalt von `kiosk-tablet.yaml` bzw.
   `kiosk-smartphone.yaml` einfügen, speichern.
4. Ersetze die Entitäten durch deine eigenen. Sie stehen alle oben in der Datei:

   | Im Dashboard | Platzhalter |
   | --- | --- |
   | Ecobee-Thermostate | `climate.wohnzimmer`, `climate.flur`, `climate.samis_zimmer`, `climate.schlafzimmer` |
   | Klimaanlage | `climate.klimaanlage` |
   | Thermometer | `sensor.thermometer_wohnzimmer_temperatur`, `sensor.thermometer_schlafzimmer_temperatur` |
   | Heizung (Automation) | `automation.heizung` |
   | Licht Samis Zimmer | `light.samis_zimmer` |
   | Wetter | `weather.forecast_home` (Standard der Wetter-Integration Met.no) |

Wählst du eine andere Adresse, ersetze `/kiosk-tablet/` bzw. `/kiosk-smartphone/` in den `navigation_path`-Zeilen.

Bei der Klimaanlage gibt es die Modi **Kühlen** und **Aus**. Kennt deine Anlage für „an“ einen anderen Modus,
zum Beispiel `heat_cool` oder `auto`, ändere `hvac_modes` entsprechend.

### Kiosk Satellite einrichten

| Einstellung in Kiosk Satellite | Wert |
| --- | --- |
| Standard-Dashboard | `Kiosk Tablet` bzw. `Kiosk Smartphone` → Ansicht **Home** |
| Bildschirm und Audio → Bildschirm → Bildschirmausrichtung | **Querformat** |
| Home Assistant → Benutzeroberfläche → HA-Kioskmodus | an (Kopfzeile ausblenden und Seitenleiste ausblenden: an) |
| Home Assistant → Design | *Auto*, *Hell* oder *Dunkel*, je nachdem, welchen Modus das Display zeigen soll |
| Kioskmodus → Kioskmodus aktivieren | nach Wunsch, mit PIN |

**Optional: Wischen zwischen den Screens.** Unter **Navigation → Compass** kannst du die fünf Ansichten als Screens
anlegen und dann zwischen ihnen wischen. Die Navigationsleiste oben funktioniert unabhängig davon weiter.

**Tipp für den Kiosk-Modus:** Lege für das Display einen eigenen Home-Assistant-Benutzer **ohne
Administratorrechte** an und erstelle den Zugriffstoken für Kiosk Satellite mit diesem Benutzer. Dann führen die
Detaildialoge der Geräte nicht in die Einstellungen von Home Assistant.

**Tipp für das Tablet:** Wirkt alles zu groß oder zu klein, ändere in **Linear Kiosk Tablet** den Wert
`ha-font-size-scale` (zum Beispiel `"1.1"` oder `"1.3"`).

### Native Dashboard für Kiosk Satellite (Smartphone)

Kiosk Satellite kann Dashboards auch selbst zeichnen, ohne Home-Assistant-Oberfläche
([Native Dashboards](https://github.com/jxlarrea/kiosk-satellite/blob/main/docs/native-dashboards.md)).
Das geht schneller und braucht weniger Speicher. `kiosk-satellite/kiosk-smartphone-native.json` ist das
Smartphone-Dashboard in diesem Format, zum direkten Import in der App:

1. Die Datei aufs Smartphone kopieren (z. B. in *Downloads*).
2. In Kiosk Satellite: **Einstellungen → Native Dashboards → Import from file**, Datei wählen, Namen bestätigen.
   Alternativ im Browser über die Remote-Admin-Seite **Native Dashboards**.
3. Im Menü des neuen Dashboards **Set as default** wählen.

Die Datei enthält keine Entity-IDs. Kiosk Satellite sucht sich beim Import passende Entitäten aus deinem Home
Assistant, anhand von Wörtern im Namen, in der ID oder im Bereich:

| Karte | Sucht nach |
| --- | --- |
| Ecobee je Raum | Thermostat (`climate`) mit „wohnzimmer“, „flur“, „sami“ bzw. „schlaf“, jeder Raum ein eigenes |
| Klimaanlage | Thermostat mit „klima“, „aircon“ oder „cool“ |
| Thermometer Wohnzimmer/Schlafzimmer | Temperatursensor mit „wohnzimmer“ bzw. „schlaf“, bevorzugt mit „thermometer“, nicht vom Ecobee |
| Heizung | Automation mit „heiz“ oder „heating“ |
| Licht Samis Zimmer | Licht mit „sami“ oder „kinder“ |
| Wetter | Wetter-Entität, bevorzugt „forecast home“ |

Findet die App für Thermometer, Heizung oder Licht nichts Passendes, fehlt diese Karte. Prüfe die Auswahl nach dem
Import und tausche falsche Entitäten im Editor aus (Stift neben dem Dashboard, Karte antippen, **Entity**).

Aufbau wie im Home-Assistant-Dashboard, angepasst an die Karten von Kiosk Satellite:

- **Navigation** als Leiste am linken Rand, auf jedem Screen gleich.
- **Home:** Uhr mit Datum, Heizung (ein Tipp schaltet die Automation), Klimaanlage kompakt mit Solltemperatur und
  Kühlen/Aus, rechts Wetter mit Vorhersage für 4 Tage.
- **Räume:** links das Ecobee-Thermostat. Rechts in Wohnzimmer und Schlafzimmer der Thermometer-Verlauf über
  24 Stunden, Ist-Temperatur und Sollwert des Thermostats; in Flur und Samis Zimmer Temperatur und Sollwert,
  in Samis Zimmer zusätzlich das Licht mit Helligkeitsregler.

Das Layout passt bei 800 × 360 bis 915 × 412 Pixeln ohne Scrollen. Das habe ich mit den Rastermaßen aus dem Code
von Kiosk Satellite nachgerechnet, nicht in der App selbst angesehen.

Native Dashboards nutzen keine Home-Assistant-Themes. Für den Linear-Look stelle unter **Einstellungen → Native
Dashboards → User Interface** den **Background** auf die Farbe `#111212` (dunkel) bzw. `#f8f8f9` (hell).

## Schrift (optional)

Linear verwendet die Schrift **Inter**. Das Theme nutzt sie, wenn sie auf dem Gerät installiert ist, sonst die
Systemschrift (San Francisco, Segoe UI, Roboto). So lädst du Inter für alle Geräte nach:

**Einstellungen → Dashboards → ⋮ → Ressourcen → Ressource hinzufügen**

- URL: `https://rsms.me/inter/inter.css`
- Typ: *Stylesheet*

(Das Menü *Ressourcen* erscheint nur, wenn im Benutzerprofil der *Erweiterte Modus* eingeschaltet ist.)

## Was das Theme anpasst

- **Flächen:** Seitenleiste und Kopfzeile `#09090a`, Seite `#111212`, Karten `#161718` mit Rahmen `#232325`
  (hell: `#eeeeef`, `#f8f8f9`, `#ffffff`, Rahmen `#e3e3e3`)
- **Text:** `#e2e3e5` / `#949597` (hell: `#2f2f31` / `#5b5c5e`)
- **Akzent:** Indigo `#5e6ad2` inklusive aller Abstufungen für Buttons, Hinweise und Auswahlflächen
- **Formen:** Karten 10 px, Dialoge 12 px, Buttons 6 px, keine Schatten
- **Seitenleiste:** markierter Eintrag neutral hervorgehoben statt farbig, wie bei Linear
- **Zustandsfarben:** Rot, Grün, Gelb, Orange, Blau, Lila usw. aus der Linear-Palette (Lichter, Schlösser, Klima,
  Wetter, Diagramme)
- **Code-Editor:** Hintergrund und Syntaxfarben wie in Linear Dark bzw. Linear Light für VS Code

Getestet mit Home Assistant 2026.2 und 2026.12.

## Anpassen

Jede Farbe lässt sich direkt in `linear.yaml` ändern. Die Werte für hell und dunkel stehen unter `modes: light:` bzw.
`modes: dark:`, gemeinsame Werte (Schrift, Radien, Statusfarben) im Block darüber.
Beispiel für eckigere Karten:

```yaml
    ha-card-border-radius: 6px
```
