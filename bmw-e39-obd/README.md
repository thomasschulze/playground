# E39 Dash

Android-Dashboard für die Live-Daten eines **BMW E39 520i (M54B22, Motorsteuerung Siemens MS43)**.
Die App liest die Daten über einen Bluetooth-OBD-Adapter mit dem BMW-Protokoll **DS2** (K-Line, 9600 Baud, 8E1).

- **Fahren:** Kühlmittel, Öl, Batterie, Drehzahl, Geschwindigkeit, Ansaugluft, Last
- **Motor:** VANOS Einlass/Auslass (Ist/Soll), Lambda-Integratoren Bank 1/2, Leerlaufregelung, Luftmasse,
  Drosselklappe, Fahrpedal, Zündwinkel, Einspritzzeit, Klopfsensoren, Kühleraustritt, E-Lüfter
- Warnfarben für Kälte, Überhitzung und Bordspannung, Demo-Modus ohne Auto, läuft bei ausgeschaltetem Bildschirm weiter
  (Foreground-Service). Keine Internet-Berechtigung.

**Fehlerspeicher** liest diese App bewusst nicht. Dafür gibt es die fertige App **Deep OBD** (alle Steuergeräte,
Fehlertexte, Löschen). Der Adapter kann immer nur mit einer App verbunden sein: in der einen trennen, in der anderen
verbinden. Hintergrund und Gesamtplan: [PLAN.md](PLAN.md).

## Adapter

| Adapter | Typ in der App | Status |
|---|---|---|
| **Deep-OBD-Bluetooth-Adapter „BMW E-Serie, Pin 7+8“** (ELM327-Hardware mit EdiabasLib-Firmware) | Deep OBD | **experimentell**: Die Rahmung stammt aus dem EdiabasLib-Quellcode und ist noch nicht an einem echten Adapter geprüft. Am Auto verifizieren (Phase 2 in PLAN.md). |
| ESP32-Eigenbau mit K-Line-Transceiver (L9637D) oder K+DCAN-Kabel | ESP32 · K+DCAN | transparente Brücke: Die App sendet das DS2-Telegramm, filtert das K-Line-Echo und liest die Antwort. |

Beim E39 muss **Pin 7 mit Pin 8** verbunden sein, sonst antworten nicht alle Steuergeräte.
Für die Firmware eines ESP32-Eigenbaus eignet sich die Arduino-Bibliothek
[handmade0octopus/ds2](https://github.com/handmade0octopus/ds2) (DS2 über K-Line für Arduino/ESP32). Die App
erwartet vom Adapter nur eine transparente Byte-Brücke über Bluetooth SPP mit 9600 Baud, 8E1 auf der K-Line.

Ein billiger ELM327-Klon ohne Ersatzfirmware funktioniert **nicht**: Er kann kein DS2 (keine gerade Parität).

## Bedienung

1. Adapter in den Android-Bluetooth-Einstellungen koppeln (PIN meist `1234`).
2. Zündung an (Schlüsselstellung 2), App öffnen, Bluetooth erlauben.
3. Adaptertyp wählen, Gerät antippen. Ohne Auto: **Demo starten**.

## Bauen und installieren

Voraussetzungen: JDK 21 oder neuer, Android SDK mit `platforms;android-37.0` und `build-tools;37.0.0`
(`local.properties` mit `sdk.dir=…` oder `ANDROID_HOME`).

```sh
./scripts/check.sh                 # Formatierung, Unit-Tests, Lint, Debug-APK
./gradlew installDebug             # auf ein per USB verbundenes Handy installieren
./gradlew spotlessApply            # Formatierung reparieren
```

Die APK liegt danach unter `app/build/outputs/apk/debug/app-debug.apk`.

## Architektur

Ein Modul, Pakete unter `com.e39dash.app`:

| Paket | Inhalt | Android? |
|---|---|---|
| `domain` | Kanäle, `LiveSnapshot`, Warnregeln, Verbindungszustände | nein |
| `diagnostics` | DS2-Telegramme, Transport-Links (Deep OBD, Raw K-Line), Demo-Link (`demo`), serielle Anfrage-Warteschlange (`Ds2Client`), `DmePoller`, MS43-Kanaltabelle mit Kodierung in beide Richtungen | nein |
| `session` | `LiveDataSession`: verbindet, prüft die DME, pollt, meldet `SessionState` | nein |
| `bluetooth` | gekoppelte Geräte, RFCOMM/SPP-Socket als `ByteStream` | ja |
| `service` | Foreground-Service (`connectedDevice`), damit bei Bildschirm aus weiter gelesen wird | ja |
| `app` | `MainActivity`, `DashViewModel`, `AppContainer` (Composition Root, manuelle DI) | ja |
| `core/ui` | Theme nach Linear-DESIGN.md (dunkel, Lavendel nur für Hauptaktion/Auswahl), Bausteine | ja |
| `feature` | Compose-Screens „Verbinden“ und „Dashboard“, bekommen nur Werte und Callbacks | ja |

Ablauf: alle 100 ms (BMW-Regenerationszeit) ein Statusblock `0B 03`, jeder vierte Zyklus zusätzlich `0B 90`
(VANOS-Sollwerte). Anfragen laufen strikt nacheinander, mit 2000 ms Antwort-Timeout und 2 Wiederholungen.

### Kanäle und ihr Prüfstand

Alle Byte-Positionen stehen nur in `diagnostics/ms43/Ms43Channels.kt`. „Gegengeprüft“ heißt: BMW-SGBD `MS430DS0`
**und** eine echte MS43-Aufzeichnung **und** ein unabhängiges Werkzeug stimmen überein. „Nur SGBD“ heißt: noch nicht
in einer echten Aufzeichnung gesehen. Das Dashboard markiert solche Werte als „ungeprüft“.

| Kanal | Block @ Byte | Umrechnung | Prüfstand |
|---|---|---|---|
| Drehzahl | 0B03 @3 u16 | x | gegengeprüft |
| Geschwindigkeit | 0B03 @5 u8 | x | nur SGBD |
| Fahrpedal | 0B03 @6 u16 | 0,0018311·x ° | nur SGBD |
| Drosselklappe | 0B03 @8 u16 | 0,0018311·x ° | gegengeprüft |
| Luftmasse | 0B03 @10 u16 | 0,25·x kg/h | gegengeprüft |
| Ansaugluft / Kühlmittel / Kühleraustritt | 0B03 @12 / @13 / @15 u8 | 0,75·x − 48 °C | gegengeprüft |
| Öl | 0B03 @14 u8 | 0,796·x − 48 °C | gegengeprüft |
| Zündwinkel Zyl. 1 | 0B03 @16 u8 | −0,375·x + 72 °KW | gegengeprüft |
| Einspritzzeit | 0B03 @17 u16 | 0,0053333·x ms | gegengeprüft |
| Leerlauf-Integrator / -Steller | 0B03 @19 s16 / @21 u16 | 0,0015·x % | gegengeprüft |
| VANOS Einlass Ist | 0B03 @23 u8 | 0,375·x + 60 °KW | gegengeprüft |
| VANOS Auslass Ist | 0B03 @24 s8 | −0,375·x − 60 °KW | gegengeprüft (Vorzeichen strittig) |
| Klemme 15 / Batterie | 0B03 @25 / @43 u8 | 0,10156·x V | gegengeprüft |
| Lambda-Integrator 1 / 2 | 0B03 @26 / @28 u16 | 0,000015259·x + 0,5 | gegengeprüft |
| Last | 0B03 @34 u16 | 0,0212·x mg/Hub | gegengeprüft |
| Klopfsensor 2 / 5 | 0B03 @36 / @38 u16 | 0,0000778·x V | gegengeprüft |
| E-Lüfter | 0B03 @40 u8 | 0,39063·x % | gegengeprüft |
| Umgebungsdruck | 0B03 @41 u16 | 0,08292·x hPa | gegengeprüft |
| VANOS Einlass / Auslass Soll | 0B90 @4 / @10 u8 | 0,375·x + 60 / −0,375·x − 60 °KW | nur SGBD |

Byte-Index zählt ab dem Adressbyte (Index 3 = erstes Datenbyte nach dem Status `A0`).

## Tests

Bewusst schlank: reine JUnit-Tests für DS2-Telegramme und Prüfsumme, die Dekodierung einer echten MS43-Aufzeichnung,
die Deep-OBD-Rahmung, die Warnregeln und die Paketgrenzen (`ProjectRulesTest`).

## Quellen

- Logger43, [docs/PROTOCOL.md und CHANNELS.md](https://github.com/FragAverage/Logger43): DS2-Ablauf, Timing und
  MS43-Statusblöcke nach der BMW-SGBD `MS430DS0`, inklusive der verwendeten echten Aufzeichnung (aus bmwe46oil)
- [EdiabasLib](https://github.com/uholeschak/ediabaslib) (`EdCustomAdapterCommon`, Doku zu Adaptertypen und
  ELM327-Ersatzfirmware): Rahmung des Deep-OBD-Adapters, Pin-7+8-Hinweis für E39
- [RomRaider-Forum: DS2-Logging MS41/42/43](https://www.romraider.com/forum/viewtopic.php?f=42&t=11086)
- Design-Tokens: [Linear DESIGN.md](https://github.com/voltagent/awesome-design-md/blob/main/design-md/linear.app/DESIGN.md)
