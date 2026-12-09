# Plan: BMW E39 520i Touring (M54, Siemens MS43) – OBD über Bluetooth mit eigener Android-App

> Ziel: Fehlerspeicher **aller** Steuergeräte komplett auslesen (und löschen), dazu ein Live-Dashboard mit den
> wichtigen Motordaten. Daten kommen über einen Bluetooth-OBD-Adapter aufs Handy.
>
> **Entscheidung (Stand jetzt):** Den **Fehlerspeicher** übernimmt die fertige App **Deep OBD**. Die eigene App
> **E39 Dash** (in diesem Ordner) ist **nur das Live-Dashboard**. Beide nutzen denselben Adapter, aber nicht
> gleichzeitig: Der Adapter kann immer nur mit einer App verbunden sein.

---

## 1. Das Fahrzeug

| Merkmal | Wert |
|---|---|
| Modell | BMW E39 Touring, Baujahr 2002 (Facelift) |
| 170 PS (125 kW) | **520i, Motor M54B22** (2,2 l Reihensechszylinder). 192 PS wäre der 525i (M54B25), 231 PS der 530i (M54B30). |
| Motorsteuerung (DME) | **Siemens MS43**, bei allen M54 gleich. Deine Vermutung stimmt also. |
| Diagnoseprotokoll | **BMW DS2** über K-Line (9600 Baud, 8 Datenbits, **gerade Parität (even)**, 1 Stoppbit) |
| Generisches OBD2 | ISO 9141-2 über K-Line (nur DME, nur abgasrelevante Daten) |
| Diagnosebuchse | OBD2-Buchse im Fahrerfußraum unter dem Armaturenbrett (hinter Abdeckung), zusätzlich die runde 20-polige Buchse im Motorraum |

**Check:** Im Fahrzeugschein unter Feld P.2 steht die Leistung. 125 kW bedeutet 520i.

---

## 2. Das Wichtigste vorweg: Es gibt zwei „Diagnosesprachen“

### a) Generisches OBD2 (ISO 9141-2)
- Spricht **jeder** billige ELM327-Adapter.
- Damit erreichst du **nur die DME**, und nur das gesetzlich vorgeschriebene Minimum:
  - Fehlercodes nur als P-Codes (P0xxx), und nur die abgasrelevanten
  - Live-Daten: Drehzahl, Kühlmitteltemperatur, Last, Ansauglufttemperatur, Luftmasse, Drosselklappe,
    Lambdasonden, Kurz- und Langzeit-Gemischkorrektur, Zündzeitpunkt, Geschwindigkeit, Readiness
- **Für den kompletten Fehlerspeicher reicht das nicht.**

### b) BMW-eigenes DS2-Protokoll
- So spricht die BMW-Werkstatt (INPA/EDIABAS) mit dem E39.
- Damit erreichst du **alle Steuergeräte**: DME, Getriebe, ABS/DSC, Airbag, Kombi, Licht, Klima, Wegfahrsperre usw.
- Der Fehlerspeicher ist **vollständig**: BMW-Fehlercodes mit Fehlerart (sporadisch/aktuell, Kurzschluss/Unterbrechung),
  Häufigkeit und Umweltbedingungen (km-Stand, Temperatur, Drehzahl beim Auftreten).
- Es gibt **deutlich mehr Live-Daten**: Laufunruhe pro Zylinder, VANOS Soll/Ist, Klopfregelung pro Zylinder, Gemischadaptionen usw.
- **Ein normaler ELM327 kann DS2 nicht**: Er beherrscht die gerade Parität (8E1) nicht und kennt das Protokoll nicht.

**Die App muss also DS2 sprechen, und der Adapter muss rohe K-Line mit 9600 8E1 können.**

---

## 3. Welchen Adapter kaufen?

### ✅ Empfehlung A: Deep-OBD-Bluetooth-Adapter für BMW E-Serie (mit fester Brücke Pin 7 + 8)
- Das ist ein ELM327-Adapter (PIC18F25K80) mit **Open-Source-Ersatzfirmware** aus dem Projekt *EdiabasLib*
  (uholeschak). Die Firmware kann K-Line mit DS2, KWP2000 und D-CAN.
- Vorprogrammierte Versionen werden ausdrücklich für **E36, E38, E39, E46, E52, E53, E83, E85, E86** angeboten,
  mit fest verbundenem **Pin 7 + 8**.
- **Warum Pin 7 + 8?** Beim E39 hängen die Steuergeräte auf zwei K-Leitungen. Ohne Brücke siehst du nur einen
  Teil der Module. Laut Doku ist die Brücke für DS2-Fahrzeuge Pflicht.
- **Großer Vorteil:** Mit der kostenlosen App **„Deep OBD“** (Android) funktioniert der Adapter sofort.
  Damit hast du den kompletten Fehlerspeicher schon am ersten Tag, noch bevor deine eigene App fertig ist.
  Gleichzeitig dient Deep OBD als Referenz beim Entwickeln.
- Das Adapterprotokoll ist offen dokumentiert (GitHub, ediabaslib), deine App kann also direkt damit reden.
- Bezugsquellen: über die Deep-OBD- und EdiabasLib-Seiten verlinkt, teilweise auch auf eBay.
  Beim Kauf darauf achten, dass **„BMW E-Serie / Pin 7+8“** und **„Deep OBD Firmware“** dabeisteht.

### 🔧 Alternative B: Selbstbau mit ESP32 und K-Line-Transceiver (volle Kontrolle, ca. 20 € Teile)
- **ESP32 (klassisch, z. B. ESP32-WROOM-32)**. Nur der klassische ESP32 kann Bluetooth Classic (SPP) *und* BLE.
  S3 und C3 können **kein** Bluetooth Classic.
- **K-Line-Transceiver**: L9637D (alternativ MC33290 oder Si9241), 510-Ω-Pull-up auf 12 V an der K-Line
- OBD2-Stecker: Pin 16 = +12 V (Dauerplus), Pin 4/5 = Masse, **Pin 7 + Pin 8 zusammen** = K-Line
- Spannungsregler 12 V → 3,3 V (Buck-Wandler, kein Linearregler wegen der Wärme), Verpolungsschutz, TVS-Diode
- UART direkt mit `SERIAL_8E1` bei 9600 Baud, damit ist DS2 trivial.
- Die Firmware ist eine simple Bridge: Bluetooth ↔ UART. Optional sortiert sie gleich die Telegramme
  und filtert das K-Line-Echo heraus.
- Gut, wenn du Spaß am Löten hast und auf Firmware-Ebene alles selbst bestimmen willst.

### 🔌 Fallback C: „K+DCAN“-USB-Kabel mit Schalter und USB-OTG
- Kabelgebunden, nicht Bluetooth. Funktioniert mit FTDI-Chip auch am Android-Handy (OTG) und am Laptop mit INPA.
- Schalter auf „Pin 7+8 verbunden“ stellen. Achtung vor Kabeln mit gefälschtem FT232R-Chip.

### ❌ Nicht kaufen (für dein Ziel)
- **Billige ELM327 „v2.1“-Klone** (blau, Mini): können nur generisches OBD2, kein DS2. Viele haben einen schlechten Chip.
- **Adapter für die BimmerCode/BimmerLink-Welt bzw. reine D-CAN-Adapter**: Die zielen auf neuere BMW mit CAN-Diagnose
  (ab ca. 2007). Der E39 hat K-Line.
- STN-basierte Profi-Adapter (z. B. OBDLink) sind super für generisches OBD2, aber nicht die richtige Wahl für DS2 am E39.

> **Kaufempfehlung kurz:** Deep-OBD-Bluetooth-Adapter „BMW E-Serie, Pin 7+8“. Wenn du basteln willst, zusätzlich
> den ESP32-Selbstbau als eigenes Nebenprojekt.

---

## 4. Welche Steuergeräte hat ein E39 (2002) typischerweise? (je nach Ausstattung)

| Steuergerät | Funktion | DS2-Adresse (typisch) |
|---|---|---|
| DME MS43 | Motor | 0x12 |
| EGS (GS20) | Automatikgetriebe (falls vorhanden) | 0x32 |
| ABS/ASC bzw. DSC III | Bremsen / Stabilität | 0x56 |
| MRS | Airbag | 0xA4 |
| IKE | Kombiinstrument | 0x80 |
| LCM | Lichtmodul | 0xD0 |
| GM / ZKE | Grundmodul, Zentralverriegelung, Fenster | 0x00 |
| IHKA | Klimaautomatik | 0x5B |
| EWS III | Wegfahrsperre | 0x44 |
| PDC, LWS, SM, RDC, Radio/Navi, MFL … | je nach Ausstattung | diverse |

> Die Adressen bitte in Phase 3 per **Bus-Scan** verifizieren: alle Adressen mit Ident-Anfrage abklopfen und
> notieren, wer antwortet. Auch die Deep-OBD-App zeigt die gefundenen Steuergeräte an.

---

## 5. Welche Daten liefert die Siemens MS43 über DS2?

*Die genaue Liste hängt vom Softwarestand ab. Die Referenz ist die BMW-Steuergerätebeschreibung (SGBD)
für die MS43 bzw. die Jobs/Ergebnisse, die Deep OBD und INPA anzeigen.*

### Motor-Grunddaten
- Drehzahl, Leerlauf-Soll-Drehzahl
- Kühlmitteltemperatur, Kühleraustrittstemperatur (der M54 hat ein **kennfeldgesteuertes Thermostat**)
- Ansauglufttemperatur, Umgebungstemperatur
- Öltemperatur (soweit über die DME verfügbar)
- Batteriespannung
- Fahrgeschwindigkeit

### Luft / Last / Einspritzung
- Luftmasse (HFM) in kg/h
- Drosselklappenwinkel (elektronische Drosselklappe EDK), Pedalwertgeber 1 + 2
- Einspritzzeit, Last, Momentanverbrauch
- DISA-Klappe (Schaltsaugrohr) Status

### Gemisch / Lambda – extrem nützlich beim M54!
- Lambdasonden vor Kat (Bank 1 + 2), Spannung bzw. Lambdawert
- Lambdasonden nach Kat (Bank 1 + 2)
- Lambda-Integratoren (kurzfristige Regelung)
- **Gemischadaptionen additiv/multiplikativ** pro Bank. Daran erkennst du **Falschluft**, den Klassiker beim
  M54: Kurbelgehäuseentlüftung (KGE) und Ansaugdichtungen.

### Zündung / Verbrennung
- Zündwinkel
- **Klopfregelung: Zündwinkelrücknahme pro Zylinder (1–6)**
- **Laufunruhe pro Zylinder (1–6)**: Frühwarnung für Zündspulen, Kerzen und Einspritzdüsen

### VANOS (Doppel-VANOS)
- Einlass-Nockenwelle Soll/Ist
- Auslass-Nockenwelle Soll/Ist
- Daran siehst du verschlissene VANOS-Dichtungen oder hängende Magnetventile.

### Sonstiges / Status
- E-Lüfter-Ansteuerung, Tankentlüftung, Sekundärluft, Klimakompressor-Anforderung
- Readiness / Diagnosestatus der Abgasüberwachung
- Adaptionswerte (Leerlauf, Drosselklappe) und deren Rücksetzung

### Andere Steuergeräte (Beispiele)
- **EGS**: Getriebeöltemperatur, eingelegter Gang, Wandlerschlupf, Adaptionen
- **DSC/ABS**: Raddrehzahlen einzeln, Lenkwinkel, Querbeschleunigung (DSC III)
- **IKE**: km-Stand, Tankinhalt (Liter, beide Hälften), Außentemperatur, Service-Intervall
- **LCM**: Lampenausfälle, Spannungen

### Fehlerspeicher (jedes Steuergerät)
- Fehlerort (Code), Fehlerart (vorhanden/sporadisch, Kurzschluss gegen Plus/Masse, Unterbrechung, unplausibel)
- Häufigkeitszähler
- Umweltbedingungen, z. B. km-Stand, Kühlmitteltemperatur, Drehzahl, Spannung zum Zeitpunkt des Fehlers
- Fehlerspeicher **löschen**

> **Geschwindigkeit:** DS2 bei 9600 Baud schafft nur wenige Anfragen pro Sekunde. Die MS43 kann aber einen
> **Statusblock** mit vielen Werten in einer Antwort liefern. So sind realistisch etwa 5–10 Aktualisierungen
> pro Sekunde für das Dashboard drin. Einzelwerte außerhalb des Blocks sind deutlich langsamer.

---

## 6. Das DS2-Protokoll in Kürze

```
Anfrage:  [Adresse] [Länge gesamt] [Kommando] [Daten …] [XOR-Prüfsumme über alle Bytes davor]
Antwort:  [Adresse] [Länge gesamt] [Status 0xA0 = OK] [Daten …] [XOR-Prüfsumme]
```

- Beispiel Ident-Anfrage an die DME: `12 04 00 16` (0x12 ^ 0x04 ^ 0x00 = 0x16)
- Typische Kommandos (gegen Referenz-Logs prüfen!): `0x00` Ident, `0x04` Fehlerspeicher lesen,
  `0x05` Fehlerspeicher löschen, `0x0B` Statusblock/Messwerte
- **K-Line ist eine einzige Leitung**: Jedes gesendete Byte kommt als **Echo** zurück und muss verworfen werden
  (macht teilweise schon die Adapter-Firmware).
- Status `0xA0` heißt OK, `0xA1` „busy“, `0xA2` „Parameter falsch“, `0xFF` „Kommando unbekannt“ (Erfahrungswerte).
- **Decodierung:** Die Antworten sind Rohbytes. Fehlertexte und Umrechnungsformeln (Faktor/Offset) stehen in den
  Tabellen der SGBD-Dateien (z. B. `FORTTEXTE`, `FARTTEXTE`).
  - **Rechtlich:** SGBD-Dateien gehören BMW und dürfen nicht weiterverteilt werden. Für den Privatgebrauch kannst du
    sie aus einer eigenen INPA/EDIABAS-Installation nutzen. Alternative: eigene Fehlercode-Tabelle aus
    Community-Dokumentationen und eigenen Messungen pflegen.

### Strategie, um an die genauen Telegramme zu kommen
1. Deep OBD auf dem Handy nutzen. Die App kann Trace-/Log-Dateien schreiben, in denen die gesendeten und
   empfangenen Bytes stehen.
2. Die Logs dienen als **Testfälle**: Anfrage X liefert Antwort Y, und Y muss in der eigenen App zu Wert Z werden.
3. Alternativ bzw. ergänzend: EdiabasLib ist Open Source (C#). Dort sieht man, wie Jobs in Telegramme übersetzt werden.

---

## 7. Architektur der Android-App

Umgesetzt in `app/` (Details in [README.md](README.md)): Kotlin, Jetpack Compose (Material 3), Coroutines/Flow,
androidx Lifecycle (ViewModel, `collectAsStateWithLifecycle`, `LifecycleService`), manuelle Dependency Injection
über `AppContainer`, kein Netzwerkzugriff.

```
feature/ (Compose-Screens: Verbinden, Dashboard)   core/ui/ (Theme nach Linear-DESIGN.md, Bausteine)
        │  nur Werte + Callbacks
app/ (MainActivity, DashViewModel, AppContainer = Composition Root)
        │
session/ LiveDataSession ── service/ LiveDataService (Foreground, Bildschirm aus)
        │
diagnostics/ poll (Ds2Client = serielle Warteschlange, DmePoller) · ms43 (Kanaltabelle, Decoder)
             ds2 (Telegramme, XOR) · link (DeepObd, Raw K-Line, Simulation) · io (ByteStream-Port)
        │
bluetooth/ RFCOMM/SPP-Socket als ByteStream            domain/ (Kanäle, Snapshot, Warnregeln, Zustände)
```

- Protokoll, Domäne und Session sind reines Kotlin ohne Android-Typen (per Test geprüft).
- Die Byte-Positionen der MS43 stehen an genau einer Stelle (`Ms43Channels`), jeweils mit Prüfstand
  „gegengeprüft“ oder „nur SGBD“. Unbestätigte Werte zeigt das Dashboard als „ungeprüft“ an.
- Ein Demo-Modus spielt eine echte MS43-Aufzeichnung animiert ab, damit sich die App ohne Auto testen lässt.

---

## 8. Dashboard-Entwurf

**Seite 1 – „Fahren“ (große Kacheln, Querformat, dunkles Theme)**
- Kühlmitteltemperatur (mit Ampel: < 70 °C kalt, 85–105 °C normal, > 110 °C Warnung)
- Öltemperatur (falls verfügbar)
- Batteriespannung (Motor an: 13,8–14,5 V normal)
- Drehzahl
- Momentanverbrauch
- Ansauglufttemperatur

**Seite 2 – „Motor-Gesundheit“**
- Balkendiagramm **Laufunruhe Zylinder 1–6**
- Balkendiagramm **Klopf-Zündwinkelrücknahme Zylinder 1–6**
- Gemischadaption additiv/multiplikativ Bank 1/2, mit Hinweis „möglicher Falschluftverdacht“ bei auffälligen Werten
- VANOS Einlass/Auslass: Soll/Ist als Linie über Zeit
- Lambdasonden vorne/hinten als Live-Graph

**Fehlerspeicher:** nicht in E39 Dash, sondern in der App **Deep OBD** (alle Steuergeräte, Texte, Löschen).

**Seite 4 – „Aufzeichnung“**
- Fahrt aufzeichnen (ausgewählte Werte mit Zeitstempel) und als CSV exportieren
- Historie: Fehlerspeicher-Stände über die Zeit vergleichen

**Warnungen (optional)**: Benachrichtigung bzw. Ton bei Überhitzung, Unterspannung oder neuem Fehler.

---

## 9. Umsetzungsplan in Phasen

| Phase | Inhalt | Status |
|---|---|---|
| **0** | Fahrzeug prüfen (520i, MS43), Deep-OBD-Adapter kaufen, **Deep OBD installieren**, Fehlerspeicher aller Steuergeräte sichern | offen (Adapter bestellen) |
| **1** | Dashboard-App: Bluetooth-Verbindung, DS2-Protokoll, MS43-Statusblöcke `0B 03` und `0B 90`, Seiten „Fahren“ und „Motor“, Warnschwellen, Demo-Modus, Foreground-Service | **erledigt** (ungetestet am Auto) |
| **2** | Am Auto prüfen: Deep-OBD-Rahmung, Werte gegen Deep OBD/INPA vergleichen, „ungeprüfte“ Kanäle bestätigen | offen |
| **3** | Aufzeichnung (CSV-Export), Verlaufsgrafen, Warnton/Benachrichtigung bei Überhitzung | offen |
| **4** | Optional: ESP32-Eigenbau-Adapter, weitere Steuergeräte (EGS, IKE), Fehlerspeicher in der eigenen App | offen |

---

## 10. Sicherheit und Praxistipps

- **Nicht während der Fahrt bedienen.** Das Dashboard nur mit Halterung nutzen, keine Eingaben beim Fahren.
- **Stellglieddiagnose** (Aktoren ansteuern) und das **Zurücksetzen von Adaptionen** nur im Stand und nur, wenn du weißt, was du tust.
- **Fehler erst dokumentieren, dann löschen.** Gelöschte Fehler sind für die Fehlersuche verloren.
- **Ruhestrom:** Pin 16 ist Dauerplus. Den Adapter abziehen, wenn das Auto länger steht, sonst leert sich die Batterie.
- **Zündung an** (Schlüsselstellung 2) zum Auslesen. Für Live-Daten den Motor laufen lassen, nur draußen bzw. gut belüftet.
- Bei Verbindungsproblemen: Pin-7+8-Brücke prüfen, die Batteriespannung prüfen (unter ca. 11,5 V antworten manche Steuergeräte nicht) und den Adapter einmal neu stecken.

---

## 11. Nächste konkrete Schritte

1. Im Fahrzeugschein die Leistung prüfen (125 kW, dann 520i/M54B22).
2. **Deep-OBD-Bluetooth-Adapter „BMW E-Serie, Pin 7+8“** bestellen.
3. Die Deep-OBD-App installieren, alle Steuergeräte scannen und den Fehlerspeicher sichern.
4. E39 Dash bauen und installieren (siehe [README.md](README.md)), erst den Demo-Modus ausprobieren,
   dann mit Zündung an verbinden und die Werte mit Deep OBD vergleichen (Phase 2).

---

## Quellen
- [EdiabasLib – unterstützte Adaptertypen](https://uholeschak.github.io/ediabaslib/docs/AdapterTypes.html) (DS2 braucht Pin 7+8, PIC18F25K80, Deep-OBD-Adapter für E36/E38/E39/E46 …)
- [EdiabasLib – Ersatzfirmware für ELM327](https://www.github.com/uholeschak/ediabaslib/blob/master/docs/Replacement_firmware_for_ELM327.md) (K-Line-Support, E39 braucht Pin-7/8-Verbindung)
- [EdiabasLib – Dokumentation](https://uholeschak.github.io/ediabaslib/docs/Documentation.html)
- [EdiabasLib – Bluetooth-D-CAN-Adapter selbst bauen](https://uholeschak.github.io/ediabaslib/docs/Build_Bluetooth_D-CAN_adapter.html)
- [RomRaider-Forum: DS2-Logging MS41/MS42/MS43](https://mailserver.romraider.com/forum/viewtopic.php?p=104554) (Statusblock-Parameter in einer Antwort, schneller)
