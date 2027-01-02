# Locator — Whole-Disk File & Session Search (dsh-locator)

Cross-platform, millisecond whole-disk file and session search for DeepSeek Harness without Everything or `es.exe`: ships a self-contained local Go indexing daemon (`indexd`) for Windows, macOS, and Linux, exposing unified filename search, lazy full-text body search, DSH session history recall, read-only agent tools, and a `Ctrl+Shift+F` Web overlay.

## Install

```sh
dsh plugin --profile web add dsh-locator
```

## Key Capabilities

- **Millisecond filename and path search**: Everything-style query syntax (extensions, paths, regex, size, modified time) via `locator_find` or the `Ctrl+Shift+F` Web overlay.
- **Lazy local full-text search**: Indexes code, Markdown, PDF, and DOCX contents locally on demand to keep startup overhead low.
- **DSH session history recall**: Searches local DSH transcripts through the same `locator_find` / `locator_read` envelope, returning `sessionId`, `messageId`, and `eventRef` anchors.
- **Compact read-only tool surface + CLI & MCP**: Registers 3 always-on tools (`locator_find`, `locator_read`, `locator_status`) and 2 deferred tools (`locator_resolve`, `locator_cite`) by default, plus standalone `dsh-locator` CLI and `dsh-locator-mcp` server.

## Security & Compatibility

- Offline local indexing with zero file uploads or telemetry; `notIndexed` / `notSearchable` / `notReadable` three-tier isolation enforces `scope-denied` on restricted paths.
- Declared capabilities: `tools:register`, `fs:read`.
- Compatible with DeepSeek Harness `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-rc.1 <0.5.0-0` (including `0.4.1-alpha.1` PTC default mode) and Node `^24.22.3 || >=26.13.1`; Apache-2.0 licensed.
- Community plugin; unaffiliated with DeepSeek.
