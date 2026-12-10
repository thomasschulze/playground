# Vaultwarden auf Unraid mit Tailscale im Container

Selbst gehosteter Bitwarden-kompatibler Passwort-Manager auf deinem Unraid-Server,
erreichbar von **Smartphone, Desktop und Browser** – aber **nur über dein Tailnet**.
Im LAN und im Internet sind keine Ports offen.

```
 Smartphone / Laptop / PC                    Unraid
 ┌────────────────────┐   WireGuard   ┌──────────────────────────────────────┐
 │ Tailscale-App      │◄─────────────►│ vaultwarden-tailscale                │
 │ Bitwarden-App      │               │  Tailscale Serve :443 (HTTPS, LE-Cert)│
 └────────────────────┘               │        │ gleicher Netz-Namespace     │
   https://vault.tailXXXX.ts.net      │        ▼                             │
                                      │ vaultwarden  127.0.0.1:80            │
                                      └──────────────────────────────────────┘
```

**Warum so?**

- Bitwarden-Apps verlangen **HTTPS mit gültigem Zertifikat**. Tailscale Serve
  besorgt und erneuert das Let's-Encrypt-Zertifikat für `*.ts.net` automatisch –
  kein Reverse-Proxy, keine eigene Domain, kein Portforwarding.
- Vaultwarden bekommt eine **eigene Identität im Tailnet** (`vault`), unabhängig
  davon, ob Unraid selbst Tailscale nutzt.
- Vaultwarden lauscht nur auf `127.0.0.1` im Container-Netz: Der einzige Weg
  hinein ist HTTPS über Tailscale.

## Dateien

| Datei | Zweck |
|---|---|
| `docker-compose.yml` | Stack: Tailscale-Sidecar + Vaultwarden |
| `.env.example` | Vorlage für deine Einstellungen (→ `.env`) |
| `tailscale/serve.json` | Tailscale Serve: HTTPS :443 → Vaultwarden |
| `tailscale/acl-example.hujson` | Ausschnitt für die Tailscale-Zugriffsrichtlinie |
| `scripts/backup.sh` | Nächtliches Backup für das Plugin „User Scripts“ |

## 1. Tailscale vorbereiten (einmalig, Admin-Konsole)

Auf <https://login.tailscale.com/admin>:

1. **DNS** → *MagicDNS* aktivieren und unter *HTTPS Certificates* auf
   **Enable HTTPS** klicken. Notiere den **Tailnet-Namen**, z. B. `tail1a2b3c.ts.net`.
2. **Access controls** → den Inhalt von `tailscale/acl-example.hujson` in deine
   Richtlinie übernehmen (mindestens den `tagOwners`-Block) und speichern.
3. **Settings → Keys → Generate auth key**:
   - *Reusable*: aus · *Ephemeral*: **aus** (sonst verschwindet das Gerät beim Neustart)
   - *Tags*: **`tag:vaultwarden`** auswählen
   - Schlüssel kopieren (`tskey-auth-…`).

   Getaggte Geräte haben keinen Key-Ablauf – der Container bleibt dauerhaft angemeldet.
   Der Auth-Key wird nur beim allerersten Start gebraucht; danach liegt die
   Identität im State-Ordner.

## 2. Unraid vorbereiten

1. Unter **Apps** das Plugin **„Docker Compose Manager“** installieren
   (und für Backups **„User Scripts“**).
2. Im Unraid-Terminal die Ordner anlegen und die Serve-Konfiguration ablegen:

   ```bash
   mkdir -p /mnt/user/appdata/vaultwarden/{data,tailscale/state,tailscale/config}
   nano /mnt/user/appdata/vaultwarden/tailscale/config/serve.json
   # Inhalt von tailscale/serve.json einfügen, speichern
   ```

   `${TS_CERT_DOMAIN}` bleibt **genau so** stehen – Tailscale ersetzt es selbst.

3. Admin-Token erzeugen (für die Verwaltungsseite `/admin`):

   ```bash
   docker run --rm -it vaultwarden/server:latest /vaultwarden hash
   ```

   Passwort zweimal eingeben, die ausgegebene Zeile `$argon2id$…` kopieren.

## 3. Stack anlegen

**Docker → Compose → Add New Stack** → Name `vaultwarden`.

- **Edit Stack → Compose File**: Inhalt von `docker-compose.yml` einfügen.
- **Edit Stack → ENV File**: Inhalt von `.env.example` einfügen und ausfüllen:
  - `TS_AUTHKEY` – der Key aus Schritt 1
  - `TAILNET_DOMAIN` – z. B. `tail1a2b3c.ts.net`
  - `ADMIN_TOKEN='$argon2id$…'` – **in einfachen Anführungszeichen**
  - für die Ersteinrichtung: `SIGNUPS_ALLOWED=true`

Dann **Compose Up**. Prüfen:

```bash
docker logs vaultwarden-tailscale     # sollte ohne Fehler "Startup complete" o. ä. zeigen
docker exec vaultwarden-tailscale tailscale serve status
```

In der Tailscale-Admin-Konsole erscheint jetzt das Gerät **vault** mit dem Tag
`tag:vaultwarden`.

## 4. Erstes Konto anlegen und Registrierung schließen

1. Auf einem Gerät **mit aktivem Tailscale** im Browser öffnen:
   `https://vault.<dein-tailnet>.ts.net`
   (der allererste Aufruf kann einige Sekunden dauern – das Zertifikat wird ausgestellt).
2. **Konto erstellen**, Master-Passwort gut merken – es kann nicht wiederhergestellt werden.
3. Im ENV-File `SIGNUPS_ALLOWED=false` setzen und **Compose Up** erneut ausführen.
4. Weitere Familienmitglieder lädst du über `https://vault.<tailnet>.ts.net/admin`
   → *Users* → *Invite User* ein (sie müssen ebenfalls in deinem Tailnet sein bzw.
   das Gerät muss mit dir geteilt werden).

## 5. Geräte verbinden

Auf **jedem** Gerät:

1. **Tailscale** installieren und mit deinem Tailnet verbinden
   (iOS/Android: App-Store; Windows/macOS/Linux: <https://tailscale.com/download>).
2. **Bitwarden** installieren (App, Desktop-Programm oder Browser-Erweiterung).
3. Auf dem Anmeldebildschirm bei **„Anmelden bei“ / „Logging in on“** →
   **Selbst gehostet** wählen und als Server-URL eintragen:

   ```
   https://vault.<dein-tailnet>.ts.net
   ```

4. Mit E-Mail und Master-Passwort anmelden.

Tipps:

- **Smartphone**: In Tailscale lässt sich *Always-on VPN* (Android) bzw.
  *On Demand* (iOS) aktivieren, dann synchronisiert Bitwarden jederzeit.
  Ohne Verbindung funktioniert der Tresor trotzdem **offline** (lokaler Cache),
  nur Änderungen werden erst bei der nächsten Verbindung synchronisiert.
- **Autofill** auf iOS/Android in den System-Einstellungen für Bitwarden aktivieren.
- Exit-Node oder Subnet-Router sind **nicht** nötig.

## 6. Backup

Die komplette Instanz steckt in `/mnt/user/appdata/vaultwarden/data`
(SQLite-Datenbank, Anhänge, Schlüssel).

1. **Settings → User Scripts → Add New Script** → `vaultwarden-backup`.
2. Inhalt von `scripts/backup.sh` einfügen, bei Bedarf `BACKUP_DIR` / `KEEP_DAYS` anpassen.
3. Zeitplan **Custom** → `0 3 * * *` (täglich 03:00).

Das Skript stoppt Vaultwarden für wenige Sekunden, damit die Datenbank konsistent
gesichert wird, und löscht Sicherungen, die älter als 30 Tage sind. Kopiere die
Backups zusätzlich **außerhalb** des Servers (z. B. per Duplicacy, rclone oder
auf eine externe Platte) – und exportiere gelegentlich einen verschlüsselten
Tresor-Export aus der Bitwarden-App.

**Wiederherstellen**:

```bash
docker stop vaultwarden
tar -xzf /mnt/user/backups/vaultwarden/vaultwarden_<datum>.tar.gz -C /mnt/user/appdata/vaultwarden
docker start vaultwarden
```

## 7. Updates

Docker → Compose → Stack `vaultwarden` → **Update Stack** (zieht neue Images und
startet neu). Vorher ein Backup laufen lassen.

## Fehlersuche

| Symptom | Ursache / Lösung |
|---|---|
| Logs: `HTTPS is not enabled` / kein Zertifikat | In der Admin-Konsole unter *DNS* **HTTPS Certificates** aktivieren. |
| Logs: `requested tags [tag:vaultwarden] are invalid or not permitted` | `tagOwners` in der ACL fehlt, oder der Auth-Key wurde ohne diesen Tag erstellt. |
| Gerät heißt `vault-1` statt `vault` | Ein altes Gerät „vault“ existiert noch – in der Admin-Konsole löschen, Container neu starten. Sonst passt `DOMAIN` nicht. |
| Bitwarden-App: „Ein Fehler ist aufgetreten“ / Zertifikatsfehler | URL exakt `https://vault.<tailnet>.ts.net` (ohne `/` am Ende, ohne Port) und Tailscale auf dem Gerät aktiv? |
| Vaultwarden startet nicht („dependency failed“) | Tailscale-Container ist nicht gesund: `docker logs vaultwarden-tailscale`; existiert `/dev/net/tun`? Ist der Auth-Key abgelaufen (nur beim Erststart relevant)? |
| Neu anmelden im Tailnet nötig | `/mnt/user/appdata/vaultwarden/tailscale/state` leeren, neuen Auth-Key in `.env` eintragen, Compose Up. |

## Sicherheitshinweise

- **Funnel ist ausdrücklich deaktiviert** (`AllowFunnel: false`) – der Tresor ist
  nicht aus dem Internet erreichbar.
- `.env` enthält den Auth-Key und den Admin-Hash: nicht teilen und nicht in Git committen.
- Wenn du `/admin` nicht brauchst, `ADMIN_TOKEN=''` leer lassen – dann ist die
  Admin-Seite deaktiviert.
- Aktiviere in Bitwarden für dein Konto die **Zwei-Faktor-Anmeldung** (TOTP).

## Alternative: Unraids eingebaute Tailscale-Integration

Ab Unraid 7 kann man im Docker-Template einzelner Container den Schalter
**„Use Tailscale“** setzen; Unraid injiziert Tailscale dann direkt in den
Vaultwarden-Container und kann ebenfalls *Serve* auf Port 80 einrichten.
Das ist bequem per Klick, aber weniger transparent und an die Unraid-GUI gebunden.
Die Compose-Lösung hier ist reproduzierbar, versionierbar und lässt sich auch
auf jedem anderen Docker-Host betreiben.
