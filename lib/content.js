/**
 * Content search: text files and DSH session messages in SQLite FTS5.
 *
 * File names stay in the Go engine. This store is built from the engine's
 * `dump` RPC plus the session logs: Node reads text bodies, decompresses
 * `session.v4.jsonl.zstd`, and SQLite's trigram tokenizer gives substring and
 * CJK search. A meta table stores each source's mtime so refresh() only
 * re-reads what changed; rebuild() drops and rebuilds everything.
 *
 * Everything here runs inside the DSH host process, so the build must never
 * monopolise its event loop: file reads and zstd decoding are asynchronous and
 * the loops yield to the scheduler every ~8 ms of work. Session logs are read
 * only once they have settled (an actively written session is skipped until it
 * has been quiet for `activeSessionDelayMs`), and archived sessions are left
 * alone unless `includeArchived` is set.
 * @module dsh-locator/content
 */
import { chmodSync, closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, statfsSync, statSync, writeFileSync } from 'node:fs';
import { open, readdir, readFile, stat } from 'node:fs/promises';
import { cpus, homedir, loadavg } from 'node:os';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { zstdDecompress } from 'node:zlib';
import { scheduler } from 'node:timers/promises';
import { DatabaseSync } from 'node:sqlite';
import { createHash, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';
import { escapeLike, searchContent } from "./content-search.js";
import { createSearchCache } from "./content-cache.js";
import { attachmentRef, normalizeUrl, sessionEventRef, spillRef, urlRef } from "./refs.js";
import { documentFormat, extractDocumentFromBuffer, looksLikeText } from "./extract.js";
import { estimateSymbolTokens, extractSymbols, isGeneratedSymbolPath, languageForPath, looksGeneratedSource } from "./symbols.js";
/**
 * Schema version of the content database. Any mismatch triggers the existing
 * "quarantine and rebuild from scratch" path; there is no online migration.
 * v4 normalizes paths into a `paths` dictionary and stores symbol/document
 * kinds and languages as integer codes.
 */
const SCHEMA_VERSION = 4;
/**
 * `docs_meta.kind_id` codes (schema v4). `content-search.ts` imports these so
 * document-kind filters target the integer column instead of a text column.
 * The codes are persisted: never renumber them.
 */
export const DOC_KIND_FILE = 0;
export const DOC_KIND_SESSION = 1;
/** Persisted `docs_meta.kind_id` for one document kind. */
export function docKindId(kind) {
    return kind === 'file' ? DOC_KIND_FILE : DOC_KIND_SESSION;
}
/** Work budget between two event-loop yields; keeps host latency low. */
const SLICE_MS = 8;
/** Wall-clock start of this process; distinguishes a reused pid from a live sibling. */
const PROCESS_START = Math.round(Date.now() - process.uptime() * 1000);
/** Session bodies are short: a message, not a whole file. */
const SESSION_BODY_BYTES = 8_000;
const zstdDecompressAsync = promisify(zstdDecompress);
// `scheduler.yield` is newer than the oldest supported Node line; fall back to
// setImmediate so a build on Node 22 still yields instead of throwing.
const yieldToLoop = typeof scheduler.yield === 'function'
    ? () => scheduler.yield()
    : () => new Promise(resolve => { setImmediate(resolve); });
const TEXT_EXTENSIONS = new Set([
    '.txt', '.md', '.markdown', '.rst', '.log', '.csv', '.tsv', '.json', '.jsonl',
    '.yaml', '.yml', '.toml', '.ini', '.cfg', '.conf', '.xml', '.html', '.htm',
    '.css', '.scss', '.less', '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx',
    '.go', '.rs', '.py', '.rb', '.php', '.java', '.kt', '.swift', '.c', '.h',
    '.cc', '.cpp', '.hpp', '.cs', '.sh', '.bash', '.zsh', '.fish', '.ps1',
    '.sql', '.graphql', '.proto', '.tex', '.org', '.adoc',
    // 0.20.2 coverage: common plain-text formats the first list missed.
    '.ipynb', '.pyi', '.s', '.asm', '.cmake', '.lua', '.svelte', '.vue',
    '.ino', '.d', '.zig', '.scala', '.sc', '.clj', '.cljs', '.cljc', '.edn',
    '.ex', '.exs', '.erl', '.hrl', '.fs', '.fsx', '.fsi', '.ml', '.mli',
    '.hs', '.lhs', '.r', '.jl', '.pl', '.pm', '.tcl', '.groovy', '.gradle',
    '.dart', '.nim', '.v', '.sv', '.svh', '.vh', '.vhd', '.vhdl', '.bat',
    '.cmd', '.awk', '.m4', '.mk', '.dockerfile', '.properties', '.env',
    '.lisp', '.el', '.scm', '.ss', '.rkt', '.coffee', '.hbs', '.handlebars',
    '.ejs', '.pug', '.jade', '.twig', '.njk', '.liquid', '.sol', '.move',
    '.tf', '.tfvars', '.hcl', '.nix', '.just', '.diff', '.patch', '.http', '.rest',
]);
/**
 * Extensions that look text-like but are generated/minified artifacts with no
 * search value; the sniff fallback never picks these up even when the suffix
 * is otherwise unknown (P1-7 explicitly excludes .map/.tsbuildinfo/.out).
 */
const NON_TEXT_EXTENSIONS = new Set(['.map', '.tsbuildinfo', '.out']);
/** Lower-case basenames of well-known extensionless text files. */
const NO_EXTENSION_TEXT_NAMES = new Set([
    'license', 'licence', 'copying', 'notice', 'readme', 'changelog', 'changes',
    'authors', 'contributors', 'codeowners', 'dockerfile', 'makefile',
    'gnumakefile', 'rakefile', 'gemfile', 'vagrantfile', 'procfile', 'brewfile',
    'justfile', 'editorconfig', 'gitignore', 'gitattributes', 'gitmodules',
    'npmrc', 'nvmrc', 'yarnrc', 'prettierrc', 'eslintrc', 'babelrc', 'htaccess',
    'dockerignore', 'eslintignore', 'prettierignore', 'mailmap', 'tool-versions',
    'python-version', 'ruby-version', 'node-version', 'vimrc', 'zshrc',
    'bashrc', 'bash_profile', 'profile', 'inputrc',
]);
/** Prefixes of extensionless files that are text whatever their suffix. */
const NO_EXTENSION_TEXT_PREFIXES = ['dockerfile', 'makefile', 'license', 'licence', 'copying', 'readme', 'notice', 'changelog'];
/** Whether an extensionless basename is a well-known text file. */
function isKnownExtensionlessTextName(name) {
    const lower = name.toLowerCase();
    if (NO_EXTENSION_TEXT_NAMES.has(lower))
        return true;
    // Dotfiles (.gitignore, .npmrc, .editorconfig, ...) are configuration text;
    // the 4 KiB sniff still rejects a binary one such as .DS_Store.
    if (lower.startsWith('.'))
        return true;
    for (const prefix of NO_EXTENSION_TEXT_PREFIXES) {
        if (lower.startsWith(prefix))
            return true;
    }
    return false;
}
/** First bytes inspected by the extensionless-text sniff (P1-7). */
const TEXT_SNIFF_BYTES = 4 * 1024;
/** Largest extensionless file worth sniffing; bigger binaries are skipped cheaply. */
const TEXT_SNIFF_MAX_BYTES = 256 * 1024;
/** Default cap on one document handed to the extractor (8 MiB). */
const DOCUMENT_EXTRACT_MAX_BYTES = 8 * 1024 * 1024;
/** Default cap on one code file that contributes symbols to the repo map. */
const SYMBOL_MAX_FILE_BYTES = 512 * 1024;
/** Default symbols stored per file; generated/vendored code is skipped entirely. */
const SYMBOLS_PER_FILE = 500;
/** Entries fetched per engine dump page while walking the file index. */
const DUMP_PAGE = 2_000;
/** Default cap on one session log read for indexing (64 MiB). */
const SESSION_MAX_BYTES = 64 * 1024 * 1024;
/** Decoded characters read from a truncated session log before the head is cut. */
const SESSION_HEAD_CHARS = 32 * 1024 * 1024;
/**
 * One build transaction covers this many write operations before commit.
 * 0.21.0: 1,000 -> 4,000. Every batch commit costs a WAL sync point plus the
 * FTS5 per-segment bookkeeping; on a 160k-file build the smaller batch spent a
 * measurable slice of the pass committing. 4,000 keeps the transaction small
 * enough that the page cache (64 MiB) holds its dirty pages.
 *
 * Crash window: a crash can lose the open batch (up to ~4,000 write operations or
 * {@link BATCH_BODY_BYTES} of body text, whichever limit commits first).
 * That is by design and self-healing — a fresh build writes `complete = 0`
 * before its first row, so the next boot rebuilds from scratch; an incremental
 * batch is re-derived from file mtimes and session sources on the next refresh.
 * Nothing outside the lost batch can be inconsistent because the WAL only
 * checkpoints after a committed batch.
 */
const BATCH_OPS = 4_000;
/**
 * Commit early when the open batch holds this many body characters (0.21.0).
 * A COMMIT flushes the FTS5 pending hash synchronously; after the 0.21.0 path
 * lookup stopped flushes per document, one 4,000-document batch could hold tens
 * of MB of bodies and block the host event loop for >100 ms on a large-file
 * build. Whichever limit comes first (4,000 operations or 4 MiB of bodies)
 * keeps that synchronous flush bounded.
 */
const BATCH_BODY_BYTES = 4 * 1024 * 1024;
/** A generation fast path still sweeps the whole file index this often (deletions). */
const DEFAULT_FULL_SWEEP_INTERVAL_MS = 30 * 60_000;
/** Files modified up to this long before a refresh start are re-examined. */
const SWEEP_MTIME_MARGIN_MS = 2 * 60_000;
/** Headroom eviction leaves free: 5% of the body budget. */
const EVICT_HEADROOM_RATIO = 0.05;
/** Quarantined content databases older than this are deleted. */
const CORRUPT_RETENTION_MS = 7 * 24 * 60 * 60_000;
const CORRUPT_MAX_ARCHIVES = 2;
/**
 * Warning codes that describe a pre-build database condition which a
 * successful full rebuild resolves (0.21.1). Keeping them in `state.warnings`
 * after the rebuild would tell the panel and AI readers that a problem still
 * exists when the fresh database is healthy, so `finish()` removes them. The
 * cumulative counts stay in `diagnostics().warningCounts` (content_meta
 * `warn:*` rows), which is the durable history across rebuilds.
 */
const WARNINGS_RESOLVED_BY_REBUILD = new Set([
    'content-db-corrupt',
    'content-db-incompatible',
    // finish() re-evaluates the live-page budget and re-adds this code when the
    // rebuilt database is still over budget, so dropping a pre-build occurrence
    // cannot hide a current problem.
    'content-db-over-budget',
    // An explicit full rebuild is exactly the override the config-drift guard
    // asks for, so the fresh database resolves the suspicion.
    'content-config-reset-suspected',
]);
/** Schema-default body budget a reset profile block falls back to (config.ts). */
const DEFAULT_CONTENT_MAX_TOTAL_BYTES = 1_600_000_000;
/** Small JSON fingerprint of the last effective caps, kept next to content.db. */
const EFFECTIVE_STATE_FILE = 'content-config.json';
/** Cap on sample paths kept per warning code or as coverage misses (0.23). */
const MAX_SAMPLE_PATHS = 20;
/** Bytes that must stay free for the OS after a full rebuild (preflight, 0.23). */
const DEFAULT_DISK_RESERVE_BYTES = 256 * 1024 * 1024;
/** Headroom over the current database size a full rebuild is estimated to need. */
const REBUILD_SPACE_FACTOR = 1.25;
/** Concatenated Zstandard frame magic (LE) used by DSH session logs. */
const ZSTD_MAGIC = 0xfd2fb528;
/** Deadline for one document extraction in the extractor worker. */
const DOCUMENT_EXTRACT_TIMEOUT_MS = 5_000;
/** In-memory hash cache for extracted document bodies. */
const EXTRACT_CACHE_ENTRIES = 64;
const EXTRACT_CACHE_CHARS = 16 * 1024 * 1024;
/** Event-loop slice used while refreshing (30-50 ms keeps the host responsive). */
const REFRESH_SLICE_MS = 40;
/** Wall-clock budget for one incremental refresh before the rest is deferred. */
const INCREMENTAL_REFRESH_BUDGET_MS = 8_000;
/**
 * Wall-clock budget for one full file sweep (0.21.0). The sweep is the only
 * pass that must finish to reconcile deletions/renames, so it gets its own,
 * far larger budget than a normal live refresh: 8 s used to abort it a few
 * pages in on a 160k-file index and leave a permanent long tail of partial
 * sweeps. The loop still yields every ~8 ms, so a long sweep stays cooperative.
 */
const FULL_SWEEP_BUDGET_MS = 45_000;
/** Approximate pages of merged FTS data written per bounded merge round. */
const FTS_MERGE_PAGES = 2_048;
/** FTS5 default automerge level (segments; a commit merges once it is exceeded). */
const FTS_AUTOMERGE_DEFAULT = 4;
/** Fresh-build automerge: no per-commit merges, one bounded merge at idle. */
const FTS_AUTOMERGE_DISABLED = 0;
/** FTS5 %_data row holding the index structure record (FTS5_STRUCTURE_ROWID). */
const FTS5_STRUCTURE_ROWID = 10;
/** Pages handed back per `incremental_vacuum` shard while idling (0.21.0). */
const IDLE_VACUUM_PAGES = 1_024;
/** Free-list bytes that justify an idle vacuum even without an FTS merge. */
const IDLE_VACUUM_MIN_BYTES = 32 * 1024 * 1024;
/** Safety bound on idle vacuum shards (a converged free list stops far earlier). */
const IDLE_VACUUM_MAX_ROUNDS = 10_000;
/** Safety bound on merge rounds (a converged index stops far earlier). */
const FTS_MERGE_MAX_ROUNDS = 10_000;
/** Idle delay before the post-build FTS optimize starts, in milliseconds. */
const FTS_IDLE_OPTIMIZE_DELAY_MS = 250;
/** Repo map: candidate paths fetched before the token budget is applied. */
const REPO_MAP_CANDIDATE_LIMIT = 2_000;
/** Repo map: candidate paths whose symbol rows are fetched per SQL statement. */
const REPO_MAP_FETCH_BATCH = 100;
/** Repo map: hard cap on symbol rows fetched for those candidate paths. */
const REPO_MAP_ROW_LIMIT = 50_000;
/** Repo map: hard cap on characters read out of the symbol table. */
const REPO_MAP_CHAR_LIMIT = 16 * 1024 * 1024;
/**
 * Symbol-kind names indexed by their persisted integer code (schema v4). The
 * array order is the on-disk format: append new kinds at the end and never
 * reorder entries. The public interface keeps returning the string names.
 */
export const SYMBOL_KIND_BY_CODE = [
    'function', 'method', 'class', 'struct', 'interface', 'trait', 'enum', 'type',
    'constant', 'variable', 'module', 'namespace', 'heading', 'macro', 'property',
    'union', 'object', 'impl',
];
/**
 * Symbol-language names indexed by their persisted integer code (schema v4).
 * Kept in the order of `symbols.ts`'s language registry; new languages must be
 * appended here so a database written by a newer extractor stays readable. A
 * language missing from this table is stored as NULL and reads back as "".
 */
export const SYMBOL_LANGUAGE_BY_CODE = [
    'go', 'typescript', 'javascript', 'python', 'rust', 'java', 'c', 'cpp',
    'csharp', 'php', 'ruby', 'kotlin', 'swift', 'markdown',
];
const SYMBOL_KIND_CODE = new Map(SYMBOL_KIND_BY_CODE.map((kind, code) => [kind, code]));
const SYMBOL_LANGUAGE_CODE = new Map(SYMBOL_LANGUAGE_BY_CODE.map((language, code) => [language, code]));
/** Persisted integer code for one symbol kind; -1 is "unknown" and never stored. */
function encodeSymbolKind(kind) {
    return SYMBOL_KIND_CODE.get(kind) ?? -1;
}
/** Persisted integer code for one symbol language; null when unsupported. */
function encodeSymbolLanguage(language) {
    const code = SYMBOL_LANGUAGE_CODE.get(language);
    return code === undefined ? null : code;
}
/** Decode one stored symbol-kind code; undefined for a malformed row. */
function decodeSymbolKind(code) {
    return typeof code === 'number' && Number.isInteger(code) && code >= 0 && code < SYMBOL_KIND_BY_CODE.length
        ? SYMBOL_KIND_BY_CODE[code]
        : undefined;
}
/** Decode one stored symbol-language code; "" when absent/unknown. */
function decodeSymbolLanguage(code) {
    return typeof code === 'number' && Number.isInteger(code) && code >= 0 && code < SYMBOL_LANGUAGE_BY_CODE.length
        ? (SYMBOL_LANGUAGE_BY_CODE[code] ?? '')
        : '';
}
export class ContentIndex {
    rt;
    options;
    db = null;
    state = { building: false, files: 0, sessions: 0, messages: 0, truncated: false, error: '', warnings: [], updatedAt: 0 };
    generation = 0;
    totalBytes = 0;
    sliceDeadline = 0;
    /** Next event-loop yield deadline for the refresh path (30-50 ms slices). */
    refreshSliceDeadline = 0;
    /** Search workers; each owns its own read-only database connection. */
    workerPool = [];
    lockHeld = false;
    lockToken = randomUUID();
    workerSeq = 0;
    pendingStart = false;
    progress = null;
    dbIdentity = null;
    /** Session id → indexed session log path, for session-scoped content search. */
    sessionPaths = new Map();
    /** Archived session ids, excluded from queries unless asked for. */
    archivedSessions = new Set();
    /** Session id → the session header's cwd, for caller/workspace authorization. */
    sessionCwds = new Map();
    /** A legacy database gained `sources.cwd`; rebuild session docs to fill it. */
    needsSessionBackfill = false;
    /** A database predating the additive `symbols` table needs a one-time fill. */
    needsSymbolBackfill = false;
    /** Queued write operations since the last batch commit. */
    inBatch = false;
    batchOps = 0;
    /** Body characters written into the open batch (see BATCH_BODY_BYTES). */
    batchBodyBytes = 0;
    /** A full build created the symbols table without its indexes; create them at the end. */
    symbolIndexesPending = false;
    /** Fresh full build: symbols indexes are created after the insert pass, so per-file deletes must wait. */
    symbolsBulk = false;
    symbolsBulkPurge = new Set();
    /** Persisted counters kept in content_meta so caps checks stay O(1). */
    fileDocs = 0;
    /** Session documents (messages/tool results) written by this instance; live build counter (0.21.1). */
    sessionDocs = 0;
    oversizedDocs = 0;
    countersLoaded = false;
    /** Indexable file entries seen by the last full sweep (coverage denominator). */
    candidateFiles = null;
    /** Documents evicted from the body budget since this instance opened. */
    evictedDocs = 0;
    /** Bounded sample of indexable candidates the last full pass could not store. */
    coverageMissSamples = [];
    /** Archived session ids known to the workspace registry (diagnostics count). */
    knownArchivedSessions = 0;
    /** Rows in the additive symbols table; loaded/persisted so diagnostics stays O(1). */
    symbolCount = 0;
    /** Bounded sample paths per warning code (0.23 diagnostics; at most 20 each). */
    warningSamples = new Map();
    /** The last caps check was skipped by the config-drift guard (0.23). */
    configResetSuspectedFlag = false;
    dbBytes = 0;
    walBytes = 0;
    /** Live database bytes and free-list bytes, cached by measureDatabase(). */
    dbLiveBytes = 0;
    freelistBytes = 0;
    /** Approximate FTS5 segment count, cached after each build/optimize. */
    ftsSegments = 0;
    ftsOptimizedAt = 0;
    /** Persisted FTS optimize failure count (0.20.2 P1-8). */
    optimizeWarnings = 0;
    lastRefreshMs = 0;
    /** Wall-clock ms of the last incremental refresh (P0-3 observability). */
    liveRefreshMsLast = 0;
    lastRefreshMode = '';
    /** Persisted non-fatal warning counters, keyed by warning code (P1-8). */
    warningCounts = new Map();
    /** Extensionless paths a sniff rejected at this mtime; avoids re-reading them. */
    sniffRejects = new Map();
    /** Start of the current incremental refresh, for its wall-clock budget. */
    refreshStartedAt = 0;
    /** Start of the current full file sweep, for {@link FULL_SWEEP_BUDGET_MS}. */
    sweepStartedAt = 0;
    /** The current incremental refresh hit its budget and deferred the rest. */
    refreshBudgetHit = false;
    /** Idle maintenance (symbol indexes / FTS merge / vacuum) is scheduled or running. */
    idleMaintenanceRunning = false;
    /** A finish() asked for idle maintenance while one was already running. */
    idleMaintenanceQueued = false;
    /** The FTS index still needs its idle merge; retried after the next pass. */
    idleOptimizeNeeded = false;
    /** Bytes returned to the filesystem by the last idle vacuum (0 = never/none). */
    lastVacuumBytes = 0;
    /** Epoch ms of the last idle vacuum, 0 when never run. */
    lastVacuumAt = 0;
    /** File-index generation observed while walking the last dump. */
    engineGeneration = null;
    /** Wall clock at the start of the current build. */
    buildStartedAt = 0;
    /** Cached adaptive-throttle verdict (sysfs reads are not free). */
    machineSample = { at: 0, busy: false };
    /** Single reusable extractor worker plus its pending requests. */
    extractWorker = null;
    extractSeq = 0;
    extractPending = new Map();
    /** Decoded document bodies keyed by file sha256, bounded by characters. */
    extractCache = new Map();
    extractCacheChars = 0;
    /** Lazily created query-result cache (see content-cache.ts). */
    searchCache = null;
    constructor(rt, options) {
        this.rt = rt;
        this.options = options;
    }
    status() {
        if (this.db !== null && !this.state.building && !this.databaseIsCurrent())
            this.recoverExternal();
        const progress = this.progress;
        return {
            ...this.state,
            warnings: [...this.state.warnings],
            building: this.state.building || this.pendingStart,
            ...(progress === null ? {} : { progress: { ...progress } }),
            fullIndex: this.options.maxTotalBytes === 0 && this.options.maxFiles === 0,
            reasoningIndex: this.options.includeReasoning === true,
            toolResultsIndex: this.options.includeToolResults === true,
            ...(this.db === null ? {} : { refs: this.refsByKind() }),
        };
    }
    /**
     * Cheap observability payload for status routes and tools: budget coverage,
     * database size and generation state. Synchronous and O(1) apart from two
     * stats, and safe to call while a build is running.
     */
    diagnostics() {
        const budget = this.options.maxTotalBytes ?? 0;
        const dbBudget = this.options.maxDbBytes ?? 0;
        // Live pages are the budget currency (P0-5): the file keeps growing with
        // the free list after every merge, which used to trigger rebuild loops.
        const usage = this.db === null ? null : this.pageUsage();
        const liveBytes = usage === null ? this.dbLiveBytes : usage.live;
        const freeBytes = usage === null ? this.freelistBytes : usage.freelist;
        return {
            coverage: {
                indexedFiles: this.fileDocs,
                candidateFiles: this.candidateFiles,
                ratio: this.candidateFiles !== null && this.candidateFiles > 0
                    ? Math.min(1, this.fileDocs / this.candidateFiles)
                    : null,
                bodyBytes: Math.round(this.totalBytes),
                budgetBytes: budget,
                fileBudget: this.options.maxFiles,
                truncated: this.state.truncated,
                evictedDocs: this.evictedDocs,
                sessions: this.state.sessions,
                messages: this.state.messages,
                ...(this.coverageMissSamples.length === 0 ? {} : { missSamples: [...this.coverageMissSamples] }),
            },
            dbBytes: this.dbBytes,
            walBytes: this.walBytes,
            dbLiveBytes: liveBytes,
            freelistBytes: freeBytes,
            dbBudgetBytes: dbBudget,
            dbOverBudget: dbBudget > 0 && liveBytes > dbBudget,
            ftsSegments: this.ftsSegments,
            ftsOptimizedAt: this.ftsOptimizedAt,
            optimizeWarnings: this.optimizeWarnings,
            lastVacuumBytes: this.lastVacuumBytes,
            lastVacuumAt: this.lastVacuumAt,
            lastRefreshMs: this.lastRefreshMs,
            liveRefreshMsLast: this.liveRefreshMsLast,
            lastRefreshMode: this.lastRefreshMode,
            schemaVersion: SCHEMA_VERSION,
            engineGeneration: this.engineGeneration,
            symbolsPerFile: this.symbolsPerFile(),
            extractWorker: this.extractWorkerAvailable(),
            archivedSessions: this.knownArchivedSessions,
            symbols: this.symbolCount,
            ...(this.warningCounts.size === 0 ? {} : { warningCounts: Object.fromEntries(this.warningCounts) }),
            ...(this.warningSamples.size === 0
                ? {}
                : { warningSamples: Object.fromEntries([...this.warningSamples].map(([warning, samples]) => [warning, [...samples]])) }),
            ...(this.configResetSuspectedFlag ? { configResetSuspected: true } : {}),
        };
    }
    /** Current on-disk content.db size (an open handle keeps counting its file). */
    dbSizeBytes() {
        try {
            return statSync(join(this.options.stateDir, 'content.db')).size;
        }
        catch {
            return 0;
        }
    }
    /**
     * Live page bytes of the open database (P0-5): page_count - freelist_count
     * times page size. Freed pages from FTS merges stay in the file until a
     * VACUUM/incremental-vacuum, so the file size is not the storage cost.
     */
    pageUsage() {
        const empty = { live: this.dbLiveBytes, freelist: this.freelistBytes, pageSize: 0 };
        if (this.db === null)
            return empty;
        try {
            const pageSize = Number(this.db.prepare('PRAGMA page_size').get()?.page_size ?? 0);
            const pageCount = Number(this.db.prepare('PRAGMA page_count').get()?.page_count ?? 0);
            const freelist = Number(this.db.prepare('PRAGMA freelist_count').get()?.freelist_count ?? 0);
            if (pageSize <= 0)
                return empty;
            return { live: Math.max(0, pageCount - freelist) * pageSize, freelist: Math.max(0, freelist) * pageSize, pageSize };
        }
        catch {
            return empty;
        }
    }
    /** Refresh the cached database, WAL, live-page and segment measurements. */
    measureDatabase() {
        this.dbBytes = this.dbSizeBytes();
        try {
            this.walBytes = statSync(join(this.options.stateDir, 'content.db-wal')).size;
        }
        catch {
            this.walBytes = 0;
        }
        const usage = this.pageUsage();
        this.dbLiveBytes = usage.live;
        this.freelistBytes = usage.freelist;
    }
    /**
     * Exact live FTS5 segment count from the index structure record (0.21.0).
     * The record is a single row in the docs_data shadow table (rowid 10): a
     * 4-byte configuration cookie followed by varints `nLevel` and `nSegment`.
     * Reading it is one primary-key lookup, so the count is exact even for a
     * multi-GB index — the old COUNT(DISTINCT id >> 32) heuristic had to scan the
     * whole shadow table and gave up above 128 MB, which also meant the idle
     * auto-merge could not see a segmented production index.
     * Diagnostics and the idle-merge trigger only, never a correctness input.
     */
    measureFtsSegments() {
        if (this.db === null) {
            this.ftsSegments = 0;
            return;
        }
        try {
            const row = this.db.prepare('SELECT block FROM docs_data WHERE id = ?').get(FTS5_STRUCTURE_ROWID);
            const segments = ftsStructureSegments(row?.block);
            this.ftsSegments = segments ?? 0;
        }
        catch {
            this.ftsSegments = 0;
        }
    }
    /**
     * Report a lazy build as in progress before the asynchronous start reaches
     * `boot()`, so the panel/agent sees "building" on the very first query
     * instead of an empty result with no hint.
     */
    markPending() {
        if (this.state.building)
            return;
        this.state.error = '';
        this.pendingStart = true;
    }
    /** Drop the pending flag when the lazy start failed before it began. */
    clearPending() {
        this.pendingStart = false;
    }
    /** Queue a full rebuild; false when one is already running. */
    rebuild() {
        if (this.state.building)
            return false;
        this.start();
        return true;
    }
    /** Queue an incremental refresh; false when one is already running. */
    refreshNow() {
        if (this.state.building)
            return false;
        this.refresh();
        return true;
    }
    close() {
        this.generation++;
        this.rollbackBatch();
        this.db?.close();
        this.db = null;
        this.state.building = false;
        this.stopWorker();
        this.stopExtractWorker();
        this.invalidateSearchCache();
        this.releaseLock();
        this.pendingStart = false;
        this.progress = null;
        this.dbIdentity = null;
        this.sessionPaths.clear();
        this.sessionCwds.clear();
    }
    /** Build everything from scratch. */
    start() { this.begin('full'); }
    /**
     * Start at plugin boot: reuse an existing database and refresh it
     * incrementally, so a restart does not re-read and re-index gigabytes of
     * text. A missing or incompatible database falls back to a full build.
     */
    boot() {
        // A content operation that ran before the deferred boot may have built the
        // database already; do not start a second pass behind it.
        if (this.state.updatedAt > 0)
            return;
        this.begin(existsSync(join(this.options.stateDir, 'content.db')) ? 'incremental' : 'full');
    }
    /** Re-read changed files/sessions; open the DB when this is the first run. */
    refresh() { this.begin(this.db === null ? 'full' : 'incremental'); }
    /**
     * Serialize content builds across plugin instances and DSH processes that
     * share a state directory: a stale lock (dead pid or older than 30 minutes)
     * is taken over, a live one keeps this instance from writing concurrently.
     * @returns whether this instance owns the build lock.
     */
    acquireLock() {
        if (this.lockHeld)
            return true;
        mkdirSync(this.options.stateDir, { recursive: true, mode: 0o700 });
        const path = join(this.options.stateDir, 'content.lock');
        for (let attempt = 0; attempt < 2; attempt++) {
            try {
                const fd = openSync(path, 'wx', 0o600);
                writeFileSync(fd, JSON.stringify({ pid: process.pid, startedAt: Date.now(), token: this.lockToken, procStart: PROCESS_START }));
                closeSync(fd);
                this.lockHeld = true;
                return true;
            }
            catch {
                let holder = {};
                try {
                    holder = JSON.parse(readFileSync(path, 'utf8'));
                }
                catch { /* unreadable: treat as stale */ }
                const age = Date.now() - Number(holder.startedAt ?? 0);
                let alive = false;
                if (typeof holder.pid === 'number' && age < 30 * 60_000) {
                    try {
                        process.kill(holder.pid, 0);
                        alive = true;
                    }
                    catch (error) {
                        alive = error.code === 'EPERM';
                    }
                }
                // A live sibling instance (for example during profile HMR) blocks even
                // when it shares our pid; the per-instance token tells them apart. A
                // reused pid from an earlier process incarnation is stale, not live.
                const sameProcess = holder.procStart === undefined || Math.abs(Number(holder.procStart) - PROCESS_START) < 5_000;
                if (alive && sameProcess && holder.token !== this.lockToken)
                    return false;
                try {
                    rmSync(path, { force: true });
                }
                catch {
                    return false;
                }
            }
        }
        return false;
    }
    releaseLock() {
        if (!this.lockHeld)
            return;
        this.lockHeld = false;
        try {
            rmSync(join(this.options.stateDir, 'content.lock'), { force: true });
        }
        catch { /* ignore */ }
    }
    begin(mode) {
        if (this.state.building)
            return;
        this.pendingStart = false;
        if (!this.acquireLock()) {
            this.state.error = 'another dsh-locator content build is running';
            return;
        }
        const generation = ++this.generation;
        this.state.building = true;
        this.state.error = '';
        this.state.truncated = false;
        this.state.warnings = [];
        this.progress = null;
        this.buildStartedAt = Date.now();
        this.lastRefreshMode = mode;
        // A new pass starts with a clean refresh budget: only incremental() arms it.
        this.refreshStartedAt = 0;
        this.refreshBudgetHit = false;
        this.invalidateSearchCache();
        const run = mode === 'full' ? this.full(generation) : this.incremental(generation);
        void run.catch(error => {
            if (generation !== this.generation)
                return;
            this.state.error = messageOf(error);
            this.state.building = false;
            this.progress = null;
        }).finally(() => {
            this.rollbackBatch();
            this.releaseLock();
        });
    }
    async full(generation) {
        this.lastRefreshMode = 'full';
        // 0.23 disk-space preflight: a rebuild rewrites the whole content database;
        // on a nearly full volume that ends with a half-written index and a worse
        // disk state. Defer instead, surface a readable error, and let the next
        // refresh (or an explicit admin reindex after freeing space) retry.
        const space = this.rebuildSpaceProblem();
        if (space !== null) {
            this.lastRefreshMode = 'deferred';
            this.addWarning('content-disk-space-low');
            this.state.error = 'content rebuild deferred: needs about ' + this.formatMiB(space.requiredBytes)
                + ' free in ' + this.options.stateDir + ' (' + this.formatMiB(space.freeBytes) + ' available)';
            this.state.building = false;
            this.progress = null;
            return;
        }
        this.open(true);
        this.totalBytes = 0;
        // The freshly recreated database is empty: drop the previous pass's
        // published totals so status() never reports old counts for a rebuild in
        // progress (0.21.1). addDoc()/countIndexed() publish the live numbers.
        this.state.files = 0;
        this.state.sessions = 0;
        this.state.messages = 0;
        this.engineGeneration = null;
        this.candidateFiles = null;
        this.beginBatch();
        // 0.21.0: a fresh build disables FTS5 automatic merges. The insert pass
        // commits a batch every {@link BATCH_OPS} operations; with automerge=4 each
        // commit can rewrite several segments, which is pure churn when a single
        // bounded merge at the end produces the same result. The setting is restored
        // before the build ends (the finally below) — and a crash is safe because the
        // database has `complete = 0` written, so the next boot rebuilds it anyway.
        this.setFtsAutomerge(FTS_AUTOMERGE_DISABLED);
        try {
            await this.indexSessions(generation);
            if (generation !== this.generation)
                return;
            this.needsSessionBackfill = false;
            await this.indexFiles(generation);
            if (generation !== this.generation)
                return;
            // A full build indexed symbols for every file; no backfill is pending.
            this.needsSymbolBackfill = false;
            this.commitBatch();
            // Symbols are inserted without their indexes during the pass. Embedders
            // that keep the build synchronous create them here; the live plugin runs
            // idle maintenance instead, so the one-time CREATE INDEX no longer extends
            // the wall clock of a 160k-file build (0.21.0).
            if (this.options.optimizeInIdle !== true)
                this.ensureSymbolIndexes();
        }
        finally {
            this.setFtsAutomerge(FTS_AUTOMERGE_DEFAULT);
        }
        // 0.20.2: the merge is chunked either way. With optimizeInIdle the plugin
        // finishes the build first and merges in the background, so a 4 GB index
        // never extends the build wall clock visible to the host.
        if (this.options.optimizeInIdle === true) {
            this.idleOptimizeNeeded = true;
            this.finish();
            return;
        }
        await this.optimizeFts(generation);
        if (generation !== this.generation)
            return;
        this.finish();
    }
    async incremental(generation) {
        try {
            this.open(false);
            // One live refresh may only run for so long before it defers the rest to
            // the next tick (0.20.2 P0-3): a saturated body budget used to produce a
            // 7.3 min refresh that starved the host event loop.
            this.refreshStartedAt = Date.now();
            this.refreshBudgetHit = false;
            const stored = this.db.prepare('PRAGMA user_version').get()?.user_version ?? 0;
            if (Number(stored) !== SCHEMA_VERSION)
                return await this.full(generation);
            // An over-budget database is rebuilt at idle, at most once per six hours:
            // if the content itself is that large a rebuild cannot help, and a rebuild
            // loop on every refresh would be far worse than a large file. The budget
            // is compared against live pages, not the file size (0.20.2 P0-5).
            const dbBudget = this.options.maxDbBytes ?? 0;
            if (dbBudget > 0) {
                this.measureDatabase();
                if (this.pageUsage().live > dbBudget) {
                    const rebuiltAt = this.readFlag('db_budget_rebuilt_at') ?? 0;
                    if (Date.now() - rebuiltAt > 6 * 60 * 60_000)
                        return await this.full(generation);
                    this.addWarning('content-db-over-budget');
                }
            }
            if (this.needsSessionBackfill) {
                // Upgrading an existing database added `sources.cwd`; session docs must
                // be re-read once so the authorization rule has a cwd for every log.
                this.needsSessionBackfill = false;
                this.beginBatch();
                this.clearSessions();
                await this.indexSessions(generation);
                if (generation !== this.generation)
                    return;
                await this.syncSymbols(generation);
                if (generation !== this.generation)
                    return;
                this.finish();
                return;
            }
            // A database whose last build never finished (crash, update, forced
            // reload) has a stale byte counter; rebuild instead of trusting it.
            if (this.readFlag('complete') !== 1)
                return await this.full(generation);
            // The reasoning flag is absent in databases built before 0.11.2; default
            // to "not indexed" without forcing a rebuild. Turning reasoning on (or
            // later off) rebuilds sessions so old rows cannot keep stale thinking.
            const storedReasoning = this.readFlag('reasoning');
            const wantReasoning = this.options.includeReasoning === true ? 1 : 0;
            const storedToolResults = this.readFlag('toolResults') ?? 0;
            const wantToolResults = this.options.includeToolResults === true ? 1 : 0;
            // Changing reasoning/tool-result participation only invalidates session
            // rows. Keep the file index instead of dropping/rebuilding 185k files.
            this.totalBytes = this.readTotalBytes();
            if ((storedReasoning ?? 0) !== wantReasoning || storedToolResults !== wantToolResults) {
                this.beginBatch();
                this.clearSessions();
                await this.indexSessions(generation);
                if (generation !== this.generation)
                    return;
                await this.syncSymbols(generation);
                if (generation !== this.generation)
                    return;
                this.finish();
                return;
            }
            // Symbols are additive and can be toggled without dropping file bodies;
            // a database built before the table existed needs a one-time fill.
            await this.syncSymbols(generation);
            if (generation !== this.generation)
                return;
            // A smaller cap must be enforced against rows written under the previous
            // larger budget; incremental refresh only adds, it never trims. 0.23
            // config-drift guard: when the body cap shrank below the stored bodies and
            // looks like a reset profile block, keep the database and warn instead of
            // deleting a multi-GB index; explicit admin reindex (full) remains the
            // force. Eviction converges non-destructively on later refreshes.
            if (!this.capsSatisfied()) {
                if (this.configResetSuspected()) {
                    this.configResetSuspectedFlag = true;
                    this.addWarning('content-config-reset-suspected');
                    this.saveEffectiveState(Math.round(this.totalBytes));
                }
                else {
                    return await this.full(generation);
                }
            }
            this.beginBatch();
            await this.refreshFiles(generation);
            if (generation !== this.generation)
                return;
            // A full sweep is allowed a much larger budget than one live refresh
            // (0.21.0). Give the session phase its own 8 s window instead of letting
            // an already-exhausted incremental clock skip every session forever.
            this.refreshStartedAt = Date.now();
            await this.refreshSessions(generation);
            if (generation !== this.generation)
                return;
            if (this.refreshBudgetHit)
                this.addWarning('content-refresh-budget');
            this.finish();
        }
        catch (error) {
            if (generation !== this.generation)
                return;
            // A background engine re-scan (periodic fallback rebuild or
            // locator_rebuild) swaps the index and moves the dump cursor under us.
            // That is transient: keep the database and let the next refresh retry
            // instead of dropping it and re-reading every indexed file.
            if (isEngineRescanError(error)) {
                this.state.building = false;
                this.progress = null;
                this.addWarning('content-refresh-deferred');
                return;
            }
            // A corrupt or outdated database must not disable content search for the
            // rest of the session: rebuild it from scratch instead.
            this.rollbackBatch();
            this.db?.close();
            this.db = null;
            await this.full(generation);
        }
    }
    open(fresh) {
        // A previous failed pass may have left a transaction open on a handle that
        // is about to be replaced; never begin a build with a stale batch.
        this.rollbackBatch();
        const existedDir = existsSync(this.options.stateDir);
        mkdirSync(this.options.stateDir, { recursive: true, mode: 0o700 });
        if (!existedDir) {
            try {
                chmodSync(this.options.stateDir, 0o700);
            }
            catch { /* Windows or a read-only profile */ }
        }
        this.cleanupCorruptArchives();
        const dbPath = join(this.options.stateDir, 'content.db');
        const existed = existsSync(dbPath);
        if (existed) {
            const verdict = this.classifyDatabase(dbPath);
            if (verdict === 'foreign') {
                throw new Error(`content.db is not a dsh-locator database, refusing to touch it: ${dbPath}`);
            }
            if (verdict !== 'ok') {
                // A corrupt, empty or older-schema database must not disable content
                // search for the rest of the session. Keep the bad file for diagnosis
                // (rename, never delete bytes we did not create) and rebuild fresh.
                // During an incremental open this throws so the caller falls back to a
                // full rebuild; a full open simply continues with a clean file.
                this.quarantineDatabase(dbPath, verdict);
                if (!fresh)
                    throw new Error('content database is incompatible; rebuilding');
            }
        }
        let oldFileRemained = false;
        if (fresh) {
            // A full rebuild throws every row away. Dropping the FTS tables in place
            // on a multi-GB database blocks the host for about a second, so recreate
            // the file instead: the workers are stopped and the sidecars go with it.
            this.stopWorker();
            try {
                this.db?.close();
            }
            catch { /* ignore */ }
            this.db = null;
            for (const suffix of ['', '-wal', '-shm']) {
                try {
                    rmSync(dbPath + suffix, { force: true });
                }
                catch { /* Windows keeps a busy file; DROP below still works */ }
            }
            oldFileRemained = existsSync(dbPath);
        }
        this.db?.close();
        this.db = new DatabaseSync(dbPath);
        this.dbIdentity = this.identityOf(dbPath);
        try {
            chmodSync(dbPath, 0o600);
        }
        catch { /* Windows or a read-only profile */ }
        // 0.20.2 P2-11: a database created by this build uses incremental
        // auto-vacuum, so a later optimize/VACUUM can hand freed pages back to the
        // filesystem without a full rewrite. It must be set before the journal-mode
        // pragma writes the header, otherwise SQLite ignores it.
        if (fresh && !oldFileRemained) {
            try {
                this.db.exec('PRAGMA auto_vacuum = INCREMENTAL');
            }
            catch { /* older SQLite: keep default */ }
        }
        this.db.exec('PRAGMA journal_mode = WAL');
        this.db.exec('PRAGMA synchronous = OFF');
        try {
            this.db.exec('PRAGMA busy_timeout = 5000');
        }
        catch { /* older SQLite: keep the default */ }
        // 0.21.0: the content database is a multi-GB, write-heavy index (a 160k-file
        // build inserts >1 GB of FTS bodies). A 64 MiB page cache keeps the dirty
        // pages of one 4,000-operation batch resident so commits/merges do not keep
        // re-reading them; temp_store=MEMORY keeps the FTS merge sorter out of a
        // temp file. WAL stays on (readers never block the single writer).
        try {
            this.db.exec('PRAGMA cache_size = -65536');
        }
        catch { /* older SQLite: keep the default */ }
        try {
            this.db.exec('PRAGMA temp_store = MEMORY');
        }
        catch { /* older SQLite: keep the default */ }
        if (fresh && oldFileRemained) {
            // Fallback for the rare recreate failure above: still start from empty.
            this.db.exec('DROP TABLE IF EXISTS docs');
            this.db.exec('DROP TABLE IF EXISTS docs_meta');
            this.db.exec('DROP TABLE IF EXISTS paths');
            this.db.exec('DROP TABLE IF EXISTS sources');
            this.db.exec('DROP TABLE IF EXISTS symbols');
            this.db.exec('DROP TABLE IF EXISTS refs');
            this.db.exec('DROP TABLE IF EXISTS refs_meta');
        }
        this.db.exec(`CREATE VIRTUAL TABLE IF NOT EXISTS docs USING fts5(
      body, kind UNINDEXED, path UNINDEXED, title UNINDEXED,
      session_id UNINDEXED, message_id UNINDEXED, tokenize = 'trigram'
    )`);
        // Schema v4: one row per distinct stored path spelling. Symbols and
        // docs_meta reference it by id instead of repeating the path text.
        this.db.exec('CREATE TABLE IF NOT EXISTS paths (id INTEGER PRIMARY KEY, path TEXT NOT NULL)');
        this.db.exec('CREATE UNIQUE INDEX IF NOT EXISTS paths_path ON paths(path)');
        this.db.exec('CREATE TABLE IF NOT EXISTS docs_meta (rowid INTEGER PRIMARY KEY, path_id INTEGER NOT NULL, mtime INTEGER, kind_id INTEGER NOT NULL, node_key TEXT, format TEXT, session_key TEXT)');
        // 0.20.2 P0-4: eviction victims are ordered by mtime; without this index
        // every victim query sorted the whole docs_meta table (266 s of a 13 min
        // build). Additive, so an existing database picks it up on the next open.
        this.db.exec('CREATE INDEX IF NOT EXISTS docs_meta_mtime ON docs_meta(mtime, rowid)');
        this.db.exec('CREATE INDEX IF NOT EXISTS docs_meta_path_id ON docs_meta(path_id)');
        // One file document per path, one session document per session key. The
        // partial indexes only cover their own kind, so session documents may share
        // their session log path and file rows keep the path identity.
        this.db.exec('CREATE UNIQUE INDEX IF NOT EXISTS docs_meta_file_path ON docs_meta(path_id) WHERE kind_id = 0');
        this.db.exec('CREATE UNIQUE INDEX IF NOT EXISTS docs_meta_session_key ON docs_meta(session_key) WHERE kind_id = 1');
        this.db.exec('CREATE TABLE IF NOT EXISTS sources (path TEXT PRIMARY KEY, mtime INTEGER, cwd TEXT, byte_len INTEGER, last_line INTEGER, title TEXT, capped INTEGER)');
        this.db.exec('CREATE TABLE IF NOT EXISTS symbols (path_id INTEGER NOT NULL, name TEXT NOT NULL, kind INTEGER NOT NULL, line INTEGER NOT NULL, language INTEGER, scope TEXT)');
        if (this.ensureRefsTables())
            this.needsSessionBackfill = true;
        if (fresh) {
            // A full build inserts every symbol; its indexes are created afterwards so
            // the insert pass does not pay index maintenance per row. There is also
            // nothing to delete yet, and DELETE without an index is a full table scan
            // (measured ~22 ms per file on a 700 k-row table), so per-file deletes are
            // deferred until the indexes exist.
            this.symbolIndexesPending = true;
            this.symbolsBulk = true;
            this.symbolsBulkPurge.clear();
        }
        else {
            this.ensureSymbolIndexes();
        }
        if (fresh) {
            this.db.exec('DROP TABLE IF EXISTS content_meta');
        }
        this.db.exec('CREATE TABLE IF NOT EXISTS content_meta (key TEXT PRIMARY KEY, value INTEGER)');
        if (fresh) {
            this.db.exec("INSERT OR REPLACE INTO content_meta (key, value) VALUES ('total_bytes', 0)");
            this.db.exec("INSERT OR REPLACE INTO content_meta (key, value) VALUES ('complete', 0)");
            this.fileDocs = 0;
            this.sessionDocs = 0;
            this.oversizedDocs = 0;
            this.countersLoaded = true;
            this.candidateFiles = null;
            this.evictedDocs = 0;
            this.ftsOptimizedAt = 0;
            this.ftsSegments = 0;
            this.optimizeWarnings = 0;
            this.lastVacuumBytes = 0;
            this.lastVacuumAt = 0;
            this.symbolCount = 0;
            this.coverageMissSamples = [];
            // Warning history is cumulative for the state directory (0.21.1). The
            // in-memory counters can hold a quarantine warning counted before this
            // database existed; persist them into the new content_meta so finish()
            // can drop the resolved code from state.warnings without losing the
            // record AI readers get through diagnostics().warningCounts.
            const carriedWarnings = new Map(this.warningCounts);
            this.warningCounts.clear();
            for (const [warning, count] of carriedWarnings) {
                this.warningCounts.set(warning, count);
                try {
                    this.writeFlag('warn:' + warning, count);
                }
                catch { /* counters are additive */ }
            }
            this.sniffRejects.clear();
            this.engineGeneration = null;
        }
        if (fresh)
            this.db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
        if (!fresh)
            this.loadPersistedCounters();
        this.measureDatabase();
        this.measureFtsSegments();
        this.refreshSessionPaths();
        // Diagnostics reports the archived-session count even before the first
        // session pass runs; the registry file is small and read once per open.
        this.knownArchivedSessions = archivedSessionIdsSync().size;
    }
    /**
     * Load the O(1) caps counters persisted in content_meta. A database written
     * before they existed (or whose configured maxFileBytes changed) is recounted
     * once with a bounded scan; steady-state refreshes never scan the FTS table.
     */
    loadPersistedCounters() {
        if (this.db === null)
            return;
        try {
            const storedFiles = this.readFlag('file_count');
            const storedOversized = this.readFlag('oversized_count');
            const storedCap = this.readFlag('oversized_cap');
            if (storedFiles === undefined)
                this.fileDocs = Number(this.db.prepare('SELECT COUNT(*) AS n FROM docs_meta WHERE kind_id = 0').get().n);
            else
                this.fileDocs = storedFiles;
            const cap = this.options.maxFileBytes;
            if (storedOversized === undefined || storedCap === undefined || storedCap !== cap) {
                this.oversizedDocs = cap > 0
                    ? Number(this.db.prepare("SELECT COUNT(*) AS n FROM docs WHERE kind = 'file' AND length(body) > ?").get(cap).n)
                    : 0;
            }
            else {
                this.oversizedDocs = storedOversized;
            }
            this.candidateFiles = this.readFlag('candidate_files') ?? null;
            this.ftsOptimizedAt = this.readFlag('fts_optimized_at') ?? 0;
            this.optimizeWarnings = this.readFlag('optimize_warnings') ?? 0;
            this.warningCounts.clear();
            for (const row of this.db.prepare("SELECT key, value FROM content_meta WHERE key LIKE 'warn:%'").all()) {
                if (typeof row.key !== 'string')
                    continue;
                this.warningCounts.set(row.key.slice(5), Number(row.value ?? 0));
            }
            this.engineGeneration = this.readFlag('engine_generation') ?? null;
            this.lastVacuumBytes = this.readFlag('last_vacuum_bytes') ?? 0;
            this.lastVacuumAt = this.readFlag('last_vacuum_at') ?? 0;
            // 0.23: a database written before symbol_count existed pays one COUNT here
            // (once per state directory, then finish() persists the counter).
            const storedSymbols = this.readFlag('symbol_count');
            this.symbolCount = storedSymbols ?? this.countSymbolRows();
            this.countersLoaded = true;
        }
        catch {
            // A pre-0.20 database may lack the additive columns/keys; recount lazily.
            this.countersLoaded = false;
        }
    }
    /** Persist the counters that make the caps check O(1) on the next boot. */
    savePersistedCounters() {
        try {
            this.writeFlag('file_count', this.fileDocs);
            this.writeFlag('oversized_count', this.oversizedDocs);
            this.writeFlag('oversized_cap', this.options.maxFileBytes);
            if (this.candidateFiles !== null)
                this.writeFlag('candidate_files', this.candidateFiles);
        }
        catch { /* the counters are an optimization; a failed write only costs a rescan */ }
    }
    /**
     * Delete quarantined database archives that are old (or exceed the retention
     * count) so a crash-corruption loop cannot fill the disk. Only files this
     * plugin created with its own quarantine naming are removed.
     */
    cleanupCorruptArchives() {
        try {
            const prefix = 'content.db.corrupt-';
            const archives = readdirSync(this.options.stateDir)
                .filter(name => name.startsWith(prefix))
                .sort();
            if (archives.length === 0)
                return;
            const now = Date.now();
            for (let index = 0; index < archives.length; index++) {
                const name = archives[index] ?? '';
                const keep = archives.length - index <= CORRUPT_MAX_ARCHIVES;
                let fresh = false;
                try {
                    fresh = now - statSync(join(this.options.stateDir, name)).mtimeMs < CORRUPT_RETENTION_MS;
                }
                catch {
                    fresh = false;
                }
                if (keep && fresh)
                    continue;
                try {
                    rmSync(join(this.options.stateDir, name), { force: true });
                }
                catch { /* keep the archive on failure */ }
            }
        }
        catch { /* best effort: never fail an open because cleanup failed */ }
    }
    /**
     * Decide what an existing `content.db` is before touching it:
     * - `foreign`: no dsh-locator table at all — refuse to modify it.
     * - `corrupt`: zero bytes, unreadable, or not a SQLite database.
     * - `incompatible`: has our tables but a different schema version/shape.
     * - `ok`: safe to reuse.
     *
     * The shape probe covers the v4 path normalization: a database that kept the
     * old `docs_meta.doc_key/path/kind` columns (or lost `paths`) can never be
     * read by the v4 SQL, so it must take the same rebuild path as an old
     * `user_version` instead of failing halfway through a refresh.
     */
    classifyDatabase(path) {
        let size = 0;
        try {
            size = statSync(path).size;
        }
        catch {
            return 'corrupt';
        }
        if (size === 0)
            return 'corrupt';
        let probe;
        try {
            probe = new DatabaseSync(path, { readOnly: true });
            const names = new Set(probe.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all()
                .map(row => row.name)
                .filter((name) => typeof name === 'string'));
            const owned = ['docs', 'docs_meta', 'sources', 'content_meta'];
            if (!owned.some(name => names.has(name)))
                return 'foreign';
            if (!names.has('docs') || !names.has('docs_meta') || !names.has('sources') || !names.has('content_meta'))
                return 'incompatible';
            const version = probe.prepare('PRAGMA user_version').get()?.user_version ?? 0;
            if (Number(version) !== SCHEMA_VERSION)
                return 'incompatible';
            if (!hasV4Shape(probe))
                return 'incompatible';
            return 'ok';
        }
        catch {
            return 'corrupt';
        }
        finally {
            try {
                probe?.close();
            }
            catch { /* ignore */ }
        }
    }
    /**
     * Move a broken/outdated database aside instead of destroying it. The
     * timestamped name keeps the bytes around for inspection; if the rename
     * fails (another process still holds it on Windows) a fresh file is still
     * created so content search recovers.
     */
    quarantineDatabase(dbPath, verdict) {
        this.stopWorker();
        try {
            this.db?.close();
        }
        catch { /* ignore */ }
        this.db = null;
        const target = `${dbPath}.corrupt-${Date.now()}`;
        try {
            renameSync(dbPath, target);
            this.addWarning(verdict === 'corrupt' ? 'content-db-corrupt' : 'content-db-incompatible');
        }
        catch {
            try {
                rmSync(dbPath, { force: true });
            }
            catch { /* ignore */ }
            this.addWarning(verdict === 'corrupt' ? 'content-db-corrupt' : 'content-db-incompatible');
        }
        for (const suffix of ['-wal', '-shm']) {
            try {
                rmSync(dbPath + suffix, { force: true });
            }
            catch { /* ignore */ }
        }
    }
    /**
     * Record one non-fatal build warning (deduplicated in the live state, but
     * every occurrence is counted and persisted so diagnostics survive a restart
     * even though the log itself is in memory only; 0.20.2 P1-8).
     */
    addWarning(warning, samplePath) {
        const next = (this.warningCounts.get(warning) ?? 0) + 1;
        this.warningCounts.set(warning, next);
        if (warning === 'content-fts-optimize-failed')
            this.optimizeWarnings = next;
        // 0.23: keep up to MAX_SAMPLE_PATHS sample paths per warning code so status
        // can point at the files/logs that caused it. Samples are additive evidence
        // and are recorded even when the code itself is already listed.
        if (samplePath !== undefined && samplePath !== '')
            this.addWarningSample(warning, samplePath);
        if (this.db !== null) {
            try {
                this.writeFlag('warn:' + warning, next);
            }
            catch { /* counters are additive */ }
            if (warning === 'content-fts-optimize-failed') {
                try {
                    this.writeFlag('optimize_warnings', next);
                }
                catch { /* additive */ }
            }
        }
        if (this.state.warnings.includes(warning))
            return;
        if (this.state.warnings.length >= 20)
            return;
        this.state.warnings.push(warning);
    }
    /**
     * Record one bounded sample path for a warning code. Paths the indexable scope
     * rejects are never sampled: a warning must not turn a notIndexed token file
     * into visible status output.
     */
    addWarningSample(warning, path) {
        if (this.options.isIndexable?.(path) === false)
            return;
        let samples = this.warningSamples.get(warning);
        if (samples === undefined) {
            // Only the <= 20 live warning codes can have samples; the assertion is a
            // guard for embedders that clear state.warnings but keep calling us.
            if (this.warningSamples.size >= 20)
                return;
            samples = [];
            this.warningSamples.set(warning, samples);
        }
        if (samples.length >= MAX_SAMPLE_PATHS || samples.includes(path))
            return;
        samples.push(path);
    }
    /** Terminate every search worker and fail the requests waiting on them. */
    stopWorker() {
        const slots = this.workerPool.splice(0);
        for (const slot of slots) {
            for (const resolve of slot.pending.values())
                resolve({ ok: false, error: 'content-search-worker-failed' });
            slot.pending.clear();
            void slot.worker.terminate().catch(() => undefined);
        }
    }
    /** Effective search worker count: default 2, clamped to 1..4. */
    searchWorkerCount() {
        const configured = this.options.searchWorkers;
        const size = configured !== undefined && Number.isFinite(configured) ? Math.trunc(configured) : 2;
        return Math.max(1, Math.min(4, size));
    }
    /**
     * Pick the least busy worker, creating workers up to the configured pool size.
     * @returns null when workers are disabled or cannot be spawned at all; that is
     *          the only case in which an in-process query is allowed.
     */
    acquireWorker() {
        if (this.options.searchWorker !== true)
            return null;
        // In a TypeScript test run the compiled worker does not exist next to the
        // source; answer queries in-process instead (budgeted, see searchSync).
        let workerPath;
        try {
            workerPath = fileURLToPath(new URL('./content-search-worker.js', import.meta.url));
        }
        catch {
            return null;
        }
        const factory = this.options.searchWorkerFactory;
        if (factory === undefined && !existsSync(workerPath))
            return null;
        while (this.workerPool.length < this.searchWorkerCount()) {
            const slot = this.createWorkerSlot(workerPath, factory);
            if (slot === null)
                break;
            this.workerPool.push(slot);
        }
        if (this.workerPool.length === 0)
            return null;
        let best = this.workerPool[0] ?? null;
        for (const slot of this.workerPool) {
            if (best === null || slot.pending.size < best.pending.size)
                best = slot;
        }
        return best;
    }
    /**
     * Create one worker connection. Real workers get a shared cancellation
     * buffer: a message alone cannot interrupt a synchronous SQLite call, but the
     * worker polls the buffer between scan steps (impl-content-query protocol).
     */
    createWorkerSlot(workerPath, factory) {
        try {
            const cancelBuffer = factory === undefined ? new SharedArrayBuffer(4) : null;
            const worker = factory !== undefined
                ? factory(workerPath)
                : new Worker(workerPath, {
                    workerData: {
                        dbPath: join(this.options.stateDir, 'content.db'),
                        ...(cancelBuffer === null ? {} : { cancelBuffer }),
                    },
                });
            const slot = {
                worker,
                pending: new Map(),
                cancel: cancelBuffer === null ? null : new Int32Array(cancelBuffer),
            };
            worker.on('message', (message) => { this.onWorkerReply(slot, message); });
            const fail = () => { this.dropWorkerSlot(slot, 'content-search-worker-failed'); };
            worker.on('error', fail);
            worker.on('exit', fail);
            try {
                worker.unref();
            }
            catch { /* test fakes may not implement unref */ }
            return slot;
        }
        catch {
            return null;
        }
    }
    /** Remove one dead/timed-out worker and fail everything waiting on it. */
    dropWorkerSlot(slot, error) {
        const index = this.workerPool.indexOf(slot);
        if (index >= 0)
            this.workerPool.splice(index, 1);
        for (const resolve of slot.pending.values())
            resolve({ ok: false, error });
        slot.pending.clear();
        void slot.worker.terminate().catch(() => undefined);
    }
    /**
     * Resolve one worker reply. A malformed reply is reported as a protocol
     * error; the query is never retried on the host thread.
     */
    onWorkerReply(slot, message) {
        if (typeof message !== 'object' || message === null)
            return;
        const record = message;
        if (typeof record.id !== 'number')
            return;
        const resolve = slot.pending.get(record.id);
        if (resolve === undefined)
            return;
        slot.pending.delete(record.id);
        if (record.ok === true && isContentSearchResult(record.result)) {
            resolve({ ok: true, result: record.result });
            return;
        }
        if (record.ok === false && typeof record.error === 'string') {
            resolve({ ok: false, error: record.error, ...(isContentSearchResult(record.result) ? { result: record.result } : {}) });
            return;
        }
        resolve({ ok: false, error: 'content-search-worker-protocol-error' });
    }
    /** Ask one worker to abandon a request cooperatively. */
    cancelWorkerRequest(slot, id) {
        if (slot.cancel !== null) {
            try {
                Atomics.store(slot.cancel, 0, id);
            }
            catch { /* a dying worker owns no memory */ }
        }
        try {
            slot.worker.postMessage({ id, method: 'cancel' });
        }
        catch { /* worker already gone */ }
    }
    identityOf(path) {
        try {
            const info = statSync(path);
            return { dev: Number(info.dev), ino: Number(info.ino) };
        }
        catch {
            return null;
        }
    }
    /**
     * Whether the open handle still points at the file on disk. Another DSH
     * process that shares this `stateDir` can recreate `content.db` during its
     * full rebuild; our handle would then keep reading the unlinked inode until
     * the process exits. Windows reports ino 0 for some filesystems, in which
     * case the check is skipped rather than producing false positives.
     */
    databaseIsCurrent() {
        if (this.dbIdentity === null || this.dbIdentity.ino === 0)
            return true;
        const current = this.identityOf(join(this.options.stateDir, 'content.db'));
        return current !== null && current.dev === this.dbIdentity.dev && current.ino === this.dbIdentity.ino;
    }
    /** Close the stale handle and reopen/rebuild from the file now on disk. */
    recoverExternal() {
        if (this.state.building)
            return;
        this.generation++;
        try {
            this.db?.close();
        }
        catch { /* ignore */ }
        this.db = null;
        this.dbIdentity = null;
        this.stopWorker();
        this.totalBytes = 0;
        this.sessionPaths.clear();
        this.sessionCwds.clear();
        this.state.updatedAt = 0;
        this.state.error = '';
        this.state.truncated = false;
        this.state.files = 0;
        this.state.sessions = 0;
        this.state.messages = 0;
        this.progress = null;
        this.boot();
    }
    /** Whether the engine is re-scanning, which can move its dump cursor. */
    engineRescanning() {
        const scanning = this.rt.status?.scanning;
        return scanning !== undefined && scanning !== null;
    }
    /** Remove all session documents, keeping file documents and their bytes. */
    clearSessions() {
        const row = this.db.prepare(`SELECT COALESCE(SUM(length(d.body)), 0) AS n
      FROM docs_meta m LEFT JOIN docs d ON d.rowid = m.rowid WHERE m.kind_id = 1`).get();
        // Session paths may be referenced only by the session rows being dropped;
        // release them after the delete so the paths dictionary stays tight.
        const droppedPaths = this.db.prepare('SELECT DISTINCT path_id AS pathId FROM docs_meta WHERE kind_id = 1')
            .all().map(item => Number(item.pathId ?? 0)).filter(pathId => pathId > 0);
        this.db.exec('DELETE FROM docs WHERE rowid IN (SELECT rowid FROM docs_meta WHERE kind_id = 1)');
        this.db.exec('DELETE FROM docs_meta WHERE kind_id = 1');
        this.db.exec('DELETE FROM sources');
        this.db.exec('DELETE FROM refs');
        this.db.exec('DELETE FROM refs_meta');
        for (const pathId of droppedPaths)
            this.releasePathId(pathId);
        this.totalBytes = Math.max(0, this.totalBytes - Number(row?.n ?? 0));
        this.sessionDocs = 0;
        this.batchTick();
    }
    /**
     * Whether the stored rows already respect the configured file/body caps.
     * Steady-state checks read the persisted counters (O(1)); only a database
     * written before the counters existed pays one scan.
     */
    capsSatisfied() {
        if (!this.countersLoaded)
            this.loadPersistedCounters();
        const maxTotal = this.options.maxTotalBytes ?? 0;
        if (maxTotal > 0 && this.totalBytes > maxTotal)
            return false;
        if (this.options.maxFiles > 0 && this.fileDocs > this.options.maxFiles)
            return false;
        if (this.options.maxFileBytes > 0 && this.oversizedDocs > 0)
            return false;
        return true;
    }
    /** Current effective caps, as persisted in the drift fingerprint. */
    currentCaps() {
        return {
            maxTotalBytes: this.options.maxTotalBytes ?? 0,
            maxFiles: this.options.maxFiles,
            maxFileBytes: this.options.maxFileBytes,
        };
    }
    /** The small JSON fingerprint path (next to content.db, never live data). */
    effectiveStatePath() {
        return join(this.options.stateDir, EFFECTIVE_STATE_FILE);
    }
    /**
     * Read the last effective caps/body fingerprint (0.23 config-drift guard).
     * Missing, malformed or foreign files mean "no history"; the guard then only
     * acts when the current body cap is the platform default.
     */
    readEffectiveState() {
        try {
            const raw = JSON.parse(readFileSync(this.effectiveStatePath(), 'utf8'));
            if (raw === null || typeof raw !== 'object' || Number(raw.version) !== 1)
                return null;
            const caps = raw.caps;
            if (caps === null || typeof caps !== 'object')
                return null;
            const number = (value, fallback = 0) => typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : fallback;
            const suspected = raw.suspected;
            const suspectedState = suspected !== null && typeof suspected === 'object' && Number.isFinite(Number(suspected.maxTotalBytes))
                ? { maxTotalBytes: number(suspected.maxTotalBytes), at: number(suspected.at) }
                : undefined;
            return {
                version: 1,
                updatedAt: number(raw.updatedAt),
                caps: {
                    maxTotalBytes: number(caps.maxTotalBytes),
                    maxFiles: number(caps.maxFiles),
                    maxFileBytes: number(caps.maxFileBytes),
                },
                bodyBytes: number(raw.bodyBytes),
                fileDocs: number(raw.fileDocs),
                highWaterBodyBytes: number(raw.highWaterBodyBytes),
                ...(suspectedState === undefined ? {} : { suspected: suspectedState }),
            };
        }
        catch {
            return null;
        }
    }
    /**
     * Persist the last effective caps plus a sticky high-water body mark (0.23).
     * `suspected` survives restarts while the same shrunken cap is still in
     * effect, so a host restart loop cannot turn into a rebuild loop.
     */
    saveEffectiveState(bodyBytes) {
        try {
            const caps = this.currentCaps();
            const prior = this.readEffectiveState();
            const highWaterBodyBytes = Math.max(prior?.highWaterBodyBytes ?? 0, bodyBytes);
            const suspected = this.configResetSuspectedFlag && caps.maxTotalBytes > 0
                ? { maxTotalBytes: caps.maxTotalBytes, at: prior?.suspected?.at ?? Date.now() }
                : undefined;
            const state = {
                version: 1,
                updatedAt: Date.now(),
                caps,
                bodyBytes,
                fileDocs: this.fileDocs,
                highWaterBodyBytes,
                ...(suspected === undefined ? {} : { suspected }),
            };
            try {
                mkdirSync(this.options.stateDir, { recursive: true, mode: 0o700 });
            }
            catch { /* already exists */ }
            writeFileSync(this.effectiveStatePath(), JSON.stringify(state), { mode: 0o600 });
        }
        catch {
            // The fingerprint is advisory: a read-only or full state directory only
            // loses the guard, never a build.
        }
    }
    /**
     * Whether an over-budget store looks like a reset profile block rather than
     * an explicit cap change (0.23 config-drift guard).
     *
     * The 0.22 live incident: the profile's config block vanished, the effective
     * `contentMaxTotalBytes` fell back to the 1.6 GB schema default while the
     * database held more, and the caps check deleted + re-read a 5.5 GB index.
     * A destructive rebuild is never the right answer to a suspected reset:
     * keep the database, warn, and let explicit maintenance force it. The same
     * rule protects an operator who lowered the cap by hand — eviction converges
     * non-destructively and `locator_admin reindex` remains the explicit force.
     */
    configResetSuspected() {
        const cap = this.options.maxTotalBytes ?? 0;
        if (cap <= 0 || this.totalBytes <= cap)
            return false;
        const defaults = this.options.configDriftDefaults;
        const defaultCap = defaults?.maxTotalBytes ?? DEFAULT_CONTENT_MAX_TOTAL_BYTES;
        const prior = this.readEffectiveState();
        if (prior === null)
            return cap === defaultCap;
        // A previous skip with the same cap stays sticky across restarts.
        if (prior.suspected !== undefined && prior.suspected.maxTotalBytes === cap)
            return true;
        // A smaller cap than the one the stored bodies were written under is the
        // suspected reset signal; 0 used to mean "unlimited".
        const previousCap = prior.caps.maxTotalBytes;
        const shrank = previousCap === 0 || previousCap > cap;
        return shrank && prior.highWaterBodyBytes > cap;
    }
    /** Count the additive symbol rows (used by diagnostics and finish()). */
    countSymbolRows() {
        if (this.db === null)
            return 0;
        try {
            return Number(this.db.prepare('SELECT COUNT(*) AS n FROM symbols').get()?.n ?? 0);
        }
        catch {
            return 0;
        }
    }
    /**
     * Bounded sample of indexable candidates the last complete pass could not
     * store (body/file budget). Paths the indexable scope rejects are never
     * sampled, and the list never exceeds {@link MAX_SAMPLE_PATHS}.
     */
    recordCoverageMisses(paths) {
        const samples = [];
        for (const path of paths) {
            if (path === '' || samples.includes(path))
                continue;
            if (this.options.isIndexable?.(path) === false)
                continue;
            samples.push(path);
            if (samples.length >= MAX_SAMPLE_PATHS)
                break;
        }
        this.coverageMissSamples = samples;
    }
    /** Bytes free on the volume holding one path; undefined when unknown. */
    freeDiskBytes(path) {
        const hook = this.options.diskFreeBytes;
        if (hook !== undefined) {
            try {
                return hook(path);
            }
            catch {
                return undefined;
            }
        }
        try {
            const stats = statfsSync(path);
            const blockSize = Number(stats.bsize);
            const available = Number(stats.bavail);
            if (!Number.isFinite(blockSize) || !Number.isFinite(available) || blockSize <= 0)
                return undefined;
            return Math.max(0, Math.trunc(blockSize * available));
        }
        catch {
            return undefined;
        }
    }
    /**
     * Estimated bytes a full rebuild needs on the state volume (0.23 preflight).
     * A rebuild rewrites the same corpus, so the open database's live pages are
     * the best estimate; a missing database means there is nothing to protect and
     * the check is skipped.
     */
    estimateRebuildBytes() {
        const override = this.options.rebuildRequiredBytes;
        if (override !== undefined)
            return Math.max(0, Math.trunc(override));
        // A rebuild can start before this instance ever opened the database (an
        // explicit admin reindex at boot), so fall back to the on-disk file size.
        const onDisk = Math.max(this.dbBytes, this.dbSizeBytes());
        const current = Math.max(this.dbLiveBytes, onDisk);
        if (current <= 0)
            return 0;
        return Math.ceil(current * REBUILD_SPACE_FACTOR);
    }
    /**
     * Disk-space preflight for a full rebuild: estimated database bytes plus the
     * configured reserve must fit on the state volume, otherwise the destructive
     * rebuild is deferred instead of failing halfway with a full disk.
     */
    rebuildSpaceProblem() {
        const required = this.estimateRebuildBytes();
        if (required <= 0)
            return null;
        const reserve = Math.max(0, Math.trunc(this.options.diskReserveBytes ?? DEFAULT_DISK_RESERVE_BYTES));
        const free = this.freeDiskBytes(this.options.stateDir);
        if (free === undefined)
            return null;
        const needed = required + reserve;
        return free >= needed ? null : { freeBytes: free, requiredBytes: needed };
    }
    /** Short "N MiB" form for the deferred-rebuild error message. */
    formatMiB(bytes) {
        return String(Math.max(0, Math.round(bytes / (1024 * 1024)))) + ' MiB';
    }
    readFlag(key) {
        const row = this.db.prepare('SELECT value FROM content_meta WHERE key = ?').get(key);
        return row?.value === undefined ? undefined : Number(row.value);
    }
    writeFlag(key, value) {
        this.db.prepare('INSERT OR REPLACE INTO content_meta (key, value) VALUES (?, ?)').run(key, value);
    }
    /**
     * Body bytes already stored. Reading a persisted counter avoids a full scan
     * of every FTS body (measured ~0.6 s for 1 GB) at the start of each refresh.
     * A database written before the counter existed falls back to one scan.
     */
    readTotalBytes() {
        const row = this.db.prepare("SELECT value FROM content_meta WHERE key = 'total_bytes'").get();
        if (row?.value !== undefined)
            return Number(row.value);
        const scanned = Number(this.db.prepare('SELECT COALESCE(SUM(length(body)), 0) AS n FROM docs').get().n);
        this.db.prepare("INSERT OR REPLACE INTO content_meta (key, value) VALUES ('total_bytes', ?)").run(scanned);
        return scanned;
    }
    writeTotalBytes() {
        this.db.prepare("INSERT OR REPLACE INTO content_meta (key, value) VALUES ('total_bytes', ?)").run(Math.max(0, Math.round(this.totalBytes)));
    }
    /** Yield to the host event loop once the current ~8 ms work slice is spent. */
    async breathe() {
        const now = performance.now();
        if (now < this.sliceDeadline)
            return;
        this.sliceDeadline = now + SLICE_MS;
        await yieldToLoop();
        // Adaptive refresh keeps a saturated machine responsive by stretching the
        // gap between slices; correctness never depends on it.
        if (this.options.adaptiveRefresh === true && this.machineBusy()) {
            await new Promise(resolve => { setTimeout(resolve, 40); });
        }
    }
    /**
     * Whether the machine looks loaded enough that a background content build
     * should slow down: load per CPU, I/O or CPU pressure, or running on battery.
     * Sampled at most once every five seconds; any read failure means "not busy".
     */
    machineBusy() {
        const now = Date.now();
        if (now - this.machineSample.at < 5_000)
            return this.machineSample.busy;
        const busy = adaptivePressure({
            loadavg: readTextFile('/proc/loadavg') ?? loadavg().join(' '),
            cpuCount: cpus().length,
            ioPressure: readTextFile('/proc/pressure/io'),
            cpuPressure: readTextFile('/proc/pressure/cpu'),
            batteryStatus: firstBatteryStatus(),
        }).busy;
        this.machineSample = { at: now, busy };
        return busy;
    }
    /** True when a session log has been quiet long enough to be read safely. */
    settled(mtime) {
        const delay = this.options.activeSessionDelayMs ?? 0;
        return delay <= 0 || Date.now() - mtime >= delay;
    }
    /** Start one build phase; `total` becomes the progress denominator when known. */
    beginPhase(phase, total) {
        this.progress = { phase, scanned: 0, indexed: 0, startedAt: Date.now(), ...(total === undefined ? {} : { total }) };
    }
    /** Forget live progress once a build finishes, fails or is abandoned. */
    clearProgress() {
        this.progress = null;
    }
    /** Count one examined entry and keep its path for the "current item" hint. */
    scanEntry(path) {
        const progress = this.progress;
        if (progress === null)
            return;
        progress.scanned++;
        progress.path = path;
    }
    /** Count one entry that produced a stored row. */
    countIndexed(amount = 1) {
        const progress = this.progress;
        if (progress === null)
            return;
        progress.indexed += amount;
        // A full rebuild publishes the live session count too (0.21.1): during the
        // sessions phase progress.indexed is the number of indexed session logs,
        // which is exactly what status().sessions reports once the build finishes.
        if (this.state.building && this.lastRefreshMode === 'full' && progress.phase === 'sessions') {
            this.state.sessions = progress.indexed;
        }
    }
    /** Total engine entries, used as the files-phase progress denominator. */
    async engineEntries() {
        const cached = this.rt.status?.engine?.entries;
        if (typeof cached === 'number' && cached > 0)
            return cached;
        const engineStatus = this.rt.engineStatus;
        if (typeof engineStatus !== 'function')
            return undefined;
        try {
            const status = await engineStatus.call(this.rt);
            const entries = status?.entries;
            return typeof entries === 'number' && entries > 0 ? entries : undefined;
        }
        catch {
            return undefined;
        }
    }
    /**
     * Set the FTS5 `automerge` configuration option on this connection (0.21.0).
     * A fresh build writes 0 so per-batch commits never merge segments, then
     * restores {@link FTS_AUTOMERGE_DEFAULT} before the single bounded merge.
     */
    setFtsAutomerge(value) {
        if (this.db === null)
            return;
        try {
            this.db.exec("INSERT INTO docs(docs, rank) VALUES('automerge', " + String(value) + ')');
        }
        catch { /* a failed open leaves no docs table; the setting is advisory */ }
    }
    /**
     * FTS5 incremental merge ("FTS optimize", 0.20.2 P0-2). 0.20.1 used the
     * invalid syntax INSERT INTO docs(docs) VALUES('merge=4,32'), swallowed the
     * error and therefore never wrote fts_optimized_at. The supported form is
     * INSERT INTO docs(docs, rank) VALUES('merge', N), where |N| bounds the pages
     * merged per statement. The first call must pass a negative N so the merge
     * sees one level; later calls pass a positive N so FTS5 runs that merge to
     * completion. A total_changes() delta below 2 means the call did no work
     * (documented FTS5 convergence test).
     * @param generation - build generation to abort an idle merge after a rebuild.
     * @param idle - the merge runs outside a build and must yield to it.
     * @returns whether the index converged; failures leave a warning, never throw.
     */
    async optimizeFts(generation, idle = false) {
        if (this.db === null)
            return false;
        const totalChanges = () => Number(this.db.prepare('SELECT total_changes() AS n').get()?.n ?? 0);
        try {
            let round = 0;
            for (;;) {
                if (generation !== undefined && generation !== this.generation)
                    return false;
                if (this.db === null)
                    return false;
                // An idle merge yields to a real build instead of interleaving with its
                // transaction; it resumes on the next build's optimize instead.
                if (idle && this.state.building)
                    return false;
                const arg = round === 0 ? -FTS_MERGE_PAGES : FTS_MERGE_PAGES;
                const before = totalChanges();
                this.db.exec("INSERT INTO docs(docs, rank) VALUES('merge', " + String(arg) + ')');
                const delta = totalChanges() - before;
                round++;
                if (delta < 2)
                    break;
                if (round > FTS_MERGE_MAX_ROUNDS) {
                    this.addWarning('content-fts-optimize-failed');
                    return false;
                }
                await this.yieldForMerge();
            }
            this.ftsOptimizedAt = Date.now();
            this.measureFtsSegments();
            try {
                this.writeFlag('fts_optimized_at', this.ftsOptimizedAt);
            }
            catch { /* finish persists it too */ }
            return true;
        }
        catch {
            // Never silent: 0.20.1's empty catch hid a broken merge for a whole cycle.
            this.addWarning('content-fts-optimize-failed');
            return false;
        }
    }
    /** Yield between bounded merge rounds (idle task, host stays responsive). */
    async yieldForMerge() {
        await new Promise(resolve => { setImmediate(resolve); });
        await new Promise(resolve => { setTimeout(resolve, 0); });
    }
    /**
     * Schedule idle maintenance after a build/refresh reports done (0.21.0):
     * create deferred symbol indexes, re-merge a segmented FTS index, then hand
     * freed pages back to the filesystem. One task at a time; a request that
     * arrives while it runs is queued and runs right after it.
     */
    scheduleIdleMaintenance(generation) {
        if (this.idleMaintenanceRunning) {
            this.idleMaintenanceQueued = true;
            return;
        }
        this.idleMaintenanceRunning = true;
        const timer = setTimeout(() => { void this.runIdleMaintenance(generation); }, FTS_IDLE_OPTIMIZE_DELAY_MS);
        timer.unref();
    }
    async runIdleMaintenance(generation) {
        let reschedule = false;
        try {
            if (generation !== this.generation) {
                this.idleOptimizeNeeded = true;
                // The pass this task was queued for already finished; retry right away
                // unless a new build is still running (its finish() reschedules).
                reschedule = !this.state.building;
                return;
            }
            await this.performIdleMaintenance(generation);
        }
        catch { /* opportunistic maintenance: the next pass retries */ }
        finally {
            this.idleMaintenanceRunning = false;
            if (this.idleMaintenanceQueued) {
                this.idleMaintenanceQueued = false;
                this.scheduleIdleMaintenance(this.generation);
            }
            else if (reschedule) {
                this.scheduleIdleMaintenance(this.generation);
            }
        }
    }
    /** The idle maintenance steps themselves; each yields and re-checks state. */
    async performIdleMaintenance(generation) {
        if (this.db === null || this.state.building)
            return;
        // A full build inserts every symbol row without its indexes; creating them
        // here keeps the one-time ~3 s CREATE INDEX off the build wall clock.
        if (this.symbolIndexesPending) {
            this.ensureSymbolIndexes();
            await this.yieldForMerge();
        }
        if (this.ftsSegments > 1 || this.idleOptimizeNeeded) {
            const converged = await this.optimizeFts(generation, true);
            // An interrupted merge (a refresh/rebuild started) is retried after that
            // pass finishes, so a periodic live refresh cannot starve the flag.
            this.idleOptimizeNeeded = !converged;
            if (!converged)
                return;
            await this.vacuumFreePages(generation);
            return;
        }
        if (this.freelistBytes > 0)
            await this.vacuumFreePages(generation);
    }
    /**
     * Hand free pages back to the filesystem in bounded shards (0.21.0 idle
     * maintenance). `incremental_vacuum` is synchronous, so it runs
     * {@link IDLE_VACUUM_PAGES} pages at a time and yields between shards; a build
     * that starts meanwhile aborts the vacuum (the next idle pass retries). The WAL
     * is folded back afterwards so the shrink is visible on disk.
     */
    async vacuumFreePages(generation) {
        if (this.db === null)
            return;
        const startFree = this.pageUsage().freelist;
        if (startFree <= 0)
            return;
        let rounds = 0;
        try {
            for (;;) {
                if (generation !== this.generation)
                    return;
                if (this.state.building)
                    return;
                const usage = this.pageUsage();
                if (usage.freelist <= 0)
                    break;
                const take = Math.min(IDLE_VACUUM_PAGES, usage.freelist);
                this.db.exec('PRAGMA incremental_vacuum(' + String(take) + ')');
                if (++rounds > IDLE_VACUUM_MAX_ROUNDS)
                    break;
                await this.yieldForMerge();
            }
            try {
                this.db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
            }
            catch { /* a reader may hold the WAL */ }
            this.measureDatabase();
            // Bytes actually returned to the filesystem: free-list bytes before minus
            // after (the file size alone is unreliable while the WAL still holds the
            // merge's pages).
            const afterFree = this.pageUsage().freelist;
            this.lastVacuumBytes = Math.max(0, startFree - afterFree);
            this.lastVacuumAt = Date.now();
            try {
                this.writeFlag('last_vacuum_bytes', this.lastVacuumBytes);
                this.writeFlag('last_vacuum_at', this.lastVacuumAt);
            }
            catch { /* diagnostics only; a failed flag write keeps the in-memory value */ }
        }
        catch { /* opportunistic: the next idle pass retries the remaining shards */ }
    }
    /** Wall-clock budget check for one incremental refresh (P0-3). */
    refreshBudgetExceeded() {
        if (this.refreshStartedAt === 0)
            return false;
        if (Date.now() - this.refreshStartedAt <= INCREMENTAL_REFRESH_BUDGET_MS)
            return false;
        this.refreshBudgetHit = true;
        return true;
    }
    /**
     * Wall-clock budget check for one full file sweep (0.21.0). The sweep has its
     * own much larger budget: it is the only pass that reconciles deletions, and
     * aborting it on the 8 s incremental budget left a permanent partial-sweep
     * long tail on a 160k-file index.
     */
    sweepBudgetExceeded() {
        if (this.sweepStartedAt === 0)
            return false;
        if (Date.now() - this.sweepStartedAt < this.fullSweepBudgetMs())
            return false;
        this.refreshBudgetHit = true;
        return true;
    }
    /**
     * Yield every ~40 ms (or every 64 documents) while refreshing, instead of
     * every ~8 ms as during a build: a live refresh is allowed to take a little
     * longer per slice as long as the host is never blocked for a whole batch.
     */
    async refreshBreathe(documents = 0) {
        if (documents > 0 && (documents & 63) !== 0)
            return;
        const now = performance.now();
        if (now < this.refreshSliceDeadline)
            return;
        this.refreshSliceDeadline = now + REFRESH_SLICE_MS;
        await yieldToLoop();
        if (this.options.adaptiveRefresh === true && this.machineBusy()) {
            await new Promise(resolve => { setTimeout(resolve, 40); });
        }
    }
    /** Effective prefetch parallelism: default 4, clamped to 1..8 (P1-9). */
    parallelPrefetchCount() {
        const configured = this.options.parallelPrefetch;
        const size = configured !== undefined && Number.isFinite(configured) ? Math.trunc(configured) : 4;
        return Math.max(1, Math.min(8, size));
    }
    /**
     * Release build-only buffers and, when the process was started with
     * --expose-gc, hint the collector. Node has no FreeOSMemory(); the Go engine
     * implements that for its own heap, this is the host-side equivalent.
     */
    releaseBuildMemory() {
        this.sniffRejects.clear();
        const gc = globalThis.gc;
        if (typeof gc === 'function') {
            try {
                gc();
            }
            catch { /* optional hint */ }
        }
    }
    /** Stop the extractor worker and fail its pending requests. */
    stopExtractWorker() {
        const worker = this.extractWorker;
        this.extractWorker = null;
        for (const resolve of this.extractPending.values())
            resolve({ ok: false, warnings: ['content-extract-worker-failed'] });
        this.extractPending.clear();
        if (worker !== null)
            void worker.terminate().catch(() => undefined);
    }
    /** Drop cached query results after the database changed. */
    invalidateSearchCache() {
        this.searchCache?.close();
        this.searchCache = null;
    }
    finish() {
        this.commitBatch();
        // Embedders that do not run idle maintenance must create the deferred
        // symbol indexes here; the live plugin defers them to the idle task below.
        if (this.symbolIndexesPending && this.options.optimizeInIdle !== true)
            this.ensureSymbolIndexes();
        this.clearProgress();
        // A successful full rebuild replaced the database: warnings about the
        // pre-build database state are resolved now and must not outlive it
        // (0.21.1). The cumulative counts stay in warningCounts/content_meta, so
        // the quarantine/budget history is still observable through diagnostics.
        // The budget check below re-adds content-db-over-budget when it still
        // applies to the rebuilt database.
        if (this.lastRefreshMode === 'full') {
            this.state.warnings = this.state.warnings.filter(warning => !WARNINGS_RESOLVED_BY_REBUILD.has(warning));
            // Samples describe the pre-build database too; drop the ones a rebuild
            // resolved so diagnostics cannot point at a condition that is gone.
            for (const warning of WARNINGS_RESOLVED_BY_REBUILD)
                this.warningSamples.delete(warning);
        }
        const counts = this.db.prepare('SELECT kind_id AS kindId, COUNT(*) AS n FROM docs_meta GROUP BY kind_id').all();
        this.state.files = Number(counts.find(row => Number(row.kindId) === DOC_KIND_FILE)?.n ?? 0);
        this.state.messages = Number(counts.find(row => Number(row.kindId) === DOC_KIND_SESSION)?.n ?? 0);
        this.state.sessions = Number(this.db.prepare('SELECT COUNT(*) AS n FROM sources').get().n);
        this.sessionDocs = this.state.messages;
        this.state.building = false;
        this.state.updatedAt = Date.now();
        this.lastRefreshMs = this.buildStartedAt > 0 ? Date.now() - this.buildStartedAt : 0;
        if (this.lastRefreshMode !== 'full')
            this.liveRefreshMsLast = this.lastRefreshMs;
        this.writeTotalBytes();
        // 0.23 config-drift guard bookkeeping: an explicit full rebuild resolves a
        // suspected reset, and so does a store that is back under the body cap after
        // non-destructive eviction. Otherwise the fingerprint keeps the high-water
        // mark sticky across restarts.
        const completedBodyBytes = this.readTotalBytes();
        const bodyCap = this.options.maxTotalBytes ?? 0;
        if (this.lastRefreshMode === 'full' || bodyCap <= 0 || completedBodyBytes <= bodyCap) {
            this.configResetSuspectedFlag = false;
        }
        this.saveEffectiveState(completedBodyBytes);
        this.writeFlag('complete', 1);
        this.writeFlag('reasoning', this.options.includeReasoning === true ? 1 : 0);
        this.writeFlag('toolResults', this.options.includeToolResults === true ? 1 : 0);
        this.writeFlag('symbols', this.indexSymbolsEnabled() ? 1 : 0);
        this.writeFlag('symbols_per_file', this.symbolsPerFile());
        this.writeFlag('fts_optimized_at', this.ftsOptimizedAt);
        // 0.23: diagnostics reports a symbol-row count; persist it so a status call
        // never has to scan the additive symbols table.
        this.symbolCount = this.countSymbolRows();
        try {
            this.writeFlag('symbol_count', this.symbolCount);
        }
        catch { /* diagnostics only */ }
        if (this.engineGeneration !== null)
            this.writeFlag('engine_generation', this.engineGeneration);
        this.savePersistedCounters();
        this.refreshSessionPaths();
        // Fold the WAL back into the main file: it releases disk after a full
        // rebuild and makes the measured database size the durable one.
        try {
            this.db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
        }
        catch { /* readers may hold the WAL briefly */ }
        this.measureDatabase();
        this.measureFtsSegments();
        // 0.20.2 P0-5: the DB budget is a live-page budget. A multi-GB free list
        // left by FTS merges is not indexed data and must not force rebuild loops.
        const dbBudget = this.options.maxDbBytes ?? 0;
        if (dbBudget > 0 && this.dbLiveBytes > dbBudget) {
            this.addWarning('content-db-over-budget');
            // Remember when the budget was last exceeded so the idle rebuild runs at
            // most once per six hours instead of on every refresh.
            try {
                this.writeFlag('db_budget_rebuilt_at', Date.now());
            }
            catch { /* flag only gates rebuilds */ }
        }
        // 0.21.0 idle maintenance. finish() runs with building=false, so the
        // delayed task can start: it creates deferred symbol indexes, re-merges a
        // segmented FTS index, then hands free pages back via incremental_vacuum.
        // A fresh build always queues the merge (idleOptimizeNeeded); an incremental
        // refresh queues one when the exact segment count says the index is split,
        // when a previous merge was interrupted, or when the free list grew large.
        const idleNeeded = this.symbolIndexesPending
            || this.ftsSegments > 1
            || this.idleOptimizeNeeded
            || this.freelistBytes > IDLE_VACUUM_MIN_BYTES;
        if (idleNeeded)
            this.scheduleIdleMaintenance(this.generation);
    }
    /**
     * Rebuild the session id → session log path map from the persisted sources.
     * Runs after `open()` and after every build/refresh, so session-scoped
     * searches work against an existing database before the first refresh ends.
     */
    refreshSessionPaths() {
        this.sessionPaths.clear();
        if (this.db === null)
            return;
        try {
            const rows = this.db.prepare('SELECT path, cwd FROM sources').all();
            for (const row of rows) {
                const path = row.path;
                if (typeof path !== 'string' || path === '')
                    continue;
                const sessionId = basename(dirname(path));
                if (sessionId !== '')
                    this.sessionPaths.set(sessionId, path);
                if (sessionId !== '' && typeof row.cwd === 'string' && row.cwd !== '')
                    this.sessionCwds.set(sessionId, row.cwd);
            }
        }
        catch {
            // A database from an older schema cannot answer session-scoped queries
            // until its next rebuild; leave the map empty instead of failing boot.
        }
    }
    /**
     * Insert one document body. A fresh full build already planned the retention
     * set, so the per-row storedBytes/deleteDoc existence lookups and the
     * eviction path are skipped entirely (0.20.2 P0-1).
     */
    async addDoc(row, fresh = false) {
        const cap = this.options.maxTotalBytes ?? 0;
        // Replacing an existing document frees its old body first: an unchanged
        // file rewritten at refresh time must not be rejected because its stale
        // copy still occupies the budget.
        const previous = fresh ? 0 : this.storedBytes(row);
        if (cap > 0 && this.totalBytes - previous + row.body.length > cap) {
            if (fresh || this.options.evict !== true) {
                this.state.truncated = true;
                return false;
            }
            if (!await this.evictForBudget(cap, previous, row.body.length, row)) {
                this.state.truncated = true;
                return false;
            }
        }
        if (!fresh)
            this.deleteDoc(row.key);
        // The path dictionary row is created only once the body is admitted, so a
        // budget-rejected candidate never leaves an orphan path behind.
        const pathId = this.pathId(row.path);
        if (pathId === null)
            return false;
        const kindId = docKindId(row.kind);
        const sessionKey = row.kind === 'session' ? row.key : null;
        const meta = this.db
            .prepare('INSERT INTO docs_meta (path_id, mtime, kind_id, node_key, format, session_key) VALUES (?, ?, ?, ?, ?, ?)')
            .run(pathId, row.mtime, kindId, row.nodeKey, row.format ?? null, sessionKey);
        const rowid = meta.lastInsertRowid;
        this.db.prepare('INSERT INTO docs (rowid, body, kind, path, title, session_id, message_id) VALUES (?, ?, ?, ?, ?, ?, ?)').run(rowid, row.body, row.kind, row.path, row.title, row.sessionId, row.messageId);
        this.totalBytes += row.body.length;
        if (row.kind === 'file') {
            this.fileDocs++;
            if (this.options.maxFileBytes > 0 && row.body.length > this.options.maxFileBytes)
                this.oversizedDocs++;
            // Publish the live count while a full rebuild writes rows (0.21.1): status()
            // must not keep saying files=0 (or the previous database's totals) while
            // progress.indexed already reports tens of thousands. Incremental
            // refreshes keep their committed totals until finish() recounts.
            if (this.state.building && this.lastRefreshMode === 'full')
                this.state.files = this.fileDocs;
        }
        else {
            this.sessionDocs++;
            if (this.state.building && this.lastRefreshMode === 'full')
                this.state.messages = this.sessionDocs;
        }
        // Symbols follow the body: a file rejected by the body budget stays out of
        // the outline too, so every repo-map entry is also a searchable document.
        if (row.symbols !== undefined)
            this.writeSymbols(pathId, row.symbols);
        this.batchTick(row.body.length);
        return true;
    }
    /**
     * Evict the oldest documents until a new body fits the budget, leaving a
     * small headroom so the next document does not immediately evict again.
     * Victims are removed in shards with a scheduler yield so one saturated
     * refresh cannot monopolise the event loop (0.20.2 P0-3); their symbol rows
     * are deleted in one batched DELETE per hundred paths (P0-4).
     * Returns false when eviction is disabled or even an empty table cannot fit
     * the incoming body; the caller then reports truncation.
     */
    async evictForBudget(cap, previous, incoming, row) {
        if (this.options.evict !== true)
            return false;
        // Leave a small headroom so the next document does not immediately evict
        // again; the reserve is a fraction of the budget, never of one document.
        const reserve = Math.max(1, Math.ceil(cap * EVICT_HEADROOM_RATIO));
        const target = Math.max(0, cap - reserve);
        const kindId = docKindId(row.kind);
        // The victim query must never evict the stale copy of the document being
        // replaced: its body is subtracted from the budget as `previous` and it is
        // deleted right after eviction. A never-indexed incoming path resolves to
        // null/-1, so the NOT(...) clause then excludes nothing.
        const victimSelect = 'SELECT m.rowid AS rowid, m.path_id AS pathId, m.kind_id AS kindId, length(d.body) AS n '
            + 'FROM docs_meta m JOIN docs d ON d.rowid = m.rowid ';
        const victims = kindId === DOC_KIND_FILE
            ? this.db.prepare(victimSelect + 'WHERE NOT (m.kind_id = 0 AND m.path_id = ?) ORDER BY m.mtime ASC, m.rowid ASC LIMIT 64')
            : this.db.prepare(victimSelect + 'WHERE NOT (m.kind_id = 1 AND m.session_key = ?) ORDER BY m.mtime ASC, m.rowid ASC LIMIT 64');
        const incomingKey = kindId === DOC_KIND_FILE ? (this.existingPathId(row.path) ?? -1) : row.key;
        const evictedFileIds = [];
        let guard = 0;
        let removed = 0;
        while (this.totalBytes - previous + incoming > target && guard++ < 1_000) {
            const rows = victims.all(incomingKey);
            if (rows.length === 0)
                break;
            for (const victim of rows) {
                const victimKind = Number(victim.kindId ?? DOC_KIND_FILE);
                const victimPathId = Number(victim.pathId ?? 0);
                this.removeDocRow(Number(victim.rowid ?? 0), victimKind, victimPathId, Number(victim.n ?? 0), true);
                if (victimKind === DOC_KIND_FILE && victimPathId > 0)
                    evictedFileIds.push(victimPathId);
                this.evictedDocs++;
                removed++;
                if ((removed & 15) === 0)
                    await this.refreshBreathe(removed);
                if (this.totalBytes - previous + incoming <= target)
                    break;
            }
        }
        this.deleteSymbolsByIds(evictedFileIds);
        return this.totalBytes - previous + incoming <= cap;
    }
    /** Delete one stored document row and adjust every derived counter. */
    removeDocRow(rowid, kindId, pathId, bodyBytes, skipSymbols = false) {
        if (rowid === 0)
            return;
        this.db.prepare('DELETE FROM docs WHERE rowid = ?').run(rowid);
        this.db.prepare('DELETE FROM docs_meta WHERE rowid = ?').run(rowid);
        this.totalBytes = Math.max(0, this.totalBytes - bodyBytes);
        if (kindId === DOC_KIND_FILE) {
            this.fileDocs = Math.max(0, this.fileDocs - 1);
            if (this.oversizedDocs > 0 && this.options.maxFileBytes > 0 && bodyBytes > this.options.maxFileBytes)
                this.oversizedDocs--;
            // A bulk caller (eviction/sweep) deletes symbol rows in one batch first
            // and releases the path then; deleting symbols per row here would turn
            // the batched delete back into a scan per file.
            if (!skipSymbols)
                this.deleteSymbolsById(pathId);
        }
        else {
            this.sessionDocs = Math.max(0, this.sessionDocs - 1);
            this.releasePathId(pathId);
        }
    }
    /** Body bytes stored for one file path (0 when it is not indexed). */
    storedFileBytes(path) {
        if (this.db === null || path === '')
            return 0;
        try {
            const row = this.db.prepare(`SELECT COALESCE(length(d.body), 0) AS n
        FROM docs_meta m JOIN docs d ON d.rowid = m.rowid JOIN paths p ON p.id = m.path_id
        WHERE m.kind_id = 0 AND p.path = ?`).get(path);
            return Number(row?.n ?? 0);
        }
        catch {
            return 0;
        }
    }
    /** Body bytes stored for one document being replaced (0 when not indexed). */
    storedBytes(row) {
        if (row.kind === 'file')
            return this.storedFileBytes(row.path);
        try {
            const found = this.db.prepare(`SELECT COALESCE(length(d.body), 0) AS n
        FROM docs_meta m JOIN docs d ON d.rowid = m.rowid WHERE m.kind_id = 1 AND m.session_key = ?`).get(row.key);
            return Number(found?.n ?? 0);
        }
        catch {
            return 0;
        }
    }
    deleteDoc(key, skipSymbols = false) {
        if (this.db === null)
            return;
        const path = docKeyPath(key);
        const row = path !== null
            ? this.db.prepare('SELECT m.rowid AS rowid, m.path_id AS pathId, m.kind_id AS kindId, length(d.body) AS n '
                + 'FROM docs_meta m JOIN docs d ON d.rowid = m.rowid JOIN paths p ON p.id = m.path_id '
                + 'WHERE m.kind_id = 0 AND p.path = ?').get(path)
            : this.db.prepare('SELECT m.rowid AS rowid, m.path_id AS pathId, m.kind_id AS kindId, length(d.body) AS n '
                + 'FROM docs_meta m JOIN docs d ON d.rowid = m.rowid WHERE m.kind_id = 1 AND m.session_key = ?')
                .get(key);
        if (row === undefined)
            return;
        this.removeDocRow(Number(row.rowid ?? 0), Number(row.kindId ?? DOC_KIND_FILE), Number(row.pathId ?? 0), Number(row.n ?? 0), skipSymbols);
        this.batchTick();
    }
    deletePath(path, skipSymbols = false) {
        // Session logs own their refs: deleting the path removes its occurrences.
        const sessionId = basename(dirname(path));
        if (basename(path).startsWith('session.v4.')) {
            try {
                this.db.prepare('DELETE FROM refs WHERE session_id = ?').run(sessionId);
            }
            catch { /* older/foreign databases keep refs best-effort */ }
        }
        try {
            this.db.prepare('DELETE FROM refs_meta WHERE path = ?').run(path);
        }
        catch { /* ignore */ }
        const pathId = this.existingPathId(path);
        if (pathId === null) {
            this.batchTick();
            return;
        }
        const rows = this.db.prepare('SELECT m.rowid AS rowid, m.kind_id AS kindId, length(d.body) AS n '
            + 'FROM docs_meta m JOIN docs d ON d.rowid = m.rowid WHERE m.path_id = ?').all(pathId);
        for (const row of rows) {
            this.removeDocRow(Number(row.rowid ?? 0), Number(row.kindId ?? DOC_KIND_FILE), pathId, Number(row.n ?? 0), skipSymbols);
        }
        this.releasePathId(pathId);
        this.batchTick();
    }
    /**
     * Dump one page of the engine index, forwarding the generation/modification
     * filters an engine that supports them understands. Runtime versions without
     * the optional third parameter are called with two arguments only.
     */
    async dumpPage(after, limit, options) {
        const dump = this.rt.dump;
        return options === undefined ? await dump.call(this.rt, after, limit) : await dump.call(this.rt, after, limit, options);
    }
    /** Remember the lowest engine generation observed across dump pages. */
    observeGeneration(page) {
        const generation = page.generation;
        if (typeof generation !== 'number' || !Number.isFinite(generation))
            return;
        if (this.engineGeneration === null || generation < this.engineGeneration)
            this.engineGeneration = generation;
    }
    /** Whether a dump page proves the engine supports generation/modification filters. */
    generationSupported(page, stored) {
        const generation = page.generation;
        return typeof generation === 'number' && Number.isFinite(generation) && generation >= stored;
    }
    /** Stored mtime for one file path, undefined when it is not indexed. */
    storedFileMtime(path) {
        if (this.db === null || path === '')
            return undefined;
        try {
            const row = this.db.prepare('SELECT m.mtime AS mtime FROM docs_meta m JOIN paths p ON p.id = m.path_id WHERE m.kind_id = 0 AND p.path = ?')
                .get(path);
            return row?.mtime === undefined ? undefined : Number(row.mtime);
        }
        catch {
            return undefined;
        }
    }
    /**
     * Index every file document from scratch (a full content rebuild).
     *
     * Two phases over the same dump (0.20.2 P0-1): the first collection pass
     * stores metadata only, then the retention set is planned newest-first
     * within the body budget and only those files are read. The old single pass
     * read every candidate and evicted ~38 k of them afterwards, which cost the
     * read/decoded time plus (before the mtime index) the victim queries. A final
     * fill pass spends any budget the conservative size estimate left unused.
     */
    async indexFiles(generation) {
        const total = await this.engineEntries();
        if (generation !== this.generation)
            return;
        this.beginPhase('files', total);
        // Phase 1: collect candidate metadata only, no file reads.
        const candidates = [];
        let after = 0;
        let scanned = 0;
        for (;;) {
            if (generation !== this.generation)
                return;
            if (this.engineRescanning())
                throw new Error('engine re-scan started during content build');
            const page = await this.dumpPage(after, DUMP_PAGE);
            this.observeGeneration(page);
            for (const entry of page.entries) {
                if ((++scanned & 0xff) === 0)
                    await this.breathe();
                if (generation !== this.generation)
                    return;
                this.scanEntry(entry.path);
                if (entry.dir || entry.size <= 0 || contentSkipPath(entry.path, this.options.excludes ?? []))
                    continue;
                if (!this.entryIsIndexable(entry.path, entry.name, entry.size, entry.mtime))
                    continue;
                candidates.push({ path: entry.path, name: entry.name, mtime: entry.mtime, size: entry.size });
            }
            after = page.next;
            if (page.done || page.entries.length === 0)
                break;
        }
        // Cheap 4 KiB sniff for extensionless candidates now (P1-7), while only
        // metadata has been read for everything else: a binary file must not
        // inflate the coverage denominator or the plan's byte estimate.
        await this.sniffExtensionlessCandidates(candidates, generation);
        if (generation !== this.generation)
            return;
        // The full build walked every record, so its candidate count is exact: it
        // is the coverage denominator until the next full sweep.
        this.candidateFiles = candidates.length;
        // Phase 2: plan the retention set newest-first within the budget.
        candidates.sort((left, right) => right.mtime - left.mtime || left.path.localeCompare(right.path));
        const plan = this.planFullBuild(candidates);
        if (plan.truncated)
            this.state.truncated = true;
        // 0.23 diagnostics: remember a bounded sample of indexable candidates the
        // plan could not store, so status can point at what the caps are hiding.
        const attempted = new Set(plan.selected.map(candidate => candidate.path));
        // Phase 3: read only the selected files, prefetching read/decode/symbol
        // extraction in parallel while the single writer inserts in order.
        await this.readAndStoreCandidates(plan.selected, generation, true);
        if (generation !== this.generation)
            return;
        // Phase 4 (fill pass): the conservative size estimate may leave budget
        // unused; spend it on the next-newest candidates until nothing fits.
        const cap = this.options.maxTotalBytes ?? 0;
        const maxFiles = this.options.maxFiles;
        if (maxFiles > 0 || cap > 0) {
            const selectedPaths = new Set(plan.selected.map(candidate => candidate.path));
            let fill = [];
            const fillBatch = Math.max(1, this.parallelPrefetchCount()) * 2;
            for (const candidate of candidates) {
                if (generation !== this.generation)
                    return;
                if (selectedPaths.has(candidate.path))
                    continue;
                if (maxFiles > 0 && this.fileDocs >= maxFiles)
                    break;
                if (cap > 0 && this.totalBytes + this.estimateCandidateBytes(candidate) > cap)
                    continue;
                attempted.add(candidate.path);
                fill.push(candidate);
                if (fill.length >= fillBatch) {
                    await this.readAndStoreCandidates(fill, generation, true);
                    fill = [];
                    if (generation !== this.generation)
                        return;
                }
            }
            if (fill.length > 0)
                await this.readAndStoreCandidates(fill, generation, true);
        }
        if (this.state.truncated) {
            const missed = [];
            for (const candidate of candidates) {
                if (attempted.has(candidate.path))
                    continue;
                missed.push(candidate.path);
                if (missed.length >= MAX_SAMPLE_PATHS)
                    break;
            }
            this.recordCoverageMisses(missed);
        }
        else {
            this.coverageMissSamples = [];
        }
        candidates.length = 0;
        if (this.engineGeneration !== null) {
            this.writeFlag('engine_sweep_at', Date.now());
            this.writeFlag('engine_floor_at', this.buildStartedAt - SWEEP_MTIME_MARGIN_MS);
        }
        // Node has no FreeOSMemory; release the plan and sniff caches so the next
        // GC can hand the pages back (the Go engine frees its own heap separately).
        this.releaseBuildMemory();
    }
    /**
     * Drop extensionless candidates whose first 4 KiB are not text. The full
     * build reads those bytes anyway once the file is selected; doing it up front
     * keeps the coverage denominator and the byte plan accurate without reading
     * any other candidate early (0.20.2 P1-7).
     */
    async sniffExtensionlessCandidates(candidates, generation) {
        if (this.options.textSniff !== true)
            return;
        const pending = candidates.filter(candidate => extname(candidate.name) === '' && !isKnownExtensionlessTextName(candidate.name));
        if (pending.length === 0)
            return;
        const rejected = new Set();
        const parallel = this.parallelPrefetchCount();
        for (let start = 0; start < pending.length; start += parallel) {
            if (generation !== this.generation)
                return;
            const batch = pending.slice(start, start + parallel);
            const verdicts = await Promise.all(batch.map(async (candidate) => {
                try {
                    const head = await readFileRegion(candidate.path, 0, TEXT_SNIFF_BYTES);
                    return looksLikeText(head);
                }
                catch {
                    return false;
                }
            }));
            for (let index = 0; index < batch.length; index++) {
                const candidate = batch[index];
                if (candidate === undefined || verdicts[index] === true)
                    continue;
                rejected.add(candidate.path);
                if (this.sniffRejects.size > 50_000)
                    this.sniffRejects.clear();
                this.sniffRejects.set(candidate.path, candidate.mtime);
            }
            await this.breathe();
        }
        if (rejected.size === 0)
            return;
        const kept = candidates.filter(candidate => !rejected.has(candidate.path));
        candidates.length = 0;
        for (const candidate of kept)
            candidates.push(candidate);
    }
    /** Plan the newest-first retention set for a fresh file build (P0-1). */
    planFullBuild(candidates) {
        const cap = this.options.maxTotalBytes ?? 0;
        const maxFiles = this.options.maxFiles;
        const selected = [];
        let bytes = this.totalBytes;
        let files = this.fileDocs;
        let truncated = false;
        for (const candidate of candidates) {
            if (maxFiles > 0 && files >= maxFiles) {
                truncated = true;
                break;
            }
            const estimate = this.estimateCandidateBytes(candidate);
            if (cap > 0 && bytes + estimate > cap) {
                truncated = true;
                continue;
            }
            selected.push(candidate);
            bytes += estimate;
            files++;
        }
        return { selected, truncated };
    }
    /**
     * Upper bound on the body length one candidate can add. Text bodies are at
     * most min(byte size, maxFileBytes) UTF-16 code units; extracted document
     * text is capped at maxFileBytes and may exceed the compressed file size.
     */
    estimateCandidateBytes(candidate) {
        const max = this.options.maxFileBytes;
        if (documentFormat(candidate.name) !== null)
            return max > 0 ? max : candidate.size;
        return max > 0 ? Math.min(candidate.size, max) : candidate.size;
    }
    /**
     * Read a batch of candidates through a bounded prefetch pool and insert the
     * decoded rows on the main thread (SQLite stays single-writer). Bodies are
     * decoded in parallel, but every DB write happens here in candidate order.
     */
    async readAndStoreCandidates(candidates, generation, fresh) {
        const parallel = Math.max(1, Math.min(this.parallelPrefetchCount(), candidates.length));
        for (let start = 0; start < candidates.length; start += parallel) {
            if (generation !== this.generation)
                return;
            const batch = candidates.slice(start, start + parallel);
            let rows;
            try {
                rows = await Promise.all(batch.map(candidate => this.readFileDoc(candidate.path, candidate.name, candidate.mtime)));
            }
            catch {
                rows = batch.map(() => null);
            }
            if (generation !== this.generation)
                return;
            for (let index = 0; index < rows.length; index++) {
                const row = rows[index];
                if (row === undefined || row === null)
                    continue;
                if (!await this.addDoc(row, fresh))
                    continue;
                this.countIndexed();
                // A 1 MB body can keep the single FTS writer busy for tens of ms;
                // yield after every row so CI runners and the host stay responsive.
                await this.breathe();
            }
            await this.breathe();
        }
    }
    /**
     * Refresh the file index. A stored engine generation lets an unchanged
     * refresh end without dumping the whole index (P0-7); otherwise a periodic
     * full sweep catches deletions and renames, which a generation diff cannot.
     */
    async refreshFiles(generation) {
        // Start a fresh observation window: the persisted generation is the
        // baseline to compare against, not a value this walk should keep as its min.
        this.engineGeneration = null;
        const stored = this.readFlag('engine_generation');
        const floor = this.readFlag('engine_floor_at');
        const sweepAt = this.readFlag('engine_sweep_at') ?? 0;
        const due = stored === undefined || stored <= 0 || floor === undefined || floor <= 0
            || Date.now() - sweepAt > this.fullSweepIntervalMs();
        if (due) {
            // When the machine is loaded, defer the expensive full sweep if the cheap
            // generation probe can prove nothing changed; changes still get indexed.
            if (this.options.adaptiveRefresh === true && this.machineBusy() && stored !== undefined && floor !== undefined) {
                const startedAt = Date.now();
                const page = await this.dumpPage(0, DUMP_PAGE, { since: stored, mtimeFrom: floor });
                if (generation !== this.generation)
                    return;
                if (page.unchanged === true) {
                    this.observeGeneration(page);
                    this.lastRefreshMode = 'deferred';
                    this.addWarning('content-refresh-throttled');
                    return;
                }
                if (this.generationSupported(page, stored)) {
                    await this.incrementalFileRefresh(generation, page, startedAt, floor);
                    this.lastRefreshMode = 'deferred';
                    this.addWarning('content-refresh-throttled');
                    return;
                }
            }
            await this.fullFileSweep(generation);
            return;
        }
        const startedAt = Date.now();
        const page = await this.dumpPage(0, DUMP_PAGE, { since: stored, mtimeFrom: floor });
        if (generation !== this.generation)
            return;
        if (page.unchanged === true) {
            this.observeGeneration(page);
            this.lastRefreshMode = 'fast';
            return;
        }
        if (!this.generationSupported(page, stored)) {
            await this.fullFileSweep(generation);
            return;
        }
        await this.incrementalFileRefresh(generation, page, startedAt, floor);
    }
    /**
     * Index only the entries the engine reports as modified (P0-7). Deletions and
     * renames are intentionally not handled here: the periodic full sweep owns
     * them.
     */
    async incrementalFileRefresh(generation, first, startedAt, floor) {
        const deferred = [];
        let page = first;
        let scanned = 0;
        const pageMtime = Math.max(0, floor);
        for (;;) {
            if (generation !== this.generation)
                return;
            if (this.engineRescanning())
                throw new Error('engine re-scan started during content build');
            if (this.refreshBudgetExceeded()) {
                // A partial generation refresh must not advance the generation/floor
                // markers: the next refresh has to re-dump this same window.
                this.addWarning('content-refresh-budget');
                return;
            }
            this.observeGeneration(page);
            const batch = [];
            for (const entry of page.entries) {
                if ((++scanned & 0xff) === 0)
                    await this.breathe();
                if (generation !== this.generation)
                    return;
                this.scanEntry(entry.path);
                if (entry.dir || entry.size <= 0 || contentSkipPath(entry.path, this.options.excludes ?? []))
                    continue;
                if (!this.entryIsIndexable(entry.path, entry.name, entry.size, entry.mtime))
                    continue;
                const existing = this.storedFileMtime(entry.path);
                if (existing === entry.mtime)
                    continue;
                if (existing === undefined && this.options.maxFiles > 0 && this.fileDocs >= this.options.maxFiles) {
                    this.state.truncated = true;
                    continue;
                }
                if (this.options.evict !== true && this.wouldExceed(entry.size, entry.path)) {
                    deferred.push({ path: entry.path, name: entry.name, mtime: entry.mtime, size: entry.size });
                    continue;
                }
                batch.push({ path: entry.path, name: entry.name, mtime: entry.mtime, size: entry.size });
            }
            // Decode the page's changed files through the prefetch pool, then replace
            // rows one at a time on the main thread (single SQLite writer).
            const parallel = Math.max(1, Math.min(this.parallelPrefetchCount(), batch.length));
            for (let start = 0; start < batch.length; start += parallel) {
                if (generation !== this.generation)
                    return;
                const group = batch.slice(start, start + parallel);
                let rows;
                try {
                    rows = await Promise.all(group.map(item => this.readFileDoc(item.path, item.name, item.mtime)));
                }
                catch {
                    rows = group.map(() => null);
                }
                for (let index = 0; index < group.length; index++) {
                    const item = group[index];
                    const row = rows[index];
                    if (item === undefined || row === undefined || row === null)
                        continue;
                    if (!await this.addDoc(row)) {
                        deferred.push(item);
                        continue;
                    }
                    this.countIndexed();
                    await this.refreshBreathe();
                }
            }
            if (page.done || page.entries.length === 0)
                break;
            page = await this.dumpPage(page.next, DUMP_PAGE, { mtimeFrom: pageMtime });
        }
        for (const entry of deferred) {
            if (generation !== this.generation)
                return;
            if (this.refreshBudgetExceeded()) {
                this.addWarning('content-refresh-budget');
                return;
            }
            if (this.options.evict !== true && this.wouldExceed(entry.size, entry.path)) {
                this.state.truncated = true;
                continue;
            }
            const row = await this.readFileDoc(entry.path, entry.name, entry.mtime);
            if (row === null)
                continue;
            if (!await this.addDoc(row)) {
                this.state.truncated = true;
                continue;
            }
            this.countIndexed();
            await this.refreshBreathe();
        }
        // The dump started at startedAt; a file touched while the refresh ran may
        // have been written after its page, so the next floor stays safely behind.
        this.writeFlag('engine_floor_at', startedAt - SWEEP_MTIME_MARGIN_MS);
        if (this.engineGeneration !== null)
            this.writeFlag('engine_generation', this.engineGeneration);
    }
    /**
     * Compare the whole engine index against docs_meta: re-read changed files and
     * remove documents whose files disappeared. Records the generation and sweep
     * timestamps the fast path later relies on.
     *
     * 0.20.2: changed files are prefetched in parallel and written in order, the
     * pass honours the incremental wall-clock budget (a partial walk never deletes
     * rows or advances the generation markers), and deletions remove their symbol
     * rows with one batched path IN delete instead of one scan per file.
     */
    async fullFileSweep(generation) {
        const sweepStartedAt = Date.now();
        // The sweep owns its own (much larger) wall-clock budget, see
        // sweepBudgetExceeded(); the incremental 8 s clock no longer applies here.
        this.sweepStartedAt = sweepStartedAt;
        const meta = new Map();
        for (const row of this.db.prepare("SELECT p.path AS path, m.mtime AS mtime FROM docs_meta m JOIN paths p ON p.id = m.path_id WHERE m.kind_id = 0")
            .all())
            meta.set(row.path, row.mtime);
        const seen = new Set();
        const deferred = [];
        let after = 0;
        // maxFiles counts documents that are actually stored. A file whose read
        // failed is not stored, so it must not consume a slot. indexed only moves
        // on success.
        let indexed = 0;
        let scanned = 0;
        let candidates = 0;
        let capped = false;
        let complete = true;
        // One candidate classification shared by every entry: only entries a full
        // build would also count reach candidates, which is what makes the sweep's
        // coverage denominator comparable with the full build's (0.21.0).
        const considerCandidate = (entry, batch) => {
            candidates++;
            if (this.options.maxFiles > 0 && indexed >= this.options.maxFiles) {
                // Keep walking (cheap, no reads) so deletions are still detected and
                // the coverage denominator stays exact.
                capped = true;
                return;
            }
            seen.add(entry.path);
            if (meta.get(entry.path) === entry.mtime) {
                // Unchanged and already stored: it still occupies one of the slots.
                indexed++;
                this.countIndexed();
                return;
            }
            // With eviction enabled the budget check is advisory: addDoc evicts the
            // oldest documents to fit instead of deferring the new one.
            if (this.options.evict !== true && this.wouldExceed(entry.size, entry.path)) {
                deferred.push(entry);
                return;
            }
            // Read first, replace only on success. A transient read failure must keep
            // the document indexed by the previous refresh, not delete it.
            batch.push(entry);
        };
        const total = await this.engineEntries();
        if (generation !== this.generation)
            return;
        this.beginPhase('files', total);
        for (;;) {
            if (generation !== this.generation)
                return;
            if (this.engineRescanning())
                throw new Error('engine re-scan started during content build');
            if (this.sweepBudgetExceeded()) {
                complete = false;
                break;
            }
            const page = await this.dumpPage(after, DUMP_PAGE);
            this.observeGeneration(page);
            const batch = [];
            const sniffQueue = [];
            for (const entry of page.entries) {
                if ((++scanned & 0xff) === 0)
                    await this.breathe();
                if (generation !== this.generation)
                    return;
                this.scanEntry(entry.path);
                if (entry.dir || entry.size <= 0 || contentSkipPath(entry.path, this.options.excludes ?? []))
                    continue;
                if (!this.entryIsIndexable(entry.path, entry.name, entry.size, entry.mtime))
                    continue;
                // An extensionless unknown file needs the same 4 KiB sniff the full
                // build runs before planning: a binary blob must not inflate the
                // denominator (0.21.0 coverage fix). Unchanged stored files are known
                // text already, so they skip the extra read.
                const needsSniff = extname(entry.name) === ''
                    && !isKnownExtensionlessTextName(entry.name)
                    && this.options.textSniff === true
                    && meta.get(entry.path) !== entry.mtime;
                if (needsSniff) {
                    sniffQueue.push({ path: entry.path, name: entry.name, mtime: entry.mtime, size: entry.size });
                    continue;
                }
                considerCandidate({ path: entry.path, name: entry.name, mtime: entry.mtime, size: entry.size }, batch);
            }
            if (sniffQueue.length > 0) {
                const rejected = await this.sniffSweepCandidates(sniffQueue, generation);
                if (generation !== this.generation)
                    return;
                for (const item of sniffQueue) {
                    if (rejected.has(item.path)) {
                        // Still present in the engine, but not a text candidate: keep its
                        // path out of the denominator while preserving deletion detection.
                        seen.add(item.path);
                        continue;
                    }
                    considerCandidate(item, batch);
                }
            }
            const parallel = Math.max(1, Math.min(this.parallelPrefetchCount(), batch.length));
            for (let start = 0; start < batch.length; start += parallel) {
                if (generation !== this.generation)
                    return;
                const group = batch.slice(start, start + parallel);
                let rows;
                try {
                    rows = await Promise.all(group.map(item => this.readFileDoc(item.path, item.name, item.mtime)));
                }
                catch {
                    rows = group.map(() => null);
                }
                for (let index = 0; index < group.length; index++) {
                    const item = group[index];
                    const row = rows[index];
                    if (item === undefined || row === undefined || row === null)
                        continue;
                    if (!await this.addDoc(row)) {
                        deferred.push(item);
                        continue;
                    }
                    indexed++;
                    this.countIndexed();
                    await this.refreshBreathe();
                }
            }
            after = page.next;
            if (page.done || page.entries.length === 0)
                break;
        }
        if (capped)
            this.state.truncated = true;
        if (!complete) {
            // A partial walk cannot prove any row disappeared: defer deletions and the
            // generation markers to the next refresh instead of dropping live rows.
            this.addWarning('content-refresh-budget');
            return;
        }
        // Removing rows for files that disappeared frees budget before the deferred
        // files are retried; otherwise a stale large entry would block new ones.
        const disappeared = [];
        let deleted = 0;
        for (const path of meta.keys()) {
            if (seen.has(path))
                continue;
            if (this.sweepBudgetExceeded()) {
                complete = false;
                break;
            }
            this.deleteDoc('file:' + path, true);
            disappeared.push(path);
            deleted++;
            if ((deleted & 63) === 0)
                await this.refreshBreathe(deleted);
        }
        this.deleteSymbolsBulk(disappeared);
        const retried = new Set();
        for (const entry of deferred) {
            if (generation !== this.generation)
                return;
            if (this.sweepBudgetExceeded()) {
                complete = false;
                break;
            }
            if (this.options.evict !== true && this.wouldExceed(entry.size, entry.path)) {
                this.state.truncated = true;
                continue;
            }
            const row = await this.readFileDoc(entry.path, entry.name, entry.mtime);
            if (row === null)
                continue;
            if (!await this.addDoc(row)) {
                this.state.truncated = true;
                continue;
            }
            retried.add(entry.path);
            this.countIndexed();
            await this.refreshBreathe();
        }
        // 0.23 diagnostics: keep a bounded sample of the candidates a complete
        // sweep had to defer (body/file budget), or clear it when everything fit.
        if (complete) {
            const missed = deferred.filter(entry => !retried.has(entry.path)).map(entry => entry.path);
            if (missed.length === 0 && !capped)
                this.coverageMissSamples = [];
            else
                this.recordCoverageMisses(missed);
        }
        // A partial sweep must not overwrite the exact denominator from the last
        // complete build/sweep.
        if (complete)
            this.candidateFiles = candidates;
        if (complete && this.engineGeneration !== null) {
            this.writeFlag('engine_sweep_at', Date.now());
            this.writeFlag('engine_floor_at', sweepStartedAt - SWEEP_MTIME_MARGIN_MS);
            this.writeFlag('engine_generation', this.engineGeneration);
        }
        if (!complete)
            this.addWarning('content-refresh-budget');
    }
    /**
     * 4 KiB text sniff for sweep-only candidates (extensionless, unknown name,
     * not stored yet). Mirrors the full build's up-front sniff: a read failure
     * counts as a rejection so a vanished or binary file never becomes part of
     * the coverage denominator. Rejections are cached per mtime in sniffRejects.
     */
    async sniffSweepCandidates(queue, generation) {
        const rejected = new Set();
        const parallel = this.parallelPrefetchCount();
        for (let start = 0; start < queue.length; start += parallel) {
            if (generation !== this.generation)
                return rejected;
            const batch = queue.slice(start, start + parallel);
            const verdicts = await Promise.all(batch.map(async (candidate) => {
                try {
                    const head = await readFileRegion(candidate.path, 0, TEXT_SNIFF_BYTES);
                    return looksLikeText(head);
                }
                catch {
                    return false;
                }
            }));
            for (let index = 0; index < batch.length; index++) {
                const candidate = batch[index];
                if (candidate === undefined || verdicts[index] === true)
                    continue;
                rejected.add(candidate.path);
                if (this.sniffRejects.size > 50_000)
                    this.sniffRejects.clear();
                this.sniffRejects.set(candidate.path, candidate.mtime);
            }
            await this.breathe();
        }
        return rejected;
    }
    /** Would storing a file of this size overflow the configured body budget? */
    wouldExceed(size, path) {
        const cap = this.options.maxTotalBytes ?? 0;
        if (cap <= 0)
            return false;
        const previous = path === undefined ? 0 : this.storedFileBytes(path);
        return this.totalBytes - previous + Math.min(size, this.options.maxFileBytes) > cap;
    }
    async readFileDoc(path, name, mtime) {
        if (documentFormat(name) !== null)
            return await this.readDocumentDoc(path, name, mtime);
        let buffer;
        try {
            buffer = await readFile(path);
        }
        catch {
            return null;
        }
        if (buffer.includes(0))
            return null;
        if (extname(name) === '' && !looksLikeText(buffer.subarray(0, TEXT_SNIFF_BYTES))) {
            // Extensionless binary (or a generated artifact with a misleading name):
            // remember the rejection for this mtime so a refresh does not read it
            // again, and keep the path out of the body index (0.20.2 P1-7).
            if (this.sniffRejects.size > 50_000)
                this.sniffRejects.clear();
            this.sniffRejects.set(path, mtime);
            return null;
        }
        const text = buffer.toString('utf8');
        const body = text.slice(0, this.options.maxFileBytes);
        const symbols = this.collectFileSymbols(path, text, buffer.length);
        return {
            key: `file:${path}`,
            body,
            kind: 'file',
            path,
            title: name,
            sessionId: null,
            messageId: null,
            nodeKey: null,
            mtime,
            format: null,
            ...(symbols === undefined ? {} : { symbols }),
        };
    }
    /** Extract one document body; its format is recorded additively in docs_meta. */
    async readDocumentDoc(path, name, mtime) {
        const format = documentFormat(name);
        if (format === null || !this.extractDocumentsEnabled())
            return null;
        const textCap = Math.max(1, this.options.maxFileBytes);
        let data;
        try {
            data = await readFile(path);
        }
        catch {
            return null;
        }
        // Extracted bodies are cached by content hash, so a touch (rewritten mtime,
        // identical bytes) reuses the parse instead of re-reading the document.
        const hash = createHash('sha256').update(data).digest('hex');
        const cached = this.touchExtractCache(hash);
        if (cached !== undefined) {
            if (cached.text === null)
                return null;
            const body = cached.text.slice(0, textCap);
            if (body.trim() === '')
                return null;
            return { key: `file:${path}`, body, kind: 'file', path, title: name, sessionId: null, messageId: null, nodeKey: null, mtime, format: cached.format };
        }
        const extracted = await this.extractDocumentBody(path, data, textCap);
        for (const warning of extracted.warnings)
            this.addWarning(warning, path);
        // A worker crash/timeout is transient; caching "nothing extractable" for it
        // would keep the document out of the index for the rest of the process.
        const transient = extracted.warnings.some(warning => warning === 'content-extract-worker-failed'
            || warning === 'content-extract-timeout' || warning === 'document-extract-timeout');
        if (!extracted.ok) {
            // A scanned PDF has no text layer: let the optional OCR hook supply one.
            const ocr = this.options.ocr;
            if (format !== 'pdf' || ocr === undefined) {
                if (!transient)
                    this.storeExtractCache(hash, { text: null, format });
                return null;
            }
            let recognized;
            try {
                recognized = await ocr(path, format);
            }
            catch {
                recognized = undefined;
            }
            if (recognized === undefined || recognized.trim() === '') {
                if (!transient)
                    this.storeExtractCache(hash, { text: null, format });
                return null;
            }
            this.storeExtractCache(hash, { text: recognized.slice(0, textCap), format });
            return { key: `file:${path}`, body: recognized.slice(0, textCap), kind: 'file', path, title: name, sessionId: null, messageId: null, nodeKey: null, mtime, format };
        }
        const body = extracted.text.slice(0, textCap);
        if (body.trim() === '') {
            this.storeExtractCache(hash, { text: null, format });
            return null;
        }
        this.storeExtractCache(hash, { text: extracted.text, format, ...(extracted.pages === undefined ? {} : { pages: extracted.pages }) });
        return { key: `file:${path}`, body, kind: 'file', path, title: name, sessionId: null, messageId: null, nodeKey: null, mtime, format: extracted.format };
    }
    /**
     * Extract one document body, in the extractor worker when it exists and
     * in-process otherwise (direct embedders and test runs).
     */
    async extractDocumentBody(path, data, maxChars) {
        if (this.extractWorkerAvailable() && this.ensureExtractWorker()) {
            const reply = await this.extractInWorker(path, data, maxChars);
            if (reply.ok)
                return reply;
            // A worker failure is never retried on the host thread (same rule as the
            // search worker); the document is simply left out with its warning.
            return reply;
        }
        return await this.extractInProcess(path, data, maxChars);
    }
    /** In-process extraction, used when no compiled worker is available. */
    async extractInProcess(path, data, maxChars) {
        const warnings = [];
        const extracted = await extractDocumentFromBuffer(path, data, {
            maxBytes: this.documentMaxBytes(),
            maxChars,
            maxMs: this.extractTimeoutMs(),
            onWarning: warning => { if (warnings.length < 20)
                warnings.push(warning); },
        });
        if (extracted === null)
            return { ok: false, warnings };
        return { ok: true, format: extracted.format, text: extracted.text, ...(extracted.pages === undefined ? {} : { pages: extracted.pages }), warnings };
    }
    /**
     * Lazily create the extractor worker. It is capped at 512 MB old-gen heap,
     * matching the resource envelope the extraction path is designed for.
     * @returns the worker, or null when it cannot be created.
     */
    ensureExtractWorker() {
        if (this.extractWorker !== null)
            return this.extractWorker;
        let workerPath;
        try {
            workerPath = fileURLToPath(new URL('./extract-worker.js', import.meta.url));
        }
        catch {
            return null;
        }
        if (!existsSync(workerPath))
            return null;
        try {
            const worker = new Worker(workerPath, { resourceLimits: { maxOldGenerationSizeMb: 512 } });
            const fail = () => {
                if (this.extractWorker === worker)
                    this.extractWorker = null;
                for (const resolve of this.extractPending.values())
                    resolve({ ok: false, warnings: ['content-extract-worker-failed'] });
                this.extractPending.clear();
            };
            worker.on('message', (message) => { this.onExtractMessage(message); });
            worker.on('error', fail);
            worker.on('exit', fail);
            worker.unref();
            this.extractWorker = worker;
            return worker;
        }
        catch {
            this.extractWorker = null;
            return null;
        }
    }
    /** Resolve one extractor reply; malformed replies count as failed extraction. */
    onExtractMessage(message) {
        if (typeof message !== 'object' || message === null)
            return;
        const record = message;
        if (typeof record.id !== 'number')
            return;
        const resolve = this.extractPending.get(record.id);
        if (resolve === undefined)
            return;
        this.extractPending.delete(record.id);
        const warnings = Array.isArray(record.warnings) ? record.warnings.filter((warning) => typeof warning === 'string') : [];
        if (record.ok !== true) {
            resolve({ ok: false, warnings });
            return;
        }
        const result = record.result;
        if (typeof result?.format !== 'string' || typeof result.text !== 'string') {
            resolve({ ok: false, warnings });
            return;
        }
        const format = documentFormat('x.' + result.format);
        if (format === null) {
            resolve({ ok: false, warnings });
            return;
        }
        resolve({ ok: true, format, text: result.text, ...(typeof result.pages === 'number' ? { pages: result.pages } : {}), warnings });
    }
    /** Run one extraction on the worker with a hard deadline. */
    async extractInWorker(path, data, maxChars) {
        const worker = this.ensureExtractWorker();
        if (worker === null)
            return await this.extractInProcess(path, data, maxChars);
        const id = ++this.extractSeq;
        const timeoutMs = this.extractTimeoutMs();
        return await new Promise(resolve => {
            const timer = setTimeout(() => {
                if (!this.extractPending.delete(id))
                    return;
                // A wedged extraction is thrown away; the document is left out instead
                // of blocking the content build (and the next request gets a new worker).
                if (this.extractWorker === worker) {
                    this.extractWorker = null;
                    void worker.terminate().catch(() => undefined);
                }
                resolve({ ok: false, warnings: ['content-extract-timeout'] });
            }, timeoutMs + 1_000);
            this.extractPending.set(id, reply => { clearTimeout(timer); resolve(reply); });
            try {
                // Copy so the read buffer can be detached into the worker's heap.
                const payload = new Uint8Array(data);
                worker.postMessage({ id, path, data: payload, maxBytes: this.documentMaxBytes(), maxChars, maxMs: timeoutMs });
            }
            catch {
                if (this.extractPending.delete(id)) {
                    clearTimeout(timer);
                    resolve({ ok: false, warnings: ['content-extract-worker-failed'] });
                }
            }
        });
    }
    /** Return the cached extraction for one hash and refresh its LRU position. */
    touchExtractCache(hash) {
        const entry = this.extractCache.get(hash);
        if (entry === undefined)
            return undefined;
        this.extractCache.delete(hash);
        this.extractCache.set(hash, entry);
        return entry;
    }
    /** Store one extraction answer under its content hash, bounded LRU. */
    storeExtractCache(hash, entry) {
        const chars = entry.text?.length ?? 0;
        // One huge body must not evict every other cached answer.
        if (chars > EXTRACT_CACHE_CHARS / 2)
            return;
        const previous = this.extractCache.get(hash);
        if (previous !== undefined) {
            this.extractCacheChars -= previous.text?.length ?? 0;
            this.extractCache.delete(hash);
        }
        this.extractCache.set(hash, entry);
        this.extractCacheChars += chars;
        while (this.extractCache.size > EXTRACT_CACHE_ENTRIES || this.extractCacheChars > EXTRACT_CACHE_CHARS) {
            const oldest = this.extractCache.keys().next().value;
            if (oldest === undefined)
                break;
            const evicted = this.extractCache.get(oldest);
            this.extractCache.delete(oldest);
            this.extractCacheChars -= evicted?.text?.length ?? 0;
        }
    }
    /**
     * Whether one dump entry belongs in this build. Document extraction has its
     * own byte cap: a normal PDF or deck is larger than the text-file limit.
     * Extensionless files pass when their name is a known text name (LICENSE,
     * Dockerfile, dotfiles) or, with the textSniff option, when the first bytes
     * still have to prove it (readFileDoc does the sniff; 0.20.2 P1-7).
     */
    entryIsIndexable(path, name, size, mtime) {
        if (this.options.isIndexable?.(path) === false)
            return false;
        if (documentFormat(name) !== null) {
            if (!this.extractDocumentsEnabled())
                return false;
            if (size > this.documentMaxBytes()) {
                this.addWarning('content-document-too-large', path);
                return false;
            }
            return true;
        }
        if (size > this.options.maxFileBytes)
            return false;
        const ext = extname(name).toLowerCase();
        if (TEXT_EXTENSIONS.has(ext))
            return true;
        if (ext !== '' || NON_TEXT_EXTENSIONS.has(ext))
            return false;
        const rejectedAt = this.sniffRejects.get(path);
        if (rejectedAt !== undefined && rejectedAt === mtime)
            return false;
        if (isKnownExtensionlessTextName(name))
            return true;
        return this.options.textSniff === true && size <= TEXT_SNIFF_MAX_BYTES;
    }
    async indexSessions(generation) {
        const files = (await this.sessionCandidates()).filter(file => this.settled(file.mtime));
        this.beginPhase('sessions', files.length);
        for (const file of files) {
            if (generation !== this.generation)
                return;
            this.scanEntry(file.path);
            // A full build owns every session row, so the per-row existence lookups
            // and the eviction path are dead weight (0.20.2 P0-1).
            const indexed = await this.refreshSessionFile(file, generation, undefined, true);
            if (indexed)
                this.countIndexed();
            await this.breathe();
        }
    }
    async refreshSessions(generation) {
        const known = this.readSessionSources();
        const files = await this.sessionCandidates();
        this.beginPhase('sessions', files.length);
        const present = new Set();
        let complete = true;
        let scanned = 0;
        for (const file of files) {
            if (generation !== this.generation)
                return;
            if (this.refreshBudgetExceeded()) {
                complete = false;
                break;
            }
            this.scanEntry(file.path);
            present.add(file.path);
            // The session being written right now is left for a later refresh: keep
            // its existing rows instead of re-reading the whole growing log.
            if (!this.settled(file.mtime))
                continue;
            const previous = known.get(file.path);
            if (previous !== undefined && previous.mtime === file.mtime)
                continue;
            const indexed = await this.refreshSessionFile(file, generation, previous);
            if (indexed)
                this.countIndexed();
            await this.refreshBreathe(++scanned);
        }
        if (!complete) {
            // A partial scan cannot prove a log disappeared; keep every row and retry
            // the remaining logs on the next refresh.
            this.addWarning('content-refresh-budget');
            return;
        }
        // Session-window stability (0.20.2 P1-6): a log that fell out of the
        // newest-first selection window stays indexed. Only a log that no longer
        // exists is removed, so a busy period can no longer evict old sessions.
        for (const path of known.keys()) {
            if (present.has(path))
                continue;
            if (existsSync(path))
                continue;
            this.deletePath(path);
            this.db.prepare('DELETE FROM sources WHERE path = ?').run(path);
            this.batchTick();
        }
    }
    /** Load every indexed session log's source row (path, mtime, tail state). */
    readSessionSources() {
        const known = new Map();
        try {
            const rows = this.db.prepare(`SELECT path, mtime, cwd, byte_len AS byteLen, last_line AS lastLine, title, capped FROM sources`).all();
            for (const row of rows) {
                if (typeof row.path !== 'string' || row.path === '')
                    continue;
                known.set(row.path, {
                    path: row.path,
                    mtime: Number(row.mtime ?? 0),
                    cwd: typeof row.cwd === 'string' && row.cwd !== '' ? row.cwd : null,
                    byteLen: typeof row.byteLen === 'number' ? Number(row.byteLen) : null,
                    lastLine: typeof row.lastLine === 'number' ? Number(row.lastLine) : null,
                    title: typeof row.title === 'string' ? row.title : null,
                    capped: Number(row.capped ?? 0),
                });
            }
        }
        catch { /* schema v4 creates the full sources shape; keep the map empty on damage */ }
        return known;
    }
    /**
     * Refresh one session log: append only the new Zstandard frames when the log
     * grew and the tail starts with a frame magic (P1 streaming/tail refresh),
     * otherwise re-read the whole log (or its head when it exceeds the cap).
     * @returns true when rows were written and the caller should count progress.
     */
    async refreshSessionFile(file, generation, known, fresh = false) {
        if (generation !== this.generation)
            return false;
        let size;
        try {
            size = (await stat(file.path)).size;
        }
        catch {
            return false;
        }
        const maxBytes = this.sessionMaxBytes();
        // A log already indexed as a capped head stays capped: re-reading it only
        // re-parses the same head, and its tail is beyond the configured budget.
        if (known !== undefined && known.capped === 1) {
            this.sessionPaths.set(basename(dirname(file.path)), file.path);
            return false;
        }
        if (known !== undefined
            && known.byteLen !== null && known.lastLine !== null
            && known.byteLen >= 0 && size > known.byteLen
            && size - known.byteLen >= 4
            && this.options.includeToolResults !== true) {
            const delta = await this.readSessionDelta(file, known.byteLen);
            if (delta !== null) {
                const state = {
                    nextLine: known.lastLine,
                    title: known.title ?? '',
                    headerCwd: known.cwd,
                    callNames: new Map(),
                    append: true,
                };
                const indexed = await this.indexSessionLines(file, state, delta.lines, generation, delta.state, fresh);
                if (!indexed.ok) {
                    this.addWarning('content-session-log-unreadable', file.path);
                    return false;
                }
                // Advance the stored byte offset only past the frames actually decoded;
                // a truncated tail (a frame still being written) is read next time.
                this.writeSessionSource(file, indexed.cwd, delta.completeBytes, indexed.lastLine, indexed.title, delta.truncated ? 1 : 0);
                if (delta.truncated)
                    this.addWarning('content-session-truncated', file.path);
                return true;
            }
        }
        // Full read (or head of an oversized log). Decode before touching old rows:
        // a transient failure keeps the previous documents and retries next refresh.
        const oversized = maxBytes > 0 && size > maxBytes;
        const readEnd = oversized ? Math.min(size, maxBytes) : size;
        const decode = await this.openSessionDecode(file, 0, readEnd, oversized ? SESSION_HEAD_CHARS : Number.POSITIVE_INFINITY);
        if (decode === null) {
            this.addWarning('content-session-log-unreadable', file.path);
            return false;
        }
        this.deletePath(file.path);
        const state = { nextLine: 0, title: '', headerCwd: null, callNames: new Map(), append: false };
        const indexed = await this.indexSessionLines(file, state, decode.lines, generation, decode.state, fresh);
        if (!indexed.ok) {
            // The previous rows were already replaced by this partial read; drop the
            // tail state so the next refresh re-reads the whole log from scratch.
            try {
                this.db.prepare('DELETE FROM sources WHERE path = ?').run(file.path);
            }
            catch { /* retry via a full read anyway */ }
            this.addWarning('content-session-log-unreadable', file.path);
            return false;
        }
        this.writeSessionSource(file, indexed.cwd, decode.completeBytes, indexed.lastLine, indexed.title, oversized ? 1 : 0);
        if (oversized)
            this.addWarning('content-session-truncated', file.path);
        return true;
    }
    /**
     * Decode and index only the appended tail of one session log. Returns null
     * when the tail does not start with a Zstandard frame (rewritten file) or the
     * first decoded line is not a fresh JSONL document (partial line), in which
     * case the caller re-reads the whole log.
     */
    async readSessionDelta(file, from) {
        const maxBytes = this.sessionMaxBytes();
        let size;
        try {
            size = (await stat(file.path)).size;
        }
        catch {
            return null;
        }
        if (size <= from)
            return null;
        let magic;
        try {
            const header = await readFileRegion(file.path, from, from + 4);
            if (header.length < 4)
                return null;
            magic = header.readUInt32LE(0);
        }
        catch {
            return null;
        }
        if (magic !== ZSTD_MAGIC)
            return null;
        const readEnd = maxBytes > 0 ? Math.min(size, from + maxBytes) : size;
        const decoded = await this.openSessionDecode(file, from, readEnd, Number.POSITIVE_INFINITY);
        if (decoded === null)
            return null;
        // A frame boundary should also be a line boundary; verify the first line is
        // a JSON object before trusting the append (otherwise fall back to full).
        const iterator = decoded.lines;
        let first;
        try {
            first = await iterator.next();
        }
        catch {
            return null;
        }
        if (decoded.state.failed)
            return null;
        if (!first.done && !first.value.startsWith('{'))
            return null;
        const lines = (async function* () {
            if (!first.done)
                yield first.value;
            for (;;) {
                const next = await iterator.next();
                if (next.done)
                    return;
                yield next.value;
            }
        })();
        return { lines, completeBytes: decoded.completeBytes, truncated: decoded.state.truncated, state: decoded.state };
    }
    /** Persist one session log's source row, including its incremental tail state. */
    writeSessionSource(file, cwd, byteLen, lastLine, title, capped) {
        if (this.db === null)
            return;
        try {
            this.db.prepare(`INSERT OR REPLACE INTO sources (path, mtime, cwd, byte_len, last_line, title, capped)
        VALUES (?, ?, ?, ?, ?, ?, ?)`).run(file.path, file.mtime, cwd, Math.max(0, Math.round(byteLen)), lastLine, title.slice(0, 200), capped);
        }
        catch {
            try {
                this.db.prepare('INSERT OR REPLACE INTO sources (path, mtime, cwd) VALUES (?, ?, ?)').run(file.path, file.mtime, cwd);
            }
            catch { /* additive tail state */ }
        }
        this.batchTick();
    }
    /**
     * Index decoded session lines in order. In append mode existing rows stay and
     * only new messages/refs are written.
     * @returns success plus the tail state the caller persists in sources.
     */
    async indexSessionLines(file, state, lines, generation, decodeState, fresh = false) {
        if (generation !== this.generation)
            return { ok: false, cwd: state.headerCwd, lastLine: state.nextLine, title: state.title };
        const sessionId = basename(dirname(file.path));
        this.sessionPaths.set(sessionId, file.path);
        const callNames = state.callNames;
        let headerCwd = state.headerCwd;
        let title = state.title;
        let parsed = 0;
        const evidence = [];
        for await (const rawLine of lines) {
            const lineIndex = state.nextLine++;
            const line = rawLine.replace(/\r$/, '');
            if (line === '')
                continue;
            if ((++parsed & 0xff) === 0) {
                await this.breathe();
                if (generation !== this.generation)
                    return { ok: false, cwd: headerCwd, lastLine: state.nextLine, title };
            }
            let event;
            try {
                event = JSON.parse(line);
            }
            catch {
                continue;
            }
            // Data events are one line each after the header: their sequence is the
            // physical line ordinal minus that header line.
            const eventSeq = Math.max(0, lineIndex - 1);
            const eventData = event.data ?? {};
            const rawMessage = (eventData.message ?? {});
            const refMessageId = String(eventData.id ?? rawMessage.id ?? rawMessage.toolCallId ?? `event-${eventSeq}`);
            if (event.type === 'session') {
                // The first physical line is the session header (not a data envelope):
                // it carries the immutable cwd that authorizes cross-session reads.
                const header = event;
                if (typeof header.cwd === 'string' && header.cwd !== '') {
                    headerCwd = header.cwd;
                    this.sessionCwds.set(sessionId, header.cwd);
                }
                continue;
            }
            const extracted = messageText(event, this.options.includeReasoning === true);
            // Evidence refs are extracted in the same pass as documents; they do not
            // depend on the tool-result indexing flag (URL/spill/attachment metadata
            // lives in the event envelope, not in the FTS body).
            evidence.push(...extractEvidenceRefs(event, sessionId, extracted?.id ?? refMessageId, eventSeq));
            if (extracted !== undefined) {
                evidence.push({
                    refKey: sessionEventRef({ sessionId, seq: eventSeq }), kind: 'session-event', target: sessionId,
                    sha256: null, sessionId, messageId: extracted.id, seq: eventSeq, origin: 'session',
                    title: extracted.titleText.replace(/\s+/g, ' ').slice(0, 120) || null, bytes: null, meta: null,
                });
                if (title === '')
                    title = extracted.titleText.replace(/\s+/g, ' ').slice(0, 90);
                const body = extracted.text.slice(0, SESSION_BODY_BYTES);
                const row = { key: 'session:' + sessionId + ':' + extracted.id, body, kind: 'session', path: file.path, title: title || sessionId, sessionId, messageId: extracted.id, nodeKey: extracted.nodeKey, mtime: file.mtime };
                if (!await this.addDoc(row, fresh))
                    return { ok: false, cwd: headerCwd, lastLine: state.nextLine, title };
                continue;
            }
            if (this.options.includeToolResults === true) {
                // Tool results are their own documents: they can be long, and pairing
                // them with the assistant message would let a huge result evict the
                // answer from the 8KB body cap. The title carries the tool name from
                // the matching tool/call event.
                if (event.type === 'tool/call') {
                    const callId = String((event.data ?? {}).callId ?? '');
                    const name = (event.data ?? {}).name;
                    if (callId !== '' && typeof name === 'string' && name !== '')
                        callNames.set(callId, name);
                    continue;
                }
                if (event.type !== 'tool/result')
                    continue;
                const data = event.data ?? {};
                const message = (data.message ?? {});
                const callId = String(message.toolCallId ?? '');
                const content = message.content;
                if (!Array.isArray(content))
                    continue;
                const body = content
                    .filter((block) => typeof block === 'object' && block !== null
                    && block.type === 'text'
                    && typeof block.text === 'string')
                    .map(block => block.text).join('\n').trim().slice(0, SESSION_BODY_BYTES);
                if (body === '')
                    continue;
                const id = callId !== '' ? callId : `tool-seq-${String(data.seq ?? parsed)}`;
                const toolName = callNames.get(callId) ?? 'tool result';
                const row = { key: 'session:' + sessionId + ':tool-' + id, body, kind: 'session', path: file.path, title: toolName, sessionId, messageId: id, nodeKey: null, mtime: file.mtime };
                if (!await this.addDoc(row, fresh))
                    return { ok: false, cwd: headerCwd, lastLine: state.nextLine, title };
            }
        }
        // A frame that failed to decompress means the tail state cannot be trusted:
        // report failure so the caller keeps its previous sources row and retries.
        if (decodeState?.failed === true)
            return { ok: false, cwd: headerCwd, lastLine: state.nextLine, title };
        this.replaceSessionRefs(sessionId, file.path, file.mtime, evidence, state.append);
        return { ok: true, cwd: headerCwd, lastLine: state.nextLine, title };
    }
    /**
     * Open one region of a session log and decode its complete Zstandard frames
     * lazily, one frame at a time, so a 45 MB plaintext log never has to exist as
     * a single string (P1 streaming decode).
     * @returns the line generator plus the compressed offset after the last
     *          complete frame, or null when the region is unreadable/corrupt.
     */
    async openSessionDecode(file, from, end, charBudget) {
        let region;
        try {
            region = await readFileRegion(file.path, from, end);
        }
        catch {
            return null;
        }
        let scan;
        try {
            scan = scanZstdFrames(region);
        }
        catch {
            return null;
        }
        const completeBytes = from + (scan.tornStart ?? region.length);
        const state = { truncated: false, failed: false };
        const decodeLines = async function* () {
            let carry = '';
            let consumed = 0;
            for (const frame of scan.frames) {
                let text;
                try {
                    text = (await zstdDecompressAsync(region.subarray(frame.start, frame.end))).toString('utf8');
                }
                catch {
                    // A frame that scans structurally but fails to decompress must not
                    // advance the persisted byte offset: the caller keeps the old state
                    // and retries the same tail on the next refresh.
                    state.failed = true;
                    return;
                }
                const value = carry + text;
                let index = 0;
                for (;;) {
                    const newline = value.indexOf('\n', index);
                    if (newline === -1) {
                        carry = value.slice(index);
                        break;
                    }
                    const line = value.slice(index, newline);
                    index = newline + 1;
                    consumed += line.length;
                    if (consumed > charBudget) {
                        state.truncated = true;
                        return;
                    }
                    yield line;
                }
            }
            // A final frame without a trailing newline still holds one document.
            if (carry !== '') {
                consumed += carry.length;
                if (consumed > charBudget)
                    state.truncated = true;
                else
                    yield carry;
            }
        };
        return { lines: decodeLines(), completeBytes, state };
    }
    /**
     * Session logs to consider, newest first. Archived logs are indexed too:
     * they are excluded from queries (see {@link searchDetailed}) unless the
     * caller or the configuration asks for them, so toggling archived search
     * needs no rebuild.
     */
    async sessionCandidates() {
        const files = await sessionFiles(this.sessionRoots());
        // Archived logs are indexed either way; only the query-time exclusion set
        // depends on the option. The count is reported even when the option
        // includes them, so status can say how many archived sessions exist.
        const archivedIds = await archivedSessionIds();
        this.knownArchivedSessions = archivedIds.size;
        const archived = this.options.includeArchived === true ? new Set() : archivedIds;
        this.archivedSessions = archived;
        const max = this.options.maxSessions > 0 ? this.options.maxSessions : Number.POSITIVE_INFINITY;
        const out = [];
        for (const file of files) {
            if (out.length >= max)
                break;
            out.push(file);
        }
        return out;
    }
    /** Create the additive `refs`/`refs_meta` tables; true when they were missing. */
    ensureRefsTables() {
        if (this.db === null)
            return false;
        try {
            const names = new Set(this.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('refs','refs_meta')").all()
                .map(row => row.name)
                .filter((name) => typeof name === 'string'));
            if (names.has('refs') && names.has('refs_meta'))
                return false;
            this.db.exec(`CREATE TABLE IF NOT EXISTS refs (
        ref_key TEXT NOT NULL, kind TEXT NOT NULL, target TEXT NOT NULL, sha256 TEXT,
        session_id TEXT NOT NULL, message_id TEXT NOT NULL, seq INTEGER,
        origin TEXT NOT NULL, title TEXT, bytes INTEGER, meta TEXT,
        log_mtime INTEGER, indexed_at INTEGER NOT NULL
      )`);
            this.db.exec('CREATE UNIQUE INDEX IF NOT EXISTS refs_occ ON refs(ref_key, session_id, message_id)');
            this.db.exec('CREATE INDEX IF NOT EXISTS refs_key ON refs(ref_key)');
            this.db.exec('CREATE INDEX IF NOT EXISTS refs_msg ON refs(session_id, message_id)');
            this.db.exec('CREATE TABLE IF NOT EXISTS refs_meta (path TEXT PRIMARY KEY, log_mtime INTEGER, count INTEGER)');
            return true;
        }
        catch {
            return false;
        }
    }
    /** Replace one session log's ref occurrences after re-reading it. */
    replaceSessionRefs(sessionId, path, mtime, rows, append = false) {
        if (this.db === null)
            return;
        try {
            // A full re-read owns every occurrence of the log; an append pass only
            // adds the new rows and keeps the occurrences indexed earlier.
            if (!append)
                this.db.prepare('DELETE FROM refs WHERE session_id = ?').run(sessionId);
            const insert = this.db.prepare(`INSERT OR IGNORE INTO refs
        (ref_key, kind, target, sha256, session_id, message_id, seq, origin, title, bytes, meta, log_mtime, indexed_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
            const now = Date.now();
            for (const row of rows) {
                insert.run(row.refKey, row.kind, row.target, row.sha256, row.sessionId, row.messageId, row.seq, row.origin, row.title, row.bytes, row.meta, mtime, now);
            }
            const count = Number(this.db.prepare('SELECT COUNT(*) AS n FROM refs WHERE session_id = ?').get(sessionId)?.n ?? rows.length);
            this.db.prepare('INSERT OR REPLACE INTO refs_meta (path, log_mtime, count) VALUES (?, ?, ?)').run(path, mtime, count);
            this.batchTick();
        }
        catch { /* refs are additive evidence; never fail a content build for them */ }
    }
    /** Stored id of one path spelling, or null when it was never indexed. */
    existingPathId(path) {
        if (this.db === null || path === '')
            return null;
        try {
            const row = this.db.prepare('SELECT id FROM paths WHERE path = ?').get(path);
            return row?.id === undefined ? null : Number(row.id);
        }
        catch {
            return null;
        }
    }
    /**
     * Stored id of one path spelling, inserting the spelling on first use.
     * @returns the row id, or null when the path is empty or the database failed.
     */
    pathId(path) {
        if (this.db === null || path === '')
            return null;
        try {
            // 0.21.0: do NOT use `ON CONFLICT ... DO UPDATE ... RETURNING id` here.
            // Interleaving a RETURNING upsert between FTS5 inserts makes SQLite flush
            // the FTS5 pending hash per statement, so every document became its own
            // segment (measured: 20,000 docs -> 20 segments and ~650-990 ms, vs
            // 6 segments and ~310-540 ms with the insert/select pair below). A fresh
            // build inserts almost every path, so lastInsertRowid answers the id
            // without a second query; a conflict only happens for session documents
            // that share a log path or a re-read file.
            const inserted = this.db.prepare('INSERT INTO paths (path) VALUES (?) ON CONFLICT(path) DO NOTHING').run(path);
            if (Number(inserted.changes) === 1)
                return Number(inserted.lastInsertRowid);
            const row = this.db.prepare('SELECT id FROM paths WHERE path = ?').get(path);
            return row?.id === undefined ? null : Number(row.id);
        }
        catch {
            return null;
        }
    }
    /**
     * Drop one path row once neither docs_meta nor symbols reference it any
     * more. Best effort: a leaked row only costs the path text, never a lookup,
     * and a full rebuild starts from an empty table anyway.
     */
    releasePathId(pathId) {
        if (this.db === null || pathId === null)
            return;
        try {
            this.db.prepare('DELETE FROM paths WHERE id = ? AND NOT EXISTS (SELECT 1 FROM docs_meta WHERE path_id = ?) AND NOT EXISTS (SELECT 1 FROM symbols WHERE path_id = ?)')
                .run(pathId, pathId, pathId);
        }
        catch { /* additive cleanup only */ }
    }
    /**
     * Create the symbols indexes after a full insert pass (or when an existing
     * database is missing them, e.g. a build interrupted before this step).
     * Schema v4 indexes the normalized path id, so lookups by path never scan
     * the wide symbol table for a path string.
     */
    ensureSymbolIndexes() {
        if (this.db === null)
            return;
        try {
            this.db.exec('CREATE INDEX IF NOT EXISTS symbols_path ON symbols(path_id, line)');
            this.db.exec('CREATE INDEX IF NOT EXISTS symbols_name ON symbols(name)');
            this.symbolIndexesPending = false;
            if (this.symbolsBulk) {
                // Apply the deletions deferred during the fresh insert pass now that
                // symbols_path exists (normally empty; a budget-limited build is the
                // only producer). Batched by path id (0.20.2 P0-4).
                const pending = [...this.symbolsBulkPurge];
                this.symbolsBulkPurge.clear();
                this.symbolsBulk = false;
                this.deleteSymbolsByIds(pending);
            }
        }
        catch { /* additive data layer: a failed index only slows lookups */ }
    }
    /** Open a build transaction; nested calls are ignored. */
    beginBatch() {
        if (this.inBatch || this.db === null)
            return;
        try {
            this.db.exec('BEGIN');
            this.inBatch = true;
            this.batchOps = 0;
            this.batchBodyBytes = 0;
        }
        catch {
            this.inBatch = false;
        }
    }
    /**
     * Count one queued write (and, for documents, its body length); commit and
     * start a new transaction when either batch limit is reached.
     */
    batchTick(bodyBytes = 0) {
        if (!this.inBatch)
            return;
        this.batchOps++;
        this.batchBodyBytes += bodyBytes;
        if (this.batchOps < BATCH_OPS && this.batchBodyBytes < BATCH_BODY_BYTES)
            return;
        this.commitBatch();
        this.beginBatch();
    }
    /** Commit the open batch (no-op when none is open). */
    commitBatch() {
        if (!this.inBatch || this.db === null)
            return;
        this.inBatch = false;
        this.batchOps = 0;
        this.batchBodyBytes = 0;
        try {
            this.db.exec('COMMIT');
        }
        catch {
            try {
                this.db.exec('ROLLBACK');
            }
            catch { /* already rolled back */ }
        }
    }
    /** Roll back an aborted build so no partial transaction survives it. */
    rollbackBatch() {
        if (!this.inBatch)
            return;
        this.inBatch = false;
        this.batchOps = 0;
        this.batchBodyBytes = 0;
        const db = this.db;
        if (db === null)
            return;
        try {
            db.exec('ROLLBACK');
        }
        catch { /* the handle may already be closed */ }
    }
    /** Effective symbols stored per file; 0/absent means the 500 default. */
    symbolsPerFile() {
        const configured = this.options.symbolsPerFile;
        return configured !== undefined && configured > 0 ? Math.min(2_000, Math.trunc(configured)) : SYMBOLS_PER_FILE;
    }
    /** Full-sweep interval for the generation fast path. */
    fullSweepIntervalMs() {
        const configured = this.options.fullSweepIntervalMs;
        return configured !== undefined && configured > 0 ? configured : DEFAULT_FULL_SWEEP_INTERVAL_MS;
    }
    /** Full-sweep wall-clock budget; the test override may be 0 (abort at once). */
    fullSweepBudgetMs() {
        const configured = this.options.fullSweepBudgetMs;
        return configured !== undefined && Number.isFinite(configured) && configured >= 0
            ? Math.trunc(configured)
            : FULL_SWEEP_BUDGET_MS;
    }
    /** Effective session-log read cap; 0 means unlimited. */
    sessionMaxBytes() {
        const configured = this.options.sessionMaxBytes;
        return configured === undefined || configured < 0 ? SESSION_MAX_BYTES : configured;
    }
    /** Effective extraction worker deadline. */
    extractTimeoutMs() {
        const configured = this.options.extractTimeoutMs;
        return configured !== undefined && configured > 0 ? configured : DOCUMENT_EXTRACT_TIMEOUT_MS;
    }
    /** Document extraction is on unless an embedder explicitly opted out. */
    extractDocumentsEnabled() {
        return this.options.extractDocuments !== false;
    }
    /** Effective document byte cap; 0/absent means the 20 MiB default. */
    documentMaxBytes() {
        const configured = this.options.extractMaxBytes;
        return configured !== undefined && configured > 0 ? configured : DOCUMENT_EXTRACT_MAX_BYTES;
    }
    /** Symbol indexing is on unless an embedder explicitly opted out. */
    indexSymbolsEnabled() {
        return this.options.indexSymbols !== false;
    }
    /** Effective symbol source-file byte cap; 0/absent means the 512 KiB default. */
    symbolMaxBytes() {
        const configured = this.options.symbolMaxBytes;
        return configured !== undefined && configured > 0 ? configured : SYMBOL_MAX_FILE_BYTES;
    }
    /** Symbols for one code file, or undefined when it is not symbol-indexed. */
    collectFileSymbols(path, text, byteLength) {
        if (!this.indexSymbolsEnabled() || byteLength > this.symbolMaxBytes())
            return undefined;
        // Generated/vendored code contributes thousands of low-value rows (cargo
        // registry, protobuf, bundles); never feed it to the symbol table.
        if (isGeneratedSymbolPath(path))
            return undefined;
        const language = languageForPath(path);
        if (language === null)
            return undefined;
        if (looksGeneratedSource(text, language))
            return undefined;
        const symbols = extractSymbols(text, language, { maxSymbols: this.symbolsPerFile() });
        return symbols.length === 0 ? undefined : symbols;
    }
    /** Whether the compiled extractor worker exists next to this module. */
    extractWorkerAvailable() {
        if (process.env.VITEST === 'true')
            return false;
        try {
            return existsSync(fileURLToPath(new URL('./extract-worker.js', import.meta.url)));
        }
        catch {
            return false;
        }
    }
    /** Extract and store symbols for one file while its text is in hand. */
    writeFileSymbols(path, text, byteLength) {
        const symbols = this.collectFileSymbols(path, text, byteLength);
        if (symbols === undefined)
            return;
        const pathId = this.pathId(path);
        if (pathId !== null)
            this.writeSymbols(pathId, symbols);
    }
    /** Replace every stored symbol of one file (additive table; failures ignored). */
    writeSymbols(pathId, symbols) {
        if (this.db === null)
            return;
        try {
            if (!this.symbolsBulk)
                this.db.prepare('DELETE FROM symbols WHERE path_id = ?').run(pathId);
            if (symbols.length === 0)
                return;
            const insert = this.db.prepare('INSERT INTO symbols (path_id, name, kind, line, language, scope) VALUES (?, ?, ?, ?, ?, ?)');
            for (const symbol of symbols) {
                const kind = encodeSymbolKind(symbol.kind);
                if (kind < 0)
                    continue;
                insert.run(pathId, symbol.name, kind, symbol.line, encodeSymbolLanguage(symbol.language), symbol.scope ?? null);
            }
        }
        catch { /* symbols are additive evidence; never fail a content build for them */ }
    }
    /** Remove every stored symbol of one deleted file and release its path row. */
    deleteSymbolsById(pathId) {
        if (this.db === null)
            return;
        if (this.symbolsBulk) {
            this.symbolsBulkPurge.add(pathId);
            return;
        }
        try {
            this.db.prepare('DELETE FROM symbols WHERE path_id = ?').run(pathId);
            this.releasePathId(pathId);
        }
        catch { /* additive table only */ }
    }
    /**
     * Remove the symbol rows of many deleted files with a bounded path-id IN
     * list (0.20.2 P0-4). One DELETE per ~131 files instead of one full-scan
     * DELETE per file: the old per-file loop dominated the eviction path of a
     * saturated build.
     */
    deleteSymbolsByIds(pathIds) {
        if (this.db === null || pathIds.length === 0)
            return;
        const unique = [...new Set(pathIds.filter(pathId => pathId > 0))];
        if (unique.length === 0)
            return;
        if (this.symbolsBulk) {
            for (const pathId of unique)
                this.symbolsBulkPurge.add(pathId);
            return;
        }
        const chunk = 100;
        try {
            for (let start = 0; start < unique.length; start += chunk) {
                const batch = unique.slice(start, start + chunk);
                this.db.prepare('DELETE FROM symbols WHERE path_id IN (' + batch.map(() => '?').join(', ') + ')').run(...batch);
                for (const pathId of batch)
                    this.releasePathId(pathId);
            }
        }
        catch { /* additive table only */ }
    }
    /**
     * Remove the symbol rows of many deleted files given their path spellings.
     * Eviction collects stored paths; the normalized table needs their ids.
     */
    deleteSymbolsBulk(paths) {
        if (this.db === null || paths.length === 0)
            return;
        const ids = [];
        for (const path of new Set(paths)) {
            const pathId = this.existingPathId(path);
            if (pathId !== null)
                ids.push(pathId);
        }
        this.deleteSymbolsByIds(ids);
    }
    /** Drop every stored symbol after symbol indexing is turned off. */
    clearSymbols() {
        if (this.db === null)
            return;
        try {
            this.db.exec('DELETE FROM symbols');
        }
        catch { /* additive table only */ }
    }
    /**
     * Apply the symbol-index toggle and run the one-time fill when symbols were
     * off when the database was last built (or the per-file cap changed). Called
     * on every incremental path, including the branches that end early, so a
     * finish() can never record symbols=1 without the fill having run.
     */
    async syncSymbols(generation) {
        const wantSymbols = this.indexSymbolsEnabled() ? 1 : 0;
        const storedSymbols = this.readFlag('symbols') ?? 0;
        const wantCap = this.symbolsPerFile();
        const storedCap = this.readFlag('symbols_per_file');
        if (wantSymbols === 1 && storedSymbols !== 1)
            this.needsSymbolBackfill = true;
        // A smaller per-file cap (0.20 slims 2000 rows/file down to 500) or the new
        // generated-code exclusion has to be applied to rows written under the old
        // rules, otherwise an upgraded database keeps most of its symbol weight.
        if (wantSymbols === 1 && storedSymbols === 1 && storedCap !== wantCap) {
            this.clearSymbols();
            this.needsSymbolBackfill = true;
        }
        if (wantSymbols === 0 && storedSymbols === 1) {
            this.clearSymbols();
            this.writeFlag('symbols', 0);
        }
        if (!this.needsSymbolBackfill)
            return;
        this.needsSymbolBackfill = false;
        await this.backfillSymbols(generation);
    }
    /**
     * One-time fill of the symbol table from the bodies already stored in the
     * database: a database whose symbol rules changed (cap, generated-code
     * exclusion) or that has symbol indexing toggled on never has to walk the
     * disk again. Bodies are paged so a 1 GB corpus is never loaded at once.
     */
    async backfillSymbols(generation) {
        if (this.db === null || !this.indexSymbolsEnabled())
            return;
        const byteLimit = this.symbolMaxBytes();
        let total = 0;
        try {
            total = Number(this.db.prepare('SELECT COUNT(*) AS n FROM docs_meta WHERE kind_id = 0').get().n);
        }
        catch {
            return;
        }
        this.beginPhase('files', total);
        this.beginBatch();
        let after = 0;
        for (;;) {
            if (generation !== this.generation)
                return;
            let rows;
            try {
                rows = this.db.prepare(`SELECT m.rowid AS rowid, p.path AS path, d.body AS body, length(d.body) AS chars
          FROM docs_meta m JOIN docs d ON d.rowid = m.rowid JOIN paths p ON p.id = m.path_id
          WHERE m.kind_id = 0 AND m.rowid > ? ORDER BY m.rowid LIMIT 25`).all(after);
            }
            catch {
                return;
            }
            if (rows.length === 0)
                break;
            for (const row of rows) {
                if (generation !== this.generation)
                    return;
                const rowid = Number(row.rowid ?? 0);
                if (rowid > after)
                    after = rowid;
                const path = row.path;
                const body = row.body;
                if (typeof path !== 'string' || path === '' || typeof body !== 'string')
                    continue;
                this.scanEntry(path);
                if (languageForPath(path) === null)
                    continue;
                if (this.options.isIndexable?.(path) === false)
                    continue;
                const chars = typeof row.chars === 'number' ? Number(row.chars) : body.length;
                if (chars <= 0)
                    continue;
                this.writeFileSymbols(path, body, Math.min(chars, byteLimit + 1));
                this.batchTick();
                await this.breathe();
            }
        }
        this.commitBatch();
    }
    /**
     * Every stored spelling one indexed path may have: exactly as given, its
     * canonical real path, and the configured root's raw spelling. The engine
     * indexes files in the spelling of the configured root, which is not always
     * the real path (macOS `/var` → `/private/var`, a Windows short name, an
     * operator-configured symlink), while tools authorize and report canonical
     * paths. Symbols and docs_meta lookups accept any spelling, so a caller can
     * pass either one and databases written before this resolution stay readable.
     */
    pathSpellings(path) {
        const spellings = [];
        const add = (value) => {
            if (typeof value !== 'string' || value === '')
                return;
            if (!spellings.includes(value))
                spellings.push(value);
        };
        add(path);
        const canonical = canonicalFsPath(path);
        add(canonical);
        const rawRoots = this.rt.roots;
        if (!Array.isArray(rawRoots))
            return spellings;
        for (const rawRoot of rawRoots) {
            if (typeof rawRoot !== 'string' || rawRoot === '')
                continue;
            const canonicalRoot = canonicalFsPath(rawRoot);
            if (canonicalRoot === canonical) {
                add(rawRoot);
                continue;
            }
            if (!pathUnderRoot(canonicalRoot, canonical))
                continue;
            const suffix = canonical.slice(canonicalRoot.length).replace(/^[\\/]+/, '');
            add(suffix === '' ? rawRoot : join(rawRoot, suffix));
        }
        return spellings;
    }
    /** A `column IN (…)` fragment and its values covering every spelling of one path. */
    pathMatch(column, path) {
        const spellings = this.pathSpellings(path);
        // An empty path has no spelling; `= NULL` is valid SQL and matches nothing.
        if (spellings.length === 0)
            return { sql: column + ' = NULL', values: [] };
        return { sql: column + ' IN (' + spellings.map(() => '?').join(', ') + ')', values: spellings };
    }
    /**
     * Indexed document format for one file (pdf, docx, ...); undefined for plain
     * text, unknown paths and databases built before extraction existed.
     */
    docFormat(path) {
        if (this.db === null || path === '')
            return undefined;
        try {
            const match = this.pathMatch('p.path', path);
            const row = this.db.prepare('SELECT m.format AS format FROM docs_meta m JOIN paths p ON p.id = m.path_id WHERE m.kind_id = 0 AND ' + match.sql + ' AND m.format IS NOT NULL LIMIT 1').get(...match.values);
            return typeof row?.format === 'string' && row.format !== '' ? row.format : undefined;
        }
        catch {
            return undefined;
        }
    }
    /**
     * Every symbol stored for one path, in line order.
     * @param path - absolute file path as stored by the file index, or any other
     *   spelling of it (canonical real path / configured-root path).
     * @returns symbols for the file; empty when it was not symbol-indexed.
     */
    outline(path) {
        if (this.db === null || path === '')
            return [];
        try {
            const match = this.pathMatch('p.path', path);
            const rows = this.db.prepare('SELECT DISTINCT s.name AS name, s.kind AS kind, s.line AS line, s.language AS language, s.scope AS scope FROM symbols s JOIN paths p ON p.id = s.path_id WHERE ' + match.sql + ' ORDER BY s.line, s.name').all(...match.values);
            return toSymbols(rows);
        }
        catch {
            return [];
        }
    }
    /**
     * Find symbols by name. Exact matches rank before prefix matches, then
     * substring matches.
     * @param name - symbol name or fragment.
     * @param limit - maximum rows (default 50, at most 200).
     * @returns path/line/kind/name rows across indexed files.
     */
    findSymbols(name, limit = 50) {
        if (this.db === null)
            return [];
        const query = name.trim();
        if (query === '')
            return [];
        const bounded = Math.max(1, Math.min(200, Math.trunc(limit)));
        try {
            const matches = [];
            const seen = new Set();
            const collect = (rows) => {
                for (const row of rows) {
                    const path = row.path;
                    if (typeof path !== 'string' || path === '')
                        continue;
                    const symbol = toSymbols([row])[0];
                    if (symbol === undefined)
                        continue;
                    const key = path + '\u0000' + String(symbol.line) + '\u0000' + symbol.name;
                    if (seen.has(key))
                        continue;
                    seen.add(key);
                    matches.push({
                        path,
                        line: symbol.line,
                        kind: symbol.kind,
                        name: symbol.name,
                        language: symbol.language,
                        ...(symbol.scope === undefined ? {} : { scope: symbol.scope }),
                    });
                    if (matches.length >= bounded)
                        return;
                }
            };
            // Exact and prefix matches use the name index: both are O(log n) and
            // cover the common cases (an agent usually names a symbol exactly).
            const symbolSelect = 'SELECT p.path AS path, s.name AS name, s.kind AS kind, s.line AS line, s.language AS language, s.scope AS scope '
                + 'FROM symbols s JOIN paths p ON p.id = s.path_id ';
            collect(this.db.prepare(symbolSelect + 'WHERE s.name = ? ORDER BY p.path, s.line LIMIT ?')
                .all(query, bounded));
            if (matches.length < bounded) {
                const upper = query + '\uFFFF';
                collect(this.db.prepare(symbolSelect + 'WHERE s.name > ? AND s.name < ? ORDER BY s.name, p.path, s.line LIMIT ?')
                    .all(query, upper, bounded - matches.length));
            }
            if (matches.length < bounded) {
                // Substring fallback: a covering scan of the name index returns rowids
                // without touching the wide table, then only the surviving rows are
                // fetched. LIMIT keeps common fragments cheap; a rare fragment still
                // scans the covering index once (no 3.4M-row wide-table scan).
                const escaped = escapeLike(query);
                const candidateLimit = Math.max(bounded * 4, 200);
                const covering = this.db.prepare("SELECT rowid FROM symbols WHERE name LIKE ? ESCAPE '\\' LIMIT ?")
                    .all('%' + escaped + '%', candidateLimit);
                const rowids = [];
                for (const row of covering) {
                    const rowid = Number(row.rowid ?? 0);
                    if (rowid > 0)
                        rowids.push(rowid);
                }
                if (rowids.length > 0) {
                    const placeholders = rowids.map(() => '?').join(', ');
                    const rows = this.db.prepare(symbolSelect + 'WHERE s.rowid IN (' + placeholders + ')')
                        .all(...rowids);
                    rows.sort((left, right) => {
                        const nameOrder = String(left.name ?? '').localeCompare(String(right.name ?? ''));
                        if (nameOrder !== 0)
                            return nameOrder;
                        const pathOrder = String(left.path ?? '').localeCompare(String(right.path ?? ''));
                        if (pathOrder !== 0)
                            return pathOrder;
                        return Number(left.line ?? 0) - Number(right.line ?? 0);
                    });
                    collect(rows);
                }
            }
            return matches;
        }
        catch {
            return [];
        }
    }
    /**
     * Compact repository map for agent context: files ranked by symbol count,
     * cut to a token budget that is estimated as characters / 4. A file is
     * included whole; a file that does not fit is skipped so smaller lower-ranked
     * files can still make it.
     * @param roots - directory prefixes to include; empty means every indexed file.
     * @param tokenBudget - approximate token budget; non-positive returns nothing.
     * @returns included files with their symbols, most structural first.
     */
    repoMap(roots, tokenBudget) {
        if (this.db === null)
            return [];
        const budget = Math.trunc(tokenBudget);
        if (!Number.isFinite(budget) || budget <= 0)
            return [];
        // Rank files by symbol count in SQL first (P0-11): the old path loaded the
        // whole 3.4M-row symbols table into JS (peaked near 3 GB and 18 s). The
        // aggregate is an index-only scan and the row fetch is capped, so the
        // repository map stays bounded in both memory and time.
        let counts;
        try {
            counts = this.symbolPathCounts(this.rootSpellings(roots));
        }
        catch {
            return [];
        }
        if (counts.length === 0)
            return [];
        counts.sort((left, right) => right.n - left.n || left.path.localeCompare(right.path));
        const candidates = counts.slice(0, REPO_MAP_CANDIDATE_LIMIT);
        const byPath = new Map();
        let rowsFetched = 0;
        let charsRead = 0;
        for (let start = 0; start < candidates.length; start += REPO_MAP_FETCH_BATCH) {
            const batch = candidates.slice(start, start + REPO_MAP_FETCH_BATCH);
            if (batch.length === 0)
                break;
            const placeholders = batch.map(() => '?').join(', ');
            let rows;
            try {
                rows = this.db.prepare('SELECT p.path AS path, s.name AS name, s.kind AS kind, s.line AS line, s.language AS language, s.scope AS scope '
                    + 'FROM symbols s JOIN paths p ON p.id = s.path_id WHERE p.path IN (' + placeholders + ') ORDER BY p.path, s.line')
                    .all(...batch.map(candidate => candidate.path));
            }
            catch {
                break;
            }
            for (const row of rows) {
                const path = row.path;
                if (typeof path !== 'string' || path === '')
                    continue;
                rowsFetched++;
                charsRead += path.length + 24
                    + (typeof row.name === 'string' ? row.name.length : 0)
                    + (typeof row.kind === 'number' ? 8 : 0)
                    + (typeof row.scope === 'string' ? row.scope.length : 0);
                if (rowsFetched > REPO_MAP_ROW_LIMIT || charsRead > REPO_MAP_CHAR_LIMIT)
                    break;
                const symbol = toSymbols([row])[0];
                if (symbol === undefined)
                    continue;
                const symbols = byPath.get(path);
                if (symbols === undefined)
                    byPath.set(path, [symbol]);
                else
                    symbols.push(symbol);
            }
            if (rowsFetched > REPO_MAP_ROW_LIMIT || charsRead > REPO_MAP_CHAR_LIMIT)
                break;
        }
        const ranked = [...byPath.entries()].map(([path, symbols]) => ({ path, symbols, tokens: estimateSymbolTokens(path, symbols) }));
        ranked.sort((left, right) => right.symbols.length - left.symbols.length || left.path.localeCompare(right.path));
        const included = [];
        let used = 0;
        for (const candidate of ranked) {
            if (used + candidate.tokens > budget)
                continue;
            included.push({ path: candidate.path, symbols: candidate.symbols });
            used += candidate.tokens;
        }
        return included;
    }
    /**
     * Every stored spelling one requested root may have: exactly as given and its
     * canonical real path (a symlinked temp dir or Windows short name differs).
     */
    rootSpellings(roots) {
        const spellings = [];
        const add = (value) => {
            if (typeof value === 'string' && value !== '' && !spellings.includes(value))
                spellings.push(value);
        };
        const rawConfigured = this.rt.roots;
        const configured = Array.isArray(rawConfigured)
            ? rawConfigured.filter((root) => typeof root === 'string' && root !== '')
            : [];
        for (const root of roots) {
            if (typeof root !== 'string' || root === '')
                continue;
            add(root);
            const canonical = canonicalFsPath(root);
            add(canonical);
            // The engine indexes files under the configured-root spelling. When a
            // caller asks by the real path of a symlinked root, add the configured
            // spellings whose real path is that same root.
            for (const configuredRoot of configured) {
                if (canonicalFsPath(configuredRoot) === canonical)
                    add(configuredRoot);
            }
        }
        return spellings;
    }
    /**
     * Symbol count per file path, restricted to the requested roots, ranked in
     * SQL and cut to the repo-map candidate limit.
     *
     * Two plans keep this close to the v3 covering-index scan (which stored the
     * path text in the symbol row): a narrow root probes the (path_id, line)
     * index once per matching path, while a wide root (a whole workspace root or
     * the entire index) streams the GROUP BY path_id aggregate in index order —
     * no temp b-tree — and filters the joined path after it. Measured on 183 k
     * symbols: whole-index root 29 ms (probe) vs 8 ms (aggregate); a 2.5 % root
     * is 0.8 ms (probe) vs 5.6 ms (aggregate), hence the width threshold.
     */
    symbolPathCounts(spellings) {
        if (this.db === null)
            return [];
        const counts = new Map();
        const record = (row) => {
            if (typeof row.path !== 'string' || row.path === '')
                return;
            const n = Number(row.n ?? 0);
            if (!Number.isFinite(n) || n <= 0)
                return;
            const previous = counts.get(row.path);
            if (previous === undefined || n > previous)
                counts.set(row.path, n);
        };
        // Streaming aggregate: the subquery walks symbols in path_id order, so the
        // grouping needs no sort; only the candidate page is ordered.
        const aggregate = (lower, upper) => {
            const sql = 'SELECT p.path AS path, c.n AS n FROM (SELECT path_id, COUNT(*) AS n FROM symbols GROUP BY path_id) c '
                + 'JOIN paths p ON p.id = c.path_id ';
            const rows = lower === null || upper === null
                ? this.db.prepare(sql + 'ORDER BY c.n DESC, p.path ASC LIMIT ?').all(REPO_MAP_CANDIDATE_LIMIT)
                : this.db.prepare(sql + 'WHERE p.path >= ? AND p.path < ? ORDER BY c.n DESC, p.path ASC LIMIT ?').all(lower, upper, REPO_MAP_CANDIDATE_LIMIT);
            for (const row of rows)
                record(row);
        };
        if (spellings.length === 0) {
            aggregate(null, null);
            return [...counts.entries()].map(([path, n]) => ({ path, n }));
        }
        // A path belongs to a root when it is the root itself or starts with the
        // root followed by the platform separator; the number range excludes a
        // sibling directory whose name merely shares the prefix ("/a" vs "/ab").
        const separator = WINDOWS_PATHS ? '\\' : '/';
        const ranges = spellings.map(spelling => {
            const lower = spelling.endsWith(separator) ? spelling : spelling + separator;
            return { spelling, lower, upper: lower + '\uFFFF' };
        });
        const totalPaths = Number(this.db.prepare('SELECT COUNT(*) AS n FROM paths').get()?.n ?? 0);
        const wideThreshold = Math.max(1_000, Math.ceil(totalPaths * 0.1));
        const range = this.db.prepare('SELECT p.path AS path, COUNT(*) AS n FROM symbols s JOIN paths p ON p.id = s.path_id WHERE p.path >= ? AND p.path < ? GROUP BY s.path_id ORDER BY n DESC LIMIT ?');
        const equals = this.db.prepare('SELECT p.path AS path, COUNT(*) AS n FROM symbols s JOIN paths p ON p.id = s.path_id WHERE p.path = ? GROUP BY s.path_id LIMIT ?');
        for (const item of ranges) {
            let subtreePaths = 0;
            try {
                subtreePaths = Number(this.db.prepare('SELECT COUNT(*) AS n FROM paths WHERE path >= ? AND path < ?')
                    .get(item.lower, item.upper)?.n ?? 0);
            }
            catch {
                subtreePaths = 0;
            }
            if (subtreePaths >= wideThreshold) {
                aggregate(item.lower, item.upper);
                for (const row of equals.all(item.spelling, 1))
                    record(row);
                continue;
            }
            for (const row of range.all(item.lower, item.upper, REPO_MAP_CANDIDATE_LIMIT))
                record(row);
            for (const row of equals.all(item.spelling, 1))
                record(row);
        }
        return [...counts.entries()].map(([path, n]) => ({ path, n }));
    }
    /**
     * Stored mtimes for a batch of file paths (0.20.2 P1-1). Combined search used
     * one SQL statement per hit to label content freshness; this answers the
     * whole page with chunked read-only path IN lookups. Path spelling follows
     * indexedMtime/pathMatch, so a canonical caller path matches a row stored
     * with the configured-root spelling.
     * @param paths - candidate file paths.
     * @returns caller path -> stored mtime (ms); absent paths mean "not indexed".
     */
    mtimesForPaths(paths) {
        const mtimes = new Map();
        if (this.db === null)
            return mtimes;
        const unique = [...new Set(paths.filter(path => path !== ''))];
        if (unique.length === 0)
            return mtimes;
        // A caller may be spelled several ways (raw path, realpath alias, root
        // spelling); index every spelling and the canonical form so a row stored
        // under any one of them answers all equivalent callers (macOS /var ->
        // /private/var regression).
        const callersByAlias = new Map();
        const addAlias = (alias, caller) => {
            if (alias === '')
                return;
            const callers = callersByAlias.get(alias);
            if (callers === undefined)
                callersByAlias.set(alias, [caller]);
            else if (!callers.includes(caller))
                callers.push(caller);
        };
        const spellings = [];
        for (const path of unique) {
            const canonical = canonicalFsPath(path);
            for (const spelling of this.pathSpellings(path)) {
                if (!spellings.includes(spelling))
                    spellings.push(spelling);
                addAlias(spelling, path);
            }
            addAlias(canonical, path);
        }
        // ~400 placeholders per statement keeps every SQLite build well below its
        // bound-parameter limit while still amortising the statement cost.
        const chunk = 400;
        try {
            for (let start = 0; start < spellings.length; start += chunk) {
                const batch = spellings.slice(start, start + chunk);
                const placeholders = batch.map(() => '?').join(', ');
                const rows = this.db.prepare('SELECT p.path AS path, m.mtime AS mtime FROM docs_meta m JOIN paths p ON p.id = m.path_id '
                    + 'WHERE m.kind_id = 0 AND p.path IN (' + placeholders + ')')
                    .all(...batch);
                for (const row of rows) {
                    if (typeof row.path !== 'string' || row.path === '' || typeof row.mtime !== 'number')
                        continue;
                    const aliases = [row.path, canonicalFsPath(row.path)];
                    const seen = new Set();
                    for (const alias of aliases) {
                        const callers = callersByAlias.get(alias);
                        if (callers === undefined)
                            continue;
                        for (const callerPath of callers) {
                            if (seen.has(callerPath))
                                continue;
                            seen.add(callerPath);
                            const previous = mtimes.get(callerPath);
                            if (previous === undefined || row.mtime > previous)
                                mtimes.set(callerPath, row.mtime);
                        }
                    }
                }
            }
        }
        catch { /* older/foreign databases simply report unknown freshness */ }
        return mtimes;
    }
    /**
     * Stored document formats for the given file paths (only extracted
     * documents have one). Unlike hit enrichment this is safe to call before a
     * tool schema declares the field.
     * @param paths - candidate file paths.
     * @returns path to format map; plain text and unknown paths are absent.
     */
    formatsFor(paths) {
        const formats = new Map();
        if (this.db === null)
            return formats;
        const unique = [...new Set(paths.filter(path => path !== ''))];
        if (unique.length === 0)
            return formats;
        // Query every spelling of each requested path and answer under the caller's
        // own spelling too, so `formatsFor([canonical]).get(canonical)` works even
        // when the row was stored with the configured-root spelling.
        const callerBySpelling = new Map();
        const spellings = [];
        for (const path of unique) {
            for (const spelling of this.pathSpellings(path)) {
                if (!spellings.includes(spelling))
                    spellings.push(spelling);
                if (!callerBySpelling.has(spelling))
                    callerBySpelling.set(spelling, path);
            }
        }
        try {
            const placeholders = spellings.map(() => '?').join(', ');
            const rows = this.db.prepare('SELECT p.path AS path, m.format AS format FROM docs_meta m JOIN paths p ON p.id = m.path_id '
                + 'WHERE m.kind_id = 0 AND p.path IN (' + placeholders + ') AND m.format IS NOT NULL').all(...spellings);
            for (const row of rows) {
                if (typeof row.path !== 'string' || row.path === '' || typeof row.format !== 'string' || row.format === '')
                    continue;
                formats.set(row.path, row.format);
                const callerPath = callerBySpelling.get(row.path);
                if (callerPath !== undefined)
                    formats.set(callerPath, row.format);
            }
        }
        catch { /* older databases keep an empty map */ }
        return formats;
    }
    /** Attach formats only when the caller opted in (tool schemas must declare it). */
    enrichHitFormats(result) {
        if (this.options.attachHitFormats !== true)
            return result;
        if (this.db === null || result.hits.length === 0)
            return result;
        const formats = this.formatsFor(result.hits.filter(hit => hit.kind === 'file').map(hit => hit.path));
        if (formats.size === 0)
            return result;
        return {
            ...result,
            hits: result.hits.map(hit => {
                if (hit.kind !== 'file')
                    return hit;
                const format = formats.get(hit.path);
                return format === undefined ? hit : { ...hit, format };
            }),
        };
    }
    /** The session header's cwd for one indexed session, when known. */
    sessionCwd(sessionId) {
        return this.sessionCwds.get(sessionId);
    }
    /**
     * Session ids the caller may read: its own session plus sessions whose
     * header cwd equals the caller cwd (the same rule as DSH's
     * `tool-session-query` workspace authorization).
     * @param callerCwd - caller session cwd (immutable header value).
     * @param callerSessionId - caller session id.
     * @returns allowed session ids; empty when the caller has no identity.
     */
    authorizedSessionIds(callerCwd, callerSessionId) {
        const allowed = new Set();
        if (callerSessionId !== undefined && callerSessionId !== '')
            allowed.add(callerSessionId);
        // Ref resolution (locator_resolve/cite) can run before any content search
        // started the lazy build. Open the existing database path map first so the
        // workspace rule does not degrade to "own session only" on a cold start.
        if (this.db === null && this.sessionCwds.size === 0) {
            try {
                this.open(false);
            }
            catch { /* incompatible/foreign DB keeps own-session only */ }
        }
        if (callerCwd === undefined || callerCwd === '')
            return allowed;
        for (const [sessionId, cwd] of this.sessionCwds) {
            if (cwd === callerCwd)
                allowed.add(sessionId);
        }
        return allowed;
    }
    /**
     * The mtime the index stored for one document (file or session message).
     * File paths are matched under every spelling of the path, so a caller that
     * authorized a canonical path still finds a row stored with the
     * configured-root spelling.
     */
    indexedMtime(kind, path, messageId) {
        if (this.db === null)
            return undefined;
        if (kind === 'session' && (messageId === undefined || messageId === ''))
            return undefined;
        const messageKey = messageId ?? '';
        try {
            let row;
            if (kind === 'file') {
                const match = this.pathMatch('p.path', path);
                row = this.db.prepare('SELECT m.mtime AS mtime FROM docs_meta m JOIN paths p ON p.id = m.path_id WHERE m.kind_id = 0 AND ' + match.sql + ' LIMIT 1').get(...match.values);
            }
            else {
                row = this.db.prepare(`SELECT m.mtime AS mtime FROM docs_meta m JOIN docs d ON d.rowid = m.rowid
            WHERE m.kind_id = 1 AND d.session_id = ? AND d.message_id = ? LIMIT 1`).get(basename(dirname(path)), messageKey);
            }
            return row?.mtime === undefined ? undefined : Number(row.mtime);
        }
        catch {
            return undefined;
        }
    }
    /** The stored (≤8KB) body for one indexed session message. */
    sessionBody(sessionId, messageId) {
        if (this.db === null)
            return undefined;
        try {
            const row = this.db.prepare('SELECT body FROM docs WHERE kind = ? AND session_id = ? AND message_id = ? LIMIT 1').get('session', sessionId, messageId);
            return typeof row?.body === 'string' ? row.body : undefined;
        }
        catch {
            return undefined;
        }
    }
    /** One stored evidence-ref occurrence. */
    refsForMessage(sessionId, messageId) {
        if (this.db === null)
            return [];
        try {
            return this.db.prepare(`SELECT ref_key AS refKey, kind, target, sha256, session_id AS sessionId,
          message_id AS messageId, seq, origin, title, bytes, meta, log_mtime AS logMtime, indexed_at AS indexedAt
        FROM refs WHERE session_id = ? AND message_id = ? ORDER BY seq, kind`).all(sessionId, messageId);
        }
        catch {
            return [];
        }
    }
    /** All authorized-agnostic occurrences of one ref key (bounded). */
    refsFor(refKey, limit = 50) {
        if (this.db === null)
            return [];
        try {
            return this.db.prepare(`SELECT ref_key AS refKey, kind, target, sha256, session_id AS sessionId,
          message_id AS messageId, seq, origin, title, bytes, meta, log_mtime AS logMtime, indexed_at AS indexedAt
        FROM refs WHERE ref_key = ? ORDER BY indexed_at DESC LIMIT ?`).all(refKey, Math.max(1, Math.min(200, limit)));
        }
        catch {
            return [];
        }
    }
    /** Occurrence counts for the status tool. */
    refCount() {
        if (this.db === null)
            return { refs: 0, occurrences: 0 };
        try {
            const row = this.db.prepare('SELECT COUNT(DISTINCT ref_key) AS refs, COUNT(*) AS occurrences FROM refs').get();
            return { refs: Number(row?.refs ?? 0), occurrences: Number(row?.occurrences ?? 0) };
        }
        catch {
            return { refs: 0, occurrences: 0 };
        }
    }
    /**
     * Distinct evidence refs grouped by kind, for `locator_status`. One GROUP BY
     * keeps the status call cheap; a database without the additive tables reports
     * zeros instead of failing.
     * @returns total distinct refs plus one count per ref kind.
     */
    refsByKind() {
        if (this.db === null)
            return { total: 0, byKind: {} };
        try {
            const rows = this.db.prepare('SELECT kind, COUNT(DISTINCT ref_key) AS n FROM refs GROUP BY kind').all();
            const byKind = {};
            let total = 0;
            for (const row of rows) {
                if (typeof row.kind !== 'string' || row.kind === '')
                    continue;
                const count = Number(row.n ?? 0);
                if (!Number.isFinite(count) || count <= 0)
                    continue;
                byKind[row.kind] = count;
                total += count;
            }
            return { total, byKind };
        }
        catch {
            return { total: 0, byKind: {} };
        }
    }
    /**
     * Persist the lazy "missing" marker for one ref across all its occurrences.
     * Only the first miss writes; later resolves read the stored meta instead of
     * re-statting the spill file / attachment store.
     * @param refKey - complete ref string of the missing target.
     * @returns true when this call wrote a new marker, false when it was cached.
     */
    markRefMissing(refKey) {
        if (this.db === null || refKey === '')
            return false;
        try {
            const rows = this.db.prepare('SELECT rowid AS rowid, meta AS meta FROM refs WHERE ref_key = ?').all(refKey);
            if (rows.length === 0)
                return false;
            const update = this.db.prepare('UPDATE refs SET meta = ? WHERE rowid = ?');
            let marked = false;
            for (const row of rows) {
                if (refMetaMissing(row.meta))
                    continue;
                update.run(markRefMeta(row.meta), row.rowid);
                marked = true;
            }
            return marked;
        }
        catch {
            return false;
        }
    }
    /**
     * Merge one JSON patch into every occurrence's refs.meta (bounded, additive).
     * Used by URL-ref freshness (ETag / Last-Modified / body sha256) so a later
     * resolve can issue a conditional request. A patch field overwrites a stale
     * field of the same name; the lazy missing marker is always preserved. A
     * patch that cannot fit the bounded column is skipped for that occurrence
     * instead of being truncated into invalid JSON.
     * @param refKey - complete ref string whose occurrences are updated.
     * @param patch - JSON-safe fields to store (nested objects are allowed).
     * @returns true when at least one occurrence was updated.
     */
    setRefMeta(refKey, patch) {
        if (this.db === null || refKey === '')
            return false;
        const entries = Object.entries(patch);
        if (entries.length === 0)
            return false;
        try {
            const rows = this.db.prepare('SELECT rowid AS rowid, meta AS meta FROM refs WHERE ref_key = ?').all(refKey);
            if (rows.length === 0)
                return false;
            const update = this.db.prepare('UPDATE refs SET meta = ? WHERE rowid = ?');
            let written = false;
            for (const row of rows) {
                const merged = mergeRefMeta(row.meta, entries);
                if (merged === null)
                    continue;
                update.run(merged, row.rowid);
                written = true;
            }
            return written;
        }
        catch {
            return false;
        }
    }
    /**
     * Stored session-event refs for one page of indexed message ids, used by
     * `locator_find` to attach the event seq/ref to session hits.
     * @param sessionId - owning session.
     * @param messageIds - message ids from the current hit page.
     * @returns message id → { seq, ref }; ids without a stored event are absent.
     */
    sessionEventRefs(sessionId, messageIds) {
        const out = new Map();
        if (this.db === null || sessionId === '')
            return out;
        const unique = [...new Set(messageIds.filter(id => id !== ''))];
        if (unique.length === 0)
            return out;
        try {
            const placeholders = unique.map(() => '?').join(', ');
            const rows = this.db.prepare(`SELECT message_id AS messageId, ref_key AS refKey, seq AS seq
        FROM refs WHERE session_id = ? AND kind = 'session-event' AND message_id IN (${placeholders})
        ORDER BY seq`).all(sessionId, ...unique);
            for (const row of rows) {
                if (typeof row.messageId !== 'string' || typeof row.refKey !== 'string' || typeof row.seq !== 'number')
                    continue;
                if (!out.has(row.messageId))
                    out.set(row.messageId, { seq: row.seq, ref: row.refKey });
            }
        }
        catch { /* older/foreign databases keep hits without event refs */ }
        return out;
    }
    /**
     * Read one event by sequence from the local session log, for refs resolution.
     * The header is the first physical line, so event `seq` is line `seq + 1`.
     * When the log has been removed, callers fall back to
     * {@link sessionEventCachedBody} for the indexed message body.
     * @param sessionId - session id.
     * @param seq - event sequence.
     * @param maxChars - cap on the returned JSON line.
     * @returns the raw event line, or undefined when the session/log is unavailable.
     */
    async sessionEventBody(sessionId, seq, maxChars = 16 * 1024) {
        if (!Number.isInteger(seq) || seq < 0)
            return undefined;
        const path = this.sessionPaths.get(sessionId);
        if (path === undefined)
            return undefined;
        try {
            const size = (await stat(path)).size;
            const decoded = await this.openSessionDecode({ path, mtime: 0 }, 0, size, Number.POSITIVE_INFINITY);
            if (decoded === null)
                return undefined;
            let lineIndex = 0;
            for await (const line of decoded.lines) {
                // Physical line 0 is the header; event seq N lives on line N + 1.
                if (lineIndex++ === seq + 1) {
                    if (line === '')
                        return undefined;
                    return line.slice(0, Math.max(128, maxChars));
                }
            }
            return undefined;
        }
        catch {
            return undefined;
        }
    }
    /**
     * Cached message text for one session event whose log is gone.
     *
     * The content index keeps the message body even after DSH removes a session
     * log. `refs` maps the event sequence to its message id, so a citation can
     * still quote the indexed body instead of failing as `event-log-unavailable`.
     * @param sessionId - session id.
     * @param seq - event sequence.
     * @param maxChars - cap on the returned body.
     * @returns the cached body, or undefined when the event/message is not indexed.
     */
    sessionEventCachedBody(sessionId, seq, maxChars = 16 * 1024) {
        if (!Number.isInteger(seq) || seq < 0 || this.db === null)
            return undefined;
        try {
            const row = this.db.prepare("SELECT message_id AS messageId FROM refs WHERE session_id = ? AND seq = ? AND kind = 'session-event' LIMIT 1").get(sessionId, seq);
            const messageId = row?.messageId;
            if (typeof messageId !== 'string' || messageId === '')
                return undefined;
            const body = this.sessionBody(sessionId, messageId);
            return body === undefined ? undefined : body.slice(0, Math.max(128, maxChars));
        }
        catch {
            return undefined;
        }
    }
    /** The mtime recorded for one session log in `sources`. */
    sessionIndexedMtime(sessionId) {
        if (this.db === null)
            return undefined;
        try {
            const row = this.db.prepare('SELECT mtime FROM sources WHERE path = ?').get(this.sessionPaths.get(sessionId) ?? '');
            return row?.mtime === undefined ? undefined : Number(row.mtime);
        }
        catch {
            return undefined;
        }
    }
    sessionRoots() {
        if (this.options.sessionDirs !== undefined)
            return this.options.sessionDirs;
        return [join(dshHome(), 'sessions')];
    }
    async search(query, limit, options, searchOptions) {
        const signal = searchOptions?.signal ?? options?.signal;
        const result = await this.searchDetailed(query, limit, options ?? {}, signal);
        return options === undefined ? result.hits : result;
    }
    async searchDetailed(query, limit, options, signal) {
        if (signal?.aborted === true)
            throw abortError();
        const resolvedOptions = this.resolveSession(options);
        const extraWarnings = [];
        let resolved;
        if (resolvedOptions === null) {
            // The caller's session is not indexed yet (active sessions are indexed
            // only after they settle). `locator_find` workspace scope asks for file
            // hits to keep working in that window instead of returning nothing.
            if (options.sessionUnavailable !== 'files-only')
                return emptySearchResult(['unknown-session']);
            const fallback = { ...options, sessionPath: null, excludeSessions: true };
            delete fallback.sessionId;
            resolved = fallback;
            extraWarnings.push('unknown-session');
        }
        else {
            resolved = resolvedOptions;
        }
        const withWarnings = (result) => extraWarnings.length === 0
            ? result
            : { ...result, warnings: [...new Set([...extraWarnings, ...result.warnings])] };
        const includeArchived = options.includeArchived === true || this.options.includeArchived === true;
        if (!includeArchived && this.archivedSessions.size > 0) {
            resolved = { ...resolved, excludeArchivedSessions: [...this.archivedSessions] };
        }
        if (this.db === null)
            return withWarnings(emptySearchResult());
        if (!this.databaseIsCurrent()) {
            this.recoverExternal();
            return withWarnings(emptySearchResult());
        }
        // P0-6: exactly one adaptive-rank policy decision, forwarded to the query
        // layer (worker or in-process); the query layer owns the threshold.
        // 0.20.2 P1-2: the short-query fallback policy is a content option too, so
        // the query layer never guesses; absent option = reject 2-code-point terms.
        const effective = {
            ...resolved,
            rankAdaptive: this.options.rankAdaptive !== false,
            shortQueryFallback: this.options.shortQueryFallback === true,
        };
        const execute = async () => withWarnings(this.enrichHitFormats(await this.runSearch(query, limit, effective, signal)));
        const cache = this.ensureSearchCache();
        if (cache === null)
            return await execute();
        const key = searchCacheKey(query, limit, effective);
        if (signal !== undefined) {
            // A cancellable request must not join a cache flight owned by someone
            // else (or poison the cache with its AbortError rejection).
            const cached = cache.get(key);
            if (cached !== undefined)
                return cached;
            const result = await execute();
            cache.set(key, result);
            return result;
        }
        return await cache.run(key, execute);
    }
    /** Run one query in the worker pool, or in-process when workers are absent. */
    async runSearch(query, limit, options, signal) {
        // Direct embedders run in-process by design (searchWorker is off).
        if (this.options.searchWorker !== true)
            return this.searchSync(query, limit, options, false, signal);
        const slot = this.acquireWorker();
        if (slot === null) {
            // The worker could not be created at all: the one allowed sync path.
            return this.searchSync(query, limit, options, true, signal);
        }
        return await this.searchOnWorker(slot, query, limit, options, signal);
    }
    /**
     * Run one query on a pooled worker. A timeout terminates that worker; an
     * abort rejects with a DOMException AbortError after asking the worker to
     * stop cooperatively.
     */
    async searchOnWorker(slot, query, limit, options, signal) {
        const id = ++this.workerSeq;
        const timeoutMs = Math.max(1, this.options.searchWorkerTimeoutMs ?? WORKER_TIMEOUT_MS);
        const serializable = workerSearchOptions(options);
        return await new Promise((resolve, reject) => {
            let settled = false;
            let timer;
            const onAbort = () => {
                finish(() => {
                    this.cancelWorkerRequest(slot, id);
                    reject(abortError());
                });
            };
            const cleanup = () => {
                if (timer !== undefined)
                    clearTimeout(timer);
                signal?.removeEventListener('abort', onAbort);
            };
            const finish = (callback) => {
                if (settled)
                    return;
                settled = true;
                slot.pending.delete(id);
                cleanup();
                callback();
            };
            slot.pending.set(id, reply => {
                finish(() => {
                    if (reply.ok)
                        resolve(reply.result);
                    else
                        resolve(reply.result ?? workerFailureResult(reply.error));
                });
            });
            timer = setTimeout(() => {
                finish(() => {
                    // A wedged worker is thrown away; the next query gets a fresh one and
                    // the current query is reported as timed out, never re-run here.
                    this.dropWorkerSlot(slot, 'content-search-timeout');
                    resolve(workerFailureResult('content-search-timeout'));
                });
            }, timeoutMs);
            timer.unref();
            if (signal !== undefined) {
                if (signal.aborted) {
                    this.cancelWorkerRequest(slot, id);
                    slot.pending.delete(id);
                    cleanup();
                    reject(abortError());
                    return;
                }
                signal.addEventListener('abort', onAbort, { once: true });
            }
            try {
                slot.worker.postMessage({ id, method: 'search', params: { query, limit, options: serializable } });
            }
            catch {
                finish(() => resolve(workerFailureResult('content-search-worker-failed')));
            }
        });
    }
    /** Lazily create the query cache (content-cache.ts). */
    ensureSearchCache() {
        const size = this.options.queryCacheSize ?? 0;
        if (size <= 0)
            return null;
        if (this.searchCache === null) {
            this.searchCache = createSearchCache({
                size: Math.trunc(size),
                ttlMs: this.options.queryCacheTtlMs ?? 60_000,
            });
        }
        return this.searchCache;
    }
    /** Map a request's sessionId onto the indexed session log path. */
    resolveSession(options) {
        if (options.sessionPath !== undefined && options.sessionPath !== null)
            return options;
        if (options.sessionId === undefined || options.sessionId === '')
            return { ...options, sessionPath: null };
        const path = this.sessionPaths.get(options.sessionId);
        if (path === undefined)
            return null;
        return { ...options, sessionPath: path };
    }
    /**
     * In-process query path. When `degraded` is set (worker creation failed) the
     * options are tightened so this rare path cannot spend an unbounded amount of
     * host-thread time counting matches.
     */
    searchSync(query, limit, options, degraded, signal) {
        // Read through a function so control-flow narrowing cannot assume the
        // signal stays un-aborted while the synchronous query runs.
        const isAborted = () => signal !== undefined && signal.aborted;
        if (isAborted())
            throw abortError();
        if (this.db === null)
            return emptySearchResult();
        const effective = degraded ? budgetedSearchOptions(options) : options;
        try {
            const result = searchContent(this.db, query, limit, effective);
            // The in-process call cannot be interrupted mid-query; at least never
            // return a result to a caller that already went away.
            if (isAborted())
                throw abortError();
            if (!degraded)
                return result;
            return { ...result, warnings: [...new Set(['content-search-in-process', ...result.warnings])] };
        }
        catch (error) {
            if (error instanceof DOMException && error.name === 'AbortError')
                throw error;
            this.state.error = messageOf(error);
            return emptySearchResult();
        }
    }
}
/** DOMException thrown when a caller aborts one content search. */
function abortError() {
    return new DOMException('The operation was aborted', 'AbortError');
}
/** Deterministic cache key for one search: query, limit and normalized options. */
function searchCacheKey(query, limit, options) {
    const entries = [];
    const record = options;
    for (const key of Object.keys(record).sort()) {
        if (key === 'signal' || key === 'isCancelled' || key === 'degrade' || key === 'scanBudget')
            continue;
        entries.push([key, record[key]]);
    }
    return JSON.stringify([query, limit, entries]);
}
/** A structured-cloneable copy of search options (drop hooks/abort handles). */
function workerSearchOptions(options) {
    const copy = { ...options };
    delete copy.signal;
    delete copy.isCancelled;
    delete copy.degrade;
    delete copy.scanBudget;
    return copy;
}
/** Default deadline for one worker query. */
const WORKER_TIMEOUT_MS = 5_000;
/** Counting cap used by the rare in-process fallback. */
const IN_PROCESS_COUNT_LIMIT = 200;
/** Tighten a query for the in-process fallback: bounded counting only. */
function budgetedSearchOptions(options) {
    return {
        ...options,
        count: options.count === 'none' ? 'none' : 'bounded',
        countLimit: Math.min(options.countLimit ?? IN_PROCESS_COUNT_LIMIT, IN_PROCESS_COUNT_LIMIT),
    };
}
/** Whether a value looks like a complete worker search result. */
function isContentSearchResult(value) {
    if (typeof value !== 'object' || value === null)
        return false;
    const record = value;
    if (!Array.isArray(record.hits) || !Array.isArray(record.warnings))
        return false;
    const count = record.count;
    if (typeof count !== 'object' || count === null)
        return false;
    const kind = count.kind;
    return kind === 'exact' || kind === 'bounded' || kind === 'unknown';
}
/** Result for a failed worker query; carries an explicit error code. */
function workerFailureResult(error) {
    return { hits: [], count: { value: 0, kind: 'unknown' }, warnings: [error], error };
}
/** Result used when a content query could not run at all. */
function emptySearchResult(warnings = []) {
    return { hits: [], count: { value: 0, kind: 'unknown' }, warnings };
}
/**
 * Locate complete Zstandard frames without decompressing their blocks. DSH
 * session logs are append-only concatenated frames, so this is what makes a
 * tail refresh possible: only complete frames may be decoded and only their
 * end offset may be persisted.
 */
function scanZstdFrames(buffer) {
    const frames = [];
    let offset = 0;
    while (offset < buffer.length) {
        const start = offset;
        if (buffer.length - offset < 4)
            return { frames, tornStart: start };
        if (buffer.readUInt32LE(offset) !== ZSTD_MAGIC)
            throw new Error('invalid zstd frame magic');
        offset += 4;
        if (offset === buffer.length)
            return { frames, tornStart: start };
        const descriptor = buffer.readUInt8(offset);
        offset += 1;
        if ((descriptor & 0x18) !== 0)
            throw new Error('reserved zstd frame-header bit');
        const contentSizeFlag = descriptor >>> 6;
        const singleSegment = (descriptor & 0x20) !== 0;
        const checksum = (descriptor & 0x04) !== 0;
        const dictionaryFlag = descriptor & 0x03;
        const dictionaryBytes = dictionaryFlag === 3 ? 4 : dictionaryFlag;
        const contentSizeBytes = contentSizeFlag === 0 ? (singleSegment ? 1 : 0) : 1 << contentSizeFlag;
        const remainingHeaderBytes = (singleSegment ? 0 : 1) + dictionaryBytes + contentSizeBytes;
        if (buffer.length - offset < remainingHeaderBytes)
            return { frames, tornStart: start };
        offset += remainingHeaderBytes;
        for (;;) {
            if (buffer.length - offset < 3)
                return { frames, tornStart: start };
            const blockHeader = buffer.readUIntLE(offset, 3);
            offset += 3;
            const lastBlock = (blockHeader & 1) !== 0;
            const blockType = (blockHeader >>> 1) & 0x03;
            const blockSize = blockHeader >>> 3;
            if (blockType === 0x03)
                throw new Error('reserved zstd block type');
            const payloadBytes = blockType === 0x01 ? 1 : blockSize;
            if (buffer.length - offset < payloadBytes)
                return { frames, tornStart: start };
            offset += payloadBytes;
            if (lastBlock)
                break;
        }
        if (checksum) {
            if (buffer.length - offset < 4)
                return { frames, tornStart: start };
            offset += 4;
        }
        frames.push({ start, end: offset });
    }
    return { frames };
}
/**
 * Read one unsigned SQLite varint (FTS5 structure records only ever carry
 * small level/segment counts, so a 32-bit result is enough).
 * @returns the value and the offset just past it, or null on a truncated blob.
 */
function readFtsVarint(data, start) {
    let value = 0;
    let shift = 0;
    for (let offset = start; offset < data.length && shift < 32; shift += 7) {
        const byte = data[offset++];
        value |= (byte & 0x7f) << shift;
        if ((byte & 0x80) === 0)
            return { value, next: offset };
    }
    return null;
}
/**
 * Exact FTS5 segment count from the serialized structure record, or 0 when the
 * table has no structure record yet, or null when the blob does not decode.
 * Layout (SQLite fts5_index.c): 4-byte configuration cookie, an optional
 * 4-byte V2 marker for contentless_delete tables, then varint nLevel and
 * varint nSegment. The row id (10) and this prefix are stable across SQLite
 * releases; a future change only degrades diagnostics/merge gating, never
 * query correctness.
 */
function ftsStructureSegments(block) {
    if (!(block instanceof Uint8Array))
        return 0;
    let offset = 4;
    if (block.length >= 8 && block[4] === 0xff && block[5] === 0x00 && block[6] === 0x00 && block[7] === 0x01)
        offset = 8;
    const level = readFtsVarint(block, offset);
    if (level === null)
        return null;
    const segments = readFtsVarint(block, level.next);
    if (segments === null)
        return null;
    return segments.value;
}
/** Read one byte range of a file without loading the rest of it. */
async function readFileRegion(path, start, end) {
    if (end <= start)
        return Buffer.alloc(0);
    const handle = await open(path, 'r');
    try {
        const length = end - start;
        const buffer = Buffer.allocUnsafe(length);
        let filled = 0;
        while (filled < length) {
            const result = await handle.read(buffer, filled, length - filled, start + filled);
            if (result.bytesRead <= 0)
                break;
            filled += result.bytesRead;
        }
        return filled === length ? buffer : buffer.subarray(0, filled);
    }
    finally {
        await handle.close();
    }
}
/** Read one small text file; undefined on any error (non-Linux hosts). */
function readTextFile(path) {
    try {
        return readFileSync(path, 'utf8').trim();
    }
    catch {
        return undefined;
    }
}
/** Status of the first battery reported by sysfs, when the host has one. */
function firstBatteryStatus() {
    try {
        const entries = readdirSync('/sys/class/power_supply');
        for (const entry of entries) {
            if (!entry.startsWith('BAT'))
                continue;
            const status = readTextFile('/sys/class/power_supply/' + entry + '/status');
            if (status !== undefined)
                return status;
        }
    }
    catch { /* no sysfs battery: a desktop or a non-Linux host */ }
    return undefined;
}
/** Pressure thresholds above which a background build slows down. */
const LOAD_PER_CPU_BUSY = 0.9;
const IO_PRESSURE_BUSY = 30;
const CPU_PRESSURE_BUSY = 60;
/**
 * Decide whether background content work should throttle. Pure so the policy
 * can be tested without touching /proc or /sys.
 * @param input - sampled loadavg, CPU count, PSI files and battery status.
 * @returns the verdict plus the reason codes that triggered it.
 */
export function adaptivePressure(input) {
    const reasons = [];
    const load = Number((input.loadavg ?? '').split(' ')[0] ?? '');
    if (Number.isFinite(load) && input.cpuCount > 0 && load / input.cpuCount >= LOAD_PER_CPU_BUSY)
        reasons.push('load');
    const io = pressureAvg60(input.ioPressure);
    if (io !== null && io >= IO_PRESSURE_BUSY)
        reasons.push('io-pressure');
    const cpu = pressureAvg60(input.cpuPressure);
    if (cpu !== null && cpu >= CPU_PRESSURE_BUSY)
        reasons.push('cpu-pressure');
    if ((input.batteryStatus ?? '').toLowerCase() === 'discharging')
        reasons.push('battery');
    return { busy: reasons.length > 0, reasons };
}
/** The avg60 percentage from one PSI file, or null when absent/unparseable. */
function pressureAvg60(text) {
    if (text === undefined || text === '')
        return null;
    const match = /(?:^|\n)some\b.*?avg60=([0-9.]+)/.exec(text);
    if (match?.[1] === undefined)
        return null;
    const value = Number(match[1]);
    return Number.isFinite(value) ? value : null;
}
function dshHome() {
    return process.env.DSH_HOME || join(homedir(), '.dsh');
}
/** Archived session ids recorded by the Workspace registry; empty when absent. */
async function archivedSessionIds() {
    return archivedSessionIdsSync();
}
/**
 * Synchronous variant of {@link archivedSessionIds} for diagnostics: the
 * Workspace registry file is small, and status must answer the archived count
 * even before the first asynchronous session pass.
 */
function archivedSessionIdsSync() {
    try {
        const raw = readFileSync(join(dshHome(), 'storages', 'workspace.json'), 'utf8');
        const parsed = JSON.parse(raw);
        const ids = parsed.global?.archivedSessionIds;
        return new Set(Array.isArray(ids) ? ids.filter((id) => typeof id === 'string') : []);
    }
    catch {
        return new Set();
    }
}
/** Conversation node key format used by the host DOM (`${kind.length}:${kind}${id}`). */
function conversationNodeKey(kind, id) {
    return `${kind.length}:${kind}${id}`;
}
/** The normalized URL plus its identity hash. */
function urlIdentity(raw) {
    const ref = urlRef(raw);
    const target = normalizeUrl(raw);
    return { ref, target, sha256: createHash('sha256').update(target).digest('hex') };
}
/** Longest `refs.meta` JSON string this release writes. */
const REF_META_LIMIT = 400;
/** Bounded JSON metadata column for one ref. */
function refMeta(value) {
    const text = JSON.stringify(value);
    return text.length > REF_META_LIMIT ? `${text.slice(0, REF_META_LIMIT - 3)}...` : text;
}
/** Whether a stored ref meta JSON already carries the lazy missing marker. */
function refMetaMissing(meta) {
    if (meta === null || meta === '')
        return false;
    try {
        const parsed = JSON.parse(meta);
        return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
            && parsed.missing === true;
    }
    catch {
        return false;
    }
}
/**
 * Merge the lazy missing marker into one ref's stored meta JSON. The marker is
 * written first and optional metadata is dropped as needed, so a bounded column
 * never truncates it into unparseable JSON.
 */
function markRefMeta(previous) {
    const extras = new Map();
    if (previous !== null) {
        try {
            const parsed = JSON.parse(previous);
            if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
                for (const [key, value] of Object.entries(parsed)) {
                    if (key !== 'missing' && key !== 'missingAt')
                        extras.set(key, value);
                }
            }
        }
        catch { /* only the marker survives */ }
    }
    const entries = [...extras.entries()];
    for (let keep = entries.length; keep >= 0; keep--) {
        const text = JSON.stringify({ missing: true, missingAt: Date.now(), ...Object.fromEntries(entries.slice(0, keep)) });
        if (text.length <= REF_META_LIMIT)
            return text;
    }
    return JSON.stringify({ missing: true, missingAt: Date.now() });
}
/** Map raw symbol rows to CodeSymbol values, dropping malformed rows. */
function toSymbols(rows) {
    const symbols = [];
    for (const row of rows) {
        if (typeof row.name !== 'string' || row.name === '' || typeof row.line !== 'number')
            continue;
        const kind = decodeSymbolKind(row.kind);
        if (kind === undefined)
            continue;
        const symbol = { name: row.name, kind, line: row.line, language: decodeSymbolLanguage(row.language) };
        if (typeof row.scope === 'string' && row.scope !== '')
            symbol.scope = row.scope;
        symbols.push(symbol);
    }
    return symbols;
}
/** Path stored behind a file document key ("file:<path>"), or null. */
function docKeyPath(key) {
    return key.startsWith('file:') ? key.slice(5) : null;
}
const WINDOWS_PATHS = process.platform === 'win32';
/** Whether one table has every required column (schema probes only). */
function tableHasColumn(db, table, required) {
    try {
        const columns = new Set(db.prepare(`PRAGMA table_info(${table})`).all()
            .map(column => column.name)
            .filter((name) => typeof name === 'string'));
        return required.every(name => columns.has(name));
    }
    catch {
        return false;
    }
}
/**
 * Whether an already-versioned database has the exact v4 path-normalized
 * shape. Version alone is not enough: a v3 database whose `user_version` was
 * bumped (or a v4 file damaged by a partial migration/drop) would otherwise
 * fail halfway through the first write. A shape mismatch rebuilds, never
 * migrates.
 */
function hasV4Shape(db) {
    return tableHasColumn(db, 'paths', ['id', 'path'])
        && tableHasColumn(db, 'docs_meta', ['rowid', 'path_id', 'mtime', 'kind_id', 'node_key', 'format', 'session_key'])
        && tableHasColumn(db, 'symbols', ['path_id', 'name', 'kind', 'line', 'language', 'scope'])
        // The v3 spellings must be gone: their presence means an unmigrated file.
        && !tableHasColumn(db, 'docs_meta', ['doc_key'])
        && !tableHasColumn(db, 'docs_meta', ['path'])
        && !tableHasColumn(db, 'docs_meta', ['kind']);
}
/**
 * Canonical real path so every comparison uses one spelling: a symlinked
 * temporary directory (`/var` → `/private/var` on macOS), a Windows short
 * name (`RUNNER~1`) or a differently-cased drive path cannot make the same
 * file look like two different files. A missing target (deleted file, dangling
 * symlink) falls back to a lexical `resolve`, which keeps lookups usable
 * without inventing a match.
 */
function canonicalFsPath(path) {
    if (typeof path !== 'string' || path === '')
        return '';
    try {
        return realpathSync.native(path);
    }
    catch { /* missing target: compare lexically */ }
    try {
        return resolve(path);
    }
    catch {
        return path;
    }
}
/** Slash-normalized path for comparison; Windows folds case like the filesystem. */
function comparablePath(path) {
    const slashed = path.replace(/\\/g, '/');
    const trimmed = slashed.length > 1 ? slashed.replace(/\/+$/, '') : slashed;
    const normalized = trimmed === '' ? '/' : trimmed;
    return WINDOWS_PATHS ? normalized.toLowerCase() : normalized;
}
/** Whether `target` is `root` itself or lives below it (filesystem comparison rules). */
function pathUnderRoot(root, target) {
    const normalizedRoot = comparablePath(root);
    if (normalizedRoot === '')
        return false;
    const normalizedTarget = comparablePath(target);
    if (normalizedTarget === normalizedRoot)
        return true;
    if (normalizedRoot === '/')
        return normalizedTarget.startsWith('/');
    return normalizedTarget.startsWith(normalizedRoot + '/');
}
/**
 * Merge a JSON patch into one bounded refs.meta value. The lazy missing marker
 * is always preserved, patch fields rank before older extras when the column
 * limit forces something out, and null means "does not fit; leave the row
 * alone" so the column never holds unparseable truncated JSON.
 */
function mergeRefMeta(previous, entries) {
    const marker = new Map();
    const older = new Map();
    if (previous !== null && previous !== '') {
        try {
            const parsed = JSON.parse(previous);
            if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
                for (const [key, value] of Object.entries(parsed)) {
                    if (key === 'missing' || key === 'missingAt')
                        marker.set(key, value);
                    else
                        older.set(key, value);
                }
            }
        }
        catch { /* unreadable metadata gives way to the patch */ }
    }
    const patched = [];
    for (const [key, value] of entries) {
        if (key === 'missing' || key === 'missingAt')
            continue;
        older.delete(key);
        patched.push([key, value]);
    }
    const previousExtras = [...older.entries()];
    for (let keep = previousExtras.length; keep >= 0; keep--) {
        const merged = {};
        for (const [key, value] of marker)
            merged[key] = value;
        for (const [key, value] of patched)
            merged[key] = value;
        for (const [key, value] of previousExtras.slice(0, keep))
            merged[key] = value;
        const text = JSON.stringify(merged);
        if (text.length <= REF_META_LIMIT)
            return text;
    }
    return null;
}
/**
 * Extract the non-session-event evidence refs carried by one session log event:
 * `web_search`/`web_fetch` URLs (from `data.meta`), spill locators (from the
 * tool-result text notice) and attachment digests (from user message blocks).
 * Session-event refs are added by the caller for events that became documents.
 * @param event - parsed session event line.
 * @param sessionId - owning session.
 * @param messageId - message/call id the occurrence belongs to.
 * @param seq - event sequence (the line ordinal minus the header line).
 * @returns ref rows ready for `refs` (deduplication happens at insert time).
 */
export function extractEvidenceRefs(event, sessionId, messageId, seq) {
    const out = [];
    const data = event.data ?? {};
    if (event.type === 'tool/result') {
        const message = (data.message ?? {});
        const meta = (data.meta ?? {});
        const sources = Array.isArray(meta.sources) ? meta.sources : [];
        for (const source of sources) {
            if (typeof source !== 'object' || source === null)
                continue;
            const record = source;
            if (typeof record.url !== 'string' || record.url === '')
                continue;
            const identity = urlIdentity(record.url);
            out.push({
                refKey: identity.ref, kind: 'url', target: identity.target, sha256: identity.sha256,
                sessionId, messageId, seq: null, origin: 'web_search',
                title: typeof record.title === 'string' ? record.title.slice(0, 200) : null,
                bytes: null,
                meta: refMeta({ snippet: typeof record.snippet === 'string' ? record.snippet.slice(0, 200) : undefined, publishedAt: record.publishedAt }),
            });
        }
        if (typeof meta.url === 'string' && meta.url !== '') {
            const identity = urlIdentity(meta.url);
            out.push({
                refKey: identity.ref, kind: 'url', target: identity.target, sha256: identity.sha256,
                sessionId, messageId, seq: null, origin: 'web_fetch',
                title: typeof meta.title === 'string' ? meta.title.slice(0, 200) : null,
                bytes: null,
                meta: refMeta({ statusCode: meta.statusCode, truncated: meta.truncated }),
            });
        }
        const content = message.content;
        if (Array.isArray(content)) {
            const text = content
                .filter((block) => typeof block === 'object' && block !== null
                && block.type === 'text'
                && typeof block.text === 'string')
                .map(block => block.text)
                .join('\n');
            const locator = /Full formatted result stored at:\s*(\S+?)\.?\s*Use read/.exec(text)?.[1];
            if (locator !== undefined) {
                const bytes = Number(/Omitted (\d+) bytes/.exec(text)?.[1] ?? '');
                out.push({
                    refKey: spillRef({ path: locator, sessionId, seq }), kind: 'spill', target: locator, sha256: null,
                    sessionId, messageId, seq, origin: 'spill', title: null,
                    bytes: Number.isFinite(bytes) ? bytes : null,
                    meta: null,
                });
            }
        }
        return out;
    }
    if (event.type === 'user/message' && Array.isArray(data.content)) {
        for (const block of data.content) {
            if (typeof block !== 'object' || block === null)
                continue;
            const record = block;
            if (record.type !== 'image' && record.type !== 'file')
                continue;
            const attachment = (record.attachment ?? {});
            const id = typeof attachment.attachmentId === 'string' ? attachment.attachmentId : '';
            const match = /^sha256:([0-9a-f]{64})$/.exec(id);
            if (match === null)
                continue;
            const sha256 = match[1];
            out.push({
                refKey: attachmentRef({ sha256 }), kind: 'attachment', target: sha256, sha256,
                sessionId, messageId, seq: null, origin: 'attachment',
                title: typeof attachment.name === 'string' ? attachment.name.slice(0, 200) : (typeof attachment.mediaType === 'string' ? attachment.mediaType : null),
                bytes: typeof attachment.bytes === 'number' ? attachment.bytes : null,
                meta: refMeta({ mediaType: attachment.mediaType, width: attachment.width, height: attachment.height }),
            });
        }
    }
    return out;
}
function messageText(event, includeReasoning = false) {
    if (event.type !== 'user/message' && event.type !== 'assistant/message')
        return undefined;
    const data = event.data ?? {};
    if (event.type === 'user/message') {
        const source = (data.source ?? {});
        if (source.kind === 'time-context')
            return undefined;
    }
    const message = (data.message ?? {});
    const content = event.type === 'user/message' ? data.content : message.content;
    if (!Array.isArray(content))
        return undefined;
    const blocks = content.filter((block) => typeof block === 'object' && block !== null
        && typeof block.type === 'string'
        && typeof block.text === 'string');
    const text = blocks.filter(block => block.type === 'text').map(block => block.text).join('\n').trim();
    const reasoning = includeReasoning
        ? blocks.filter(block => block.type === 'reasoning' || block.type === 'thinking').map(block => block.text).join('\n').trim()
        : '';
    if (text === '' && reasoning === '')
        return undefined;
    // Final answer first: the 8 KB body cap must not let a long reasoning trace
    // evict the answer itself. Reasoning follows for opt-in search only.
    const body = [text, reasoning].filter(part => part !== '').join('\n');
    const titleText = text !== '' ? text : reasoning;
    const id = event.type === 'user/message' ? String(data.id ?? '') : String(message.id ?? '');
    const safeId = id || `seq-${String(data.seq ?? '')}`;
    let nodeKey = null;
    if (event.type === 'user/message' && id !== '') {
        nodeKey = conversationNodeKey('input-message', id);
    }
    else if (event.type === 'assistant/message') {
        const turn = Number(data.turn);
        const step = Number(data.step);
        if (Number.isInteger(turn) && Number.isInteger(step))
            nodeKey = conversationNodeKey('assistant-step', `${turn}:${step}`);
    }
    return { text: body, titleText, id: safeId, nodeKey };
}
async function sessionFiles(roots) {
    const out = [];
    const walk = async (root, depth) => {
        if (depth > 4)
            return;
        let entries;
        try {
            entries = await readdir(root, { withFileTypes: true });
        }
        catch {
            return;
        }
        for (const entry of entries) {
            const path = join(root, entry.name);
            if (entry.isDirectory()) {
                await walk(path, depth + 1);
                continue;
            }
            if (!entry.isFile() || !entry.name.endsWith('.v4.jsonl.zstd'))
                continue;
            try {
                out.push({ path, mtime: (await stat(path)).mtimeMs });
            }
            catch { /* ignore */ }
        }
    };
    for (const root of roots)
        await walk(root, 0);
    out.sort((a, b) => b.mtime - a.mtime);
    return out;
}
function contentSkipPath(path, excludes) {
    const normalized = path.replace(/\\/g, '/');
    // The plugin's own session/config tree is never content.
    if (normalized === '/.dsh' || normalized.includes('/.dsh/'))
        return true;
    if (excludes.length === 0)
        return false;
    const lower = normalized.toLowerCase();
    const segments = lower.split('/');
    for (const raw of excludes) {
        const needle = raw.trim().toLowerCase();
        if (needle === '')
            continue;
        if (needle.includes('/')) {
            if (lower.includes(needle))
                return true;
            continue;
        }
        if (segments.includes(needle))
            return true;
    }
    return false;
}
function messageOf(error) {
    return error instanceof Error ? error.message : String(error);
}
/**
 * Whether a refresh failed only because the engine started a new scan. The
 * engine dump cursor belongs to one snapshot generation, so a rebuild in flight
 * makes the current refresh unanswerable; the database itself is still valid.
 */
function isEngineRescanError(error) {
    return error instanceof Error && error.message.includes('engine re-scan started');
}
//# sourceMappingURL=content.js.map