/**
 * Optional HTTP surface for the Web GUI panel.
 *
 * The panel is a browser overlay (client.js) and cannot call the stdio engine
 * directly, so the host exposes exact routes on the Web server:
 *
 *   POST /dsh-locator/search   { query, limit, offset, sort, desc, ... }
 *   GET  /dsh-locator/search?q=...&limit=...&offset=...&mode=names|content|count&json=1
 *   POST /dsh-locator/status   {}
 *   POST /dsh-locator/combined { query, limit, contentLimit, compact, ... }
 *
 * 0.23.0 adds a versioned AI-first face that answers the shared agent-core
 * envelope (apiVersion/ok/tool/items/page/error) and shares the same trust
 * fence:
 *
 *   POST /dsh-locator/v1/find   { query, mode, kinds, where, scope, limit, cursor, ... }
 *   POST /dsh-locator/v1/read   { ref | refs[] | path, line, window, as, maxBytes }
 *   POST /dsh-locator/v1/status { detail: brief|full }
 *
 * The /v1 handlers are thin adapters over the exact tool factories the host
 * registers (makeAgentFindTool / makeAgentReadTool / makeAgentStatusTool), so
 * there is no second search implementation. The HTTP API has no caller
 * session identity: find is files-only and hides session rows, read accepts
 * only file refs and absolute paths, and admin is never exposed. The legacy
 * /search route is unchanged; /content and /content/rebuild are deprecated
 * (kept through 0.24.x, planned for removal in 0.25.0).
 *
 * **Method contract, per route.** `/dsh-locator/search` accepts both POST and
 * GET on purpose: the panel keeps the POST JSON-body contract, while scripts and
 * other tools get a plain, citable GET query API (Everything-style HTTP) behind
 * the exact same trust fence, the same auth policy and the same same-origin
 * check. Every other route is POST-only and requires `application/json` (415
 * otherwise); GET carries its parameters in the query string, ignores a request
 * body, and needs no content-type. `json=1` is accepted on GET for historical
 * compatibility with the documented curl examples — every response on every
 * route is already JSON.

 * Security is fail-closed. The routes only exist when the host's `connection`
 * service — the browser authentication + Host/Origin trust fence — is
 * available, so a profile without it mounts no locator HTTP surface at all.
 * Every request then asks that service for a rejection first; if the service
 * disappeared or its check fails, the route answers 503 instead of allowing
 * the call. On top of that fence each request must be a `POST` with an
 * `application/json` content type (415 otherwise), the body is capped at
 * 64 KiB, and a cross-site `Origin`/`Sec-Fetch-Site` marker is refused locally
 * as defense in depth.
 *
 * Registration is optional: headless and TUI profiles have no `webServer`
 * service, and the plugin still works there through its tools.
 * @module dsh-locator/http
 */
import type { Context } from '@deepseek-ai/cordis';
import type { IncomingHttpHeaders } from 'node:http';
import type { LocatorRuntime } from './runtime.ts';
import type { ContentIndex } from './content.ts';
import { type Scope } from './scope.ts';
/**
 * Mount the panel's routes when this profile runs a Web server **and** the
 * host connection trust fence. Without `connection` no route is registered:
 * an unauthenticated locator HTTP surface is never exposed.
 * @param ctx - plugin context.
 * @param rt - locator runtime backing the name search.
 * @param content - content index, when enabled.
 * @param ensure - lazy content boot hook.
 */
/** Optional capability adapter handlers for the panel's capability view. */
export interface CapabilityHttpHandlers {
    search: (intent: string, limit?: number) => Promise<unknown>;
    preflight: (capability: string, args?: Record<string, unknown>) => Promise<unknown>;
}
/** Optional /combined behavior knobs (0.20.0); every field is additive. */
export interface CombinedHttpOptions {
    /** Character budget for one /combined response; 0/undefined keeps it unbudgeted. */
    combinedBudgetChars?: number;
    /** Parallel stat/hash enrichment limit for /combined. */
    combinedEnrichConcurrency?: number;
    /** Maximum files hashed per /combined response; 0 disables hashes. */
    combinedHashMaxHits?: number;
    /** Freshness-cache lifetime for /combined enrichment, in ms (0 disables). */
    combinedCacheTtlMs?: number;
}
/** Options for {@link registerHttp}. */
export interface HttpOptions extends CombinedHttpOptions {
    connectionOptional?: boolean;
}
export declare function registerHttp(ctx: Context, rt: LocatorRuntime, content?: ContentIndex, ensure?: () => void, options?: HttpOptions, capabilities?: CapabilityHttpHandlers, scope?: Scope): void;
/**
 * The exact JSON media type required by every locator route. A charset or any
 * other parameter is tolerated (`application/json; charset=utf-8`), any other
 * essence (including `text/plain` and a missing header) is not.
 * @param value - the raw `content-type` header value.
 */
export declare function isJsonContentType(value: string | string[] | undefined): boolean;
/**
 * The local same-origin fence, defense in depth behind the host connection
 * check. A `Sec-Fetch-Site: cross-site` marker is refused; when a browser
 * attaches an `Origin`, it must name this listener's own authority. Requests
 * without browser markers (CLI clients) pass: they are already gated by
 * authentication.
 * @param headers - request headers.
 * @returns 403 when the request is provably cross-site, else undefined.
 */
export declare function originRejection(headers: IncomingHttpHeaders): 403 | undefined;
/**
 * Read-only 0.20.0 content diagnostics (coverage/db bytes/refresh mode) as an
 * optional nested block. The call is O(1) and must never fail the status route.
 * @param content - the content store.
 * @returns `{ diagnostics }` or an empty object.
 */
export declare function contentDiagnostics(content: ContentIndex): Record<string, unknown>;
//# sourceMappingURL=http.d.ts.map