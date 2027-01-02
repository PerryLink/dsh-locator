# Changelog

## [Unreleased]

## 0.24.11 — 2026-12-26

- fix(sqlite): configure PRAGMA busy_timeout = 5000 on content DatabaseSync connection

## 0.24.10 — 2026-12-24

- Compatibility: align with DeepSeek Harness 0.4.0-alpha.1 (`dsh-v0.4.0-alpha.1`); refresh devDependencies/toolchain pins, append-only peer/engines clauses, and the five-language README verification stamps.

## 0.24.9 — 2026-12-23

- Maintenance release: sync the latest repository state, metadata and documentation.

## 0.24.8 — 2026-12-21

- Maintenance release: sync the latest repository state, metadata and documentation.

## 0.24.7 — 2026-12-19

### Fixed

- Release preflight: `CHANGELOG.md` now uses the bracket-free `## 0.24.7 — 2026-12-19` heading required by the `release` workflow (`^## <version>`). The 0.24.6 section had used the older `## [0.24.6] - 2026-12-18` bracket form, which failed the preflight twice.

### Release

- 0.24.7 is cut through the `release` workflow (`publish=true, github_release=true`), which rebuilds all six engines from the tag (the `darwin-*` engines with `CGO_ENABLED=1` / FSEvents), runs the strict `DSH_LOCATOR_REQUIRE_DARWIN_CGO=1` verify gate, the full test suite and the tarball payload check, then publishes `dsh-locator@0.24.7` to npm with provenance and attaches `dsh-locator-0.24.7.tgz` plus `sha256sums.txt` to the `v0.24.7` GitHub Release. 0.24.7 is the first npm release since 0.22.3; 0.23.x through 0.24.6 were never published to npm.

### Compatibility

- Verified on DeepSeek Harness `dsh-v0.3.0-rc.4` (checkout HEAD `9e7a0955`, Linux/WSL live Web profile, 2026-12-19): the `dsh-locator-0.24.6.tgz` tarball (the same `src/`/`lib/` code as 0.24.7) was installed and hot-reloaded via HMR — bundle active, five default read tools mounted (`locator_find`/`locator_read`/`locator_status` resident, `locator_resolve`/`locator_cite` with `deferLoading: true`), `locator_status` and `POST /dsh-locator/v1/status` answer HTTP 200 with `version`/`packageVersion` = `0.24.6`. The content index finished building (`building: false`); at the 10:15 check it held 226,193 files (226,143 indexed / 226,314 candidates, 99.9% coverage) across 157 sessions / 2,436 messages (session and message counts move as DSH rotates sessions), `content.db` ≈ 7.36 GB, and the current session is included; `fileReferenceAugment` reports `enabled`/`installed`. The real `@file` `fileReferences.list` API was exercised through DSH: `query=agent-status` returned 20 hits (14 workspace-relative, 6 absolute paths outside the workspace), the slash-containing negative control `query=src/agent-status` returned 0, and after the third query status reported `lastQueryAt=1797645600403`, `lastQueryMs=22` (the first cold bare query took 94.2 s while the workspace provider built cold and the content index was building; later queries took 19–25 ms). The post-publish check in the same release round will install the `dsh-locator-0.24.7.tgz` release tarball built and published by the `release` workflow into the same live profile and verify `status.packageVersion = 0.24.7` (engine `0.24.7`). No browser `@file` popup E2E or Windows/macOS live run is claimed; see `docs/compatibility.md`.
- No `src/`, `lib/`, dependency or lockfile change relative to 0.24.6; this release changes version metadata, shared docs/assets and the release fix only.

### Docs

- Shared docs, `llms.txt` and the four hero SVG `<title>` elements synced to 0.24.7 (2026-12-19) and DSH 0.3.0-rc.4: current version stamps, both install paths (npm `dsh-locator@0.24.7` and the `v0.24.7` GitHub Release tarball), `--version` expectations, verification stamps, and the tool-surface / caps / route / compatibility statements. The docs no longer describe npm 0.24.x as pending or the registry token as unavailable.
- `docs/compatibility.md` Verification and Known limitations rewritten for the 2026-12-19 rc.4 live run (the 2026-12-15 rc.2 run is retained as history); npm is stated as published for 0.24.7, with 0.22.3 as the previous npm version and 0.23.x–0.24.6 never published. `docs/install.md` records that the out-of-band 0.24.6 release assets are superseded (macOS kqueue fallback, no npm) and that 0.24.7 is rebuilt with cgo FSEvents engines; `RELEASE.md` records the bracket-free CHANGELOG heading requirement and the `publish` / `github_release` workflow inputs.

## 0.24.6 — 2026-12-18

> Superseded by 0.24.7 (see above). The `v0.24.6` GitHub Release assets were produced out of band from commit `121dbe2` with a local engine build (the `darwin-*` engines are the `CGO_ENABLED=0` kqueue fallback, not release-grade FSEvents builds), it was originally published with only a Full Changelog link and no npm-pending note (a superseded notice was added once 0.24.7 shipped), and 0.24.6 was never published to npm. Use `v0.24.7`, which the `release` workflow rebuilds and publishes.

- Compatibility: verify against DeepSeek Harness 0.3.0-rc.4 and refresh the README verification stamps; devDependencies/toolchain pins are aligned to 0.3.0-rc.4 (the declared engines.dsh and peer ranges already admitted 0.3.0-rc.4 and were unchanged).

## 0.24.5 — 2026-12-15

### Fixed

- Version reporting after a hot upgrade: `packageVersion()` now reads `package.json` on every call instead of caching the value at module load, so `locator_status` (full details), the boot-time `last-good-profile` record and the Windows per-version engine copy path use the version actually on disk after an HMR/hot upgrade. Existing `last-good-profile` records are updated on the next boot, not retroactively.
- `locator_status` with `detail: "full"` now exposes the plugin's `packageVersion` under the full `status` payload, next to the existing `fileReferenceAugment` status, so the installed plugin version can be verified without reading the package manifest. The brief payload and the resident tool schema are unchanged.

### Docs

- Shared docs and release metadata synced to 0.24.5: `llms.txt`, `docs/install.md`, `docs/compatibility.md`, `docs/agent.md`, `docs/config.md`, `docs/cli-mcp.md`, `docs/upgrade.md`, `docs/troubleshooting.md`, `docs/performance.md` and the five READMEs now agree on the version/date, on the default agent surface (five read tools registered by default: `locator_find`/`locator_read`/`locator_status` as the three resident declarations, `locator_resolve`/`locator_cite` with `deferLoading: true`; `locator_admin`/`capability_search`/`capability_preflight` only with `enableAdminTools: true`; legacy tools only with `legacyTools: true`) and on installing the exact `v0.24.5` GitHub Release tarball while npm 0.24.x is pending (the registry token is still unavailable; no npm command is presented as currently working).
- `docs/compatibility.md` now separates runtime verification (live Web profile on DeepSeek Harness `dsh-v0.3.0-rc.2`, 2026-12-15) from declaration-only compatibility, removing the contradiction with the README/install `dsh-v0.3.0-rc.2` verification stamp. `docs/install.md` records that DSH evaluates the declared range with `includePrerelease: true`, which admits `0.3.0` prereleases and makes the authoritative range equivalent to the simplified form; a plain `node-semver` check rejects the simplified range and `0.2.x` prereleases, while the authoritative range still admits `0.3.0` prereleases through the explicit `>=0.3.0-0` clause.
- `docs/troubleshooting.md` and `docs/upgrade.md` install guidance, tool-surface statements and release-asset notes updated to 0.24.5 while keeping historical version sections; `/dsh-locator/content` and `/content/rebuild` remain deprecated, kept through 0.24.x and planned for removal in 0.25.0. `llms.txt` now lists the real schema content defaults (1.6 GB body / 200k files / 1 MB per file / 1000 sessions / 8 GB `content.db`; a profile may override them).
- Tests: new cases in `test/paths.spec.ts` and `test/agent-status.spec.ts` cover `packageVersion()` re-reading `package.json` and `status.packageVersion` in `detail: "full"`; `pnpm typecheck`, the full `pnpm test` suite (33 files, 852 tests), `pnpm build`, `node scripts/gen-agent-schemas.mjs --check` and `node scripts/pack-check.mjs` pass.

## 0.24.4 — 2026-12-15

### Fixed

- Security, correctness, documentation, and DSH 0.3.x compatibility fixes from the 2026-12-14 audit; peer dependencies and docs aligned to the 0.3 line.
- Docs: add the Limitations section to the Spanish, Portuguese and Hindi READMEs so they match the Chinese and English editions (design-doc parity); no code/API change.

## 0.24.3 — 2026-12-15

### Fixed

- DSH 0.3.0-rc.2 alignment: devDependencies and release-age pins now target rc.2, and the five-language README / install verification stamps report the rc.2 test run.
- SSRF address classification for `urlFreshness: true` now covers IPv4 mapped/translated IPv6 forms, 6to4, NAT64, Teredo, ORCHID, discard, documentation, benchmarking and additional IPv4 reserved ranges; direct classification tests cover public and private addresses.
- `/content` and `/content/rebuild` remain available (deprecated) through 0.24.x. Docs, deprecation headers and tests now consistently say removal is planned for 0.25.0, instead of claiming removal in 0.24.0/0.24.1.

## 0.24.2 — 2026-12-15

### Fixed

- Security, correctness, documentation, and DSH 0.3.x compatibility fixes from the 2026-12-14 audit; peer dependencies and docs aligned to the 0.3 line.

## 0.24.1 — 2026-12-13

- Diagnostics: `locator_status` with `detail: "full"` now carries
  `status.fileReferenceAugment` (`enabled`, `installed`, `lastQueryAt`,
  `lastQueryMs`, `lastError`), so the whole-disk `@file` wrapper can be
  verified in a live profile without a browser. The full-status `status`
  object already admits extra properties, so the resident tool schema did not
  grow.
- `@file`: wrapper installation/query timestamps are recorded; a service whose
  `list` cannot be replaced reports `lastError` instead of throwing during
  injection.

## 0.24.0 — 2026-12-13

- **Whole-disk `@file` completion**: when DSH mounts `ctx.fileReferences`, the
  locator wraps the existing provider and fills the completion slots the
  workspace provider left free with name-index hits from every configured
  root. Workspace candidates stay first; only bare queries of two or more
  characters are probed; directory-scoped queries are untouched. Failures
  degrade to the workspace provider. `fileReferenceAugment: false` restores
  workspace-only completion; no content/schema rebuild is required.
- Tests: 33 files / 842 tests.

## 0.23.5 — 2026-12-13

- Read status: when a session log is gone and the body comes from the content
  cache, `locator_read` now inherits the citation's `stale` status,
  `freshness.state` and `event-log-cached` warning instead of reporting
  `fresh`.
- Docs: the READMEs and install page now use the GitHub Release tarball while
  npm 0.23.x remains unpublished (the registry token is still unavailable);
  the exact release is pinned as `v0.23.5`.
- Tests: 32 files / 836 tests.

## 0.23.4 — 2026-12-13

- Session evidence: `locator_read` and `locator_cite` now fall back to the
  indexed message body when the session log has been removed, instead of
  answering `event-log-unavailable`; the citation is marked `stale` with
  `event-log-cached`. The content index keeps those rows after DSH deletes a
  session directory, so previously indexed evidence stays readable.
- Tests: cached-body regression coverage for the content index, `locator_resolve`
  and `locator_cite`; the suite is 32 files / 835 tests.

## 0.23.3 — 2026-12-13

- Compatibility: admit the DeepSeek Harness 0.3 line (`>=0.3.0-0 <0.4.0-0`) in
  `engines.dsh` and the `@deepseek-ai/dsh-tools` peer range. The previous
  `<0.3.0` range admitted 0.3.0 prereleases through DSH's
  `includePrerelease` matcher, but refused the 0.3.0 stable release.
- Web UI: the panel shortcut is now a `ctx.shortcuts` command
  (`locator.panel.toggle`): Ctrl+Shift+F on Windows/macOS Web and on Desktop,
  Ctrl+/ on Linux Web. The raw Ctrl+Shift+F listener remains as a fallback for
  hosts without the Client shortcut service and for Linux Web.
- Release: `release.yml` accepts `github_release=true` to build the six engines
  and attach the npm tarball + `sha256sums.txt` to the GitHub Release without
  publishing to npm, so the release stays installable while the npm token is
  unavailable.

## [0.24.12] - 2027-01-02

- Docs: standardize the 11-language READMEs, market docs, and documentation gate.
- Release: patch version bump.

## [0.23.2] - 2026-12-12

- Compatibility: verify against DeepSeek Harness 0.3.0-rc.1 and refresh the five-language README verification stamps; declared ranges are aligned to 0.3.0-rc.1 (engines.dsh/peers only gain >=0.3.0-0 <0.4.0-0 where the previous range did not already admit it).

## [0.23.1] - 2026-12-12

- Compatibility: verify against DeepSeek Harness 0.3.0-alpha.1 and refresh the five-language README verification stamps; declared ranges are aligned to 0.3.0-alpha.1 (engines.dsh/peers only gain >=0.3.0-0 <0.4.0-0 where the previous range did not already admit it).

- Compatibility: declare DeepSeek Harness 0.2.3-alpha.4 support (>=0.2.3-0 <0.3.0-0 in engines.dsh and every @deepseek-ai/dsh-* peer range) and refresh README verification stamps.
- **Query/admin tool layering**: new `enableAdminTools` config (default `false`) keeps the default surface query-only. `locator_admin`, `capability_search`/`capability_preflight` and the legacy admin tools (`locator_rebuild`/`locator_reindex`/`locator_export`/`locator_explore`) are registered only when it is `true`; `legacyTools` still gates the legacy query tools. Tests cover the default and enabled surfaces.

## 0.23.0 — 2026-11-27

Full-surface release: the AI-first surface becomes the **only** default surface (3+1 tools, legacy tools opt-in), `mode: 'auto'` turns into a real cross-source merge with a versioned cursor, and the contract/MCP/CLI/HTTP/engine/doc gaps found by the 2026-11-22 deepening report are closed. The content schema is **unchanged**, so a normal upgrade does not rebuild the content database.

* **Default tool surface (breaking)**: `locator_find` / `locator_read` / `locator_status` stay resident and `locator_admin` stays deferred; the pre-0.22 tools are no longer registered. New `legacyTools: false` config default: `true` registers `locator_search`, `locator_rebuild`, `locator_reindex`, `locator_export`, `locator_resolve`, `locator_cite`, `locator_explore`, `locator_outline`, `locator_symbol` and `locator_repo_map` again with `deferLoading`. Resident declaration budget is **4,408 B** in 0.23 (find 2,518 B + read 1,405 B + status 485 B; 0.22.0 was 4,136 B) with a **≤4,500 B** CI gate; hiding the legacy declarations removes the 0.22 PTC/prompt-caching regression (54,764 B total -> about 21 KB).
* **`mode: 'auto'` merge + cursor v2**: auto now merges every source its `kinds` allow instead of resolving to the first non-empty source: symbol declarations for identifier-shaped queries (headings excluded), body hits from the content index, file/dir names. Stable rank (symbol exact -> body BM25/coverage -> symbol prefix -> symbol substring -> name prefix/substring), identity merge (file path, `(sessionId,messageId)`, symbol path+line+title) with `why`/`sources` union, and `resolvedMode: 'name'|'body'|'symbol'|'mixed'`. The continuation cursor is v2 `{v, mode, queryHash, offsets:{name,body,symbol}, scope, generation, kinds, includeArchived, seen?}` and pins each source's consumed position (plus a bounded seen-identity list), so paging neither loses nor repeats rows; single-source modes keep emitting/accepting v1 cursors. Common words can no longer be hijacked by symbol probes; empty/failed body probes emit `auto-body-*` coverage notes.
* **CJK and short terms**: a 1-code-point term is dropped when a longer term exists (warning `terms-dropped`) instead of failing the query; 2-code-point terms no longer degrade the whole query to bounded LIKE — long terms use FTS/BM25 and short terms are enforced as a candidate post-filter; a query with only short terms still uses the bounded short fallback or answers `query-too-short`. New explicit `includeArchived` parameter on `locator_find`.
* **Contract fixes**: session rows in `compact`/`standard` detail now carry `eventRef`+`seq`, so `locator_read` can read a session hit directly (find -> read no longer breaks); `locator_status` brief includes the engine warning, the bounded roots and the content `truncated` flag (ceiling 600 -> 1,400 chars); `count: 'none'` no longer computes exact totals and `count: 'bounded'` is honoured; `no-matches` is only emitted when there is no more page and zero returned items; where-filtered name counts add a `counts-ignore-where` note; `locator_admin` reports inapplicable parameters as `ignored` and returns `hint`/`nextTools`; `locator_read` collapses duplicate refs, reports `counts.duplicates`/`linesDropped` and points directory paths at `locator_find kinds:['dir']`.
* **Security**: `locator_read`, `locator_resolve` and `locator_cite` now enforce the `notReadable` fence before reading/hashing (answer `content-scope-denied`/`scope-denied`, never return bytes or sizes); the state directory is created `0700` and `index.snapshot`/`index.journal`/`meta.json`/`content.db`/`content-config.json` are created `0600`, with idempotent correction of existing files (POSIX; Windows keeps profile ACLs). Capability risk inference matches risk keywords against the tool **name** only and the explicit overrides cover `locator_read`/`locator_admin` (P0-9). CLI/MCP stay read-only.
* **MCP/CLI**: new opt-in `--api=2026-11` faces. MCP exposes `locator_find`/`locator_read`/`locator_status` (admin never exposed, sessions never returned), converts the host tool DSL to standard JSON Schema (`scripts/gen-agent-schemas.mjs`), supports protocol `2025-11-25` and answers unknown revisions with the newest version, returns the uniform failure envelope in `structuredContent`, and reads roots from `<state>/meta.json` when `--state` is used without `--root` (avoids a full rescan). CLI adds `find`/`read`/`status` + cursors/brief status under `--api=2026-11`, the 12-code exit mapping (0 ok, 1 internal, 2 usage, 3 unavailable, 4 denied/not-found), `--cwd` and the same meta.json roots default; the legacy CLI/MCP defaults are frozen and unchanged.
* **HTTP**: new versioned `POST /dsh-locator/v1/{find,read,status}` answering the shared envelope. The HTTP face has no caller session identity, so `find` is files-only (session rows never searched/returned/counted, scope `roots`/`all`), `read` accepts only file refs and absolute paths, and admin is never exposed. `/search` is unchanged; `/content` and `/content/rebuild` are deprecated (header + `deprecated: true` + `replacement`) and kept through 0.24.x; removal is planned for 0.25.0. Tool-level failures are HTTP 200 with `ok:false`; carrier errors are 4xx/5xx.
* **Engine and operations**: config-drift guard (`stateDir/content-config.json`, 0600) keeps the database when the effective body cap shrinks and looks like a reset profile block, warning `content-config-reset-suspected` and setting `configResetSuspected` instead of deleting/rebuilding a multi-GB index; an explicit `locator_admin reindex full` still forces it. Disk-space preflight defers a full rebuild (`content-disk-space-low`) when the volume cannot hold current DB size x 1.25 + a 256 MiB reserve. Engine takes an exclusive state-directory write lock; `meta.json` carries index stats/last refresh/platform and is rebuilt from the snapshot instead of forcing a rescan; bounded warning samples (20/code) plus `symbols`/`archivedSessions` counters in status; Windows engine binaries are copied under `stateDir/engine/<version>/` before spawn and `locator_status` exposes `engineVersion`/`generation`; read-only `doctor` diagnostics + `stateDir/last-good-profile.json` (0600, 3 records including 2 rotations) that prints recovery steps and never edits the profile; GitHub Releases now publish the tarball + `sha256sums.txt`.
* **Tests and release gates**: schema-budget suite (resident declarations 4,408 B, gate <=4,500 B; PTC total anti-regression), host/MCP/CLI/HTTP parity assertions, `npm pack` pack-check (six engines, lib, client, scripts; unpack and run `--version`/`--help`), `lib` freshness (`build && git diff --exit-code lib`), MCP structuredContent/outputSchema validation and protocol matrix, offline AI eval (query/scope/tool selection, paging union, error recovery, latency p50/p95). The suite is **32 files / 831 tests** and each item above has new coverage; CI records the final count on every run.
* **Docs**: README reworked in all five languages around the 0.23 default surface (links instead of duplicated tables); new `docs/install.md`, `upgrade.md`, `config.md`, `agent.md`, `cli-mcp.md`, `troubleshooting.md`, `performance.md`; `examples/mcp/claude.json` and `cursor.json`; `llms.txt`; troubleshooting now covers profile resets/bundles lost, the Windows upgrade exe lock, `minimumReleaseAge` same-day old `@latest`, stateDir residue after uninstall, the 4-5 minute/several-GB first build and how to verify an install. Upgrade notes are maintained in English and Chinese only.
* **Behaviour/migration**: no content-schema change; `legacyTools` defaults to `false` (set it to `true` before upgrading scripts that call the old tool names); auto-mode agents receive merged pages and must continue with the returned cursor (v2); `locator_status` brief is larger and includes the warning; HTTP `/content*` consumers must move to `/v1/find`/`/v1/status`; state-directory permissions are corrected on first start; the first content build/disk behaviour is unchanged except the new preflight.

## 0.22.3 — 2026-11-22

### Changed

- Marketplace display metadata: icon, localized title/description, author.

## 0.22.2 — 2026-11-22


## 0.22.1 — 2026-11-22

- Compatibility: declare DeepSeek Harness 0.2.3-alpha.1 support (>=0.2.3-0 <0.3.0-0 in engines.dsh and every @deepseek-ai/dsh-* peer range) and refresh README verification stamps.

## 0.22.0 — 2026-11-22

AI-first tool surface. The default agent catalog is now **3+1 tools** (`locator_find`, `locator_read`, `locator_status`, plus the deferred `locator_admin`) with one envelope, opaque cursors and a closed error-code set; the legacy tools remain registered but `deferLoading`, so they no longer tax the initial prompt. Search/coverage/space behaviour is unchanged.

* **`locator_find` (unified search)**: `mode auto|name|body|symbol` (auto = symbol exact -> body -> name), `kinds[]`, `where{pathPrefix,ext,modifiedAfter,minSize}`, `scope workspace|roots|all`, `limit` (10 default, max 50), `cursor`/`offset` (mutually exclusive), `maxChars` (6000 default), `detail compact|standard|full` (compact default), `count`. Results are on one `items` list with `why`, `page{limit,returned,more,nextCursor}`, `counts`, `coverage{indexing,indexTruncated,notes}`, `budget`, `timing`; workspace空页自动放宽一次并回显 `scope.fallback`，分页游标不会丢行/重行。
* **`locator_read`**: read one ref / 1-20 refs / a path; `as meta|excerpt|quote`, `line`, `window 0-20`, `maxBytes` (2000 default); target line always whole, quote returns markdown + citation link + fallback; per-ref errors stay on the item.
* **`locator_status`**: `detail brief` (default, ≤600 chars: index/content/scope/timing) or `full` (all legacy fields).
* **`locator_admin`** (`deferLoading`): `action rebuild|reindex|export` with the legacy parameters, uniform errors; intentionally absent from the initial prompt.
* **Unified contract** (`src/agent-core.ts`): `apiVersion 2026-11`, success/failure envelopes, 12 closed error codes with `retryable/remediation/nextTools`, opaque base64url cursors (`v/queryHash/offset/scope`), detail presets and item-budget accounting, cursor-invalid/scope-empty-workspace/budget-too-small handling.
* **Declaration budget**: measured `JSON.stringify(name+description+parameters)` = find **2,311 B** + read **1,325 B** + status **500 B** = **4,136 B resident** for the locator tools (previous legacy surface ~18 KB); including both capability adapter tools the resident total is 6,101 B. `locator_admin` and all legacy tools are deferred.
* **Legacy compatibility**: `locator_search`, the old `locator_find` factory, `resolve`, `cite`, `explore`, `outline`, `symbol`, `repo_map`, `rebuild`, `reindex`, `export` keep their names/behaviour (deferred); the plugin registers the new `locator_find`/`locator_status` in their place and adds `locator_read`/`locator_admin`. CLI/MCP keep their 5 read-only tools; MCP results already carry `structuredContent` + `outputSchema` and `isError`.
* **Tests**: 26 files / **674 tests** (agent-core/find/read/status/admin + legacy/plugin suites); six engines rebuilt at 0.22.0.

## 0.21.1 — 2026-11-21

AI-contract and safety release. 0.21.1 is the first published release after 0.20.2 and includes the 0.21.0 content/coverage work below plus a set of fixes that make the tools predictable for AI agents.

* **Pagination and limits are now honest**: every tool result is sliced to the requested limit; `nextOffset` advances to the last *returned* row, so rows dropped by the 8 KB output budget are reachable on the next page instead of being skipped forever; `headLimit` is finally min(limit, headLimit); new `budgetChars`, `truncation:{reason,dropped,consumed}`, `hasMore` and `consumed` fields. Default page sizes drop from 50/30 to **10/8** so a default call fits the budget.
* **Compact agent output**: `locator_search`/`locator_find` accept `detail: "compact"` and `evidenceLimit` (full default 10); compact rows keep identity/path/snippet/line/score/ref and drop hash/provenance/freshness/permissions/refStatus (the ref is always kept). On the same 8 KB budget a page now carries ~2.8× (find) / ~3.2× (names) more hits.
* **Scope and count semantics fixed**: workspace no longer reports all-roots totals as scoped hits (`totalAllRoots`/hints); names mode fills the page after cwd filtering and emits `workspace-empty` + a `scope: "all"` hint instead of a silent empty page; `locator_find` names mode applies cwd/pathPrefix; `permissions.visibility` reflects the real scope; count mode reports content counts consistently (`contentCount`/`nameCount`, no fake zero `total`).
* **Cheap content hits**: `locator_find` no longer reads up to 2 MB per hit to compute a hash by default (`includeHash` opt-in; slow 9p/network filesystems skipped), cutting a 10-hit page from up to 20 MB of reads to zero.
* **Structured errors and hints**: additive `errorInfo:{code,message,retryable,hint}` on failure paths and `warningHints` for actionable warnings (`workspace-empty`, `query-degraded`, `bounded-count`, `total-is-global`, ...); old `error`/`warnings` fields remain.
* **Concurrency**: read-only tools declare `isConcurrencySafe`, so `search` + `find` + `status` in one agent step run in parallel; rebuild/export stay exclusive.
* **status tells the truth while building**: content file/message counts reflect live progress instead of `0`, `progress` is forwarded, and resolved `content-db-*` warnings are cleared after a successful full build (historical counts stay in `warningCounts`).
* **explore ranking fixed**: BM25 rank is lower-is-better, so results are now sorted ascending; Top/summary/budget keep the most relevant hits, each ref carries `matchedQuery`/`why`, and truncation distinguishes `maxRefs` vs `budget`.
* **capability safety**: explicit risk overrides make `locator_rebuild`/`locator_reindex`/`locator_export`/`refresh` **write + approval ask** (previously reported read-only), `capability_preflight.ok` now equals `admitted`, tags are stop-word filtered, and the snapshot cache is keyed per agent/scope.
* **CLI and MCP are genuinely read-only**: engine state is copied to a per-process temporary directory (reflink when available) and content DBs are opened immutable, so CLI/MCP can never overwrite the plugin's live snapshot again; content search is filtered to the configured roots and hides session documents by default (`--allow-sessions` opt-in); hits carry refs, search/find return budgets and `nextOffset`; MCP lists output schemas and sets `isError` for `ok:false`; MCP starts one long-lived engine per process instead of one per call.
* **Migration/behaviour**: schema v4 (from 0.21.0) triggers one full content rebuild on first start; `locator_search`/`locator_find` default page sizes are 10/8; `find` no longer returns `hash` unless `includeHash`; CLI/MCP no longer return session documents by default. 589 tests; six engines rebuilt at 0.21.1.

## 0.21.0 — 2026-11-21

Coverage-and-space release. Adds the /mnt/d workspace to content coverage (live configuration), normalizes the schema paths (schema v4), and turns the FTS/space maintenance into an idle loop. Search semantics are unchanged; the upgrade performs one full content rebuild.

* **Coverage**: `/mnt/d` hub + plugin content is included in the live profile (remove the `/mnt/d/` content exclude and raise `contentMaxTotalBytes` to 2.0 GB): +20,629 searchable files / +244.9 MB body, total candidate corpus ~163 k files. Only the two configured roots are included; no whole-drive scan.
* **Coverage denominator fix**: the periodic full sweep counted extensionless binaries that the 4 KiB text sniff rejects, so status reported a false ~95% coverage after the first refresh. Sweep candidates now skip sniff rejects and the denominator matches a full build (real coverage 99.9%).
* **Full-sweep budget**: periodic full sweeps get their own 45 s wall-clock budget (incremental refreshes stay at 8 s), so a sweep completes instead of retrying forever and new files are absorbed.
* **Schema v4 path normalization**: `paths(id, path)` is shared by `symbols.path_id` and `docs_meta.path_id`; symbol kind/language and document kind are integer codes; `doc_key` is replaced by a partial unique file path / session key. Symbols+metadata drop from ~335 MB to ~143 MB of table+index pages (~192 MB saved). Migration goes through the existing version-mismatch full rebuild (no online migration).
* **Idle maintenance loop**: after a build/refresh, if FTS has more than one segment it re-merges to one, then runs a sharded `PRAGMA incremental_vacuum` (1024-page slices with yields) and `wal_checkpoint(TRUNCATE)`; the 120+ MB freelist is returned to the filesystem and segment churn no longer accumulates. New diagnostics: `schemaVersion`, `lastVacuumBytes`, `lastVacuumAt`, exact `ftsSegments` (O(1) structure-record read).
* **Faster builds**: content DB `cache_size=64 MiB`; fresh builds disable FTS automerge and merge once in the idle task; `BATCH_OPS` 1000 -> 4000 with a 4 MiB body cap per batch; the `paths` upsert uses `DO NOTHING` + `lastInsertRowid` instead of `DO UPDATE ... RETURNING` (which forced SQLite to flush an FTS segment per document); `ensureSymbolIndexes` runs in the idle task instead of blocking the build. Live rebuild is expected to drop from 5m44s to about 4-5 min (measured after release).
* **Safety**: default `notIndexed` globs now keep credentials out of the content DB (`_key.*`, `发布令牌*`, `.env*`, `*.pem`, `*.key`, `*.p12`, `*.pfx`, `id_rsa*`, `id_ed25519*`); `/mnt/d` content never includes the token files.
* **CLI**: session/session-event ref resolution in `scripts/locator-cli.mjs` uses the v4 `paths` join.
* **Behaviour/migration**: schema v4 triggers one full content rebuild on first start (background, old DB retained as a quarantine copy). Default content caps are unchanged (1.6 GB body / 8 GB db); only the live profile opts into 2.0 GB. 528 tests; six engines rebuilt at 0.21.0. Space items still planned for 0.22: body dedupe (~389 MB of duplicate bodies measured after full coverage; requires contentless FTS and a short-query rewrite).

## 0.20.2 — 2026-11-21

Coverage-and-quality release. Implements the P0/P1/P2 findings of the second performance study: the content index now covers essentially the whole candidate corpus, full rebuilds are ~2x faster than 0.20.1 (and ~10x faster than the buggy 0.20.0 path), and several search-quality bugs are fixed.

* **Coverage-first defaults**: contentMaxTotalBytes 1 GB -> 1.6 GB, contentMaxDbBytes 5 GB -> 8 GB, contentMaxSessions 100 -> 1000. Live measurement: coverage 69.8% -> 99.9% (142,492 / 142,613 candidate files), 842 sessions / 9,154 messages (was ~83-92 sessions), body 1.49 GB, content.db 4.89 GB live (4.94 GB file, dbOverBudget=false).
* **Two-phase full rebuild**: a fresh build first dumps only candidate metadata, plans the newest-first set that fits the budget (size upper bound), reads only those files and runs a fill pass with the real remaining budget; parallel prefetch workers (default 4, 1 disables) read/decode/extract symbols while the main thread stays the single SQLite writer; fresh builds skip existence queries and evictions. Live full rebuild measured 344 s (5m44s) vs 11 min in 0.20.1 and ~55 min in the 0.20.0 buggy path; 0 evictions.
* **FTS optimize fixed (silent bug)**: the old merge=4,32 is not valid FTS5 syntax and was silently swallowed, so fts_optimized_at stayed 0 and ~800 MB of dead segments accumulated. The correct (docs, rank) VALUES(merge, N) protocol now runs in an idle task after the build (first negative N, then positive until total_changes delta < 2), writes fts_optimized_at on success and records content-fts-optimize-failed on failure. Live: segments 1, 0 warnings.
* **Wide-query ranking**: adaptive bm25 for wide result sets now pages files and sessions separately (files first, sessions at most 30% of a page) with a light term/title/path rerank instead of rowid order. Live the top-20 file share 0% -> 100%; narrow queries keep identical bm25 ordering.
* **Two-character queries**: queries with exactly 2 code points (Chinese or ASCII) no longer fail with content-query-too-short: name hits come first, then a bounded/cancellable LIKE/GLOB scan (<=2 s, rowid-range chunks) returns file hits with shortQueryFallback: true and warning content-query-short-fallback. Live 索引 answers in ~30 ms; 1-character queries still reject.
* **Workspace content scope fallback**: when the caller cwd is inside a name root that the content index excludes (e.g. /mnt/d) and a workspace content query returns nothing, the tool retries globally (fileHitsAllRoots) and reports scopeFallback: global; verified live for a /mnt/d cwd.
* **Refresh responsiveness**: content refresh/build loops yield every ~40 ms or 64 documents, incremental refreshes have an 8 s wall-clock budget (content-refresh-budget warning, resumes next tick), evictions are sliced, and build/refresh memory is released. No more multi-minute incremental refreshes.
* **Unwatched-root freshness**: engine --unwatched-refresh (default 300 s) refreshes 9p/DrvFs-style roots every 5 minutes with a 2x backoff cap (worst-case detection 10 min), pressure gating and debug.FreeOSMemory() after each real refresh; status exposes unwatchedRefreshMs/nextRefreshAt/refreshRounds/refreshSkippedByPressure.
* **/combined and panel**: content freshness is fetched in one batched query (ContentIndex.mtimesForPaths); full responses strip evidence fields after the first 10 hits (evidenceLimit, 0-50); empty queries cost no requests and no stat/hash enrichment; the panel understands the short-query marker.
* **Content quality**: extension-less text detection (4 KiB sniff, contentTextSniff), ~70 new text extensions (.ipynb/.s/.cmake/.lua/.pyi/.svelte/.vue/...), session window no longer drops already-indexed logs when new sessions appear, extraction/build warnings are counted in content_meta and exposed via diagnostics, worker search cache_size 16 -> 64 MiB.
* **P2 items**: batch size 250 -> 1000 writes; new databases enable PRAGMA auto_vacuum=INCREMENTAL; the schema-v4 items (symbols path normalization ~-114 MB, body dedupe ~-98 MB) were evaluated and deferred: they require a SCHEMA_VERSION bump plus a multi-GB rebuild, and space is explicitly secondary to coverage.
* **CI hardening**: canonical-path spellings are returned for every requested spelling in `mtimesForPaths` (macOS `/var` -> `/private/var`); content builds yield after every FTS row insert so a 1 MB body cannot stretch the event-loop p95 on slow runners.
* **Behaviour/migration**: default content caps and session window changed, so the first 0.20.2 start should run one full content rebuild (background; live measured 5m44s). contentMaxDbBytes now measures live pages (page_count - freelist), so a merge that leaves free pages does not trigger the 6-hour idle rebuild loop. 512 tests; six engine binaries rebuilt at 0.20.2.

## 0.20.1 — 2026-11-20

* **Full content rebuild regression**: a fresh rebuild creates the symbols indexes after the bulk insert pass, but `writeSymbols` still issued a per-file `DELETE FROM symbols WHERE path = ?` while no path index existed — a full scan of the growing symbols table (measured ~22 ms per file at 700 k rows). Full rebuilds therefore crawled (about 50 minutes on the live corpus instead of the expected few minutes). Deletes during the fresh build are now deferred and applied once the indexes exist, and the same holds for evictions performed while the build is running.
* **`contentMaxDbBytes` default** raised from 2 GB to 5 GB: the FTS trigram layout stores roughly 4–5× the body budget on disk, so the old default made every full index look over budget and schedule an idle rebuild every six hours.
* No engine behaviour change; engines rebuilt for version consistency. `443 tests`.

## 0.20.0 — 2026-11-20

Performance and footprint release: name index, content index, runtime and panel were profiled end-to-end; every P0/P1/P2 item from the performance study is implemented or explicitly superseded. See `00-live/PERFORMANCE-RESEARCH-dsh-locator-2026-11-20.md` (research notes) for measurements.

* **Default index scope**: well-known toolchain/package caches (`go/pkg/mod`, `.cargo*`, `.rustup`, `.local/lib`, `.local/share/pnpm`, `site-packages`, ...) are now pruned from the name index, watcher and Windows USN path by default; `includeCaches: true` restores the old behaviour. On the live profile this removes ~75% of entries; the first 0.20 start converges the existing snapshot through the diff refresh (a rebuild is immediate).
* **Engine memory and persistence**: `memoryLimitMB` semantics are now `0 = auto` (clamp 25% RAM to 384–1024 MiB) and the limit is always passed to the engine; snapshot load is streamed (no whole-file buffer retention), derived pinyin/fold tables are built in one pass, autosave debounce tracks the last change instead of the first, and saving releases the index read lock before writing. Snapshot compaction moves out of the write lock with a 5% tombstone threshold. Optional zstd snapshot compression (`snapshotCompression: "none" | "zstd"`, default none) and an incremental base+journal snapshot (P2) are available; old v1 snapshots are read and migrated.
* **Watcher and fallback refresh**: Linux watcher initialisation is driven by the in-memory directory index (no full-tree walk), runs asynchronously (ready no longer waits for 10⁵ watches), honours `watchMaxDirs` (default 120000) with a partial-coverage middle state, and 9p/DrvFs roots refresh through an upsert diff instead of remove-subtree+rescan: no tombstone churn, no snapshot write when nothing changed, and exponential backoff with jitter for slow roots.
* **Name query engine**: folded substring matching uses `IndexByte` probing, glob queries take single-wildcard fast paths, extension filters use a bitmap, pinyin lookups are guarded by a bitmap, regex queries pre-filter on extracted required literals, top-k selection streams per worker (no full hit materialisation), and scan paths compare parent chains without allocating path strings; precompiled exclude matchers. Benchmarks show 27–88% lower query/scan CPU.
* **Content search**: adaptive bm25 (bounded-count probe; wide result sets skip rank ranking and are cheaply ordered in JS), filter SQL split into page/count plans, a TTL+LRU cache with single-flight, worker-side cancellation (message + SharedArrayBuffer) and a 2-worker pool, read-only worker PRAGMAs, and automatic degradation for queries over one second. Common-word queries measured 10–80× faster.
* **Content indexing**: generation-based refresh fast path (no full 1.5 M-entry dump when the engine index did not change), budget eviction with coverage diagnostics (a full body budget no longer freezes new files), batched write transactions (250 writes/commit, WAL checkpoint after a build), FTS optimize after full builds, symbols capped at `contentSymbolsPerFile` (default 500) with generated/vendored sources skipped, symbols indexes created after the bulk load, symbol backfill from the docs table, extraction moved to a worker thread (512 MB heap, 5 s deadline, hash-keyed cache) with an 8 MiB default document cap, streamed multi-frame session-log decoding with append-only tails and a `contentSessionMaxBytes` head cap, and memory/IO adaptive throttling (load, PSI, battery).
* **repo_map / symbol SQL**: `locator_repo_map` aggregates by path in SQL, filters by configured root and enforces hard row/character caps (no more multi-GB materialisation); `locator_symbol` uses the name index for exact/prefix and a covering-index probe for substrings.
* **Panel and HTTP**: `/combined` enrichment is asynchronous with a concurrency limit, short TTL caches, lazy and 9p-aware hashes (default 5 per response) and an optional `compact` mode; the HTTP layer cancels content queries when the client disconnects and fixes `/search` `nextOffset` accounting. The panel now searches in two phases (names first at ~90 ms; content after a 300 ms pause; content skipped below 3 characters; `count:none` while typing; 20-entry LRU; stale requests aborted), caps rendered rows at 300 with incremental `loadMore`, reuses highlight regexes and polls only `/status` while a build is running.
* **Configuration**: new knobs `includeCaches`, `watchMaxDirs`, `snapshotCompression`, `prewarm`, `resourcePreset` (`balanced`/`eco`/`performance`), `contentEvict`, `contentSymbolsPerFile`, `contentMaxDbBytes`, `contentRankAdaptive`, `contentQueryCacheSize`, `contentQueryCacheTtlMs`, `contentSessionMaxBytes`, `contentRefreshAdaptive`, `combinedBudgetChars`, `combinedEnrichConcurrency`, `combinedHashMaxHits`; `contentExtractMaxBytes` default is now 8 MiB; `memoryLimitMB=0` now means auto instead of unlimited.
* **Observability**: `locator_status` and HTTP `/status` expose engine RSS/HWM/heap/GC/snapshot/save/compact counters, watcher coverage/limits, queue depth, refresh modes and backoff, generation, and content coverage/DB/WAL/eviction/optimize diagnostics.
* **Behaviour changes / migration**: toolchain caches are no longer name-searchable by default (`includeCaches: true` restores); `status.builtAt` is Unix milliseconds; `watching` is false while the asynchronous watcher installs (use `watchInitializing`); existing 0.19 snapshots still contain cache entries and converge on the first diff refresh (run `locator_rebuild` for an immediate shrink); the FTS layout schema v4 (contentless/split tables) was evaluated and deferred — its measured benefit (~100 MB) does not justify a 4 GB database migration over the already-shipped `contentMaxDbBytes`, eviction and FTS optimize; per-root snapshot sharding is superseded by the incremental journal.
* `443 tests`; six engine binaries rebuilt at 0.20.0 (darwin release binaries are rebuilt on macOS by CI).

## 0.19.4 — 2026-11-20

* **Panel language default**: the panel resolves its locale dynamically (host `<html lang>` wins; unsupported or absent tags default to Chinese) instead of freezing a module-load constant, so a host that switches to Chinese after client boot is reflected. The live profile also pins the DSH locale preference to `zh`.
* No other runtime change; engines rebuilt for version consistency (336 tests).

## 0.19.3 — 2026-11-19

* **Documentation iteration**: the five READMEs now list all twelve locator tools plus the two capability adapters, add CLI/MCP usage, and document the 0.19.0 configuration surface (document extraction, code symbols, result budget, ignore layers, URL freshness, external hooks); install examples and performance numbers are refreshed from 0.19.x measurements. No runtime behaviour change; engines rebuilt for version consistency (336 tests).

## 0.19.2 — 2026-11-18

* **Documentation fix and 0.2.2-rc.4 alignment completed**: restores the corrupted intro sentence and compatibility line in all five READMEs (0.19.1 inserted the `dsh-v0.2.2-rc.4` stamp mid-sentence), and actually applies the rc.4 adjustments announced in 0.19.1 — `@deepseek-ai/dsh-tools` devDependency 0.2.2-rc.4 and the append-only `>=0.2.2-0` clause in `engines.dsh` and the dsh-tools peer range. No runtime behaviour change.
* **Panel search entry**: the sidebar-footer launcher button is removed; the only search entry is now the session-header icon (Ctrl+Shift+F still opens the panel). That icon uses a 16 px stroked magnifier in a 28 px hit target and is vertically centred so it matches the adjacent header controls.

## 0.19.1 — 2026-11-18

* **DeepSeek Harness 0.2.2-rc.4 compatibility**: the `@deepseek-ai/dsh-tools` devDependency moves from 0.2.2-rc.3 to 0.2.2-rc.4, and every dsh peer/engines range gains the append-only `>=0.2.2-0 <0.3.0` clause. No runtime behaviour changed; all five READMEs now name `dsh-v0.2.2-rc.4` and the v0.19.1 git-install stamp.

## 0.19.0 — 2026-11-18

* **Chinese file names**: the name index normalises full/half-width, case and CJK compatibility characters and matches pinyin — full syllables (`guojia`), initials (`gjjy`/`gjy`) and mixed queries (`guo家`) find Chinese filenames; the snapshot format is unchanged and old snapshots build the derived pinyin keys on load.
* **Incremental periodic rebuild**: the fallback rebuild now rescans only roots the watcher cannot cover (9p/NFS/SMB...) and reuses healthy watched roots; failures or root changes fall back to a full scan. New engine flag `--no-incremental-refresh` restores 0.18 behaviour; `locator_status` reports `incrementalRefresh`/`watchUnwatchedRoots`/`refreshMode`/`refreshReason`/`refreshScannedRoots`/`refreshSkippedRoots`/`refreshEntries`/`refreshTookMs`/`refreshAt`.
* **Document bodies**: content search extracts PDF/Word/Excel/PowerPoint/EPUB text lazily (`contentExtractDocuments`, `contentExtractMaxBytes`); damaged or oversized files produce a warning instead of failing the build; hits expose `format`.
* **Code symbols and repo map**: additive `symbols` table plus `docs_meta.format` (no user_version bump), populated during content indexing (`contentIndexSymbols`, `contentSymbolMaxBytes`); new tools `locator_outline`, `locator_symbol`, `locator_repo_map` (token budget, ranked by symbol count). 14 languages + Markdown headings, heuristic parser (no AST).
* **Result budget and modes**: `locator_search` and `locator_find` accept `mode` (names/content/count), `headLimit` and `contextLines`; return `totalCount`, `nextOffset`, `truncated`, `budget` (default 8000 chars), plus `format`/`refStatus`/context on hits. Host output schemas updated.
* **Evidence layer**: `locator_resolve` returns additive `status` (fresh/stale/missing/tombstoned), `checkedAt` and `anchor`; `locator_cite` gains `detail: exact|compact` (verbatim quote + offsets + fallback link) and `maxBytes`; file refs carry `line/cs/ce`; `locator_find` hits expose `refStatus`.
* **URL ref freshness** (opt-in `urlFreshness`, default false): conditional GET with ETag/Last-Modified and a bounded body hash, persisted in refs metadata; 304 → fresh, 404/410 → missing, unreachable → stale.
* **Ignore semantics**: `notIndexed` / `notSearchable` / `notReadable` (globs) separate what enters the content index, what the name index may return, and what agents may read; `locator_status` shows the effective rules.
* **Panel**: official mention interop (bare `@path` / `@"path"`, session `@[title](dsh-session:...)`), Quick Switch from pasted refs/mentions, evidence details (`Ctrl+I` / row click) with freshness/permissions/hash/session ids, copy ref / Markdown citation, open/locate/jump; `/combined` hits now carry evidence fields; 45 new strings in all 9 languages.
* **Public API and MCP**: `GET /dsh-locator/search?q=...` on the same trust fence; `locator-cli` (search/find/status/resolve/cite with JSON output) and `locator-mcp` (read-only MCP stdio server) are shipped and exposed as npm bins; `locator_explore` runs multi-query exploration with a token budget.
* **Optional hooks**: `rerankCommand` (post-rank find results) and `ocrCommand` (text from scanned PDFs) as external commands, both off by default.
* `332 tests`; six engine binaries rebuilt at 0.19.0 (darwin release binaries are rebuilt on macOS by CI).
## 0.18.0 — 2026-11-17

* **Remote-filesystem roots are no longer walked for inotify**: NFS, SMB/CIFS, Ceph, AFS and WSL 9p/DrvFs roots cannot deliver usable inotify events. The Linux watcher now skips their per-directory walk entirely instead of installing one watch per directory and only then reporting "degraded", so a 9p root no longer costs seconds-to-minutes of startup/rebuild time or tens of thousands of kernel watch slots. Those roots keep the periodic rebuild fallback and still report `watchDegraded` with the same reason; local roots keep native watching.
* **A content refresh that collides with an engine rebuild keeps the database**: if the engine starts a re-scan (periodic fallback rebuild or `locator_rebuild`) between content-refresh pages, the refresh now defers to the next cycle with a `content-refresh-deferred` warning instead of falling back to a full content rebuild (which re-read every indexed file). The previous behaviour could unexpectedly rebuild the multi-GB content database on a busy, large-root profile.
* `206 tests` (plus two new Linux watcher tests in the Go suite); six engine binaries rebuilt at 0.18.0.

## 0.17.0 — 2026-11-16

* **Host 0.2.2 compatibility (panel HTTP)**: DSH 0.2.2 authenticates each Web route before dispatch and hands the admitted Peer to the handler, and it replaced the old `connection.requestRejection` trust-fence hook with `connection.admit`. The HTTP surface now trusts the host-admitted Peer (keeping the local same-origin markers), still accepts either legacy connection shape, and stays fail-closed 503 when no signal exists — restoring every `POST /dsh-locator/*` route instead of answering 503. Tests cover peer admission, rejection pass-through, throwing/absent services and the local same-origin fence.
* **Session hits carry their event address**: `locator_find` session hits add `seq` and `eventRef` (`ref://session-event?sid=…&seq=N`) for every indexed message, so a cited session result resolves through `locator_resolve`/`locator_cite` without a second lookup. Fractional `provenance.indexedAt` values are truncated so the declared integer schema can no longer reject a result.
* **Ref counts in `locator_status`**: new additive `content.refs` (`total`, `byKind`) counting distinct stored URL / session-event / spill / attachment refs.
* **Lazy missing markers**: resolving a spill or attachment ref whose target is gone writes a one-shot `missing` marker into the existing refs metadata and answers later resolves from it (warning `missing-state-cached`), avoiding repeated filesystem probes.
* **Panel**: Capabilities tab and ref chip strings are localised in all nine languages (English fallback unchanged), the tab states that it shows the global capability registry (preset-scoped tools such as `bash`/`write` may be absent), and URL refs render as a readable truncated URL with an origin/title tooltip.
* **Client test**: new `test/client.spec.ts` checks that the single-file bundle parses, that all nine locale key sets match the English baseline (including template placeholders), that the panel route markers exist and that the URL-ref helper behaves.
* **Stability**: `test/lag.spec.ts` uses an explicit wait deadline and self-calibrated gap budgets instead of a fixed poll and absolute thresholds.
* `205 tests`; six engine binaries rebuilt at 0.17.0 (darwin release binaries are rebuilt on macOS by CI).

## 0.16.0 — 2026-11-14

* **Capability view in the Web panel (Wave 3, part 2)**: new `POST /dsh-locator/capabilities` route (same trust fence as every other panel route) serves `capability_search` and `capability_preflight` data from the live tool/skill registries. The panel gains a **Capabilities** tab: type an intent, get ranked cards with kind/risk/approval, select one to see its preflight result (`callable`, schema validity, side effects). English strings; other locales fall back.
* The HTTP handlers reuse the same `capabilities.ts` snapshot builder as the agent tools (no duplicate registry, no execution).
* `183 tests`; six engine binaries rebuilt at 0.16.0.

## 0.15.0 — 2026-11-14

* **Wave 2 evidence refs**: `locator_find`/`locator_search` results now resolve URL, session-event, spill and attachment evidence too. Session logs are parsed once into an additive `refs`/`refs_meta` store in `content.db` (no `user_version` bump, no rebuild of the 6.6 GB file index): `web_search`/`web_fetch` URLs from tool-result `meta` (no `contentIndexToolResults` needed), spill locators from the result notice, attachment digests from message blocks, and one session-event ref (`ref://session-event?sid=…&seq=N`) per indexed message.
* `locator_resolve` handles the new kinds with the same workspace authorization rule (session cwd equality); spill files are checked for existence, realpath and session-directory ownership, attachments against the local attachment store. `locator_cite` renders labels for them.
* The Web panel's combined endpoint now attaches `ref` to file/directory/session hits and result rows get a copy-ref chip (English strings; other locales fall back).
* Upgrading an existing index table only re-reads session logs once to fill refs; file documents and their byte counters are untouched.
* `182 tests`; six engine binaries rebuilt at 0.15.0.

## 0.14.0 — 2026-11-14

* **Capability adapter (Wave 3, part 1)**: new tools `capability_search(intent, kinds?, riskMax?, ...)` and `capability_preflight(capability, argsJson?)` index the **live** DSH registries — tool definitions (including `mcp__<server>__<tool>` entries) and the skill catalog — and add intent matching, inferred risk (read/write/exec plus approval/sandbox hints), argument-schema validation and side-effect reporting. It reads `ctx.tools.definitions()` / `ctx.skills.list()`; it does not duplicate discovery and has no embedding dependency.
* Snapshot cache (60 s) and graceful degradation: a missing skill service or registry produces warnings instead of breaking the tool.
* `171 tests`; six engine binaries rebuilt at 0.14.0.
* Deferred and explicitly documented: refs persistence plus URL/spill/attachment refs and the panel ref chip (Wave 2), the panel capability view (Wave 3 UI), and tenant/enterprise packaging (blocked on a real dsh-ee instance and credentials).

## 0.13.0 — 2026-11-14

* **Authorization fix**: `locator_find` no longer lets `sessionId`, `scope: "all"` or `pathPrefix` bypass the caller's identity. An explicit session id is allowed only for the caller session or sessions whose immutable `cwd` equals the caller cwd (the same rule as DSH's session-query tools); `pathPrefix` must resolve inside the configured roots; `scope: "all"` still searches every indexed file but keeps session documents inside the caller's authorized set unless the new `allowCrossWorkspaceSessions: true` is configured.
* **Workspace scope for name search**: `locator_search` now defaults to the caller cwd when that cwd is inside an indexed root (`scope: "all"` searches every configured root; a cwd outside the roots falls back to the indexed roots and says so in `scopeFallback`).
* **Citable evidence refs**: every `locator_search`/`locator_find` hit now carries `ref` (`dsh-session:` URI for session messages, `ref://file?...&sha256=` for files) plus `provenance`, `freshness` (fresh/stale/missing/unknown) and `permissions`. New tools `locator_resolve` (metadata + bounded, authorized excerpt) and `locator_cite` (markdown/mention/json citations) make hits quotable instead of just paths.
* Session cwd is recorded in the content index (`sources.cwd`, additive migration; first refresh re-reads session logs only, never the 6.6 GB file index) to drive the authorization rule.
* `164 tests`; six engine binaries rebuilt at 0.13.0.

## 0.12.1 — 2026-11-14

* Panel: **root filter** for multi-root installs (files, dirs and content hits narrow to the selected root; the route re-authorizes the requested prefix against the configured roots), **CSV/JSON export** of the currently loaded/filtered rows, **recent-query suggestions** in the `Ctrl+F` find bar, and an **archived-sessions** checkbox that includes archived logs for one query.
* Client languages: **ja/fr/de/ru** added (nine languages total, all following the host `<html lang>`; every pack carries the same 125 keys and only falls back per missing string).
* Archived sessions are now always indexed (so the panel can reveal them per query, or with `contentIncludeArchived: true`) but stay out of ordinary results; toggling archived search needs no rebuild.
* Optional **tool-result index**: `contentIndexToolResults: true` indexes `tool/result` text as its own session documents (title = tool name, message id = call id). Off by default; toggling it rebuilds session documents only.
* **Line-level open**: `/open` accepts `line`; VS Code-family editors (`code`, `cursor`, `codium`, `windsurf`, `code-insiders`) and Sublime are launched with a goto argument, `DSH_LOCATOR_EDITOR` overrides the detection, and other setups fall back to a plain open (the response reports whether the jump was honored).
* CI: non-blocking **macOS Node smoke** job (`continue-on-error`), so a missing/cancelled hosted runner cannot block a release; the required gate stays Linux/Windows plus the real macOS engine build.
* `146 tests`; six engine binaries rebuilt at 0.12.1.

## 0.11.8 — 2026-11-14

* Fix `locator_find` workspace scope when the caller cwd is outside every indexed root: it silently returned only the current session's messages even though there is no workspace file subset to restrict to. File bodies are now searched across the indexed roots while session hits stay limited to the caller session.
* `142 tests`; six engine binaries rebuilt at 0.11.8.

## 0.11.7 — 2026-11-14

* Fix `locator_find` workspace scope returning no file hits: the session filter and the caller-cwd path filter were **ANDed on the same row**, which can never match (a row cannot be both a session log and a cwd file). They are now composed by document kind — session rows from the caller's session log, file rows under the caller's cwd — so workspace-scope content search finds file bodies again.
* Before the active session settles and is indexed, workspace scope now searches file bodies without the session filter and reports an `unknown-session` warning instead of returning zero hits for every query.
* `141 tests`; six engine binaries rebuilt at 0.11.7.

## 0.11.6 — 2026-11-14

* Fix `locator_find` being rejected by host output validation: the declared `state` schema was missing `fullIndex` and `reasoningIndex` (both on `ContentState` since 0.11.3) and the new `progress` field, so every call failed with `invalid output` instead of returning hits. `locator_status` now also returns the content index state (`content`); its schema always declared that object but the implementation never filled it.
* Both tools now share one content-state output schema, with tests that validate real status snapshots against it.
* `139 tests`; six engine binaries rebuilt at 0.11.6.

## 0.11.5 — 2026-11-14

* **Content build progress**: while a build runs, `content.progress` reports the current phase (`files` / `sessions`), scanned entries, the known total and the current path; the HTTP `status` route, `locator_status` and the Web panel (all five client languages) show it, and it disappears when the build finishes or fails. Builds can take minutes on a full index, so `building: true` alone left the panel and the agent blind.
* `136 tests`; six engine binaries rebuilt at 0.11.5.

## 0.11.4 — 2026-11-14

* Toggling `contentIndexReasoning` now rebuilds **only session documents**, keeping the 185k-file index intact instead of re-reading every file.
* Enforce smaller content caps against an existing database: if `contentMaxTotalBytes`, `contentMaxFiles` or `contentMaxFileBytes` shrink, the next boot rebuilds instead of leaving out-of-budget rows searchable. Hitting `contentMaxFiles` now sets `truncated`.
* `locator_find` accepts `offset` and returns it, so agents can page through content hits; content search already supported the underlying offset.
* Panel adds **Copy paths** for all currently loaded/filtered rows, in addition to Load more.
* 133 tests; six engine binaries rebuilt at 0.11.4.

## 0.11.3 — 2026-11-14

* Expose content capabilities in status: `fullIndex` (both caps explicitly 0) and `reasoningIndex` (assistant reasoning blocks included). `locator_status` and the panel status line show `full-index` / `reasoning-indexed` so users can tell which mode is active.
* Client language selection now prefers the host `<html lang>` set by the DSH locale service, falling back to `navigator.language`; this follows the product locale instead of only the browser UI language.
* Six engine binaries rebuilt at 0.11.3; 130 tests.

## 0.11.2 — 2026-11-13

* Add `contentIndexReasoning: true` (default off). When enabled, assistant `reasoning`/`thinking` blocks are indexed as part of the same session message document, after the final answer, so `locator_find` can search thinking traces while jumps still target the message. The 8KB session body cap keeps the answer before reasoning.
* Toggling the option is persisted with a `reasoning` content-meta flag; changing it forces a session rebuild so turning it off removes stale thinking rows instead of leaving hidden searchable text.
* Default remains off: reasoning is noisy, large, and may contain scratch work; this is an explicit privacy/disk choice. Live is configured with it on.
* Tests cover default exclusion, enabled indexing, and the rebuild-on-toggle path.
* HTTP panel routes are now registered even when the host `connection` service is still activating; every request re-checks the trust fence and answers 503 while it is unavailable, instead of leaving the panel with permanently missing routes until restart. `httpConnectionOptional: true` falls back to host authentication plus same-origin Fetch metadata on hosts where connection is absent by design (default false, fail-closed).

## 0.11.1 — 2026-11-13

* Add `contentFullIndex: true` as the explicit one-switch full-content mode. It overrides `contentMaxTotalBytes`/`contentMaxFiles` to unlimited; the numeric caps and their defaults are unchanged. This avoids making users hand-write two zeros and makes the disk/build trade-off discoverable.
* Status/docs use the same language: full mode is opt-in; the default remains capped at 1 GB / 200k files.

## 0.11.0 — 2026-11-13

Search coverage, panel productivity and boundary hardening.

* **Full content index mode**: setting `contentMaxTotalBytes: 0` and `contentMaxFiles: 0` indexes every eligible text file (reference machine: ~185k eligible files / 2.0 GB text, ~5.9 GB FTS database; contentExcludes already removes package/toolchain trees). The first build takes a few minutes and exact/first-page queries stay ~0.04–0.7 s for common terms (worker remains the only query path, timeout still bounded). The default caps stay at 1 GB / 200k so ordinary installs do not silently consume tens of GB.
* **`locator_find` default scope fix**: a caller cwd outside every configured root no longer restricts file hits to that cwd (which necessarily produced zero rows); it searches the indexed roots while session hits stay limited to the caller session. Explicit `scope: "all"` still crosses both. The tool description states the behavior.
* **Panel pagination/history/filter**: name and content groups support offsets; the panel has a Load more button, recent searches (localStorage, per-item and clear-all), and an in-results filter over loaded rows. Content search accepts an offset and returns the same total count across pages; the worker protocol carries it unchanged.
* **Boundary hardening**: Linux targets below a nested mount point inside a root are refused (bind-mount escape defence via `/proc/self/mountinfo`); `/open` opens the final component with `O_NOFOLLOW` and compares inode/device against the authorized stat before spawning, narrowing the TOCTOU window. Symlink/realpath checks remain.
* Tests: 122+ vitest (offset/page tests incl. content paging, mount-escape, outside-root locator_find, panel jsdom harness covering filter/load-more/history).

## 0.10.1 — 2026-11-12

Watcher hotfix for 0.10.0.

* Transient `ENOENT`/`ENOTDIR` during the native watcher's directory walk (pnpm `_tmp`, editor swap files, build outputs disappearing between readdir and lstat) no longer marks the watcher degraded and starts a 30-minute refresh fallback. Those entries are treated as normal churn; only persistent permission/limit failures degrade coverage.
* The engine status route and `locator_status` now expose `watchDegraded`, `watchReason`, `watchRoots` and `refreshFallback`, and the panel shows `watcher degraded; periodic refresh active` instead of silently claiming native watching.
* Six engine binaries rebuilt as 0.10.1 (darwin remains the local kqueue dev fallback; release/CI builds the cgo/FSEvents artifact).

## 0.10.0 — 2026-11-12

Full-plugin hardening pass from a 20-agent audit. This release focuses on stability, release integrity, security boundaries, client correctness and performance rather than new search features.

**Stability / performance**
* Whole-word content search now has a hard scan budget (rows, bytes, time) and stops with a bounded count + `scan-capped` warning instead of scanning an unbounded corpus.
* A content worker timeout no longer falls back to the same query on the host event loop; it returns `content-search-timeout` (or a worker error) and discards the stuck worker. This removes the multi-second DSH freeze.
* Content queries are bounded to 256 characters / 32 terms / 3 characters per term; shorter or over-long queries return explicit errors instead of a full-table LIKE/GLOB scan. NUL/control characters are rejected. emoji are counted by code point.
* Content refresh reuses a successful parse before replacing a session; a read/decompression failure keeps the old messages and retries next refresh. `maxFiles` no longer deletes tail documents after a transient read failure. Corrupt/zero-byte/old-schema content databases are quarantined and rebuilt.
* Engine: generation only advances on real changes; snapshot save is dirty-debounced (60 s quiet / 5 min max) and shutdown skips an unchanged snapshot; `sort=path` no longer builds a path map for every hit; dump supports `since`/`mtimeFrom`; watcher reports degraded/fallback state and `--refresh 0` disables periodic rebuilds; Windows roots/handles stay paired.
* Six engine binaries are rebuilt at 0.10.0; the release workflow rebuilds Linux/Windows on Ubuntu and darwin with cgo/FSEvents on macOS, verifies versions, and refuses to publish from a red CI commit.

**Security / boundaries**
* HTTP panel routes now require the DSH `connection` service (fail-closed), enforce POST + JSON content-type, same-origin Fetch metadata, 64 KiB body limit and proper 400/405/413/415/503 responses.
* `/reveal` and `/open` resolve real paths and reject symlink escapes from the indexed roots; `/open` rejects executable/script extensions. `locator_export` defaults to the plugin state directory, validates ownership before overwrite and writes atomically; `locator_rebuild` only accepts configured roots/excludes subsets.
* `locator_find` now exposes `matchMode`, `caseSensitive`, `wholeWord`, `sessionId`, `count`, `countLimit`, `pathPrefix` and defaults to **workspace scope** (caller session for session hits, caller cwd for file hits); `scope: 'all'` is explicit cross-workspace access. The tool description, count/warnings and session/message references are rendered for the agent.

**Client**
* Panel result rows keep focus, so Esc/arrow/F3/Enter work after clicking a hit; a document-level Escape fallback closes the panel; Ctrl+Shift+F ignores host modals, editors/terminals, key repeat and AltGr.
* Unified visible-text projection for the find bar and jump: soft newlines/`<br>` collapse to a space outside `<pre>`, CJK soft-wrapped phrases match, KaTeX/sr-only/aria-live/status text is excluded; the projection uses segment maps instead of one object per character.
* Assistant steps rendered as two rows with the same node key now prefer the response row; anchored hits no longer fall back to an unrelated phrase in the loaded window, and older pages are loaded until the anchor exists.
* Regular expressions prefer the Unicode `u` flag (so `\p{L}`/`\p{Script=Han}` work) and never fall back to a main-thread regex when the worker is blocked or times out; the find bar reports the timeout/unavailable state.
* The panel renders content warnings, scan caps, budget truncation and query errors as information instead of a retryable failure; footer/group counts use the exact/bounded count consistently; content queries need 3 characters (shorter searches use Ctrl+F).
* One-shot toast/insert/reveal timers are tracked and cleared; plugin disposal resets overlay state.

**Upgrade notes**
* No content schema change. 0.10.0 runs on schema v3; the engine binary version changes to 0.10.0.
* Content search minimum length is 3 characters; use the in-conversation find bar (`Ctrl+F`) for 1–2 character searches.
* `locator_find` is workspace-scoped by default; pass `scope: 'all'` for cross-workspace session/file content.
* Panel routes require the stock web `connection` service; custom compositions without it will not mount them (intentional fail-closed).
* `locator_export` writes under the plugin state directory by default; pass `allowOutsideStateDir: true` only for a deliberate external export. Importing an existing arbitrary file is refused.

**Tests**: 122 tests across content, combined, HTTP, tools, find, plugin, runtime, export, reveal and lag suites; CI runs Node 22/24 on Linux/Windows/macOS with rebuilt engines and fail-on-skip gates.

## 0.9.0 — 2026-11-12

Advanced find and a two-surface search model, informed by Notepad++/Notepad--/VS Code and a live-DB benchmark.

* **Counts**: `/combined` returns `count: { value, kind: exact|bounded }` per group; the panel shows exact counts where cheap and `≥ N` for bounded counts, plus the selected position and footer summary. Name groups keep exact totals.
* **Match options**: mode (Normal / Extended / Regex), match case and whole word. Names use the existing engine flags; content gains Normal/Extended/case/whole-word with GLOB/LIKE/JS-boundary paths. Regex pauses the content group (names still work) so a keystroke never scans the corpus.
* **Current conversation scope**: the panel can restrict content to one session; the content index keeps a session-id → log-path map and queries `rowid IN (docs_meta.path = ?)` (0.1–0.9 ms). Unknown sessions return an empty group plus a warning.
* **In-conversation find bar (`Ctrl+F`)**: non-modal bar anchored to the conversation; counts `i/N`, next/previous, wrap (on by default), reverse direction, match case, whole word, Normal/Extended/Regex, selection scoping (`Ctrl+F` with a selection starts in that selection), loaded-window notice with “load earlier messages and retry”, current match underlined, Esc clears the highlight and restores focus.
* **Performance**: the content page path no longer evaluates `snippet()`/`bm25` with `ORDER BY score` for every matching row. It fetches rank rowids, then bodies by rowid (no MATCH on that statement), and builds snippets/line numbers in JS: normal `the` on the live 1 GB corpus went from about **2.7 s to 65 ms**; case/whole/extended/session paths are bounded.
* **Robustness**: the find bar uses an owner-aware CSS-Highlight manager (jump vs find), cancels pending scans with a sequence token, debounces DOM mutations, caps matches/text, runs regex in a worker with a 500 ms timeout, ignores IME composition, drops a dead selection back to the session, closes on conversation switch/panel open/dispose, and cleans all timers/observers/style tags.
* **Tests**: 52 (26 content, 13 combined, plus find/plugin/runtime/lag/export/reveal); verify checks the find-bar and owner-highlight markers.
* No content schema change and no rebuild: 0.9.0 runs on the 0.8.1 schema v3 database. Whole-corpus content regex remains intentionally out of P0 (ReDoS/cost); use the conversation find bar.

## 0.8.2 — 2026-11-12

Robustness pass over the 0.8.1 review fixes.

* A cancelled jump now also drops its scroll lock: the correction timers and scroll/pointer listeners used to survive an `Esc`, a new jump or a session switch while the highlight was cleared.
* A detached Range self-heals: when the host re-renders the target row, the session watcher re-resolves the row and re-applies the highlight instead of silently clearing it.
* `conversationScope` prefers a visible conversation pane, so a hidden main pane or a sidebar copy cannot capture the highlight.
* The content group no longer calls `contentStatus()` outside the guard; a throwing status cannot fail the whole combined response (covered by a new test) and only the content group reports the error.
* Panel callbacks (reveal/open/activate/insert) no longer act on stale rows while a newer query is loading.
* The panel and its transient notice share one slot injection, so both are disposed together.
* Tests: 38.

## 0.8.1 — 2026-11-12

Pre-delivery review fixes for 0.8.0, plus an exact DOM anchor for assistant messages.

* **Exact anchors for every session hit**: the content index now stores the host's conversation node key (`13:input-message<id>` for user messages, `14:assistant-step<turn>:<step>` for assistant steps), so session jumps match the right row instead of falling back to the first phrase in the transcript. The schema moves to 3: an existing content database rebuilds once in the background after upgrading.
* **Highlight persists while reading**: releasing the scroll lock (wheel, touch, pointer, keys) no longer clears the highlight — only `Esc`, a new jump, a session change or plugin disposal clear it. The bounded recenter updates its expected scroll position after each correction.
* **Jump feedback after the panel closes**: a small shell notice reports "opened session", "could not locate the message" and the phrase fallback, instead of toasting into a closed panel.
* **Cancellation**: a jump can now be cancelled while it is still looking for the session/message, so a rapid second double-click, `Esc` or plugin disposal cannot leave timers, observers or highlights behind.
* Fixed: the combined response field is `contentEnabled` (the panel read `availableContent`), per-group errors were swallowed, stale rows stayed keyboard-activatable after unchecking a scope, loading a new query gave no visible feedback, Enter on panel buttons activated a result, `Alt+1–3` on macOS and Home/End in the search box were intercepted.
* Docs (five languages): the old panel section was replaced with the 0.8 scopes/grouping/highlight behaviour; the limitation note now describes the assistant node-key anchor and the one-time rebuild.
* Tests: 37 (session node-key assertions added); verify still checks client syntax and the combined route.

## 0.8.0 — 2026-11-12

Search and locate: all three stores in one panel, and a Word/Notepad++-style highlight in the conversation.

* **One combined search**: the new `POST /dsh-locator/combined` route queries content (bodies and sessions), files and folders in one request, keeps the old `/search` and `/content` routes for tools and compatibility, and returns grouped results in content → files → folders order with per-group counts. Paths found by both content and name are merged into the content row and counted.
* **All scopes on by default**: the panel now has three independent checkboxes (Content, Files, Folders), all checked; unchecking one narrows the search. Empty queries and one-character queries never start the lazy content build, so opening the panel stays cheap.
* **Conversation highlight**: double-clicking (or pressing Enter on) a session hit opens the conversation and paints the matched words with a translucent amber highlight (CSS Custom Highlight API, follows scrolling, centered on arrival). The scroll lock releases as soon as the reader scrolls or presses a key; `Esc` clears the highlight. Long sessions load older pages until the message is present, and `hidden="until-found"` rows are expanded with `beforematch`.
* **Panel rebuild**: grouped listbox with sticky group headers, per-group counts and truncation hints, relevance ordering for content and the sort menu for names, scope preference persistence, content-index progress with a retry, and light/dark theme tokens instead of `prefers-color-scheme`.
* **Keyboard and accessibility**: Enter activates the selected hit, `Ctrl+Shift+C` copies the path (Everything-style), `Ctrl+Shift+O` reveals it, `Alt+1–3` toggle scopes, Home/End/PageUp/PageDown move the selection, and a minimal dialog focus trap restores focus on close. Rows expose `role=option` / `aria-selected`; the panel is a combobox + listbox with a polite live region.
* Fixed: duplicate React keys for several session hits, the unstyled snippet line, and the fake content total. Tests: 37 unit tests (combined scope gating, merge/dedupe, lazy-build guards, plus the existing content/plugin suites); `scripts/verify.mjs` now also syntax-checks `client.js` and asserts the new route and highlight markers.
* No content-index schema change: upgrading does not rebuild the database. File-body hits still reveal the file in the file manager (line-level preview in DSH is the next step); assistant messages are located by phrase because their DOM rows carry no message id.

## 0.7.7 — 2026-11-11

Documentation release.

* README (zh/en) rewritten against the 0.7.x behaviour and measurements: stale content defaults (1 MB / 1 GB / 100 sessions, previously documented as 4 MB / 2 GB / 200), refreshed performance tables, corrected `locator_status` scope, comparison with Everything/Spotlight/grep, resource tuning, troubleshooting, version compatibility and roadmap.
* Spanish, Portuguese and Hindi READMEs brought to the same structure and section set.
* The npm package page therefore receives the current documentation; no runtime changes.

## 0.7.6 — 2026-11-11

Remaining-risk pass: sharing a cache directory, engine re-scans, and platform coverage.

* **Another DSH process replacing `content.db` is now detected**: the plugin remembers the file identity (device + inode) of its open handle and, on the next `status` or content search, closes the stale handle and reboots from the file now on disk. Previously it kept reading the unlinked database until the process exited. (Windows reports inode 0 on some filesystems; there the check is skipped instead of risking false positives.)
* **Content builds abort when the engine starts a re-scan**: the dump cursor is a record id, so an engine rebuild in the middle of a content build could mix pages; the build now stops, and the next incremental refresh retries against the new index.
* CI now runs the Node test suite on **Windows and macOS** as well as Linux (the Go engine already had a three-OS matrix).
* README notes that two DSH processes should use separate `stateDir` values: the build lock serializes writers, but it cannot share an open database handle.

## 0.7.5 — 2026-11-11

Hardening release from a full risk/bug pass against the real 3 GB content database.

* `deletePath` no longer scans every row: `docs_meta(path)` is indexed, so removing a rewritten session costs a lookup instead of ~10 ms of table scan (measured 6 ms before the index on 95k rows).
* A one- or two-character content query used to return full document bodies (up to a megabyte per hit); it now returns at most a 400-character excerpt. Matching rows are still found the same way, but the payload is bounded.
* A build interrupted by a crash, update, or forced reload is detected by the persisted `complete` flag and rebuilt on the next start instead of trusting a stale byte counter (which could let the body budget drift).
* The plugin refuses to delete a `content.db` it does not own (another tool in a shared `stateDir`); it reports an error instead of recreating the file.
* The state directory is created `0700`, `content.db` and `content.lock` are created `0600`, so indexed documents and session text are not readable by other local users.
* The build lock records the process start time as well as the pid, so a reused pid from an earlier incarnation cannot block builds for 30 minutes.
* The first lazy content query now reports `building: true` immediately (requested-start flag) instead of returning an empty page until the asynchronous boot opens the database.
* `boot()` skips a second pass when a content operation already built the database (for example `locator_reindex` right after a lazy start).

## 0.7.4 — 2026-11-11

* The content index is **lazy by default**: plugin startup now costs nothing for content. The first body/session search (`locator_find`, the panel's “搜内容”, or `locator_reindex`) starts the build in the background; `contentLazy: false` restores the eager background build. A restart that already has a database still refreshes incrementally on first use.
* Cordis-native scheduling: the boot delay and the incremental-refresh cadence now use the base profile's timer service (`ctx.timeout`/`ctx.interval` from `@deepseek-ai/cordis-plugin-timer`), so both disposers are owned by the plugin fiber; plain timers remain as a fallback when that service is absent.
* The panel reports “indexing” and re-polls while the lazy content build runs, so the first query fills in without retyping.
* Content builds are serialized by a `<stateDir>/content.lock` (per-instance token, stale locks taken over), so a profile HMR reload or a second DSH process can no longer run two writers against the same database and drift the byte counter.
* A full content rebuild now recreates `content.db` instead of running `DROP TABLE` over multi-GB FTS tables, which had been blocking the host for about a second at the start of a rebuild.
* The body-byte budget is now persisted in `content_meta` instead of rescanned at every refresh (a 1 GB database made `SUM(length(body))` block the host for ~0.6 s each time). Deleted bodies are subtracted, and files that no longer fit are retried after stale rows are removed. The schema version moves to 2, so an existing database rebuilds once.
* The content search worker is skipped when its compiled entry is absent (TypeScript test runs) and a failed/timed-out worker falls back to the in-process query instead of returning an empty page.

## 0.7.3 — 2026-11-11

* The content build no longer blocks the DSH host's event loop: file reads and session-log decompression are asynchronous and both build loops yield every ~8 ms (measured max event-loop gap on a 28.6 MB corpus: 968 ms → 19 ms). This is what made session loading and switching stall and could trip a WebSocket reconnect ("all sessions reloaded").
* Session logs are not chased while they are still being written: a log modified within `contentActiveSessionDelayMs` (default 120000) is indexed only after it has been quiet that long, instead of being fully decompressed and re-inserted every refresh.
* Archived sessions are skipped by default; set `contentIncludeArchived: true` to index them. Sessions deleted from disk disappear from the index on the next refresh as before.
* Lower default background load: `contentMaxFileBytes` 4 MB → 1 MB, `contentMaxTotalBytes` 2 GB → 1 GB, `contentMaxSessions` 200 → 100, `contentRefreshMs` 120 s → 300 s. All remain configurable.
* Tests: content-build event-loop cooperativeness, archived-session filtering, and active-session deferral.

## 0.7.2 — 2026-11-10

* A restart no longer rebuilds the whole content database: the plugin reuses `content.db` and refreshes it incrementally (measured 2.9 s on a 1.3M-entry index that took 7.4 min to build from scratch). A missing, stale-schema (`user_version`) or unreadable database still falls back to a full rebuild.
* Session jumps are anchored on the Chat node key (`data-chat-node-key` embeds the indexed `messageId`), so double-clicking a session hit outlines the exact message instead of the first copy of those words in the document (often the sidebar title). When the anchor is absent the panel falls back to a phrase search restricted to the conversation transcript and pulls older pages once.
* English, Spanish, Portuguese and Hindi READMEs document content search, incremental refresh, session jumps and the `content*` configuration; the stale "no content indexing" limitation is gone.

## 0.7.1 — 2026-11-10

* Content full builds index session messages **before** the much larger file set, so conversation search and jumps become available early.
* Content indexing skips the `.dsh` directory itself; it was re-indexing session projection caches and config as ordinary files.
* Incremental refresh keeps the same order.

## 0.7.0 — 2026-11-10

* Incremental content refresh: `docs_meta`/`sources` store each file/session mtime, so the 2-minute background refresh only re-reads changed sources.
* `locator_reindex` tool and `/dsh-locator/content/rebuild` route: incremental by default, `full: true` drops and rebuilds the database.
* `contentRefreshMs` config (default 120000; 0 disables auto refresh).
* Empty `contentSessionDirs` in tests no longer falls back to the real `$DSH_HOME/sessions`; an explicit empty list means no sessions.
* Engine rebuilt at 0.7.0 so `locator_status` no longer reports 0.5.3.

## 0.6.3 — 2026-11-10

* Content-index defaults enlarged 4×: `contentMaxFileBytes` 1MB → 4MB, `contentMaxFiles` 50k → 200k, `contentMaxSessions` 50 → 200. All remain configurable.
* New `contentMaxTotalBytes` (default 2GB) stops the build before the content database can grow without bound; `locator_find`/`/content` report `truncated`.
* README defaults/table updated.

## 0.6.2 — 2026-11-10

* Content database now creates `stateDir` before opening SQLite; a fresh profile with no engine snapshot yet no longer fails with `unable to open database file`.
* No other change.

## 0.6.1 — 2026-11-10

* The client now injects `uiWorkspace`, so double-clicking a session content hit actually calls `openSession(sessionId)` instead of falling back to copying the log path.
* Removed a temporary jump debug log.

## 0.6.0 — 2026-11-10

* Content search: text-file bodies and DSH session messages are indexed into a local SQLite FTS5 database; `locator_find` returns snippets plus `sessionId`/`messageId`.
* The panel has a “搜内容 / Content” mode. File hits open/reveal; session hits call `uiWorkspace.openSession(sessionId)` and scroll to the matched text.
* New `/dsh-locator/content` route; content build runs after the name scan and reports progress.
* Chinese README rewritten from scratch in natural Chinese, with the new content/jump behaviour documented.

## 0.5.3 — 2026-11-10

* `memoryLimitMB` config (and `indexd --memory-limit-mb`) applies a soft Go heap limit; 0 leaves `GOMEMLIMIT`/`GOGC` in charge.
* Panel close glyph is `×` instead of the missing `✕` symbol.
* Published through the provenance workflow (`npm publish --provenance`).

## 0.5.2 — 2026-11-10

* Replaced both README screenshots with demo data (`/tmp/demo`); the previous images exposed a home-directory path and have been withdrawn (npm 0.5.1 unpublished, tag/history rewritten).
* No code change.

## 0.5.1 — 2026-11-10

* README is now Chinese-primary (`README.md`) with full English (`README.en.md`), Spanish, Portuguese and Hindi translations; the old `README-zh.md` was replaced.
* Added a real panel screenshot (zh/en) and an architecture SVG under `docs/assets/`.
* Added the same centered header, install-channel matrix, mirror badges, official-repository note and star CTA used by the rest of the family.

## 0.5.0 — 2026-11-09

* **USN restart catch-up**: index records carry the NTFS FRN (in the old snapshot padding, so v1 snapshots still load), `scan --usn` persists `usn-state.json` (journal id, next USN, roots), and `serve --usn` replays the journal before serving. A file created while the daemon is stopped is found after restart without a full scan; a wrapped/mismatched journal falls back to the portable watcher. Validated on a Windows CI runner.
* **Panel i18n** (zh/en/es/pt/hi): follow `navigator.language`, including status, empty/error states, relative times and footer hints.
* **Panel actions**: `Ctrl+O` opens the selected file with its default app; `Ctrl+Enter` inserts a quoted `@"path"` into the composer (falls back to copying the mention); double-click still reveals it.
* `/dsh-locator/open` host route with the same root/path validation as reveal.

## 0.4.1 — 2026-11-09

* Engine version is injected at build time (`-X main.version`) instead of a hard-coded `0.1.0`; `locator_status` now reports the package version.
* `locator_export` verified against the live 1.24 M-entry index: 1,238,602 rows, 477 MB, 6.4 s.
* Memory tuning documented: Go honours `GOMEMLIMIT` / `GOGC`, so the engine can be capped without a rebuild (e.g. `GOMEMLIMIT=600MiB`).

## 0.4.0 — 2026-11-09

* macOS now ships **FSEvents** in the cgo darwin binaries (arm64 and x64): a pure-C stream callback serializes events into a pipe, so the recursive watcher has no per-directory descriptor limit. The previous crash was `FSEventStreamCreate` receiving the callback context instead of a real `FSEventStreamContext`.
* kqueue remains the `CGO_ENABLED=0` fallback and is used by the cross-built binaries in custom builds.
* CI builds the cgo darwin binaries on the macOS runner and the FSEvents create/delete test runs there.
* Replaces the 0.3.0 darwin binaries with the cgo builds; other platforms are unchanged.

## 0.3.0 — 2026-11-09

* Web panel: double-click a row to reveal it in the platform file manager (Explorer `/select`, Finder `open -R`, `xdg-open` on the directory). The path must be inside the configured roots and is passed as an argument vector, never through a shell; failure falls back to copying the path.
* DSH compatibility widened to `>=0.2.1-rc.2 <0.3.0` (peer `dsh-tools` `>=0.2.1-0`). Verified end to end on DSH 0.2.1-rc.5: plugin loads, reuses the snapshot, HTTP search answers, and the panel returns 964 matches in 24.4 ms with no console errors.
* `locator_export` and the rest of 0.2.x are unchanged.

## 0.2.1 — 2026-11-09

* Rebuild `lib/` before packing: 0.2.0's npm tarball was built from a stale
  `lib/` and did not contain `lib/export.js`. No source change.

## 0.2.0 — 2026-11-09

* `locator_export`: stream the index page by page and write a read-only SQLite mirror (`entries(path, name, dir, size, mtime_ms, ext)`) through Node's built-in `node:sqlite`. The compact snapshot remains the primary store.
* Engine `dump` RPC with a record-id cursor, so exports do not hold the index lock between pages.
* CI runs the engine build before the Node tests, exercising the new RPC and the clean-install path together.
* Windows USN path validated end to end on a Windows CI runner (1.34 M records, `C:\Windows` indexed in 7.8 s); macOS kqueue watcher covered by a macOS CI test.
* Experimental cgo FSEvents backend was attempted and removed after an arm64 `FSEventStreamCreate` crash; kqueue remains the shipped macOS backend.

## 0.1.0 — 2026-11-09

First working release.

* Go engine (`indexd`) with a persistent file index, parallel query matching and top-K selection.
* Serve-during-scan: a cold start answers searches from the partially built index (`indexing: true`) instead of blocking until the scan finishes; incomplete snapshots are marked and rescanned on the next start.
* Parallel scanner (bounded queue, per-directory batches, inline fallback) with exclude globs, progress and cancellation; snapshot save/load; tombstone compaction. Warm scan of 1.23 M entries dropped from 11.8 s to 6.5 s on the test machine.
* Linux inotify watcher (recursive) and Windows `ReadDirectoryChangesW` watcher (recursive, no admin).
* macOS gets a kqueue vnode watcher (directory-level creates/deletes/renames, capped at 4,096 watched directories) plus the periodic rebuild fallback; FSEvents is next.
* USN change feed: after MFT enumeration the engine polls the journal every two seconds and applies creates, deletes and renames through a tested pure applier (`usn.ApplyChanges`), updating the FRN path map in place.
* USN decoder and opt-in fast path (`internal/usn`): USN_RECORD_V2 parsing, FRN parent-map path reconstruction, journal read, `windowsUsn` / `--usn` MFT enumeration with automatic portable-walk fallback, page-level metadata fill for names-only records, and an `indexd usn-probe` elevated acceptance command. Off by default; the ioctl path, path reconstruction, journal read and the full `scan --usn` route are validated on a Windows CI runner.
* Everything-style query language: bare terms, `!` negation, quotes, `*`/`?`, `ext:`, `path:`, `size:`, `dm:`, `folder:`, `file:`, `case:`, `wholeword:`.
* DSH plugin with `locator_search`, `locator_status`, `locator_rebuild`, a path-search result card and configurable roots/excludes/state.
* Global Web GUI search panel (`Ctrl+Shift+F`, sidebar magnifier): debounced live search, sortable columns, kind filters, keyboard selection, path copy, status footer. Served through same-origin host routes with the Web connection's own trust check; headless profiles simply omit it.
* Prebuilt engines for linux-x64, linux-arm64, win32-x64, win32-arm64, darwin-x64 and darwin-arm64.
* Go unit tests, plugin integration tests and a package verification script.
