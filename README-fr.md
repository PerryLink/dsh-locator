# dsh-locator

[简体中文](README.md) | [English](README-en.md) | [繁體中文](README-zh-TW.md) | [日本語](README-ja.md) | [한국어](README-ko.md) | [हिन्दी](README-hi.md) | [Español](README-es.md) | [Português](README-pt.md) | Français | [Deutsch](README-de.md) | [Русский](README-ru.md)

DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` (compatible `0.4.1-alpha.1` mode PTC par défaut) · Node `^24.22.3 || >=26.13.1` · Index local multiplateforme sur tout le disque (Windows / macOS / Linux)

## Présentation

`dsh-locator` est un moteur de recherche locale multiplateforme à la milliseconde pour les fichiers et sessions DeepSeek Harness. Il embarque son propre démon d'indexation en Go (`indexd`), sans Everything ni `es.exe`, pour offrir la recherche par nom de fichier, la recherche plein texte, l'historique de sessions DSH, des outils en lecture seule et un panneau Web (`Ctrl+Shift+F`) sur Windows, macOS et Linux.

- **Vous retenez le nom, pas le dossier** : Localise instantanément les fichiers via l'index local persistant.
- **Vous retenez la phrase, pas la source** : Le plein texte et les journaux de session DSH partagent les mêmes outils et enveloppes.
- **100 % hors ligne, zéro dépendance externe** : Binaires `indexd` fournis pour 6 plateformes, index conservé en local.

![Flux de recherche de dsh-locator](docs/assets/dsh-locator-flow-v5-light.svg)

## Démarrage rapide

Installez via la CLI DSH dans votre profil Web :

```sh
dsh plugin --profile web add dsh-locator
```

Ou installez hors ligne depuis une archive `.tgz` :

```sh
dsh plugin --profile web add ./dsh-locator.tgz
```

Une fois DSH Web démarré, appuyez sur `Ctrl+Shift+F` ou appelez `locator_find` dans la discussion. Voir [docs/install.md](docs/install.md).

## Fonctionnalités clés

| Fonctionnalité | Description | Point d'entrée |
| --- | --- | --- |
| Recherche de noms et chemins | Syntaxe style Everything (extension, chemin, regex, taille, date) | `locator_find` ou panneau Web |
| Recherche plein texte | Index FTS local pour code, Markdown, PDF et DOCX (construction paresseuse) | `locator_find` (`mode: 'body'`) |
| Recherche de sessions DSH | Interroge l'historique local avec `sessionId` / `messageId` / `eventRef` | `locator_find`, `locator_read` |
| Lecture exacte et citations | Lit des plages de lignes et génère des références stables | `locator_read`, `locator_resolve`, `locator_cite` |
| Panneau Web et recherche interne | Superposition `Ctrl+Shift+F` et recherche `Ctrl+F` | DSH Web `shell.overlay` |
| CLI autonome et serveur MCP | Réutilise le même index depuis le terminal ou un client MCP | `dsh-locator`, `dsh-locator-mcp` |

## Fonctionnement

`dsh-locator` associe une couche TypeScript/Node au moteur Go précompilé `indexd` (`linux/win32/darwin` × `x64/arm64`). Il lance `indexd` à la demande, indexe les répertoires `roots` et maintient l'index à jour via les observateurs natifs (`inotify`, `FSEvents`, surveillance Windows et `USN` optionnel).

![Architecture de dsh-locator](docs/assets/architecture.svg)

Tous les outils et routes HTTP utilisent l'enveloppe `apiVersion 2026-11`. Voir [docs/performance.md](docs/performance.md) pour les benchmarks.

## Commandes, outils et interface

- **Outils permanents en lecture seule** : `locator_find`, `locator_read`, `locator_status`.
- **Outils chargés à la demande** : `locator_resolve`, `locator_cite`.
- **Outils d'administration et hérités** : `enableAdminTools: true` et `legacyTools: true` ([docs/agent.md](docs/agent.md)).
- **Raccourcis et routes Web** : `Ctrl+Shift+F`, `Ctrl+F` ; `POST /dsh-locator/v1/find`, `/read`, `/status`.
- **CLI et MCP** : `dsh-locator`, `dsh-locator-mcp --api=2026-11` ([docs/cli-mcp.md](docs/cli-mcp.md)).

## Configuration

Clés principales (référence complète dans [docs/config.md](docs/config.md)) :

| Clé | Défaut | Description |
| --- | --- | --- |
| `roots` | `$HOME` | Répertoires racines à indexer |
| `contentIndex` | `true` | Active l'indexation plein texte |
| `contentLazy` | `true` | Construit l'index plein texte à la demande |
| `contentMaxTotalBytes` | `1600000000` | Limite totale d'octets pour le contenu (~1,6 Go) |
| `contentMaxFiles` | `200000` | Nombre maximal de fichiers indexés en contenu |
| `contentMaxSessions` | `1000` | Nombre maximal de sessions DSH indexées |
| `notIndexed` / `notSearchable` / `notReadable` | `[]` | Isolation à 3 niveaux ; `notReadable` renvoie `scope-denied` |
| `stateDir` | Cache système | Répertoire local des index et états |
| `resourcePreset` | `'balanced'` | Profil de consommation de ressources |
| `windowsUsn` | `false` | Active l'accélération NTFS USN sous Windows |
| `enableAdminTools` | `false` | Enregistre les outils d'administration |
| `legacyTools` | `false` | Enregistre les anciens noms d'outils |

## Limites de sécurité, permissions et restrictions connues

- **Index local hors ligne** : Aucun envoi de fichier ni télémétrie ; permissions `0700` / `0600` sur POSIX pour `stateDir`.
- **Protection des chemins et liens symboliques** : `realpath`, `O_NOFOLLOW` et contrôle inode/périphérique ; `notReadable` renvoie toujours `scope-denied`.
- **Fraîcheur d'URL optionnelle** : Désactivée par défaut ; intègre une protection SSRF si activée.
- **Limites connues** : Pas d'OCR sur images par défaut ; WSL `/mnt/c` peut manquer des événements ; Linux soumis aux quotas `inotify`.

## Compatibilité

- **DeepSeek Harness** : `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-rc.1 <0.5.0-0` (dont `0.4.1-alpha.1` PTC).
- **Node.js** : `^24.22.3 || >=26.13.1`.
- **OS et architectures** : Windows / macOS / Linux (`x64` et `arm64`, `indexd` inclus).
- Notes de mise à niveau dans [docs/upgrade.md](docs/upgrade.md).

## Extensions et usage avancé

- Exposez l'index aux clients MCP via `dsh-locator-mcp --api=2026-11` ([docs/cli-mcp.md](docs/cli-mcp.md)).
- Utilisez `pnpm run doctor` pour le diagnostic et `pnpm run eval:ai` pour l'évaluation.
- Ajustez `resourcePreset`, `contentMaxTotalBytes` et `notIndexed` pour les gros dépôts ([docs/performance.md](docs/performance.md)).

## FAQ

- **Faut-il installer Everything ou `es.exe` ?** Non, `dsh-locator` embarque le moteur Go `indexd`.
- **Pourquoi seulement 5 outils par défaut ?** Pour préserver le budget de contexte ; activez `legacyTools: true` si nécessaire.
- **Comment diagnostiquer un blocage ou un quota ?** Lancez `locator_status` ou `pnpm run doctor` et consultez [docs/troubleshooting.md](docs/troubleshooting.md).

## Écosystème et interopérabilité

Fait partie de l'écosystème PerryLink DSH et complète les plugins d'extraction documentaire, de vérification de citations et de base de connaissances.

## Développement et licence

```sh
pnpm install
pnpm run check
```

Sous licence [Apache-2.0](LICENSE). Plugin communautaire, non affilié à DeepSeek.
