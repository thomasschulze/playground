# Home Assistant Kiosk-Dashboard (Smartphone, Querformat)

Ein Dashboard für ein Handy, das im Querformat als Wandpanel/Satellit im
Kiosk-Modus läuft.

## Das Problem mit dem Standard-Layout

Im Kiosk-Modus ist der HA-Header ausgeblendet. Damit fehlen die View-Tabs und
der Zurück-Pfeil von Unteransichten (Subviews). Wer einmal in einen Bereich
gewechselt ist, kommt nicht mehr zurück auf Home.

## Screenshots

Aufgenommen in Home Assistant 2026.2 mit Demo-Werten, bei 915 × 412 px
(Smartphone im Querformat).

| Home | Wohnen |
|---|---|
| ![Home](screenshots/home.png) | ![Wohnen](screenshots/wohnen.png) |
| **Küche** | **Schlafen** |
| ![Küche](screenshots/kueche.png) | ![Schlafen](screenshots/schlafen.png) |
| **Klima** | |
| ![Klima](screenshots/klima.png) | |

## Die Lösung

```
┌──────┬──────────────────────────┬──────────────────────────┐
│ 🏠   │  Überschrift + Badges    │  Überschrift             │
│ Home │  ┌────────┐ ┌────────┐   │  ┌────────────────────┐  │
│ 🛋   │  │ Tile   │ │ Tile   │   │  │ Media / Geräte     │  │
│Wohnen│  └────────┘ └────────┘   │  └────────────────────┘  │
│ 🍴   │  ┌────────┐ ┌────────┐   │  ┌────────────────────┐  │
│Küche │  │ Tile   │ │ Tile   │   │  │ Tile               │  │
│ 🛏   │  └────────┘ └────────┘   │  └────────────────────┘  │
│Schlaf│  ┌───────────────────┐   │                          │
│ 🌡   │  │ Rollladen         │   │                          │
│Klima │  └───────────────────┘   │                          │
└──────┴──────────────────────────┴──────────────────────────┘
 84 px            Inhalt links              Inhalt rechts
```

- **Eine feste Navigationsleiste links auf jeder Ansicht.** „Home“ ist von
  überall einen Tipp entfernt, ganz ohne HA-Header. Am Daumen bleibt sie auch
  beim Halten des Handys gut erreichbar.
- **Keine Subviews.** Alle Bereiche sind normale Ansichten mit eigener
  Navigation. Es gibt also nichts, aus dem man nicht mehr herauskommt.
- **Eine Ansicht = ein Bildschirm.** Jede Ansicht ist so gebaut, dass sie ohne
  Scrollen in ca. 800–930 × 360–412 px passt. Damit verschwindet auch die Navigation nie aus
  dem Bild.
- **Die Navigation ist nur einmal definiert** (YAML-Anker `&nav` / `*nav`).
  Ein neuer Bereich muss also nur an einer Stelle eingetragen werden.
- Bis auf `layout-card` nur Standard-Karten (Tile, Heading, Button,
  Weather, Media-Control).

## Installation

1. **HACS → Frontend → „layout-card“** (von thomasloven) installieren und den
   Browser bzw. die Kiosk-App neu laden.
2. **Dashboard anlegen.** Dafür gibt es zwei Wege:

   **A) YAML-Modus (empfohlen, der Anker `*nav` bleibt erhalten).**
   Die Datei `kiosk-querformat.yaml` nach `/config/dashboards/` kopieren und in
   der `configuration.yaml` eintragen:
   ```yaml
   lovelace:
     dashboards:
       dashboard-kiosk:
         mode: yaml
         title: Kiosk
         icon: mdi:tablet-dashboard
         show_in_sidebar: true
         filename: dashboards/kiosk-querformat.yaml
   ```
   Danach Home Assistant neu starten.

   **B) Über die Oberfläche.**
   *Einstellungen → Dashboards → Dashboard hinzufügen → „Neu beginnen“*, als
   URL `dashboard-kiosk` vergeben. Anschließend das Dashboard öffnen,
   *Bearbeiten → ⋮ → Raw-Konfigurationseditor* wählen und den Inhalt der YAML-Datei
   einfügen. Beim Speichern werden die Anker aufgelöst. Spätere Änderungen an
   der Navigation müssen dann in jeder Ansicht einzeln gemacht werden.

3. **Entitäten anpassen.** Alle `light.…`, `sensor.…`, `climate.…` usw. sind
   Platzhalter. Ersetze sie per Suchen & Ersetzen durch deine eigenen
   Entitäten. Karten, die du nicht brauchst, kannst du einfach löschen.
4. **Startseite der Kiosk-App** auf
   `http://<home-assistant>:8123/dashboard-kiosk/home` setzen.

> Wenn du eine andere Dashboard-URL als `dashboard-kiosk` verwendest, musst du
> die `navigation_path`-Einträge im `&nav`-Block entsprechend anpassen.

## Anpassen

**Einen Bereich hinzufügen:**
1. Im `&nav`-Block einen weiteren `button` mit `navigation_path` eintragen.
2. Eine neue View mit `layout: *layout` und `- *nav` als erster Karte anlegen.
   Am einfachsten kopierst du dafür eine bestehende View.

Bei mehr als **5–6 Einträgen** wird die Leiste im Querformat zu hoch. Dann
`icon_height` auf `22px` setzen oder bei den Buttons `show_name: false`
verwenden, sodass nur Icons angezeigt werden.

**Zu viel Inhalt für einen Bildschirm?** Teile den Bereich lieber auf zwei
Ansichten auf (z. B. „Wohnen“ und „Medien“), statt scrollen zu müssen.

**Breite der Leiste** steht unter `grid-template-columns: 84px …` im
`&layout`-Block.

## Header und Seitenleiste ausblenden

- **Seitenleiste:** Auf dem Kiosk-Gerät im HA-Profil (unten links auf den
  Benutzernamen tippen) die Option **„Seitenleiste immer ausblenden“**
  aktivieren. Sonst bleibt bei ca. 900 px Breite links eine leere oder
  eingeklappte Leiste stehen. Diese Einstellung gilt nur für das jeweilige
  Gerät bzw. den Browser.

- **Header:** Blendet die Kiosk-App den HA-Header nicht selbst aus, hilft
  das HACS-Plugin **kiosk-mode**. Der passende `kiosk_mode:`-Block steht bereits oben in der
  YAML. Ohne das Plugin wird er von Home Assistant ignoriert.
- Alternativ kannst du `?kiosk` an die URL anhängen. Das funktioniert
  ebenfalls nur mit kiosk-mode.

## Tipp: Automatisch zurück zu Home

Viele Kiosk-Apps haben eine Option wie *„Nach Inaktivität Start-URL
laden“* (z. B. Fully Kiosk: *Web Auto Reload → Reload on Idle*). Mit der
Startseite `…/dashboard-kiosk/home` springt das Panel dann nach X Sekunden
selbst zurück. Wenn **browser_mod** (HACS) installiert ist, geht das auch per
Automation mit `browser_mod.navigate`.
