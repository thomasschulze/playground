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
| **Linear Kiosk** | wie **Linear**, aber mit engeren Abständen für kleine Kiosk-Bildschirme |

Alle vier stecken in einer Datei: `themes/linear.yaml`.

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

## Kiosk-Dashboard für Smartphone im Querformat (Kiosk Satellite)

`dashboards/kiosk-smartphone.yaml` ist ein fertiges Dashboard für ein Smartphone im Querformat, das mit
[Kiosk Satellite](https://github.com/jxlarrea/kiosk-satellite) als Wanddisplay läuft. Es hat fünf Screens:
**Start**, **Licht**, **Klima**, **Medien** und **Sicherheit**.

| Start | Licht |
| --- | --- |
| ![Kiosk Start](screenshots/kiosk-dunkel-start.png) | ![Kiosk Licht](screenshots/kiosk-dunkel-licht.png) |
| ![Kiosk Klima](screenshots/kiosk-dunkel-klima.png) | ![Kiosk Medien](screenshots/kiosk-dunkel-medien.png) |

![Kiosk Start hell](screenshots/kiosk-hell-start.png)

- **Kein Scrollen:** Jeder Screen passt auf einen Bildschirm. Getestet mit 800 × 360 und 915 × 412 Pixeln, das
  entspricht gängigen Android-Smartphones im Querformat.
- **Funktioniert im Kiosk-Modus:** Oben in jedem Screen ist eine eigene Navigationsleiste. Sie braucht weder die
  Kopfzeile noch die Tabs von Home Assistant und funktioniert deshalb auch, wenn Kiosk Satellite beides ausblendet.
- **Kompaktes Theme:** Das Dashboard nutzt das Theme **Linear Kiosk** mit engeren Abständen, eingestellt pro
  Ansicht. Der Rest von Home Assistant behält dein normales Theme.
- **Nur Standardkarten:** Uhr, Wetter, Kacheln mit Reglern, Mediensteuerung und Kamerabild. Es braucht keine
  Zusatzkarten aus HACS.

### Dashboard anlegen

1. `themes/linear.yaml` wie oben installieren (enthält auch **Linear Kiosk**).
2. **Einstellungen → Dashboards → Dashboard hinzufügen → Neues Dashboard von Grund auf**, Titel z. B.
   „Kiosk Smartphone“, Adresse `kiosk-smartphone`.
3. Dashboard öffnen → Stift → **⋮ → Raw-Konfigurationseditor**, den Inhalt von `kiosk-smartphone.yaml` einfügen,
   speichern.
4. Die Entitäten stammen aus der Demo-Integration. Ersetze sie durch deine eigenen, entweder direkt im YAML oder über
   den Kartendialog.

Wählst du eine andere Adresse als `kiosk-smartphone`, ersetze `/kiosk-smartphone/` in den `navigation_path`-Zeilen.

### Kiosk Satellite einrichten

| Einstellung in Kiosk Satellite | Wert |
| --- | --- |
| Standard-Dashboard | `Kiosk Smartphone` → Ansicht **Start** |
| Bildschirm und Audio → Bildschirm → Bildschirmausrichtung | **Querformat** |
| Home Assistant → Benutzeroberfläche → HA-Kioskmodus | an (Kopfzeile ausblenden und Seitenleiste ausblenden: an) |
| Home Assistant → Design | *Auto*, *Hell* oder *Dunkel*, je nachdem, welchen Modus das Display zeigen soll |
| Kioskmodus → Kioskmodus aktivieren | nach Wunsch, mit PIN |

**Optional: Wischen zwischen den Screens.** Unter **Navigation → Compass** kannst du die fünf Ansichten als Screens
anlegen und dann zwischen ihnen wischen. Die Navigationsleiste oben funktioniert unabhängig davon weiter.

**Tipp für den Kiosk-Modus:** Lege für das Display einen eigenen Home-Assistant-Benutzer **ohne
Administratorrechte** an und erstelle den Zugriffstoken für Kiosk Satellite mit diesem Benutzer. Dann führen die
Detaildialoge der Geräte nicht in die Einstellungen von Home Assistant.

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

Getestet mit Home Assistant 2026.2.

## Anpassen

Jede Farbe lässt sich direkt in `linear.yaml` ändern. Die Werte für hell und dunkel stehen unter `modes: light:` bzw.
`modes: dark:`, gemeinsame Werte (Schrift, Radien, Statusfarben) im Block darüber.
Beispiel für eckigere Karten:

```yaml
    ha-card-border-radius: 6px
```
