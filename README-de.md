# dsh-locator

[简体中文](README.md) | [English](README-en.md) | [繁體中文](README-zh-TW.md) | [日本語](README-ja.md) | [한국어](README-ko.md) | [हिन्दी](README-hi.md) | [Español](README-es.md) | [Português](README-pt.md) | [Français](README-fr.md) | Deutsch | [Русский](README-ru.md)

DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` (kompatibel mit `0.4.1-alpha.1` PTC-Standardmodus) · Node `^24.22.3 || >=26.13.1` · Plattformübergreifender lokaler Gesamtplatten-Index (Windows / macOS / Linux)

## Überblick

`dsh-locator` ist ein plattformübergreifendes Millisekunden-Such-Plugin für Dateien und Sitzungen in DeepSeek Harness. Es liefert einen eigenen lokalen Go-Indexierungs-Daemon (`indexd`) mit – ganz ohne Everything oder `es.exe` – und bietet Dateinamensuche, Volltextsuche, DSH-Sitzungssuche, Nur-Lese-Agent-Tools sowie ein Web-Such-Overlay (`Ctrl+Shift+F`) unter Windows, macOS und Linux.

- **Namen bekannt, Ordner unbekannt**: Direkte Treffer über den persistenten lokalen Index ohne wiederholtes Durchsuchen.
- **Zitat bekannt, Quelle unbekannt**: Datei-Volltext und DSH-Sitzungen teilen sich dieselben Tools und Antwortformate.
- **Komplett offline ohne externe Abhängigkeiten**: Vorkompilierte `indexd`-Binaries für 6 Plattformen, alle Daten bleiben lokal.

![Suchfluss von dsh-locator](docs/assets/dsh-locator-flow-v5-light.svg)

## Schnellstart

Per DSH CLI in das Web-Profil installieren:

```sh
dsh plugin --profile web add dsh-locator
```

Oder offline aus einem `.tgz`-Paket installieren:

```sh
dsh plugin --profile web add ./dsh-locator.tgz
```

Nach dem Start von DSH Web mit `Ctrl+Shift+F` das Such-Overlay öffnen oder im Chat `locator_find` testen. Details unter [docs/install.md](docs/install.md).

## Kernfunktionen

| Funktion | Beschreibung | Einstieg |
| --- | --- | --- |
| Dateinamen- & Pfadsuche | Everything-ähnliche Abfragesyntax (Endung, Pfad, Regex, Größe, Zeit) | `locator_find` oder Web-Panel |
| Volltextsuche | Lokaler FTS-Index für Code, Markdown, PDF und DOCX (standardmäßig lazy) | `locator_find` (`mode: 'body'`) |
| DSH-Sitzungssuche | Durchsucht lokale Sitzungsprotokolle inkl. `sessionId` / `messageId` / `eventRef` | `locator_find`, `locator_read` |
| Präzise Auszüge & Zitate | Zeilenweise Lesezugriffe und stabile Referenz-Handles | `locator_read`, `locator_resolve`, `locator_cite` |
| Web-Overlay & Seitensuche | Globales `Ctrl+Shift+F` und Sitzungssuche `Ctrl+F` | DSH Web `shell.overlay` |
| Eigenständige CLI & MCP | Nutzt denselben lokalen Index im Terminal oder in externen MCP-Clients | `dsh-locator`, `dsh-locator-mcp` |

## Funktionsweise

`dsh-locator` kombiniert eine TypeScript/Node-Hülle mit der vorkompilierten Go-Engine `indexd` (`linux/win32/darwin` × `x64/arm64`). Beim Start startet `indexd` bei Bedarf, indiziert `roots` und hält den Index über native Watcher (`inotify`, `FSEvents`, Windows-Überwachung und optional `USN`) aktuell.

![Architektur von dsh-locator](docs/assets/architecture.svg)

Alle Tools und Same-Origin-HTTP-Routen verwenden das Format `apiVersion 2026-11`. Benchmarks stehen in [docs/performance.md](docs/performance.md).

## Befehle, Tools & UI

- **Dauerhafte Lese-Tools**: `locator_find`, `locator_read`, `locator_status`.
- **Verzögert geladene Lese-Tools**: `locator_resolve`, `locator_cite`.
- **Optionale Admin- & Legacy-Tools**: über `enableAdminTools: true` bzw. `legacyTools: true` ([docs/agent.md](docs/agent.md)).
- **Web-Kürzel & Routen**: `Ctrl+Shift+F`, `Ctrl+F`; `POST /dsh-locator/v1/find`, `/read`, `/status`.
- **CLI & MCP**: `dsh-locator`, `dsh-locator-mcp --api=2026-11` ([docs/cli-mcp.md](docs/cli-mcp.md)).

## Konfiguration

Wichtige Optionen (vollständige Referenz in [docs/config.md](docs/config.md)):

| Schlüssel | Standard | Beschreibung |
| --- | --- | --- |
| `roots` | `$HOME` | Zu indizierende Wurzelverzeichnisse |
| `contentIndex` | `true` | Aktiviert die lokale Volltextindizierung |
| `contentLazy` | `true` | Erstellt den Volltextindex erst bei Bedarf |
| `contentMaxTotalBytes` | `1600000000` | Maximale Gesamtgröße des Inhaltsindex (~1,6 GB) |
| `contentMaxFiles` | `200000` | Maximale Dateianzahl im Inhaltsindex |
| `contentMaxSessions` | `1000` | Maximale Anzahl indizierter DSH-Sitzungen |
| `notIndexed` / `notSearchable` / `notReadable` | `[]` | Dreistufige Isolation; `notReadable` erzwingt `scope-denied` |
| `stateDir` | Plattform-Cache | Lokales Verzeichnis für Index und Zustand |
| `resourcePreset` | `'balanced'` | Ressourcenvoreinstellung |
| `windowsUsn` | `false` | Aktiviert NTFS-USN-Beschleunigung unter Windows |
| `enableAdminTools` | `false` | Registriert Admin- und Diagnose-Tools |
| `legacyTools` | `false` | Registriert ältere Kompatibilitäts-Toolnamen |

## Sicherheitsgrenzen, Berechtigungen & bekannte Einschränkungen

- **Reiner Offline-Index**: Keine Datei-Uploads, keine Telemetrie; unter POSIX auf `0700` / `0600` für `stateDir` begrenzt.
- **Pfad- & Symlink-Schutz**: `realpath`, `O_NOFOLLOW` sowie Inode-/Geräteprüfung; `notReadable` liefert immer `scope-denied`.
- **Optionale URL-Aktualitätsprüfung**: Standardmäßig aus; beinhaltet SSRF-Schutz bei Aktivierung.
- **Bekannte Grenzen**: Kein Standard-OCR für Bilder; WSL `/mnt/c` kann Events verpassen; Linux unterliegt `inotify`-Quoten.

## Kompatibilität

- **DeepSeek Harness**: `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-rc.1 <0.5.0-0` (inkl. `0.4.1-alpha.1` PTC).
- **Node.js**: `^24.22.3 || >=26.13.1`.
- **OS & Architektur**: Windows / macOS / Linux (`x64` und `arm64`, inkl. `indexd`).
- Upgrade-Hinweise in [docs/upgrade.md](docs/upgrade.md).

## Erweiterungen & fortgeschrittene Nutzung

- Über `dsh-locator-mcp --api=2026-11` lokalen Index an externe MCP-Clients anbinden ([docs/cli-mcp.md](docs/cli-mcp.md)).
- `pnpm run doctor` für Diagnose und `pnpm run eval:ai` für Suchqualitäts-Tests nutzen.
- Große Repos mit `resourcePreset`, `contentMaxTotalBytes` und `notIndexed` abstimmen ([docs/performance.md](docs/performance.md)).

## FAQ

- **Wird Everything oder `es.exe` benötigt?** Nein, `dsh-locator` bringt die eigene Go-Engine `indexd` mit.
- **Warum sind standardmäßig nur 5 Tools sichtbar?** Um das Prompt-Budget klein zu halten; bei Bedarf `legacyTools: true` aktivieren.
- **Wie behebe ich Watcher- oder Quota-Probleme?** `locator_status` oder `pnpm run doctor` ausführen und [docs/troubleshooting.md](docs/troubleshooting.md) prüfen.

## Ökosystem & Interoperabilität

Teil der PerryLink-DSH-Plugin-Suite; ergänzt Dokument-Extraktions-, Zitatprüf- und Wissensdatenbank-Plugins durch schnelle Suche und exakte Textauszüge.

## Entwicklung & Lizenz

```sh
pnpm install
pnpm run check
```

Lizenziert unter [Apache-2.0](LICENSE). Community-Plugin, nicht mit DeepSeek verbunden.
