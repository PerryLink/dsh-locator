# Compatibility

Declared compatibility for this plugin, quoted verbatim from `package.json`.
This file keeps no separate version matrix of its own.

## Host (`@deepseek-ai/dsh`) and Node

- `engines.dsh`: `>=0.2.1-rc.2 <0.3.0 || >=0.2.2-0 <0.3.0 || >=0.2.3-0 <0.3.0-0 || >=0.3.0-0 <0.4.0-0`
- `engines.node`: `^22.19.0 || >=24.9.0`
- DeepSeek Harness `0.3.0-rc.4` itself declares Node `^24.22.3 || >=26.13.1`. The locator keeps its own wider `engines.node` range above, but a host running rc.4 needs that newer Node.
- `peerDependencies` for DSH packages (grouped by identical range):
  - `>=0.2.1-0 <0.3.0 || >=0.2.2-0 <0.3.0 || >=0.2.3-0 <0.3.0-0 || >=0.3.0-0 <0.4.0-0` — `@deepseek-ai/dsh-tools`
- Other peers (not DSH releases): `@deepseek-ai/cordis` `^4.0.5-alpha.1 || ~4.2.0-alpha.3`, `@deepseek-ai/schemastery` `^3.18.5-alpha.1 || ~3.20.0-alpha.3`

`package.json` is the authoritative source for these ranges. DSH evaluates `engines.dsh` with `includePrerelease: true`, which admits prereleases such as `0.3.0-rc.4` and makes the authoritative range equivalent to the simplified `>=0.2.1-rc.2 <0.4.0-0` form in that mode. A plain `node-semver` check without `includePrerelease` rejects the simplified range; for the authoritative range it still admits `0.3.0` prereleases through the explicit `>=0.3.0-0` clause, but rejects `0.2.x` prereleases such as `0.2.4-rc.1`. [install.md](install.md) shows the simplified form.

## Client / host shape

- `dsh.client`: present → dual shape: host plugin plus web client (`platform: "web"`; no `inject` entries).

## Upgrade policy

- Minor follows the host: this plugin minor tracks the DSH minor line it targets.
- Patch = fixes: patch releases fix bugs/docs and may widen a host range to admit a new host release when the plugin code is unchanged; narrowing a range or changing supported minor lines ships as a minor.

## Verification

### Runtime verification (2026-12-23)

Exercised in a live Web profile on Linux/WSL against DeepSeek Harness `dsh-v0.3.0-rc.4` (checkout HEAD `9e7a0955`, rc.4 plus later master commits; 2026-12-23). The installed tarball was `dsh-locator-0.24.6.tgz` (the same `src/` and `lib/` code as 0.24.9; this release changes version metadata, docs and release metadata only), restored and hot-reloaded via HMR:

- the plugin bundle is enabled/active;
- the five default read tools are registered: `locator_find`, `locator_read` and `locator_status` as resident declarations, `locator_resolve` and `locator_cite` with `deferLoading: true`;
- `locator_status` answers and `POST /dsh-locator/v1/status` returns HTTP 200; `version` and `packageVersion` both report `0.24.6` for that tarball;
- the content index finished building (`building: false`); at the 10:15 check it held **226,193 files** (226,143 indexed / 226,314 candidates, 99.9% coverage) across **157 sessions / 2,436 messages** (session and message counts move as DSH rotates sessions), `content.db` ≈ 7.36 GB, and the current session is included;
- the full status payload reports `fileReferenceAugment` with `enabled: true` and `installed: true`;
- the real `@file` completion API (`fileReferences.list`, via the DSH API, not a browser) is verified: `query=agent-status` returns 20 hits — 14 workspace-relative and 6 absolute paths outside the workspace (for example `/path/to/dsh-locator/{src,lib,test}/agent-status*`); the slash-containing negative control `query=src/agent-status` returns 0; after the third query the status reported `lastQueryAt=1797645600403` and `lastQueryMs=22`; the first cold bare query took 94.2 s (workspace-provider cold build while the content index was still building), and later queries took 19–25 ms;
- the DSH-facing surfaces the plugin uses — `fileReferences`, `shortcuts`, `@deepseek-ai/dsh-tools`, `plugin-manager` and session v4 logs — were checked against the rc.4 / HEAD `9e7a0955` source.

As the post-publish step of the 0.24.9 release round, the `dsh-locator-0.24.7.tgz` release tarball built and published by the `release` workflow will be installed in the same live profile and checked for `status.packageVersion = 0.24.9` (engine `0.24.10`). No browser `@file` popup E2E and no Windows/macOS live run are claimed.

### Historical runtime verification (2026-12-23)

A live Web profile on Linux/WSL against DeepSeek Harness `dsh-v0.3.0-rc.2` (checkout HEAD `5cbf6b8`) verified the bundle load, the five default read tools, `locator_status` / `POST /dsh-locator/v1/status` HTTP 200, content loading (~221k files) with session inclusion, and `fileReferenceAugment`. The `dsh-locator-0.24.4.tgz` tarball was the inspected pass; the `0.24.5` tarball was installed and checked in the same profile, including that `status.packageVersion` matched the tarball version. The 2026-12-23 0.24.6 round changed dependency pins, documentation and the committed engine binaries (the latter were the local kqueue fallback build; the release workflow rebuilds them from the tag); its GitHub Release assets were produced out of band and are superseded by 0.24.7.

### npm registry

- `dsh-locator@0.24.9` is published to npm by the `release` workflow (provenance, `gitHead` assertion). **0.22.3 was the previous npm version**; 0.23.x through 0.24.6 were never published to npm (0.23.x–0.24.5 had no npm release, and the out-of-band 0.24.6 GitHub Release assets are superseded). The live runtime checks above installed the GitHub Release tarball, not an npm install.

### Declaration-only compatibility (not runtime-verified here)

- **DSH 0.2.x, future 0.3.0 stable and 0.4.x:** admitted by the declared ranges only; no such host was installed, upgraded or run against this plugin in this verification.
- **Windows and macOS hosts:** the six release engines are built in CI and the Node suite runs on Linux/Windows in CI (macOS gets the cgo engine build and a non-blocking Node smoke job); neither host OS was exercised live here.
- **Browser `@file` completion end-to-end:** not exercised here (no Chromium/Playwright in this environment); the `@file` provider is verified through the real `fileReferences.list` API and the full status payload, not through a browser popup.

### Repository gates

- `pnpm install`
- `pnpm run check` — aggregate gate, declared in `package.json`.
- `pnpm test` — `vitest run`

## Known limitations

- No CI matrix tests every release admitted by the declared ranges.
- Under DSH HEAD's execution-host / working-directory changes, the locator still infers the caller workspace from the session header cwd (`exec.agent.session.header.cwd`); per-call working-directory overrides are not followed yet, and following the host's effective working directory is a follow-up hardening item.
- The first `@file` cold query can be slow: it took 94.2 s in the 2026-12-23 check while the workspace provider was building cold and the content index was still building; later queries took 19–25 ms.
- macOS hosts were not runtime-verified live (release `darwin-*` engines are built on macOS runners with cgo/FSEvents in CI); the browser panel UI and the in-browser `@file` popup were not exercised in a live browser here — the host tool registry, HTTP routes, `fileReferences.list` API and status payload were.
