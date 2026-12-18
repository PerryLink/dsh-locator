# Compatibility

Declared compatibility for this plugin, quoted verbatim from `package.json`.
This file keeps no separate version matrix of its own.

## Host (`@deepseek-ai/dsh`) and Node

- `engines.dsh`: `>=0.2.1-rc.2 <0.3.0 || >=0.2.2-0 <0.3.0 || >=0.2.3-0 <0.3.0-0 || >=0.3.0-0 <0.4.0-0`
- `engines.node`: `^22.19.0 || >=24.9.0`
- `peerDependencies` for DSH packages (grouped by identical range):
  - `>=0.2.1-0 <0.3.0 || >=0.2.2-0 <0.3.0 || >=0.2.3-0 <0.3.0-0 || >=0.3.0-0 <0.4.0-0` — `@deepseek-ai/dsh-tools`
- Other peers (not DSH releases): `@deepseek-ai/cordis` `^4.0.5-alpha.1 || ~4.2.0-alpha.3`, `@deepseek-ai/schemastery` `^3.18.5-alpha.1 || ~3.20.0-alpha.3`

`package.json` is the authoritative source for these ranges. DSH evaluates `engines.dsh` with `includePrerelease: true`, which admits prereleases such as `0.3.0-rc.2` and makes the authoritative range equivalent to the simplified `>=0.2.1-rc.2 <0.4.0-0` form in that mode. A plain `node-semver` check without `includePrerelease` rejects the simplified range; for the authoritative range it still admits `0.3.0` prereleases through the explicit `>=0.3.0-0` clause, but rejects `0.2.x` prereleases such as `0.2.4-rc.1`. [install.md](install.md) shows the simplified form.

## Client / host shape

- `dsh.client`: present → dual shape: host plugin plus web client (`platform: "web"`; no `inject` entries).

## Upgrade policy

- Minor follows the host: this plugin minor tracks the DSH minor line it targets.
- Patch = fixes: patch releases fix bugs/docs and may widen a host range to admit a new host release when the plugin code is unchanged; narrowing a range or changing supported minor lines ships as a minor.

## Verification

### Runtime verification (2026-12-18)

Exercised in a live Web profile on Linux/WSL against DeepSeek Harness `dsh-v0.3.0-rc.2` (checkout HEAD `5cbf6b8`), installed from the GitHub Release tarball (`dsh-locator-0.24.4.tgz` in the inspected pass; the `0.24.5` tarball was installed and checked in the same live profile as part of the 0.24.5 release round, including confirming that `status.packageVersion` matches the tarball version; the 2026-12-18 0.24.6 round changes only dependency pins, documentation, and the rebuilt engine binaries, all covered by `pnpm run check` below):

- the plugin bundle loads and is enabled/active;
- the five default read tools are registered: `locator_find`, `locator_read` and `locator_status` as resident declarations, `locator_resolve` and `locator_cite` with `deferLoading: true`;
- `locator_status` answers and `POST /dsh-locator/v1/status` returns HTTP 200;
- the content index loads (~221k files at the time of the check) and the current session is included in it;
- the full status payload reports `fileReferenceAugment` with `enabled: true` and `installed: true` (`lastQueryAt`/`lastQueryMs`/`lastError` populate only after the `@file` provider is queried);
- the DSH-facing surfaces the plugin uses — `fileReferences`, `shortcuts`, `@deepseek-ai/dsh-tools`, `plugin-manager` and session v4 logs — were checked against the rc.2 source.

### Declaration-only compatibility (not runtime-verified here)

- **DSH 0.2.x, future 0.3.0 stable and 0.4.x:** admitted by the declared ranges only; no such host was installed, upgraded or run against this plugin in this verification.
- **Windows and macOS hosts:** the six release engines are built in CI and the Node suite runs on Linux/Windows in CI; neither host OS was exercised live here.
- **npm registry install:** not verified; the npm token is unavailable (`401`), so the only verified install path is the GitHub Release tarball.
- **Browser `@file` completion end-to-end:** not exercised here (no Chromium/Playwright in this environment); the `@file` provider is verified through the full status payload, not through a browser popup.

### Repository gates

- `pnpm install`
- `pnpm run check` — aggregate gate, declared in `package.json`.
- `pnpm test` — `vitest run`

## Known limitations

- No CI matrix tests every release admitted by the declared ranges.
- The browser panel UI and the in-browser `@file` popup were not exercised in a live browser here; the host tool registry, HTTP routes and status payload were.
