# dsh-locator

[简体中文](README.md) | English | [繁體中文](README-zh-TW.md) | [日本語](README-ja.md) | [한국어](README-ko.md) | [हिन्दी](README-hi.md) | [Español](README-es.md) | [Português](README-pt.md) | [Français](README-fr.md) | [Deutsch](README-de.md) | [Русский](README-ru.md)

DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` (compatible with `0.4.1-alpha.1` PTC default mode) · Node `^24.22.3 || >=26.13.1` · Cross-platform whole-disk local index (Windows / macOS / Linux)

## Overview

`dsh-locator` is a cross-platform, millisecond whole-disk file and session search engine plugin for DeepSeek Harness. It ships a self-contained local Go indexing daemon (`indexd`), requiring neither Everything nor `es.exe`, to deliver unified filename search, full-text content search, DSH session history search, read-only agent tools, and a Web overlay (`Ctrl+Shift+F`) on Windows, macOS, and Linux.

- **Remember the name, not the folder**: Hits files directly via the persistent local filename/path index without repetitive workspace globbing.
- **Remember the phrase, not the source**: Shares one envelope across file content FTS and DSH session logs so you can open the file or jump back to the conversation.
- **Zero external dependencies, fully offline**: Bundles precompiled `indexd` binaries for 6 platforms and keeps all index state in your local user cache directory.

![dsh-locator search flow](docs/assets/dsh-locator-flow-v5-light.svg)

## Quick Start

Install via the DSH CLI into your Web profile:

```sh
dsh plugin --profile web add dsh-locator
```

Or install offline from a release `.tgz` tarball:

```sh
dsh plugin --profile web add ./dsh-locator.tgz
```

After starting DSH Web, press `Ctrl+Shift+F` to open the search overlay, or ask the agent to run a read-only check with `locator_find`. Filename search works immediately, while full-text FTS builds lazily on demand; see [docs/install.md](docs/install.md) for details.

## Core Capabilities

| Capability | Description | Entry |
| --- | --- | --- |
| Filename & path search | Everything-style query syntax (extensions, paths, regex, size, mtime) in milliseconds | `locator_find` (`mode: 'name'` / `'auto'`) or Web panel |
| Full-text body search | Local FTS index for code, Markdown, PDF, and DOCX (lazy indexing enabled by default) | `locator_find` (`mode: 'body'` / `'auto'`) or **Content** tab |
| DSH session search | Searches local DSH transcripts with `sessionId` / `messageId` / `eventRef` anchors | `locator_find` & `locator_read` |
| Exact snippet reading & citations | Reads matched line ranges and emits stable file/session references | `locator_read`, `locator_resolve`, `locator_cite` |
| Web overlay & in-page search | Global `Ctrl+Shift+F` overlay and `Ctrl+F` in-session search | DSH Web `shell.overlay` |
| Standalone CLI & MCP server | Reuses the same local index from terminal or external MCP clients | `dsh-locator`, `dsh-locator-mcp` |

## How It Works

`dsh-locator` pairs a TypeScript/Node plugin shell with the precompiled Go engine `indexd` (`linux/win32/darwin` × `x64/arm64`). On startup it launches `indexd` on demand, builds persistent filename indexes and lazy content indexes for configured `roots`, and stays current via native watchers (`inotify` on Linux, `FSEvents` on macOS, directory watchers and optional `USN` on Windows).

![dsh-locator architecture](docs/assets/architecture.svg)

All tools and same-origin HTTP routes use the `apiVersion 2026-11` envelope and expose a compact read-only tool surface by default. See [docs/performance.md](docs/performance.md) for benchmarks.

## Commands, Tools & UI

- **Always-on read-only tools**: `locator_find`, `locator_read`, `locator_status`.
- **Deferred read-only tools**: `locator_resolve`, `locator_cite`.
- **Optional admin & legacy tools**: `locator_admin`, `capability_search`, `capability_preflight` require `enableAdminTools: true`; legacy names require `legacyTools: true` (see [docs/agent.md](docs/agent.md)).
- **Web shortcuts & routes**: `Ctrl+Shift+F` overlay, `Ctrl+F` in-session find; `POST /dsh-locator/v1/find`, `/read`, `/status`.
- **CLI & MCP**: `dsh-locator` and `dsh-locator-mcp --api=2026-11` (see [docs/cli-mcp.md](docs/cli-mcp.md)).

## Configuration

Common settings in `cordis.patch.yml` or plugin config (full reference in [docs/config.md](docs/config.md)):

| Key | Default | Description |
| --- | --- | --- |
| `roots` | `$HOME` | Root directories to index (scoping to workspace directories is recommended) |
| `contentIndex` | `true` | Enable local full-text body indexing |
| `contentLazy` | `true` | Build full-text index lazily on demand |
| `contentMaxTotalBytes` | `1600000000` | Maximum total bytes for content index (~1.6 GB) |
| `contentMaxFiles` | `200000` | Maximum file count for content index |
| `contentMaxSessions` | `1000` | Maximum indexed DSH session count |
| `notIndexed` / `notSearchable` / `notReadable` | `[]` | Three-tier isolation; `notReadable` enforces `scope-denied` |
| `stateDir` | Platform cache dir | Local directory storing index and state |
| `resourcePreset` | `'balanced'` | Resource consumption preset |
| `windowsUsn` | `false` | Enable NTFS USN journal acceleration on Windows |
| `enableAdminTools` | `false` | Register admin and diagnostic tools for the agent |
| `legacyTools` | `false` | Register legacy compatibility tool names |

## Security Boundaries, Permissions & Known Limitations

- **Local offline index**: Never uploads file contents or sends telemetry; tightens `stateDir` permissions (`0700` / `0600`) on POSIX.
- **Path & symlink guards**: Uses `realpath`, `O_NOFOLLOW`, and inode/device checks; `notReadable` always returns `scope-denied`.
- **Optional URL freshness**: Disabled by default; includes SSRF guards when enabled, though DNS rebinding remains a theoretical window.
- **Known limits**: Images are not OCR'd by default; WSL `/mnt/c` may miss Windows change events; Linux is bounded by `inotify` watch quotas.

## Compatibility

- **DeepSeek Harness**: `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-rc.1 <0.5.0-0` (including `0.4.1-alpha.1` PTC default mode).
- **Node.js**: `^24.22.3 || >=26.13.1`.
- **OS & Arch**: Windows / macOS / Linux (`x64` and `arm64`, bundled `indexd`).
- See [docs/upgrade.md](docs/upgrade.md) for upgrade notes.

## Extensions & Advanced Usage

- Expose the local index to external MCP clients via `dsh-locator-mcp --api=2026-11` ([docs/cli-mcp.md](docs/cli-mcp.md)).
- Run `pnpm run doctor` for environment diagnostics and `pnpm run eval:ai` for search quality evaluation.
- Tune `resourcePreset`, `contentMaxTotalBytes`, and `notIndexed` for large repos ([docs/performance.md](docs/performance.md)).

## FAQ

- **Do I need Everything or `es.exe`?** No. `dsh-locator` bundles its own cross-platform Go engine `indexd`.
- **Why are only 5 tools visible by default?** To keep model prompt overhead compact; enable `legacyTools: true` if older tool names are required.
- **How do I troubleshoot watcher or quota issues?** Run `locator_status` or `pnpm run doctor` and see [docs/troubleshooting.md](docs/troubleshooting.md).

## Ecosystem & Interoperability

Part of the PerryLink DSH plugin ecosystem. Pairs with document extraction, citation verification, and knowledge-base plugins by providing fast whole-disk discovery and exact snippet reading.

## Development & License

```sh
pnpm install
pnpm run check
```

Licensed under [Apache-2.0](LICENSE). Community plugin, unaffiliated with DeepSeek.
