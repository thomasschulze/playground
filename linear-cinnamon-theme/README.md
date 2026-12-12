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
./install.sh dark            # dunkel, Ordner in Indigo
./install.sh dark lavender   # dunkel, Ordner in Lavendel
./install.sh light graphite  # hell, Ordner in Graphit
```

`install.sh` kopiert die Themes nach `~/.themes` und die Ordner-Icons nach `~/.icons`. Mit `dark` bzw. `light` stellt
es gleich alles um. Die Ordnerfarbe ist `indigo` (Standard), `lavender`, `graphite`, `mono` oder `keep` (Icons nicht
ändern). Ohne Argument wird nur kopiert, dann wählst du selbst aus:

**Systemeinstellungen → Themen → Erweiterte Einstellungen**, dort für **Fensterrahmen**, **Anwendungen** und
**Desktop** jeweils *Linear-Dark* oder *Linear-Light* und unter **Symbole** eine der *Linear-…*-Ordnerfarben.

Entfernen: `./install.sh remove`

## Ordner-Icons

Eigene Ordner-Icons im Linear-Stil: flach und rund, mit einer feinen Lichtkante und schlichten Linien-Symbolen wie in
der Linear-Oberfläche. Jeder Benutzerordner hat sein eigenes Symbol (Dokumente, Downloads, Musik, Bilder, Videos,
Schreibtisch, Persönlicher Ordner, Vorlagen, Öffentlich). Dazu kommen Symbole für Netzwerk, Zuletzt verwendet,
Gespeicherte Suche, Code, Git, Favoriten, Gesperrt, Spiele, Cloud und Archiv, in groß und als eigene 16-px-Fassung für
Listen und Seitenleisten.

| Icon-Theme | Farbe | passt zu |
| --- | --- | --- |
| **Linear-Indigo** | Linear-Akzent `#5e6ad2` | beiden Varianten |
| **Linear-Lavender** | helles Linear-Blau `#8ea5ff` | Linear-Dark |
| **Linear-Graphite** | neutrales Grau `#56575b` | Linear-Light |
| **Linear-Mono** | fast weiß `#e0e0e1` | Linear-Dark |

![Alle Ordnerfarben auf dunklem Grund](screenshots/ordner-uebersicht-dunkel.png)
![Alle Ordnerfarben auf hellem Grund](screenshots/ordner-uebersicht-hell.png)

| Dunkel + Indigo | Hell + Indigo |
| --- | --- |
| ![Nemo dunkel mit Indigo-Ordnern](screenshots/ordner-dunkel-indigo.png) | ![Nemo hell mit Indigo-Ordnern](screenshots/ordner-hell-indigo.png) |
| **Dunkel + Lavendel** | **Hell + Graphit** |
| ![Nemo dunkel mit Lavendel-Ordnern](screenshots/ordner-dunkel-lavender.png) | ![Nemo hell mit Graphit-Ordnern](screenshots/ordner-hell-graphite.png) |

Die Icon-Themes enthalten die Ordner und das Programm-Icon des Dateimanagers (Nemo) im Panel, im Menü und bei Alt-Tab.
Alle anderen Symbole (Programme, Dateitypen, Panel) kommen von **Mint-L**, und zwar zuerst aus der grauen Variante
*Mint-L-Grey*, damit nirgends das Mint-Grün auftaucht. Falls Mint-L nicht installiert ist:
`sudo apt install mint-l-icons`. Fehlt es ganz, springen Mint-Y(-Grey), Papirus oder Adwaita ein.

**Fertige Alternativen.** Von den 25 Ordnerfarben in Papirus liegt *indigo* (`#5c6bc0`) am nächsten am Linear-Akzent.
Der Unterschied ist aber noch sichtbar (Farbabstand ΔE ≈ 11). Umstellen lässt sich das mit dem separaten Skript
`papirus-folders` der Papirus-Entwickler: `papirus-folders -C indigo`.

Eigene Farben: die Tabelle `PALETTES` in `tools/folder_icons.py` erweitern und `python3 tools/folder_icons.py icons`
ausführen.

## Empfohlene Ergänzungen

**Schrift Inter.** Linear verwendet Inter:

```bash
sudo apt install fonts-inter
```

Danach unter **Systemeinstellungen → Schriftauswahl** die Standard-, Oberflächen- und Fenstertitelschrift auf *Inter*
stellen (Titel am besten *Inter Semi-Bold*).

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
mit Meson und hängt die Ergänzungen aus `extras/` an. Zum Schluss zeichnet `tools/folder_icons.py` die Ordner-Icons
nach `icons/`.

- **Farben ändern:** die Tabellen `DARK`, `LIGHT` und `ACCENT` oben in `tools/recolor.py`
- **Panel, Applets, Schieberegler:** `extras/cinnamon-*.css`, `extras/gtk-*-*.css`
- **Rundungen:** `RADIUS` in `tools/recolor.py` (Buttons 6 px, Fenster 8 px)

## Hinweise

- Getestet mit Cinnamon 6.0.4 (Ubuntu 24.04) in einer virtuellen X-Sitzung. Das Cinnamon-Stylesheet basiert auf Arcs
  neuestem Stand (Cinnamon 5.4) und lädt auch unter Cinnamon 6. Auf einem echten Linux Mint 22 ist es noch nicht
  ausprobiert.
- Programme mit **libadwaita** (z. B. neuere GNOME-Apps) lassen sich nicht umfärben. Sie folgen nur hell oder dunkel.
  `install.sh dark|light` stellt diese Vorgabe passend ein.
- Die Ordner-Icons sind in Nemo unter Cinnamon getestet. Mint-L war im Test nicht installiert, dort sprang Papirus
  für die übrigen Symbole ein.
- Lizenz: GPL-3.0, wie Arc (siehe `LICENSE`). „Linear“ ist eine Marke der Linear Orbit, Inc. Dieses Theme ist ein
  inoffizielles, nur optisch angelehntes Projekt.
