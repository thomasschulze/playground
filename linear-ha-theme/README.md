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

Alle drei stecken in einer Datei: `themes/linear.yaml`.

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
