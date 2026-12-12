# Linear-Theme für Linux Mint Cinnamon

Ein ruhiges, flaches Desktop-Theme im Stil von [Linear](https://linear.app) und dem
[Linear-Theme von shadcnblocks](https://www.shadcnblocks.com/theme/linear): fast schwarze bzw. fast weiße
Flächen, feine Rahmen statt Schatten, runde Ecken und ein einziger Akzent in Linear-Indigo `#5e6ad2`.

Es gibt zwei Varianten, **Linear-Dark** und **Linear-Light**. Jede umfasst:

| Teil | Was gestylt wird |
| --- | --- |
| **Cinnamon** (Desktop) | Panel, Startmenü, Applets, Kalender, Benachrichtigungen, Lautstärke-OSD, Alt-Tab, Dialoge |
| **GTK 3** (Anwendungen) | Nemo, Xed, Xviewer, Systemeinstellungen und die meisten anderen Mint-Programme |
| **GTK 4 / GTK 2** | ältere und neuere Programme, soweit sie Themes zulassen |
| **Fensterrahmen** (Muffin) | Titelleisten und Fensterknöpfe |

| Dunkel | Hell |
| --- | --- |
| ![Menü dunkel](screenshots/dunkel-menue.png) | ![Menü hell](screenshots/hell-menue.png) |
| ![Kalender dunkel](screenshots/dunkel-kalender.png) | ![Kalender hell](screenshots/hell-kalender.png) |
| ![GTK-Widgets dunkel](screenshots/dunkel-gtk.png) | ![GTK-Widgets hell](screenshots/hell-gtk.png) |

## Installation

```bash
git clone https://github.com/thomasschulze/playground.git
cd playground/linear-cinnamon-theme
./install.sh dark      # oder: ./install.sh light
```

`install.sh` kopiert beide Themes nach `~/.themes` und stellt mit `dark` bzw. `light` gleich alle drei Theme-Teile um.
Ohne Argument wird nur kopiert. Dann wählst du das Theme selbst aus:

**Systemeinstellungen → Themen → Erweiterte Einstellungen**, und dort für **Fensterrahmen**, **Anwendungen** und
**Desktop** jeweils *Linear-Dark* oder *Linear-Light*.

Entfernen: `./install.sh remove`

## Empfohlene Ergänzungen

**Schrift Inter.** Linear verwendet Inter:

```bash
sudo apt install fonts-inter
```

Danach unter **Systemeinstellungen → Schriftauswahl** die Standard-, Oberflächen- und Fenstertitelschrift auf *Inter*
stellen (Titel am besten *Inter Semi-Bold*).

**Symbole.** Neutrale Symbole passen am besten, z. B. *Mint-Y-Grey* oder *Papirus*.

**Hintergrund.** Ein schlichter, dunkler Verlauf in Indigo (`#2a2f6b` → `#09090a`) oder ein helles Grau
(`#f8f8f9`) passt zur Linear-Optik.

## Die Farben

| Rolle | Dunkel | Hell |
| --- | --- | --- |
| Panel, Titelleiste | `#09090a` | `#eeeeef` |
| Fensterhintergrund | `#111212` | `#f8f8f9` |
| Listen, Eingabefelder | `#161718` | `#ffffff` |
| Rahmen | `#232325` | `#e3e3e3` |
| Text | `#e2e3e5` | `#2f2f31` |
| Text, gedämpft | `#949597` | `#5b5c5e` |
| Akzent | `#5e6ad2` | `#5e6ad2` |
| Links | `#8ea5ff` | `#3f60d9` |
| Fehler, Warnung, Erfolg | `#f34e52` · `#ff7235` · `#26a544` | `#e1243a` · `#ff7235` · `#26a544` |

Die Werte stammen aus dem offiziellen [Linear-Theme für VS Code](https://github.com/linear/linear-vscode-theme), wie im
[Linear-Theme für Home Assistant](../linear-ha-theme) in diesem Repository. Die shadcnblocks-Seite selbst ließ sich beim
Bauen nicht automatisiert auslesen (Bot-Schutz). Abweichungen in einzelnen Farbstufen gegenüber dem
shadcnblocks-Theme sind deshalb möglich.

Wie bei Linear sind Hover- und Auswahlflächen im Panel und Menü neutral grau. Der Akzent markiert nur Zustände: aktive
Fenster, Häkchen, Schalter, Fokus und den heutigen Tag.

## Selbst bauen und anpassen

Die fertigen Themes liegen in `themes/`. Sie werden aus dem Quellcode von
[Arc](https://github.com/jnsh/arc-theme) (Version 20221218) erzeugt:

```bash
sudo apt install meson ninja-build sassc inkscape libglib2.0-bin python3-pil
./build.sh
```

`build.sh` lädt die Arc-Quellen (mit Prüfsumme), setzt mit `tools/recolor.py` die Linear-Farben und -Formen ein, baut
mit Meson und hängt die Ergänzungen aus `extras/` an.

- **Farben ändern:** die Tabellen `DARK`, `LIGHT` und `ACCENT` oben in `tools/recolor.py`
- **Panel, Applets, Schieberegler:** `extras/cinnamon-*.css`, `extras/gtk-*-*.css`
- **Rundungen:** `RADIUS` in `tools/recolor.py` (Buttons 6 px, Fenster 8 px)

## Hinweise

- Getestet mit Cinnamon 6.0.4 (Ubuntu 24.04) in einer virtuellen X-Sitzung. Das Cinnamon-Stylesheet basiert auf Arcs
  neuestem Stand (Cinnamon 5.4) und lädt auch unter Cinnamon 6. Auf einem echten Linux Mint 22 ist es noch nicht
  ausprobiert.
- Programme mit **libadwaita** (z. B. neuere GNOME-Apps) lassen sich nicht umfärben. Sie folgen nur hell oder dunkel.
  `install.sh dark|light` stellt diese Vorgabe passend ein.
- Lizenz: GPL-3.0, wie Arc (siehe `LICENSE`). „Linear“ ist eine Marke der Linear Orbit, Inc. Dieses Theme ist ein
  inoffizielles, nur optisch angelehntes Projekt.
