# dsh-locator

[![License](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE) [![DSH plugin](https://img.shields.io/badge/dsh--plugin-✅-green)](https://github.com/topics/dsh-plugin)

[简体中文](README.md) · [Español](README.es.md) · [Português](README.pt.md) · [हिन्दी](README.hi.md)

<!-- automd:compat -->
DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` · Node `>=24.9.0 <25 || >=26.13.1` · Cross-platform local disk index (Windows / macOS / Linux)
<!-- automd:compat -->

<!-- automd:npm-downloads -->
> npm total downloads: **17,856** (2026-11-09 to 2026-12-21, [official API](https://api.npmjs.org/downloads/point/2026-11-09:2026-12-21/dsh-locator); raw npm count incl. CI/mirrors/bots)
<!-- /automd:npm-downloads -->

## Overview

`dsh-locator` provides whole-disk, millisecond file and session search for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) using its own embedded Go indexing engine (`indexd`). It requires neither Everything nor `es.exe`, and delivers a unified filename index, full-text body search, DSH session search, Agent tool surface, and Web overlay panel (`Ctrl+Shift+F`) across Windows, macOS, and Linux.

- **Remember the filename, not the folder**: query a persistent local filename/path index instead of repeatedly walking workspaces with `glob` or `grep`.
- **Remember a phrase, not the file or conversation**: full-text body search and DSH session log lookup share the same tools and response envelope so you can open the file or jump straight back to the conversation.
- **Self-contained and offline**: ships prebuilt `indexd` binaries for six OS/arch targets and local document parsers with zero external service dependency.

![dsh-locator search flow](docs/assets/dsh-locator-flow-v5-light.svg)

## Quick Start

Install via the DSH CLI into your Web profile:

```sh
dsh plugin --profile web add dsh-locator
```

Or download a release tarball from [GitHub Releases](https://github.com/PerryLink/dsh-locator/releases) and install offline:

```sh
dsh plugin --profile web add ./dsh-locator.tgz
```

Once DSH Web starts, press `Ctrl+Shift+F` to open the search overlay, or ask an Agent to locate files and session excerpts with `locator_find` and `locator_read`. See [docs/install.md](docs/install.md) for full installation details.

## Core Capabilities

| Capability | Description | Entry Point |
|---|---|---|
| Filename & path search | Everything-style query syntax (extensions, paths, regex, size, mtime) with millisecond response | `locator_find` (`mode: 'name'` / `'auto'`) or Web overlay default mode |
| File body full-text search | Local FTS index for code, Markdown, PDF, DOCX, and text documents (lazy indexing on by default) | `locator_find` (`mode: 'body'` / `'auto'`) or Web panel **Content** scope |
| DSH session search | Search past DSH conversations with `sessionId` / `messageId` / `eventRef` anchors | Same `locator_find` and `locator_read` tools |
| Precision read & citations | Read targeted line ranges and produce canonical file/session references | `locator_read`, `locator_resolve`, `locator_cite` |
| Web overlay & in-session find | Global `Ctrl+Shift+F` search panel and `Ctrl+F` in-session find bar | DSH Web `shell.overlay` slot |
| Standalone CLI & MCP server | Reuse the same local index from terminal scripts or external MCP clients | `dsh-locator`, `dsh-locator-mcp` |

## How It Works

`dsh-locator` pairs a TypeScript/Node plugin host with a bundled Go daemon (`indexd`) compiled for `linux`, `win32`, and `darwin` on both `x64` and `arm64`. At startup, the plugin launches the host `indexd` binary, builds a persistent filename index and lazy full-text index under the configured `roots`, and keeps them current via native OS file watchers (`inotify` on Linux, `FSEvents` on macOS, directory watchers and optional `USN` on Windows).

![dsh-locator architecture](docs/assets/architecture.svg)

All Agent tools and same-origin HTTP routes speak the unified `apiVersion 2026-11` envelope. By default, only a compact read-only surface is registered so the resident prompt budget stays at 4,408 B (CI gate `<= 4,500 B`). See [docs/performance.md](docs/performance.md) for benchmarks and resource profiles.

## Commands, Tools & UI

### Agent Tool Surface (5 Read Tools by Default)

| Tool | Loading Mode | Purpose |
|---|---|---|
| `locator_find` | Resident | Unified filename, file body, and DSH session search (`mode: 'auto' \| 'name' \| 'body'`) |
| `locator_read` | Resident | Read file slices or matched session excerpts by line range or anchor |
| `locator_status` | Resident | Report index health, active roots, document counts, and diagnostics |
| `locator_resolve` | `deferLoading` | Resolve ambiguous paths or references into canonical paths and metadata |
| `locator_cite` | `deferLoading` | Emit structured citation handles for verified file or session hits |

Admin tools (`locator_admin`, `capability_search`, `capability_preflight`) are unregistered by default unless `enableAdminTools: true` is set. Legacy tool names (`locator_search`, `locator_outline`, `locator_symbol`, `locator_repo_map`, etc.) are unregistered unless `legacyTools: true` is set. Full schemas are documented in [docs/agent.md](docs/agent.md).

### Web UI & Same-Origin HTTP Routes

- **Shortcuts**: `Ctrl+Shift+F` opens the global search overlay (`shell.overlay`); `Ctrl+F` opens the in-session find bar.
- **HTTP routes**: `POST /dsh-locator/v1/find`, `POST /dsh-locator/v1/read`, and `POST /dsh-locator/v1/status` (files-only; legacy `/content*` routes are deprecated for removal in `0.25.0`).

### CLI & MCP Binaries

- `dsh-locator`: command-line search and status utility.
- `dsh-locator-mcp`: local MCP server speaking MCP `2025-11-25` (`--api=2026-11`); see `examples/mcp/claude.json` and [docs/cli-mcp.md](docs/cli-mcp.md).

## Configuration

Configure common options in DSH `cordis.patch.yml` or the plugin settings UI (full reference in [docs/config.md](docs/config.md)):

| Key | Default | Description |
|---|---|---|
| `roots` | User home directory (`$HOME`) | Root directories to index |
| `contentIndex` | `true` | Enable local full-text body indexing |
| `contentLazy` | `true` | Build body index lazily to keep initial startup fast |
| `contentMaxTotalBytes` | `1600000000` | Total byte cap for the body index (~1.6 GB) |
| `contentMaxFiles` | `200000` | Maximum number of files in the body index |
| `contentMaxSessions` | `1000` | Maximum number of DSH sessions indexed |
| `notIndexed` / `notSearchable` / `notReadable` | `[]` | Three-tier exclusion rules; `notReadable` enforces a hard read fence returning `scope-denied` |
| `stateDir` | Platform cache directory | Index and state storage (`%LOCALAPPDATA%\dsh-locator` on Windows, `~/Library/Application Support/dsh-locator` on macOS, `~/.cache/dsh-locator` on Linux) |
| `resourcePreset` | `'balanced'` | Resource usage preset |
| `windowsUsn` | `false` | Enable NTFS USN journal acceleration on Windows |
| `enableAdminTools` | `false` | Expose admin and preflight tools to Agents |
| `legacyTools` | `false` | Register legacy compatibility tool names |

## Security Boundaries, Permissions & Known Limitations

- **Local offline index**: zero telemetry and zero file uploads; on POSIX systems `stateDir` and state files default to `0700` / `0600` permissions.
- **Path & symlink hardening**: open and reveal operations verify `realpath`, `O_NOFOLLOW`, and inode/device identity, while `notReadable` enforces a hard `scope-denied` fence across read paths. Handing a path off to the OS opener retains a narrow TOCTOU window.
- **Optional URL freshness check**: if `urlFreshness: true` is manually enabled, built-in SSRF guards block private, loopback, link-local, and multicast addresses, though a theoretical DNS rebinding window remains; keep it disabled in sensitive environments.
- **Known limitations**: images are not OCR'd unless `ocrCommand` is configured; WSL mounts under `/mnt/c` may miss Windows-side file notifications; Linux watchers are bounded by `inotify` descriptor limits; macOS development builds with `CGO_ENABLED=0` fall back to `kqueue` (4,096-directory cap; release builds compile cgo `FSEvents` on macOS).

## Compatibility

| Requirement | Supported Range |
|---|---|
| DeepSeek Harness | `>=0.4.0-rc.1 <0.5.0-0` |
| Node.js | `>=24.9.0 <25 || >=26.13.1` |
| Platforms & architectures | Windows / macOS / Linux (`x64` and `arm64`, bundled `indexd` binaries) |
| Package manager (from source) | `pnpm@12.16.1` |

Upgrade and migration notes are documented in [docs/upgrade.md](docs/upgrade.md).

## Extensions & Advanced Usage

- **External MCP integration**: expose your local disk index to external MCP clients via `dsh-locator-mcp --api=2026-11`; see [docs/cli-mcp.md](docs/cli-mcp.md).
- **Diagnostics & evaluation**: run `pnpm run doctor` for environment diagnostics or `pnpm run eval:ai` to benchmark retrieval quality.
- **Resource tuning**: adjust `resourcePreset`, `contentMaxTotalBytes`, and `notIndexed` for very large monorepos or low-RAM machines; see [docs/performance.md](docs/performance.md).

## FAQ

**Do I need to install Everything or `es.exe`?**
No. `dsh-locator` bundles its own cross-platform Go engine (`indexd`) and works out of the box on Windows, macOS, and Linux.

**Why do Agents only see 5 tools by default, and where is `locator_search`?**
To keep the resident prompt budget compact and unify the response envelope, only 3 resident read tools and 2 deferred read tools are registered by default. Set `legacyTools: true` if an existing workflow still depends on legacy tool names.

**How do I diagnose stalled indexing or watcher limits?**
Inspect `locator_status` or run `pnpm run doctor`, then consult [docs/troubleshooting.md](docs/troubleshooting.md) for platform-specific guidance such as Linux `inotify` limits or WSL cross-filesystem watchers.

## Ecosystem & Interoperability

`dsh-locator` is part of the [PerryLink DSH plugin family](https://github.com/PerryLink) and is listed in [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin). It pairs naturally with document ingestion, citation verification, and PKM plugins—handling fast local discovery and excerpt extraction before downstream analysis.

## Development & License

```sh
pnpm install
pnpm run check
```

`pnpm run check` runs TypeScript typechecking, Vitest tests, Agent schema verification, `pack-check`, `verify` (engine binaries and privacy path checks), and a clean `lib` build check.

Licensed under [Apache-2.0](LICENSE).

<!-- automd:footer -->
Maintained independently by [PerryLink](https://github.com/PerryLink) under the Apache-2.0 license. Not an official DeepSeek product and carries no official endorsement or certification.
<!-- automd:footer -->
