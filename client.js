window.__ModuleLoader__.load({
  id: 'dsh-locator',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } = React

    // ── shared overlay state ────────────────────────────────────────────────
    function createStore() {
      const listeners = new Set()
      let open = false
      return {
        isOpen: () => open,
        subscribe(listener) {
          listeners.add(listener)
          return () => listeners.delete(listener)
        },
        set(next) {
          if (next === open) return
          open = next
          for (const listener of listeners) listener()
        },
        toggle() {
          this.set(!open)
        },
      }
    }
    const store = createStore()

    // Transient feedback used after the panel closes (a jump keeps the panel
    // closed, so the panel-local toast would never be seen).
    function createNoticeStore() {
      const listeners = new Set()
      let text = ''
      let timer = 0
      return {
        get: () => text,
        subscribe(listener) {
          listeners.add(listener)
          return () => listeners.delete(listener)
        },
        show(next) {
          text = next
          for (const listener of listeners) listener()
          clearTimeout(timer)
          timer = setTimeout(() => { text = ''; for (const listener of listeners) listener() }, 3200)
        },
      }
    }
    const notices = createNoticeStore()
    function showNotice(text) { notices.show(text) }
    function Notice() {
      const text = useSyncExternalStore(notices.subscribe, notices.get, notices.get)
      return text === '' ? null : h('div', { className: 'dsh-locator-notice', role: 'status' }, text)
    }

    function useOpen() {
      return useSyncExternalStore(store.subscribe, store.isOpen, store.isOpen)
    }

    // ── styles ──────────────────────────────────────────────────────────────
    const NS = 'dsh-locator'
    const CSS = `
.dsh-locator-overlay{position:fixed;inset:0;z-index:80;display:flex;align-items:flex-start;justify-content:center;
  padding:max(9vh,64px) 16px 16px;background:var(--dsw-alias-bg-mask-1,rgba(15,17,21,.38));color-scheme:light dark}
.dsh-locator-panel{display:flex;flex-direction:column;width:min(920px,94vw);max-height:min(76vh,720px);overflow:hidden;
  border-radius:var(--dsw-radius-lg,14px);border:1px solid var(--dsw-alias-border-base,rgba(120,125,135,.28));
  background:var(--dsw-alias-bg-base,#fff);box-shadow:0 24px 64px rgba(0,0,0,.28);font:13px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;
  animation:dsh-locator-in 120ms ease-out}
@keyframes dsh-locator-in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.dsh-locator-panel{animation:none}}
.dsh-locator-head{display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid var(--dsw-alias-border-base,rgba(120,125,135,.2))}
.dsh-locator-glyph{font-size:15px;opacity:.7}
.dsh-locator-input{flex:1;min-width:0;border:0;outline:0;background:transparent;color:inherit;font:inherit;font-size:14px;padding:2px 0}
.dsh-locator-kbd{border:1px solid var(--dsw-alias-border-base,rgba(120,125,135,.35));border-radius:6px;padding:1px 6px;font-size:11px;opacity:.6;white-space:nowrap}
.dsh-locator-close{border:0;background:transparent;color:inherit;opacity:.55;cursor:pointer;font-size:16px;padding:2px 4px;border-radius:6px}
.dsh-locator-close:hover{opacity:.9;background:var(--dsw-alias-interactive-bg-hover,rgba(120,125,135,.12))}
.dsh-locator-bar{display:flex;align-items:center;gap:12px;padding:7px 14px;border-bottom:1px solid var(--dsw-alias-border-base,rgba(120,125,135,.16));
  font-size:12px;flex-wrap:wrap}
.dsh-locator-check{display:inline-flex;align-items:center;gap:5px;cursor:pointer;user-select:none;white-space:nowrap}
.dsh-locator-check.disabled{opacity:.45;cursor:not-allowed}
.dsh-locator-count{opacity:.55;font-variant-numeric:tabular-nums}
.dsh-locator-bar .grow{flex:1}
.dsh-locator-sort{border:1px solid var(--dsw-alias-border-base,rgba(120,125,135,.3));border-radius:6px;background:transparent;color:inherit;font:inherit;font-size:11.5px;padding:2px 4px}
.dsh-locator-dirbtn{border:1px solid var(--dsw-alias-border-base,rgba(120,125,135,.3));border-radius:6px;background:transparent;color:inherit;font:inherit;font-size:11.5px;padding:2px 6px;cursor:pointer}
.dsh-locator-history{display:flex;align-items:center;gap:6px;padding:5px 14px;border-bottom:1px solid var(--dsw-alias-border-base,rgba(120,125,135,.1));overflow:auto;white-space:nowrap}
.dsh-locator-history-label{font-size:10.5px;opacity:.6;flex:none}
.dsh-locator-chip{display:inline-flex;align-items:center;gap:2px;border:1px solid var(--dsw-alias-border-base,rgba(120,125,135,.25));border-radius:999px;padding:1px 2px 1px 8px;flex:none}
.dsh-locator-chip-go,.dsh-locator-chip-x{border:0;background:transparent;color:inherit;font:inherit;font-size:10.5px;cursor:pointer;padding:1px 3px}
.dsh-locator-chip-x{opacity:.55}
.dsh-locator-filterbar{display:flex;align-items:center;gap:8px;padding:5px 14px;border-bottom:1px solid var(--dsw-alias-border-base,rgba(120,125,135,.1))}
.dsh-locator-filter{flex:1;min-width:0;border:1px solid var(--dsw-alias-border-base,rgba(120,125,135,.2));border-radius:5px;background:transparent;color:inherit;font:inherit;font-size:11.5px;padding:2px 7px}
.dsh-locator-status{margin-left:auto;opacity:.65;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:50%}
.dsh-locator-scroll{overflow:auto;flex:1;min-height:160px}
.dsh-locator-group{display:block;border-bottom:1px solid var(--dsw-alias-border-base,rgba(120,125,135,.12))}
.dsh-locator-grouphead{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:8px;padding:6px 14px;
  font-size:11px;font-weight:500;letter-spacing:.03em;text-transform:uppercase;color:var(--dsw-alias-label-tertiary,rgba(120,125,135,.9));
  background:var(--dsw-alias-menu-group-header-fill,var(--dsw-alias-bg-base,#fff));border-bottom:1px solid var(--dsw-alias-border-base,rgba(120,125,135,.1));
  cursor:default}
.dsh-locator-grouphead .grow{flex:1}
.dsh-locator-groupempty{padding:10px 14px;font-size:12px;opacity:.55}
.dsh-locator-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 12px;align-items:baseline;
  padding:6px 14px;border-bottom:1px solid var(--dsw-alias-border-base,rgba(120,125,135,.07));cursor:pointer;position:relative}
.dsh-locator-row:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(120,125,135,.08))}
.dsh-locator-row.sel{background:var(--dsw-alias-interactive-bg-active,rgba(64,116,255,.12))}
.dsh-locator-row.sel::before{content:'';position:absolute;left:0;top:0;bottom:0;width:2px;background:#4f7cff}
.dsh-locator-rowcontent{padding-top:8px;padding-bottom:8px}
.dsh-locator-title{display:flex;align-items:baseline;gap:7px;min-width:0;font-size:13px}
.dsh-locator-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsh-locator-badge{flex:none;font-size:10px;padding:0 5px;border-radius:4px;background:var(--dsw-alias-bg-layer-2,rgba(120,125,135,.14));opacity:.8;text-transform:uppercase;letter-spacing:.04em}
.dsh-locator-badge.chat{background:rgba(79,124,255,.16);color:var(--dsw-alias-brand-primary,#4f7cff)}
.dsh-locator-snippet{grid-column:1/-1;margin-top:2px;font-size:12.5px;opacity:.85;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;line-height:1.4}
.dsh-locator-path{grid-column:1/-1;font-size:11.5px;opacity:.5;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;direction:rtl;text-align:left}
.dsh-locator-refchip{margin-left:8px;padding:0 6px;border:1px solid rgba(120,125,135,.35);border-radius:6px;background:transparent;color:inherit;font:inherit;font-size:10px;line-height:16px;opacity:.75;cursor:pointer;direction:ltr}
.dsh-locator-refchip-url{max-width:min(240px,40vw);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:bottom;opacity:.65}
.dsh-locator-meta{font-size:11.5px;opacity:.65;white-space:nowrap;font-variant-numeric:tabular-nums;text-align:right}
.dsh-locator-hit{background:rgba(245,158,11,.32);border-radius:2px;color:inherit}
.dsh-locator-empty{padding:36px 16px;text-align:center;opacity:.65;font-size:12.5px;white-space:pre-wrap}
.dsh-locator-empty .dsh-locator-retry{margin-left:8px}
.dsh-locator-foot{display:flex;align-items:center;gap:10px;padding:6px 14px;border-top:1px solid var(--dsw-alias-border-base,rgba(120,125,135,.16));
  font-size:11px;opacity:.7;flex-wrap:wrap}
.dsh-locator-foot .grow{flex:1}
.dsh-locator-toast{color:var(--dsw-alias-state-success-primary,#2e7d32)}
.dsh-locator-findtoggle{display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;width:28px;height:28px;margin:0;padding:0;border:0;border-radius:7px;
  background:transparent;color:inherit;opacity:.72;cursor:pointer;line-height:1;vertical-align:middle;align-self:center}
.dsh-locator-findtoggle:hover{opacity:1;background:rgba(120,125,135,.14)}
.dsh-locator-findtoggle svg{display:block;width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
body[data-ds-dark-theme] .dsh-locator-panel{box-shadow:0 24px 64px rgba(0,0,0,.6)}
body[data-ds-dark-theme] .dsh-locator-overlay{background:var(--dsw-alias-bg-mask-1,rgba(0,0,0,.55))}
.dsh-locator-target{outline:2px solid rgba(245,158,11,.75);outline-offset:2px;border-radius:6px}
.dsh-locator-notice{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:90;pointer-events:none;
  padding:7px 12px;border-radius:8px;font:12px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;
  background:var(--dsw-alias-bg-layer-2,rgba(30,32,38,.92));color:var(--dsw-alias-label-primary,#fff);
  border:1px solid var(--dsw-alias-border-base,rgba(120,125,135,.3));box-shadow:0 8px 24px rgba(0,0,0,.25);
  animation:dsh-locator-in 120ms ease-out}
::highlight(dsh-locator-find){background-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#f59e0b) 28%,transparent);color:inherit}
::highlight(dsh-locator-find-active){background-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#f59e0b) 50%,transparent);color:inherit;
  text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:2px}
::highlight(dsh-locator-find-scope){background-color:color-mix(in srgb,var(--dsw-alias-bg-document-selection,rgba(90,120,255,.25)) 35%,transparent)}
.dsh-locator-findbar{position:fixed;z-index:70;display:flex;flex-direction:column;width:min(560px,calc(100vw - 24px));
  border:1px solid var(--dsw-alias-border-l2,var(--dsw-alias-border-base,rgba(120,125,135,.28)));
  border-radius:var(--dsw-radius-md,12px);background:var(--dsw-menu-surface-fill,var(--dsw-alias-bg-base,#fff));
  color:var(--dsw-alias-label-primary,inherit);box-shadow:var(--dsw-elevation-prominent,0 12px 32px rgba(0,0,0,.24));
  font:13px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;animation:dsh-locator-in 120ms ease-out}
@media (prefers-reduced-motion:reduce){.dsh-locator-findbar{animation:none}}
.dsh-locator-findbar-main{display:flex;align-items:center;gap:6px;padding:6px 8px}
.dsh-locator-findbar-glyph{font-size:14px;opacity:.6;padding:0 2px}
.dsh-locator-findbar-input{flex:1;min-width:0;border:0;outline:0;background:transparent;color:inherit;font:inherit;font-size:13px;padding:3px 0}
.dsh-locator-findbar-count{font-variant-numeric:tabular-nums;font-size:12px;opacity:.75;white-space:nowrap;min-width:52px;text-align:right}
.dsh-locator-findbar-btn{display:inline-flex;align-items:center;justify-content:center;min-width:26px;height:26px;padding:0 5px;
  border:0;border-radius:6px;background:transparent;color:inherit;cursor:pointer;font:inherit;font-size:13px}
.dsh-locator-findbar-btn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(120,125,135,.14))}
.dsh-locator-findbar-btn:disabled{opacity:.4;cursor:default}
.dsh-locator-findbar-btn[aria-pressed=true]{background:var(--dsw-alias-interactive-bg-active,rgba(64,116,255,.18));
  color:var(--dsw-alias-state-business-primary,#4f7cff)}
.dsh-locator-findbar-opts{display:flex;align-items:center;gap:8px;padding:5px 9px 7px;flex-wrap:wrap;
  border-top:1px solid var(--dsw-alias-border-l1,var(--dsw-alias-border-base,rgba(120,125,135,.16)));font-size:11.5px}
.dsh-locator-findbar-opts select{border:1px solid var(--dsw-alias-border-base,rgba(120,125,135,.3));border-radius:5px;
  background:transparent;color:inherit;font:inherit;font-size:11.5px;padding:1px 3px}
.dsh-locator-findbar-label{display:inline-flex;align-items:center;gap:4px;opacity:.8;white-space:nowrap}
.dsh-locator-findbar-status{display:flex;align-items:center;gap:8px;padding:4px 10px 6px;font-size:11.5px;opacity:.75;flex-wrap:wrap}
.dsh-locator-findbar-status .grow{flex:1}
.dsh-locator-findbar-error{padding:4px 10px 6px;font-size:11.5px;color:var(--dsw-alias-state-error-primary,#d33);
  background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#d33) 9%,transparent)}
.dsh-locator-findbar-chip{display:inline-flex;align-items:center;gap:3px;padding:1px 6px;border-radius:999px;
  background:var(--dsw-alias-bg-layer-2,rgba(120,125,135,.14));font-size:11px;white-space:nowrap}
.dsh-locator-findbar-chip button{border:0;background:transparent;color:inherit;cursor:pointer;padding:0 1px;font:inherit;font-size:12px}
.dsh-locator-findbar kbd{border:1px solid var(--dsw-alias-border-base,rgba(120,125,135,.3));border-radius:4px;padding:0 3px;font-size:10px;opacity:.6}
.dsh-locator-quickswitch{display:flex;align-items:center;gap:8px;padding:6px 14px;font-size:12px;
  border-bottom:1px solid var(--dsw-alias-border-base,rgba(120,125,135,.14));
  background:color-mix(in srgb,var(--dsw-alias-state-business-primary,#4f7cff) 7%,transparent)}
.dsh-locator-quickswitch[data-quick-switch=invalid]{background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#d33) 8%,transparent);
  color:var(--dsw-alias-state-error-primary,#c62828)}
.dsh-locator-quickswitch-text{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsh-locator-evidence{border-top:1px solid var(--dsw-alias-border-base,rgba(120,125,135,.2));padding:8px 14px;font-size:12px;
  max-height:min(34vh,260px);overflow:auto;background:var(--dsw-alias-bg-layer-2,rgba(120,125,135,.05))}
.dsh-locator-evidence-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.dsh-locator-evidence-head .grow{flex:1}
.dsh-locator-evidence-title{font-weight:500;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:46%}
.dsh-locator-fresh{flex:none;font-size:10.5px;line-height:16px;padding:0 6px;border-radius:999px;
  background:var(--dsw-alias-bg-layer-2,rgba(120,125,135,.16));text-transform:lowercase}
.dsh-locator-fresh-fresh{color:var(--dsw-alias-state-success-primary,#2e7d32);background:rgba(46,125,50,.14)}
.dsh-locator-fresh-stale{color:var(--dsw-alias-state-warn-primary,#b45309);background:rgba(180,83,9,.16)}
.dsh-locator-fresh-missing{color:var(--dsw-alias-state-error-primary,#c62828);background:rgba(198,40,40,.16)}
.dsh-locator-fresh.denied{color:var(--dsw-alias-state-error-primary,#c62828)}
.dsh-locator-badge-deny{background:rgba(198,40,40,.16);color:var(--dsw-alias-state-error-primary,#c62828)}
.dsh-locator-evidence-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:4px 16px;margin-top:6px}
.dsh-locator-evidence-field{display:flex;gap:6px;min-width:0}
.dsh-locator-evidence-label{opacity:.55;flex:none}
.dsh-locator-evidence-value{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsh-locator-evidence-hint{margin-top:6px;opacity:.7}
`
    function ensureStyles() {
      if (typeof document === 'undefined') return
      if (document.querySelector('style[data-plugin-css="' + NS + '"]') !== null) return
      const tag = document.createElement('style')
      tag.dataset.plugin = NS
      tag.dataset.pluginCss = NS
      tag.textContent = CSS
      document.head.appendChild(tag)
    }

    // ── transport ───────────────────────────────────────────────────────────
    async function post(path, body, signal) {
      const response = await fetch(path, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(body || {}),
        signal,
      })
      const data = await response.json().catch(() => null)
      if (!response.ok || data === null) throw new Error('HTTP ' + response.status)
      if (data.ok === false) throw new Error(typeof data.error === 'string' ? data.error : t('requestFailed'))
      return data
    }

    // ── i18n ────────────────────────────────────────────────────────────────
    const STRINGS = {
      en: {
        scopeContent: 'Content', scopeFiles: 'Files', scopeDirs: 'Folders',
        placeholder: 'Search names, paths, bodies or sessions… e.g. ext:pdf size:>10mb dm:thisweek path:src',
        searchLabel: 'Search files', dialog: 'Local file search', closeTitle: 'Close (Esc)', closeLabel: 'Close',
        sortLabel: 'Sort', sortMtime: 'Modified', sortName: 'Name', sortSize: 'Size', sortPath: 'Path',
        asc: 'Ascending', descOrder: 'Descending',
        groupContent: 'Content', groupFiles: 'Files', groupDirs: 'Folders',
        relevance: 'by relevance', contentBuilding: 'indexing… {files} files / {messages} messages',
        contentProgressFiles: 'indexing… {scanned}/{total} files', contentProgressSessions: 'indexing… {scanned}/{total} sessions',
        contentShort: 'Type at least 3 characters to search bodies and sessions (Ctrl+F handles shorter queries)',
        contentDisabled: 'Content index is disabled (contentIndex: false)',
        contentCapped: 'first {n}', showing: 'first {n}', deduped: '{n} name hits merged into content', loading: 'Searching…',
        emptyQuery: 'Type to search file names, paths, bodies and sessions',
        emptyResults: 'No matches · try fewer scopes or another keyword',
        emptyScopes: 'Select at least one scope (Content, Files, Folders)',
        errorPrefix: 'Search failed: ', retry: 'Retry', indexing: 'indexing, results may be incomplete', requestFailed: 'request failed',
        statusLoading: 'Reading index status…', status: 'Index {entries} entries · {mode} · {roots} roots',
        live: 'live', snapshot: 'snapshot', usn: 'USN',
        copyRef: 'Copy evidence ref', copiedRef: 'Ref copied', urlRefTitle: 'URL ref · {url} · origin {origin}',
        capabilityTab: 'Capabilities', capabilityBack: 'Search', capabilitySearch: 'Find',
        capabilityPlaceholder: 'Find a tool, MCP action or skill… e.g. search files, write a file, run a command',
        capabilityHint: 'Type an intent to search the live tool and skill registries; select a result to preflight it.',
        capabilityGlobalHint: 'Global registry view: preset-scoped tools (such as bash or write) may not appear here.',
        capabilityTotal: 'Matches: {n}', capabilityPreflight: 'Preflight',
        capabilityRisk: 'risk: {level}', capabilityApproval: 'approval: {approval}', capabilityEmpty: 'No matching capability · try another intent',
        capabilityError: 'Capability request failed: ', capabilityPreflightResult: 'Preflight {id} → callable: {value}',
        capabilityPreflightFailed: 'Preflight {id} failed: {error}',
        copiedPath: 'Path copied', revealed: 'Revealed in file manager', opened: 'Opened', inserted: 'Inserted @file',
        insertFailed: 'Insert failed; @file copied', jumped: 'Opened session', jumpFailed: 'Opened the session but could not locate the match',
        footer: '↑↓ select · Enter open/jump · Ctrl+Enter insert @ mention · Ctrl+I evidence · Ctrl+Shift+C copy path · Ctrl+O open · Alt+1–3 scopes · Esc close',
        results: 'content {content} · files {files} · folders {dirs} · {ms} ms',
        launcher: 'Local file search (Ctrl+Shift+F)',
        justNow: 'just now', minutesAgo: '{n} min ago', hoursAgo: '{n} h ago',
        phraseNotFound: 'No match in the conversation (it may not be loaded yet)',
        findOpen: 'Find in conversation', findTitle: 'Find in conversation', findAria: 'Find in conversation',
        findPlaceholder: 'Find in conversation…', findPlaceholderSelection: 'Find in selection…',
        findPrev: 'Previous match (Shift+F3)', findNext: 'Next match (F3)', findClose: 'Close (Esc)',
        findCase: 'Match case', findWhole: 'Whole word', findWrap: 'Wrap around', findReverse: 'Search backwards',
        findMode: 'Mode', modeNormal: 'Normal', modeExtended: 'Extended', modeRegex: 'Regex',
        findScope: 'In selection', findScopeChip: 'selection {n} chars', findSessionChip: 'this conversation',
        findNoMatch: 'No matches', findEmpty: 'Type to find in this conversation',
        findInvalidRegex: 'Invalid regular expression: {message}', findInvalidEscape: 'Invalid extended escape: {token}',
        findTimeout: 'Regex timed out; simplify the expression', findRegexUnavailable: 'Regex search is unavailable here (worker blocked)', findWrappedTop: 'Wrapped to top',
        findWrappedBottom: 'Wrapped to bottom', findNoWrapEnd: 'Reached the last match (wrap is off)',
        findNoWrapStart: 'Reached the first match (wrap is off)', findOlder: 'Load earlier messages and retry',
        findLoadingOlder: 'Loading earlier messages…', findLoadedOnly: 'loaded window only · earlier history not loaded',
        findCapped: 'capped', findCopied: 'Match copied', findSelectionLost: 'Selection expired; searching the whole conversation',
        findNoSession: 'Open a conversation first', findOptions: 'Options',
        findExtendedHelp: 'Extended: \\n \\r \\t \\0 \\xHH \\\\',
        panelTotal: 'selected {index}/{total}', panelRangeAll: 'All indexed', panelRangeSession: 'This conversation',
        panelSessionHint: 'This scope searches indexed session messages only; press Ctrl+F for live in-conversation find',
        panelRegexPaused: 'Content scope paused in regex mode', panelCountBounded: '≥ {n}', panelCountExact: '{n}',
contentWarning: 'Index warning: {list}', contentBudget: 'Content index budget reached; some files are not indexed', contentTooShort: 'Content needs at least 3 characters (use Ctrl+F for shorter searches)', contentTimeout: 'Content search timed out; narrow the query or scope', contentBadChars: 'Content search does not support NUL/control characters',
        shortQueryFallback: 'Approximate results: a 2-character query uses the bounded substring fallback (may be slower or capped)',
        panelCaseShort: 'Aa', panelWholeShort: 'Word', panelModeLabel: 'Mode',
        watchDegraded: 'watcher degraded; periodic refresh active',
        copyAll: 'Copy paths', copiedAll: 'Copied {n} paths',
        contentFullIndex: 'full-index', contentReasoningIndex: 'reasoning-indexed',
        panelFilter: 'Filter loaded results…', filterEmpty: 'No loaded result matches this filter', panelLoadMore: 'Load more', panelHistory: 'Recent searches', panelHistoryClear: 'Clear',
        rootFilter: 'Root', allRoots: 'All roots', exportTitle: 'Export results', exportCsv: 'CSV', exportJson: 'JSON', exportDone: 'Exported', exportFailed: 'Export failed',
        includeArchived: "Archived sessions", contentToolResultsIndex: "tool-results-indexed",
        insertFile: 'Insert @file', insertSession: 'Insert @session mention',
        insertedSession: 'Inserted @session mention', insertSessionFailed: 'Insert failed; @session mention copied',
        mentionUnsupported: 'This path cannot be written as an @file mention; the path was copied',
        copyMarkdown: 'Copy Markdown citation', copiedMarkdown: 'Markdown citation copied', copyRefShort: 'Copy ref',
        evidenceTitle: 'Evidence details', evidenceClose: 'Close evidence details',
        evidenceHint: 'Click a result or press Ctrl+I to inspect its ref, freshness and permissions.',
        evidenceKind: 'Kind', evidenceRef: 'Ref', evidenceTitleField: 'Title', evidenceFreshness: 'Freshness',
        evidencePermissions: 'Permissions', evidenceHash: 'Hash', evidenceNoHash: 'not reported',
        evidenceSession: 'Session ID', evidenceMessage: 'Message ID', evidenceMention: 'Insert mention',
        evidenceObserved: 'observed {time}',
        freshnessFresh: 'fresh', freshnessStale: 'stale', freshnessMissing: 'missing', freshnessUnknown: 'unknown',
        permissionAllowed: 'allowed', permissionDenied: 'denied',
        evidenceStaleHint: 'This evidence changed after it was indexed; re-run the search before citing it.',
        evidenceMissingHint: 'The indexed target no longer exists; open and locate will fail.',
        evidenceDeniedHint: 'The current workspace is not authorized to read this evidence; actions are disabled.',
        evidenceUnknownHint: 'The host reported no freshness for this hit; it reflects the index snapshot only.',
        evidenceOmittedHint: 'Evidence was not loaded for this row (only the first {n} results carry it); narrow the query to load it on demand.',
        evidenceOpenFile: 'Open file', evidenceOpenSession: 'Open session', evidenceReveal: 'Locate',
        quickSwitchTitle: 'Quick switch',
        quickSwitchHint: 'Paste an evidence ref (ref://…) or an @path / @session mention: Enter opens or jumps to it.',
        quickSwitchInvalid: 'Not a valid evidence ref or mention: {value}',
        quickSwitchUnsupported: 'This ref kind cannot be opened from the panel: {kind}',
        openAction: 'Open',
        errorMissingTarget: 'the target no longer exists', errorOutsideRoots: 'the path is outside the indexed roots',
        errorNotAFile: 'the target is not a regular file',
        openFailed: 'Open failed: {reason}', revealFailed: 'Locate failed: {reason}',
      },
      zh: {
        scopeContent: '内容', scopeFiles: '文件', scopeDirs: '目录',
        placeholder: '搜文件名、路径、正文或会话… 支持 ext:pdf size:>10mb dm:thisweek path:src',
        searchLabel: '文件搜索', dialog: '本地文件搜索', closeTitle: '关闭 (Esc)', closeLabel: '关闭',
        sortLabel: '排序', sortMtime: '修改时间', sortName: '名称', sortSize: '大小', sortPath: '路径',
        asc: '升序', descOrder: '降序',
        groupContent: '内容', groupFiles: '文件', groupDirs: '目录',
        relevance: '按相关度', contentBuilding: '索引构建中… {files} 文件 / {messages} 消息',
        contentProgressFiles: '索引构建中… 文件 {scanned}/{total}', contentProgressSessions: '索引构建中… 会话 {scanned}/{total}',
        contentShort: '输入至少 3 个字符后搜索正文与会话（更短的词请用 Ctrl+F）',
        contentDisabled: '内容索引已关闭（contentIndex: false）',
        contentCapped: '前 {n} 条', showing: '前 {n} 条', deduped: '{n} 条文件命中已并入内容', loading: '搜索中…',
        emptyQuery: '输入关键词：文件名、路径、正文或会话内容',
        emptyResults: '没有匹配结果 · 可试试减少范围或换个关键词',
        emptyScopes: '至少选择一个搜索范围（内容 / 文件 / 目录）',
        errorPrefix: '搜索失败：', retry: '重试', indexing: '索引构建中，结果可能不完整',
        statusLoading: '索引状态读取中…', status: '索引 {entries} 条 · {mode} · {roots} 个根目录',
        live: '实时监听', snapshot: '快照', usn: 'USN',
        copyRef: '复制引用', copiedRef: '引用已复制', urlRefTitle: 'URL 引用 · {url} · 来源 {origin}',
        capabilityTab: '能力', capabilityBack: '搜索', capabilitySearch: '查找',
        capabilityPlaceholder: '查找工具、MCP 动作或技能… 例如：搜索文件、写文件、运行命令',
        capabilityHint: '输入意图以搜索实时工具与技能注册表；选中结果可预检。',
        capabilityGlobalHint: '全局注册表视图：预设范围内的工具（如 bash、write）可能不在此显示。',
        capabilityTotal: '匹配 {n} 条', capabilityPreflight: '预检',
        capabilityRisk: '风险：{level}', capabilityApproval: '审批：{approval}', capabilityEmpty: '没有匹配的能力 · 换个意图试试',
        capabilityError: '能力请求失败：', capabilityPreflightResult: '预检 {id} → 可调用：{value}',
        capabilityPreflightFailed: '预检 {id} 失败：{error}', requestFailed: '请求失败',
        copiedPath: '已复制路径', revealed: '已在文件管理器中定位', opened: '已打开', inserted: '已插入 @file',
        insertFailed: '插入失败，已复制 @file', jumped: '已打开会话', jumpFailed: '已打开会话，但未定位到该消息',
        footer: '↑↓ 选择 · Enter 打开/跳转 · Ctrl+Enter 插入 @ 提及 · Ctrl+I 证据 · Ctrl+Shift+C 复制路径 · Ctrl+O 打开 · Alt+1–3 切换范围 · Esc 关闭',
        results: '内容 {content} · 文件 {files} · 目录 {dirs} · {ms} ms',
        launcher: '本地文件搜索 (Ctrl+Shift+F)',
        justNow: '刚刚', minutesAgo: '{n} 分钟前', hoursAgo: '{n} 小时前',
        phraseNotFound: '会话里没有找到匹配内容（可能还没加载）',
        findOpen: '在会话中查找', findTitle: '在会话中查找', findAria: '在会话中查找',
        findPlaceholder: '在会话中查找…', findPlaceholderSelection: '在选区内查找…',
        findPrev: '上一个匹配 (Shift+F3)', findNext: '下一个匹配 (F3)', findClose: '关闭 (Esc)',
        findCase: '区分大小写', findWhole: '全词匹配', findWrap: '循环查找', findReverse: '反向查找',
        findMode: '模式', modeNormal: '普通', modeExtended: '扩展', modeRegex: '正则',
        findScope: '仅在选区内', findScopeChip: '选区 {n} 字', findSessionChip: '本会话',
        findNoMatch: '没有匹配', findEmpty: '输入关键词后在此会话中查找',
        findInvalidRegex: '正则无效：{message}', findInvalidEscape: '扩展转义无效：{token}',
        findTimeout: '正则执行超时，请简化表达式', findRegexUnavailable: '此处无法运行正则（worker 被阻止）', findWrappedTop: '已回到顶部',
        findWrappedBottom: '已到底部，回到开头', findNoWrapEnd: '已到最后一个匹配（循环查找已关闭）',
        findNoWrapStart: '已到第一个匹配（循环查找已关闭）', findOlder: '加载更早消息后重试',
        findLoadingOlder: '正在加载更早消息…', findLoadedOnly: '仅已加载窗口 · 更早历史未加载',
        findCapped: '已截断', findCopied: '已复制匹配', findSelectionLost: '选区已失效，已切回整个会话',
        findNoSession: '请先打开一个会话', findOptions: '选项',
        findExtendedHelp: '扩展：\\n \\r \\t \\0 \\xHH \\\\',
        panelTotal: '已选 {index}/{total}', panelRangeAll: '全部索引', panelRangeSession: '当前会话',
        panelSessionHint: '此范围只查已索引的会话消息；实时查找请按 Ctrl+F',
        panelRegexPaused: '正则模式下内容范围暂停', panelCountBounded: '≥ {n}', panelCountExact: '{n}',
contentWarning: '索引警告：{list}', contentBudget: '内容索引已达预算上限，部分文件未被收录', contentTooShort: '内容搜索至少需要 3 个字符（更短的词请用 Ctrl+F 在会话内查找）', contentTimeout: '内容搜索超时，请缩小关键词或范围', contentBadChars: '内容搜索不支持 NUL/控制字符',
        shortQueryFallback: '近似结果：2 字符查询使用有界子串兜底（可能较慢或截断）',
        panelCaseShort: 'Aa', panelWholeShort: '全词', panelModeLabel: '模式',
        watchDegraded: '文件监听降级，正在周期刷新',
        copyAll: '复制路径', copiedAll: '已复制 {n} 条路径',
        contentFullIndex: '全量内容', contentReasoningIndex: '含思考内容',
        panelFilter: '过滤当前结果…', filterEmpty: '已加载结果中没有符合过滤条件的内容', panelLoadMore: '加载更多', panelHistory: '最近搜索', panelHistoryClear: '清空',
        rootFilter: '根目录', allRoots: '全部根目录', exportTitle: '导出结果', exportCsv: 'CSV', exportJson: 'JSON', exportDone: '已导出', exportFailed: '导出失败',
        includeArchived: "包含归档会话", contentToolResultsIndex: "含工具结果",
        insertFile: '插入 @file', insertSession: '插入 @session 提及',
        insertedSession: '已插入 @session 提及', insertSessionFailed: '插入失败，已复制 @session 提及',
        mentionUnsupported: '该路径无法写成 @file 提及，已复制路径',
        copyMarkdown: '复制 Markdown 引用', copiedMarkdown: 'Markdown 引用已复制', copyRefShort: '复制引用',
        evidenceTitle: '证据详情', evidenceClose: '关闭证据详情',
        evidenceHint: '点击结果或按 Ctrl+I 查看该条证据的引用、新鲜度与权限。',
        evidenceKind: '类型', evidenceRef: '引用', evidenceTitleField: '标题', evidenceFreshness: '新鲜度',
        evidencePermissions: '权限', evidenceHash: '哈希', evidenceNoHash: '未提供',
        evidenceSession: '会话 ID', evidenceMessage: '消息 ID', evidenceMention: '插入提及',
        evidenceObserved: '观测于 {time}',
        freshnessFresh: '新鲜', freshnessStale: '已过期', freshnessMissing: '缺失', freshnessUnknown: '未知',
        permissionAllowed: '允许', permissionDenied: '拒绝',
        evidenceStaleHint: '该证据在索引后已变化；引用前请重新搜索确认。',
        evidenceMissingHint: '索引目标已不存在，打开与定位将会失败。',
        evidenceDeniedHint: '当前工作区无权读取该证据，相关操作已禁用。',
        evidenceUnknownHint: '宿主未报告该命中的新鲜度，仅代表索引快照。',
        evidenceOmittedHint: '该行未加载证据（仅前 {n} 条结果携带）；缩小查询即可按需加载。',
        evidenceOpenFile: '打开文件', evidenceOpenSession: '打开会话', evidenceReveal: '定位',
        quickSwitchTitle: '快速切换',
        quickSwitchHint: '粘贴证据引用（ref://…）或 @路径 / @会话 提及；回车即可打开或跳转。',
        quickSwitchInvalid: '不是有效的证据引用或提及：{value}',
        quickSwitchUnsupported: '面板无法打开此类型的引用：{kind}',
        openAction: '打开',
        errorMissingTarget: '目标已不存在', errorOutsideRoots: '路径不在已索引根目录内',
        errorNotAFile: '目标不是普通文件',
        openFailed: '打开失败：{reason}', revealFailed: '定位失败：{reason}',
      },
      es: {
        scopeContent: 'Contenido', scopeFiles: 'Archivos', scopeDirs: 'Carpetas',
        placeholder: 'Busca nombres, rutas, contenido o sesiones… p. ej. ext:pdf size:>10mb dm:thisweek path:src',
        searchLabel: 'Buscar archivos', dialog: 'Búsqueda local de archivos', closeTitle: 'Cerrar (Esc)', closeLabel: 'Cerrar',
        sortLabel: 'Orden', sortMtime: 'Modificado', sortName: 'Nombre', sortSize: 'Tamaño', sortPath: 'Ruta',
        asc: 'Ascendente', descOrder: 'Descendente',
        groupContent: 'Contenido', groupFiles: 'Archivos', groupDirs: 'Carpetas',
        relevance: 'por relevancia', contentBuilding: 'indexando… {files} archivos / {messages} mensajes',
        contentProgressFiles: 'indexando… {scanned}/{total} archivos', contentProgressSessions: 'indexando… {scanned}/{total} sesiones',
        contentShort: 'Escribe al menos 3 caracteres para buscar contenido y sesiones (Ctrl+F para consultas cortas)',
        contentDisabled: 'Índice de contenido desactivado (contentIndex: false)',
        contentCapped: 'primeros {n}', showing: 'primeros {n}', deduped: '{n} aciertos de nombre fusionados', loading: 'Buscando…',
        emptyQuery: 'Escribe para buscar nombres, rutas, contenido y sesiones',
        emptyResults: 'Sin coincidencias · prueba menos ámbitos u otra palabra',
        emptyScopes: 'Elige al menos un ámbito (Contenido, Archivos, Carpetas)',
        errorPrefix: 'Error de búsqueda: ', retry: 'Reintentar', indexing: 'indexando, resultados incompletos',
        statusLoading: 'Leyendo el estado del índice…', status: 'Índice: {entries} entradas · {mode} · {roots} raíces',
        live: 'en vivo', snapshot: 'instantánea', usn: 'USN',
        copyRef: 'Copiar referencia de evidencia', copiedRef: 'Referencia copiada', urlRefTitle: 'Referencia URL · {url} · origen {origin}',
        capabilityTab: 'Capacidades', capabilityBack: 'Buscar', capabilitySearch: 'Buscar',
        capabilityPlaceholder: 'Busca una herramienta, acción MCP o skill… p. ej. buscar archivos, escribir un archivo, ejecutar un comando',
        capabilityHint: 'Escribe una intención para buscar en los registros activos de herramientas y skills; selecciona un resultado para verificarlo antes de usarlo.',
        capabilityGlobalHint: 'Vista del registro global: las herramientas limitadas al preset (como bash o write) pueden no aparecer aquí.',
        capabilityTotal: 'Coincidencias: {n}', capabilityPreflight: 'Verificación previa',
        capabilityRisk: 'riesgo: {level}', capabilityApproval: 'aprobación: {approval}', capabilityEmpty: 'Ninguna capacidad coincide · prueba otra intención',
        capabilityError: 'Falló la solicitud de capacidades: ', capabilityPreflightResult: 'Verificación de {id} → invocable: {value}',
        capabilityPreflightFailed: 'Falló la verificación de {id}: {error}', requestFailed: 'solicitud fallida',
        copiedPath: 'Ruta copiada', revealed: 'Mostrado en el gestor de archivos', opened: 'Abierto', inserted: '@file insertado',
        insertFailed: 'No se pudo insertar; @file copiado', jumped: 'Sesión abierta', jumpFailed: 'Sesión abierta, pero no se localizó el mensaje',
        footer: '↑↓ elegir · Enter abrir/ir · Ctrl+Enter insertar mención @ · Ctrl+I evidencia · Ctrl+Shift+C copiar ruta · Ctrl+O abrir · Alt+1–3 ámbitos · Esc cerrar',
        results: 'contenido {content} · archivos {files} · carpetas {dirs} · {ms} ms',
        launcher: 'Búsqueda local (Ctrl+Shift+F)',
        justNow: 'ahora', minutesAgo: 'hace {n} min', hoursAgo: 'hace {n} h',
        phraseNotFound: 'No se encontró en la conversación (quizá no está cargada)',
        findOpen: 'Buscar en la conversación', findTitle: 'Buscar en la conversación', findAria: 'Buscar en la conversación',
        findPlaceholder: 'Buscar en la conversación…', findPlaceholderSelection: 'Buscar en la selección…',
        findPrev: 'Coincidencia anterior (Shift+F3)', findNext: 'Siguiente coincidencia (F3)', findClose: 'Cerrar (Esc)',
        findCase: 'Distinguir mayúsculas', findWhole: 'Palabra completa', findWrap: 'Continuar al inicio', findReverse: 'Buscar hacia atrás',
        findMode: 'Modo', modeNormal: 'Normal', modeExtended: 'Extendido', modeRegex: 'Regex',
        findScope: 'En la selección', findScopeChip: 'selección {n} caracteres', findSessionChip: 'esta conversación',
        findNoMatch: 'Sin coincidencias', findEmpty: 'Escribe para buscar en esta conversación',
        findInvalidRegex: 'Expresión regular no válida: {message}', findInvalidEscape: 'Escape extendido no válido: {token}',
        findTimeout: 'La regex agotó el tiempo; simplifícala', findRegexUnavailable: 'La búsqueda regex no está disponible aquí (worker bloqueado)', findWrappedTop: 'Vuelto al inicio',
        findWrappedBottom: 'Vuelto al final', findNoWrapEnd: 'Última coincidencia (continuación desactivada)',
        findNoWrapStart: 'Primera coincidencia (continuación desactivada)', findOlder: 'Cargar mensajes anteriores y reintentar',
        findLoadingOlder: 'Cargando mensajes anteriores…', findLoadedOnly: 'solo ventana cargada · historial anterior sin cargar',
        findCapped: 'limitado', findCopied: 'Coincidencia copiada', findSelectionLost: 'La selección caducó; buscando en toda la conversación',
        findNoSession: 'Abre primero una conversación', findOptions: 'Opciones',
        findExtendedHelp: 'Extendido: \\n \\r \\t \\0 \\xHH \\\\',
        panelTotal: 'seleccionado {index}/{total}', panelRangeAll: 'Todo el índice', panelRangeSession: 'Esta conversación',
        panelSessionHint: 'Este ámbito solo busca mensajes indexados; pulsa Ctrl+F para buscar en vivo',
        panelRegexPaused: 'Ámbito de contenido en pausa en modo regex', panelCountBounded: '≥ {n}', panelCountExact: '{n}',
contentWarning: 'Aviso del índice: {list}', contentBudget: 'Se alcanzó el presupuesto del índice; algunos archivos no están indexados', contentTooShort: 'El contenido requiere al menos 3 caracteres (usa Ctrl+F para búsquedas más cortas)', contentTimeout: 'La búsqueda de contenido agotó el tiempo; reduce la consulta o el ámbito', contentBadChars: 'La búsqueda de contenido no admite NUL/caracteres de control',
        shortQueryFallback: 'Resultados aproximados: una consulta de 2 caracteres usa el respaldo de subcadena acotado (puede ser más lento o limitado)',
        panelCaseShort: 'Aa', panelWholeShort: 'Palabra', panelModeLabel: 'Modo',
        watchDegraded: 'vigilante degradado; refresco periódico activo',
        copyAll: 'Copiar rutas', copiedAll: 'Se copiaron {n} rutas',
        contentFullIndex: 'índice completo', contentReasoningIndex: 'razonamiento indexado',
        panelFilter: 'Filtrar resultados cargados…', filterEmpty: 'Ningún resultado cargado coincide con el filtro', panelLoadMore: 'Cargar más', panelHistory: 'Búsquedas recientes', panelHistoryClear: 'Borrar',
        rootFilter: 'Raíz', allRoots: 'Todas las raíces', exportTitle: 'Exportar resultados', exportCsv: 'CSV', exportJson: 'JSON', exportDone: 'Exportado', exportFailed: 'Error al exportar',
        includeArchived: "Sesiones archivadas", contentToolResultsIndex: "resultados de herramientas",
        insertFile: 'Insertar @file', insertSession: 'Insertar mención @session',
        insertedSession: 'Mención @session insertada', insertSessionFailed: 'No se pudo insertar; mención @session copiada',
        mentionUnsupported: 'Esta ruta no se puede escribir como mención @file; se copió la ruta',
        copyMarkdown: 'Copiar cita Markdown', copiedMarkdown: 'Cita Markdown copiada', copyRefShort: 'Copiar referencia',
        evidenceTitle: 'Detalles de la evidencia', evidenceClose: 'Cerrar detalles de la evidencia',
        evidenceHint: 'Haz clic en un resultado o pulsa Ctrl+I para inspeccionar su referencia, frescura y permisos.',
        evidenceKind: 'Tipo', evidenceRef: 'Referencia', evidenceTitleField: 'Título', evidenceFreshness: 'Frescura',
        evidencePermissions: 'Permisos', evidenceHash: 'Huella', evidenceNoHash: 'no informada',
        evidenceSession: 'ID de sesión', evidenceMessage: 'ID de mensaje', evidenceMention: 'Insertar mención',
        evidenceObserved: 'observado {time}',
        freshnessFresh: 'vigente', freshnessStale: 'desactualizado', freshnessMissing: 'ausente', freshnessUnknown: 'desconocida',
        permissionAllowed: 'permitido', permissionDenied: 'denegado',
        evidenceStaleHint: 'Esta evidencia cambió después de indexarse; vuelve a buscar antes de citarla.',
        evidenceMissingHint: 'El destino indexado ya no existe; abrir y localizar fallarán.',
        evidenceDeniedHint: 'El espacio de trabajo actual no puede leer esta evidencia; las acciones están desactivadas.',
        evidenceUnknownHint: 'El host no informó la frescura de este resultado; solo refleja la instantánea del índice.',
        evidenceOmittedHint: 'No se cargaron evidencias para esta fila (solo los primeros {n} resultados las incluyen); reduce la consulta para cargarlas.',
        evidenceOpenFile: 'Abrir archivo', evidenceOpenSession: 'Abrir sesión', evidenceReveal: 'Localizar',
        quickSwitchTitle: 'Cambio rápido',
        quickSwitchHint: 'Pega una referencia de evidencia (ref://…) o una mención @ruta / @sesión: Enter la abre o salta a ella.',
        quickSwitchInvalid: 'No es una referencia o mención válida: {value}',
        quickSwitchUnsupported: 'El panel no puede abrir este tipo de referencia: {kind}',
        openAction: 'Abrir',
        errorMissingTarget: 'el destino ya no existe', errorOutsideRoots: 'la ruta está fuera de las raíces indexadas',
        errorNotAFile: 'el destino no es un archivo normal',
        openFailed: 'Error al abrir: {reason}', revealFailed: 'Error al localizar: {reason}',
      },
      pt: {
        scopeContent: 'Conteúdo', scopeFiles: 'Arquivos', scopeDirs: 'Pastas',
        placeholder: 'Busque nomes, caminhos, conteúdo ou sessões… ex. ext:pdf size:>10mb dm:thisweek path:src',
        searchLabel: 'Buscar arquivos', dialog: 'Busca local de arquivos', closeTitle: 'Fechar (Esc)', closeLabel: 'Fechar',
        sortLabel: 'Ordem', sortMtime: 'Modificado', sortName: 'Nome', sortSize: 'Tamanho', sortPath: 'Caminho',
        asc: 'Ascendente', descOrder: 'Descendente',
        groupContent: 'Conteúdo', groupFiles: 'Arquivos', groupDirs: 'Pastas',
        relevance: 'por relevância', contentBuilding: 'indexando… {files} arquivos / {messages} mensagens',
        contentProgressFiles: 'indexando… {scanned}/{total} arquivos', contentProgressSessions: 'indexando… {scanned}/{total} sessões',
        contentShort: 'Digite pelo menos 3 caracteres para buscar conteúdo e sessões (Ctrl+F para consultas curtas)',
        contentDisabled: 'Índice de conteúdo desativado (contentIndex: false)',
        contentCapped: 'primeiros {n}', showing: 'primeiros {n}', deduped: '{n} acertos de nome mesclados', loading: 'Buscando…',
        emptyQuery: 'Digite para buscar nomes, caminhos, conteúdo e sessões',
        emptyResults: 'Sem resultados · tente menos escopos ou outra palavra',
        emptyScopes: 'Escolha pelo menos um escopo (Conteúdo, Arquivos, Pastas)',
        errorPrefix: 'Falha na busca: ', retry: 'Tentar novamente', indexing: 'indexando, resultados incompletos',
        statusLoading: 'Lendo o estado do índice…', status: 'Índice: {entries} entradas · {mode} · {roots} raízes',
        live: 'ao vivo', snapshot: 'instantâneo', usn: 'USN',
        copyRef: 'Copiar referência de evidência', copiedRef: 'Referência copiada', urlRefTitle: 'Referência de URL · {url} · origem {origin}',
        capabilityTab: 'Capacidades', capabilityBack: 'Buscar', capabilitySearch: 'Buscar',
        capabilityPlaceholder: 'Busque uma ferramenta, ação MCP ou skill… p. ex. buscar arquivos, escrever um arquivo, executar um comando',
        capabilityHint: 'Digite uma intenção para buscar nos registros ativos de ferramentas e skills; selecione um resultado para pré-verificar.',
        capabilityGlobalHint: 'Visão do registro global: ferramentas limitadas ao preset (como bash ou write) podem não aparecer aqui.',
        capabilityTotal: 'Correspondências: {n}', capabilityPreflight: 'Pré-verificação',
        capabilityRisk: 'risco: {level}', capabilityApproval: 'aprovação: {approval}', capabilityEmpty: 'Nenhuma capacidade correspondente · tente outra intenção',
        capabilityError: 'Falha na solicitação de capacidades: ', capabilityPreflightResult: 'Pré-verificação de {id} → invocável: {value}',
        capabilityPreflightFailed: 'Falha na pré-verificação de {id}: {error}', requestFailed: 'solicitação falhou',
        copiedPath: 'Caminho copiado', revealed: 'Mostrado no gerenciador de arquivos', opened: 'Aberto', inserted: '@file inserido',
        insertFailed: 'Falha ao inserir; @file copiado', jumped: 'Sessão aberta', jumpFailed: 'Sessão aberta, mas a mensagem não foi localizada',
        footer: '↑↓ escolher · Enter abrir/ir · Ctrl+Enter inserir menção @ · Ctrl+I evidência · Ctrl+Shift+C copiar caminho · Ctrl+O abrir · Alt+1–3 escopos · Esc fechar',
        results: 'conteúdo {content} · arquivos {files} · pastas {dirs} · {ms} ms',
        launcher: 'Busca local (Ctrl+Shift+F)',
        justNow: 'agora', minutesAgo: 'há {n} min', hoursAgo: 'há {n} h',
        phraseNotFound: 'Não encontrado na conversa (talvez ainda não carregada)',
        findOpen: 'Buscar na conversa', findTitle: 'Buscar na conversa', findAria: 'Buscar na conversa',
        findPlaceholder: 'Buscar na conversa…', findPlaceholderSelection: 'Buscar na seleção…',
        findPrev: 'Ocorrência anterior (Shift+F3)', findNext: 'Próxima ocorrência (F3)', findClose: 'Fechar (Esc)',
        findCase: 'Diferenciar maiúsculas', findWhole: 'Palavra inteira', findWrap: 'Continuar do início', findReverse: 'Buscar para trás',
        findMode: 'Modo', modeNormal: 'Normal', modeExtended: 'Estendido', modeRegex: 'Regex',
        findScope: 'Na seleção', findScopeChip: 'seleção {n} caracteres', findSessionChip: 'esta conversa',
        findNoMatch: 'Sem resultados', findEmpty: 'Digite para buscar nesta conversa',
        findInvalidRegex: 'Expressão regular inválida: {message}', findInvalidEscape: 'Escape estendido inválido: {token}',
        findTimeout: 'A regex excedeu o tempo; simplifique', findRegexUnavailable: 'A busca regex não está disponível aqui (worker bloqueado)', findWrappedTop: 'Voltou ao início',
        findWrappedBottom: 'Voltou ao fim', findNoWrapEnd: 'Última ocorrência (continuação desativada)',
        findNoWrapStart: 'Primeira ocorrência (continuação desativada)', findOlder: 'Carregar mensagens anteriores e tentar novamente',
        findLoadingOlder: 'Carregando mensagens anteriores…', findLoadedOnly: 'apenas janela carregada · histórico anterior não carregado',
        findCapped: 'limitado', findCopied: 'Ocorrência copiada', findSelectionLost: 'A seleção expirou; buscando em toda a conversa',
        findNoSession: 'Abra uma conversa primeiro', findOptions: 'Opções',
        findExtendedHelp: 'Estendido: \\n \\r \\t \\0 \\xHH \\\\',
        panelTotal: 'selecionado {index}/{total}', panelRangeAll: 'Todo o índice', panelRangeSession: 'Esta conversa',
        panelSessionHint: 'Este escopo busca apenas mensagens indexadas; use Ctrl+F para buscar ao vivo',
        panelRegexPaused: 'Escopo de conteúdo pausado no modo regex', panelCountBounded: '≥ {n}', panelCountExact: '{n}',
contentWarning: 'Aviso do índice: {list}', contentBudget: 'O orçamento do índice foi atingido; alguns arquivos não estão indexados', contentTooShort: 'O conteúdo exige pelo menos 3 caracteres (use Ctrl+F para buscas menores)', contentTimeout: 'A busca de conteúdo excedeu o tempo; reduza a consulta ou o escopo', contentBadChars: 'A busca de conteúdo não suporta NUL/caracteres de controle',
        shortQueryFallback: 'Resultados aproximados: consultas de 2 caracteres usam o retorno de subcadeia limitado (pode ser mais lento ou truncado)',
        panelCaseShort: 'Aa', panelWholeShort: 'Palavra', panelModeLabel: 'Modo',
        watchDegraded: 'watcher degradado; atualização periódica ativa',
        copyAll: 'Copiar caminhos', copiedAll: '{n} caminhos copiados',
        contentFullIndex: 'índice completo', contentReasoningIndex: 'raciocínio indexado',
        panelFilter: 'Filtrar resultados carregados…', filterEmpty: 'Nenhum resultado carregado corresponde ao filtro', panelLoadMore: 'Carregar mais', panelHistory: 'Buscas recentes', panelHistoryClear: 'Limpar',
        rootFilter: 'Raiz', allRoots: 'Todas as raízes', exportTitle: 'Exportar resultados', exportCsv: 'CSV', exportJson: 'JSON', exportDone: 'Exportado', exportFailed: 'Falha ao exportar',
        includeArchived: "Sessões arquivadas", contentToolResultsIndex: "resultados de ferramentas",
        insertFile: 'Inserir @file', insertSession: 'Inserir menção @session',
        insertedSession: 'Menção @session inserida', insertSessionFailed: 'Falha ao inserir; menção @session copiada',
        mentionUnsupported: 'Este caminho não pode ser escrito como menção @file; o caminho foi copiado',
        copyMarkdown: 'Copiar citação Markdown', copiedMarkdown: 'Citação Markdown copiada', copyRefShort: 'Copiar referência',
        evidenceTitle: 'Detalhes da evidência', evidenceClose: 'Fechar detalhes da evidência',
        evidenceHint: 'Clique em um resultado ou pressione Ctrl+I para inspecionar a referência, o frescor e as permissões.',
        evidenceKind: 'Tipo', evidenceRef: 'Referência', evidenceTitleField: 'Título', evidenceFreshness: 'Frescor',
        evidencePermissions: 'Permissões', evidenceHash: 'Resumo', evidenceNoHash: 'não informado',
        evidenceSession: 'ID da sessão', evidenceMessage: 'ID da mensagem', evidenceMention: 'Inserir menção',
        evidenceObserved: 'observado em {time}',
        freshnessFresh: 'atual', freshnessStale: 'desatualizado', freshnessMissing: 'ausente', freshnessUnknown: 'desconhecido',
        permissionAllowed: 'permitido', permissionDenied: 'negado',
        evidenceStaleHint: 'Esta evidência mudou depois de ser indexada; pesquise novamente antes de citá-la.',
        evidenceMissingHint: 'O destino indexado não existe mais; abrir e localizar vão falhar.',
        evidenceDeniedHint: 'O workspace atual não tem autorização para ler esta evidência; as ações estão desativadas.',
        evidenceUnknownHint: 'O host não informou o frescor deste resultado; ele reflete apenas o instantâneo do índice.',
        evidenceOmittedHint: 'As evidências desta linha não foram carregadas (apenas os primeiros {n} resultados as incluem); restrinja a consulta para carregá-las.',
        evidenceOpenFile: 'Abrir arquivo', evidenceOpenSession: 'Abrir sessão', evidenceReveal: 'Localizar',
        quickSwitchTitle: 'Troca rápida',
        quickSwitchHint: 'Cole uma referência de evidência (ref://…) ou uma menção @caminho / @sessão: Enter abre ou salta para ela.',
        quickSwitchInvalid: 'Não é uma referência ou menção válida: {value}',
        quickSwitchUnsupported: 'O painel não pode abrir este tipo de referência: {kind}',
        openAction: 'Abrir',
        errorMissingTarget: 'o destino não existe mais', errorOutsideRoots: 'o caminho está fora das raízes indexadas',
        errorNotAFile: 'o destino não é um arquivo normal',
        openFailed: 'Falha ao abrir: {reason}', revealFailed: 'Falha ao localizar: {reason}',
      },
      hi: {
        scopeContent: 'सामग्री', scopeFiles: 'फ़ाइलें', scopeDirs: 'फ़ोल्डर',
        placeholder: 'नाम, पथ, सामग्री या सत्र खोजें… जैसे ext:pdf size:>10mb dm:thisweek path:src',
        searchLabel: 'फ़ाइल खोज', dialog: 'स्थानीय फ़ाइल खोज', closeTitle: 'बंद करें (Esc)', closeLabel: 'बंद करें',
        sortLabel: 'क्रम', sortMtime: 'संशोधित', sortName: 'नाम', sortSize: 'आकार', sortPath: 'पथ',
        asc: 'आरोही', descOrder: 'अवरोही',
        groupContent: 'सामग्री', groupFiles: 'फ़ाइलें', groupDirs: 'फ़ोल्डर',
        relevance: 'प्रासंगिकता से', contentBuilding: 'इंडेक्स बन रहा है… {files} फ़ाइलें / {messages} संदेश',
        contentProgressFiles: 'इंडेक्स बन रहा है… {scanned}/{total} फ़ाइलें', contentProgressSessions: 'इंडेक्स बन रहा है… {scanned}/{total} सत्र',
        contentShort: 'सामग्री और सत्र खोजने के लिए कम से कम 3 अक्षर लिखें (छोटी खोज के लिए Ctrl+F)',
        contentDisabled: 'सामग्री इंडेक्स बंद है (contentIndex: false)',
        contentCapped: 'पहले {n}', showing: 'पहले {n}', deduped: '{n} नाम-परिणाम सामग्री में मिलाए', loading: 'खोज रहे हैं…',
        emptyQuery: 'नाम, पथ, सामग्री और सत्र खोजने के लिए लिखें',
        emptyResults: 'कोई मेल नहीं · कम क्षेत्र या दूसरा शब्द आज़माएँ',
        emptyScopes: 'कम से कम एक क्षेत्र चुनें (सामग्री, फ़ाइलें, फ़ोल्डर)',
        errorPrefix: 'खोज विफल: ', retry: 'पुन: प्रयास', indexing: 'इंडेक्स बन रहा है, परिणाम अधूरे हो सकते हैं',
        statusLoading: 'इंडेक्स स्थिति पढ़ी जा रही है…', status: 'इंडेक्स {entries} प्रविष्टियाँ · {mode} · {roots} रूट',
        live: 'लाइव', snapshot: 'स्नैपशॉट', usn: 'USN',
        copyRef: 'साक्ष्य संदर्भ कॉपी करें', copiedRef: 'संदर्भ कॉपी हुआ', urlRefTitle: 'URL संदर्भ · {url} · स्रोत {origin}',
        capabilityTab: 'क्षमताएँ', capabilityBack: 'खोज', capabilitySearch: 'खोजें',
        capabilityPlaceholder: 'कोई टूल, MCP क्रिया या स्किल खोजें… जैसे फ़ाइलें खोजना, फ़ाइल लिखना, कमांड चलाना',
        capabilityHint: 'लाइव टूल और स्किल रजिस्ट्री में खोजने के लिए इरादा लिखें; किसी परिणाम को चुनकर पहले जाँचें।',
        capabilityGlobalHint: 'वैश्विक रजिस्ट्री दृश्य: प्रीसेट-सीमित टूल (जैसे bash या write) यहाँ न दिखें।',
        capabilityTotal: 'मिलान: {n}', capabilityPreflight: 'पूर्व-जाँच',
        capabilityRisk: 'जोखिम: {level}', capabilityApproval: 'स्वीकृति: {approval}', capabilityEmpty: 'कोई मिलती क्षमता नहीं · दूसरा इरादा आज़माएँ',
        capabilityError: 'क्षमता अनुरोध विफल: ', capabilityPreflightResult: '{id} की पूर्व-जाँच → कॉल योग्य: {value}',
        capabilityPreflightFailed: '{id} की पूर्व-जाँच विफल: {error}', requestFailed: 'अनुरोध विफल',
        copiedPath: 'पथ कॉपी हुआ', revealed: 'फ़ाइल मैनेजर में दिखाया', opened: 'खोला गया', inserted: '@file डाला गया',
        insertFailed: 'डालना विफल; @file कॉपी हुआ', jumped: 'सत्र खुला', jumpFailed: 'सत्र खुला, पर संदेश नहीं मिला',
        footer: '↑↓ चुनें · Enter खोलें/जाएँ · Ctrl+Enter @ उल्लेख डालें · Ctrl+I प्रमाण · Ctrl+Shift+C पथ कॉपी · Ctrl+O खोलें · Alt+1–3 क्षेत्र · Esc बंद',
        results: 'सामग्री {content} · फ़ाइलें {files} · फ़ोल्डर {dirs} · {ms} ms',
        launcher: 'स्थानीय फ़ाइल खोज (Ctrl+Shift+F)',
        justNow: 'अभी', minutesAgo: '{n} मिनट पहले', hoursAgo: '{n} घंटे पहले',
        phraseNotFound: 'बातचीत में नहीं मिला (शायद अभी लोड नहीं हुआ)',
        findOpen: 'बातचीत में खोजें', findTitle: 'बातचीत में खोजें', findAria: 'बातचीत में खोजें',
        findPlaceholder: 'बातचीत में खोजें…', findPlaceholderSelection: 'चयन में खोजें…',
        findPrev: 'पिछला मेल (Shift+F3)', findNext: 'अगला मेल (F3)', findClose: 'बंद करें (Esc)',
        findCase: 'केस मिलाएँ', findWhole: 'पूरा शब्द', findWrap: 'चक्रीय खोज', findReverse: 'उल्टा खोजें',
        findMode: 'मोड', modeNormal: 'सामान्य', modeExtended: 'विस्तृत', modeRegex: 'रेगेक्स',
        findScope: 'चयन में', findScopeChip: 'चयन {n} अक्षर', findSessionChip: 'यह बातचीत',
        findNoMatch: 'कोई मेल नहीं', findEmpty: 'इस बातचीत में खोजने के लिए लिखें',
        findInvalidRegex: 'अमान्य रेगुलर एक्सप्रेशन: {message}', findInvalidEscape: 'अमान्य विस्तृत एस्केप: {token}',
        findTimeout: 'रेगेक्स का समय समाप्त; सरल बनाएँ', findRegexUnavailable: 'यहाँ रेगेक्स उपलब्ध नहीं है (वर्कर अवरुद्ध)', findWrappedTop: 'शीर्ष पर लौटा',
        findWrappedBottom: 'अंत पर लौटा', findNoWrapEnd: 'अंतिम मेल (चक्र बंद)',
        findNoWrapStart: 'पहला मेल (चक्र बंद)', findOlder: 'पुराने संदेश लोड कर पुन: प्रयास',
        findLoadingOlder: 'पुराने संदेश लोड हो रहे हैं…', findLoadedOnly: 'केवल लोडेड विंडो · पुराना इतिहास लोड नहीं',
        findCapped: 'सीमित', findCopied: 'मेल कॉपी हुआ', findSelectionLost: 'चयन समाप्त; पूरी बातचीत में खोज',
        findNoSession: 'पहले एक बातचीत खोलें', findOptions: 'विकल्प',
        findExtendedHelp: 'विस्तृत: \\n \\r \\t \\0 \\xHH \\\\',
        panelTotal: 'चयनित {index}/{total}', panelRangeAll: 'पूरा इंडेक्स', panelRangeSession: 'यह बातचीत',
        panelSessionHint: 'यह क्षेत्र केवल इंडेक्स किए संदेश खोजता है; लाइव खोज के लिए Ctrl+F दबाएँ',
        panelRegexPaused: 'रेगेक्स मोड में सामग्री क्षेत्र रुका है', panelCountBounded: '≥ {n}', panelCountExact: '{n}',
contentWarning: 'इंडेक्स चेतावनी: {list}', contentBudget: 'सामग्री इंडेक्स बजट पूरा; कुछ फ़ाइलें इंडेक्स नहीं हैं', contentTooShort: 'सामग्री के लिए कम से कम 3 अक्षर चाहिए (छोटी खोज के लिए Ctrl+F)', contentTimeout: 'सामग्री खोज का समय समाप्त; क्वेरी या क्षेत्र घटाएँ', contentBadChars: 'सामग्री खोज NUL/नियंत्रण अक्षर नहीं लेती',
        shortQueryFallback: 'अनुमानित परिणाम: 2 अक्षर की क्वेरी सीमित सबस्ट्रिंग फ़ॉलबैक वापरती है (धीमी या सीमित हो सकती है)',
        panelCaseShort: 'Aa', panelWholeShort: 'शब्द', panelModeLabel: 'मोड',
        watchDegraded: 'वॉचर क्षीण; आवधिक रिफ्रेश सक्रिय',
        copyAll: 'पथ कॉपी करें', copiedAll: '{n} पथ कॉपी हुए',
        contentFullIndex: 'पूर्ण इंडेक्स', contentReasoningIndex: 'reasoning इंडेक्स',
        panelFilter: 'लोड किए गए परिणाम छाँटें…', filterEmpty: 'लोड किए गए परिणामों में फ़िल्टर से मेल नहीं', panelLoadMore: 'और लोड करें', panelHistory: 'हाल की खोजें', panelHistoryClear: 'साफ़ करें',
        rootFilter: 'रूट', allRoots: 'सभी रूट', exportTitle: 'परिणाम निर्यात करें', exportCsv: 'CSV', exportJson: 'JSON', exportDone: 'निर्यात हुआ', exportFailed: 'निर्यात विफल',
        includeArchived: "संग्रहीत सत्र", contentToolResultsIndex: "टूल परिणाम इंडेक्स",
        insertFile: '@file डालें', insertSession: '@session उल्लेख डालें',
        insertedSession: '@session उल्लेख डाला गया', insertSessionFailed: 'डालना विफल; @session उल्लेख कॉपी हुआ',
        mentionUnsupported: 'यह पथ @file उल्लेख के रूप में नहीं लिखा जा सकता; पथ कॉपी कर दिया गया',
        copyMarkdown: 'Markdown उद्धरण कॉपी करें', copiedMarkdown: 'Markdown उद्धरण कॉपी हुआ', copyRefShort: 'रेफ़ कॉपी करें',
        evidenceTitle: 'प्रमाण विवरण', evidenceClose: 'प्रमाण विवरण बंद करें',
        evidenceHint: 'किसी परिणाम पर क्लिक करें या Ctrl+I दबाएँ: उसका रेफ़, ताज़गी और अनुमतियाँ देखें।',
        evidenceKind: 'प्रकार', evidenceRef: 'रेफ़', evidenceTitleField: 'शीर्षक', evidenceFreshness: 'ताज़गी',
        evidencePermissions: 'अनुमतियाँ', evidenceHash: 'हैश', evidenceNoHash: 'रिपोर्ट नहीं',
        evidenceSession: 'सत्र आईडी', evidenceMessage: 'संदेश आईडी', evidenceMention: 'उल्लेख डालें',
        evidenceObserved: '{time} पर देखा गया',
        freshnessFresh: 'ताज़ा', freshnessStale: 'पुराना', freshnessMissing: 'अनुपस्थित', freshnessUnknown: 'अज्ञात',
        permissionAllowed: 'अनुमत', permissionDenied: 'अस्वीकृत',
        evidenceStaleHint: 'यह प्रमाण इंडेक्स होने के बाद बदल गया है; उद्धृत करने से पहले फिर से खोजें।',
        evidenceMissingHint: 'इंडेक्स किया गया लक्ष्य अब मौजूद नहीं है; खोलना और ढूँढना विफल होगा।',
        evidenceDeniedHint: 'वर्तमान वर्कस्पेस इस प्रमाण को पढ़ने के लिए अधिकृत नहीं है; क्रियाएँ अक्षम हैं।',
        evidenceUnknownHint: 'होस्ट ने इस हिट की ताज़गी नहीं बताई; यह केवल इंडेक्स स्नैपशॉट दर्शाता है।',
        evidenceOmittedHint: 'इस पंक्ति के लिए साक्ष्य लोड नहीं हुए (केवल पहले {n} परिणाम इन्हें लाते हैं); क्वेरी सीमित करें तो ये लोड होंगे।',
        evidenceOpenFile: 'फ़ाइल खोलें', evidenceOpenSession: 'सत्र खोलें', evidenceReveal: 'स्थान दिखाएँ',
        quickSwitchTitle: 'त्वरित स्विच',
        quickSwitchHint: 'प्रमाण रेफ़ (ref://…) या @पथ / @सत्र उल्लेख चिपकाएँ: Enter खोलता या उस पर जाता है।',
        quickSwitchInvalid: 'यह वैध प्रमाण रेफ़ या उल्लेख नहीं है: {value}',
        quickSwitchUnsupported: 'पैनल इस प्रकार का रेफ़ नहीं खोल सकता: {kind}',
        openAction: 'खोलें',
        errorMissingTarget: 'लक्ष्य अब मौजूद नहीं है', errorOutsideRoots: 'पथ इंडेक्स किए गए रूट के बाहर है',
        errorNotAFile: 'लक्ष्य सामान्य फ़ाइल नहीं है',
        openFailed: 'खोलना विफल: {reason}', revealFailed: 'स्थान दिखाना विफल: {reason}',
      },
      ja: {
        scopeContent: "内容",
        scopeFiles: "ファイル",
        scopeDirs: "フォルダ",
        placeholder: "名前・パス・本文・セッションを検索… 例：ext:pdf size:>10mb dm:thisweek path:src",
        searchLabel: "ファイルを検索",
        dialog: "ローカルファイル検索",
        closeTitle: "閉じる (Esc)",
        closeLabel: "閉じる",
        sortLabel: "並べ替え",
        sortMtime: "更新日時",
        sortName: "名前",
        sortSize: "サイズ",
        sortPath: "パス",
        asc: "昇順",
        descOrder: "降順",
        groupContent: "内容",
        groupFiles: "ファイル",
        groupDirs: "フォルダ",
        relevance: "関連度順",
        contentBuilding: "インデックス作成中… {files} ファイル / {messages} メッセージ",
        contentProgressFiles: "インデックス作成中… {scanned}/{total} ファイル",
        contentProgressSessions: "インデックス作成中… {scanned}/{total} セッション",
        contentShort: "本文とセッションを検索するには 3 文字以上入力してください (短い検索は Ctrl+F)",
        contentDisabled: "コンテンツインデックスは無効です (contentIndex: false)",
        contentCapped: "先頭 {n} 件",
        showing: "先頭 {n} 件",
        deduped: "{n} 件の名前ヒットをコンテンツに統合",
        loading: "検索中…",
        emptyQuery: "ファイル名・パス・本文・セッションを検索するには入力してください",
        emptyResults: "一致なし · 範囲を減らすか別のキーワードを試してください",
        emptyScopes: "範囲を 1 つ以上選択してください (内容・ファイル・フォルダ)",
        errorPrefix: "検索に失敗しました：",
        retry: "再試行",
        indexing: "インデックス作成中、結果が不完全な場合があります",
        statusLoading: "インデックス状態を読み込み中…",
        status: "インデックス {entries} 件 · {mode} · ルート {roots} 件",
        live: "リアルタイム",
        snapshot: "スナップショット",
        usn: "USN",
        copyRef: "証拠参照をコピー",
        copiedRef: "参照をコピーしました",
        urlRefTitle: "URL 参照 · {url} · 提供元 {origin}",
        capabilityTab: "機能",
        capabilityBack: "検索",
        capabilitySearch: "検索",
        capabilityPlaceholder: "ツール、MCP アクション、スキルを検索… 例: ファイルを検索、ファイルを書き込む、コマンドを実行",
        capabilityHint: "意図を入力してライブのツール/スキルレジストリを検索します。結果を選ぶと事前チェックできます。",
        capabilityGlobalHint: "グローバルレジストリ表示: プリセット限定のツール（bash や write など）はここに表示されないことがあります。",
        capabilityTotal: "一致: {n}",
        capabilityPreflight: "事前チェック",
        capabilityRisk: "リスク: {level}",
        capabilityApproval: "承認: {approval}",
        capabilityEmpty: "一致する機能がありません · 別の意図をお試しください",
        capabilityError: "機能リクエストに失敗しました: ",
        capabilityPreflightResult: "{id} の事前チェック → 呼び出し可能: {value}",
        capabilityPreflightFailed: "{id} の事前チェックに失敗: {error}",
        requestFailed: "リクエストに失敗しました",
        copiedPath: "パスをコピーしました",
        revealed: "ファイルマネージャーで表示しました",
        opened: "開きました",
        inserted: "@file を挿入しました",
        insertFailed: "挿入に失敗しました。@file をコピーしました",
        jumped: "セッションを開きました",
        jumpFailed: "セッションは開きましたが、一致箇所を特定できませんでした",
        footer: "↑↓ 選択 · Enter 開く/ジャンプ · Ctrl+Enter @ メンション挿入 · Ctrl+I 証拠 · Ctrl+Shift+C パスをコピー · Ctrl+O 開く · Alt+1–3 範囲 · Esc 閉じる",
        results: "内容 {content} · ファイル {files} · フォルダ {dirs} · {ms} ms",
        launcher: "ローカルファイル検索 (Ctrl+Shift+F)",
        justNow: "たった今",
        minutesAgo: "{n} 分前",
        hoursAgo: "{n} 時間前",
        phraseNotFound: "会話内に一致が見つかりません (まだ読み込まれていない可能性があります)",
        findOpen: "会話内を検索",
        findTitle: "会話内を検索",
        findAria: "会話内を検索",
        findPlaceholder: "会話内を検索…",
        findPlaceholderSelection: "選択範囲内を検索…",
        findPrev: "前の一致 (Shift+F3)",
        findNext: "次の一致 (F3)",
        findClose: "閉じる (Esc)",
        findCase: "大文字と小文字を区別",
        findWhole: "単語単位で検索",
        findWrap: "折り返し",
        findReverse: "逆方向に検索",
        findMode: "モード",
        modeNormal: "通常",
        modeExtended: "拡張",
        modeRegex: "正規表現",
        findScope: "選択範囲内",
        findScopeChip: "選択範囲 {n} 文字",
        findSessionChip: "この会話",
        findNoMatch: "一致なし",
        findEmpty: "この会話内を検索するには入力してください",
        findInvalidRegex: "正規表現が無効です：{message}",
        findInvalidEscape: "拡張エスケープが無効です：{token}",
        findTimeout: "正規表現がタイムアウトしました。式を簡略化してください",
        findRegexUnavailable: "ここでは正規表現検索を利用できません (worker がブロックされています)",
        findWrappedTop: "先頭に戻りました",
        findWrappedBottom: "末尾に戻りました",
        findNoWrapEnd: "最後の一致に到達しました (折り返しオフ)",
        findNoWrapStart: "最初の一致に到達しました (折り返しオフ)",
        findOlder: "以前のメッセージを読み込んで再試行",
        findLoadingOlder: "以前のメッセージを読み込み中…",
        findLoadedOnly: "読み込み済みの範囲のみ · 以前の履歴は未読み込み",
        findCapped: "上限あり",
        findCopied: "一致箇所をコピーしました",
        findSelectionLost: "選択範囲が無効になりました。会話全体を検索します",
        findNoSession: "先に会話を開いてください",
        findOptions: "オプション",
        findExtendedHelp: "拡張：\\n \\r \\t \\0 \\xHH \\\\",
        panelTotal: "選択 {index}/{total}",
        panelRangeAll: "インデックス全体",
        panelRangeSession: "この会話",
        panelSessionHint: "この範囲はインデックス済みのセッションメッセージのみ検索します。会話内のライブ検索は Ctrl+F を使ってください",
        panelRegexPaused: "正規表現モード中はコンテンツ範囲を一時停止",
        panelCountBounded: "≥ {n}",
        panelCountExact: "{n}",
        contentWarning: "インデックス警告：{list}",
        contentBudget: "コンテンツインデックスの上限に達しました。一部のファイルはインデックスされていません",
        contentTooShort: "コンテンツ検索には 3 文字以上必要です (短い検索は Ctrl+F)",
        contentTimeout: "コンテンツ検索がタイムアウトしました。キーワードまたは範囲を絞ってください",
        contentBadChars: "コンテンツ検索は NUL/制御文字に対応していません",
        shortQueryFallback: "概算結果：2 文字のクエリは有界の部分一致フォールバックを使います（遅い、または上限付きの場合があります）",
        panelCaseShort: "Aa",
        panelWholeShort: "単語",
        panelModeLabel: "モード",
        watchDegraded: "ファイル監視が低下中 · 定期更新で動作中",
        copyAll: "パスをコピー",
        copiedAll: "{n} 件のパスをコピーしました",
        contentFullIndex: "full-index",
        contentReasoningIndex: "reasoning-indexed",
        panelFilter: "読み込み済みの結果を絞り込む…",
        filterEmpty: "絞り込みに一致する読み込み済みの結果はありません",
        panelLoadMore: "さらに読み込む",
        panelHistory: "最近の検索",
        panelHistoryClear: "クリア",
        rootFilter: "ルート",
        allRoots: "すべてのルート",
        exportTitle: "結果をエクスポート",
        exportCsv: "CSV",
        exportJson: "JSON",
        exportDone: "エクスポートしました",
        exportFailed: "エクスポートに失敗しました",
        includeArchived: "アーカイブ済みセッション", contentToolResultsIndex: "ツール結果インデックス",
        insertFile: "@file を挿入", insertSession: "@session メンションを挿入",
        insertedSession: "@session メンションを挿入しました", insertSessionFailed: "挿入に失敗しました。@session メンションをコピーしました",
        mentionUnsupported: "このパスは @file メンションにできません。パスをコピーしました",
        copyMarkdown: "Markdown 引用をコピー", copiedMarkdown: "Markdown 引用をコピーしました", copyRefShort: "参照をコピー",
        evidenceTitle: "証拠の詳細", evidenceClose: "証拠の詳細を閉じる",
        evidenceHint: "結果をクリックするか Ctrl+I で、参照・鮮度・権限を確認できます。",
        evidenceKind: "種類", evidenceRef: "参照", evidenceTitleField: "タイトル", evidenceFreshness: "鮮度",
        evidencePermissions: "権限", evidenceHash: "ハッシュ", evidenceNoHash: "未報告",
        evidenceSession: "セッション ID", evidenceMessage: "メッセージ ID", evidenceMention: "メンションを挿入",
        evidenceObserved: "{time} に観測",
        freshnessFresh: "最新", freshnessStale: "古い", freshnessMissing: "欠落", freshnessUnknown: "不明",
        permissionAllowed: "許可", permissionDenied: "拒否",
        evidenceStaleHint: "この証拠はインデックス後に変更されています。引用する前に再検索してください。",
        evidenceMissingHint: "インデックスされた対象はもう存在しません。開く・位置表示は失敗します。",
        evidenceDeniedHint: "現在のワークスペースにはこの証拠を読む権限がありません。操作は無効です。",
        evidenceUnknownHint: "ホストはこのヒットの鮮度を報告していません。インデックスのスナップショットのみを反映します。",
        evidenceOmittedHint: "この行の証拠は読み込まれていません（最初の {n} 件のみ証拠付き）。クエリを絞ると読み込めます。",
        evidenceOpenFile: "ファイルを開く", evidenceOpenSession: "セッションを開く", evidenceReveal: "位置を表示",
        quickSwitchTitle: "クイック切り替え",
        quickSwitchHint: "証拠参照（ref://…）または @パス / @セッション メンションを貼り付け、Enter で開くか移動します。",
        quickSwitchInvalid: "有効な証拠参照またはメンションではありません: {value}",
        quickSwitchUnsupported: "この種類の参照はパネルから開けません: {kind}",
        openAction: "開く",
        errorMissingTarget: "対象はもう存在しません", errorOutsideRoots: "パスがインデックス済みルートの外にあります",
        errorNotAFile: "対象は通常のファイルではありません",
        openFailed: "開けませんでした: {reason}", revealFailed: "位置を表示できませんでした: {reason}",
      },
      fr: {
        scopeContent: "Contenu",
        scopeFiles: "Fichiers",
        scopeDirs: "Dossiers",
        placeholder: "Recherchez noms, chemins, contenus ou sessions… p. ex. ext:pdf size:>10mb dm:thisweek path:src",
        searchLabel: "Rechercher des fichiers",
        dialog: "Recherche de fichiers locale",
        closeTitle: "Fermer (Échap)",
        closeLabel: "Fermer",
        sortLabel: "Trier",
        sortMtime: "Modification",
        sortName: "Nom",
        sortSize: "Taille",
        sortPath: "Chemin",
        asc: "Croissant",
        descOrder: "Décroissant",
        groupContent: "Contenu",
        groupFiles: "Fichiers",
        groupDirs: "Dossiers",
        relevance: "par pertinence",
        contentBuilding: "indexation… {files} fichiers / {messages} messages",
        contentProgressFiles: "indexation… {scanned}/{total} fichiers",
        contentProgressSessions: "indexation… {scanned}/{total} sessions",
        contentShort: "Saisissez au moins 3 caractères pour chercher dans les contenus et les sessions (Ctrl+F gère les requêtes plus courtes)",
        contentDisabled: "L’index de contenu est désactivé (contentIndex: false)",
        contentCapped: "{n} premiers",
        showing: "{n} premiers",
        deduped: "{n} correspondances de noms fusionnées dans le contenu",
        loading: "Recherche…",
        emptyQuery: "Saisissez pour rechercher des noms, chemins, contenus et sessions",
        emptyResults: "Aucun résultat · essayez moins de portées ou un autre mot-clé",
        emptyScopes: "Sélectionnez au moins une portée (Contenu, Fichiers, Dossiers)",
        errorPrefix: "Échec de la recherche : ",
        retry: "Réessayer",
        indexing: "indexation en cours, résultats peut-être incomplets",
        statusLoading: "Lecture de l’état de l’index…",
        status: "Index : {entries} entrées · {mode} · {roots} racines",
        live: "en direct",
        snapshot: "instantané",
        usn: "USN",
        copyRef: "Copier la référence de preuve",
        copiedRef: "Référence copiée",
        urlRefTitle: "Référence URL · {url} · origine {origin}",
        capabilityTab: "Capacités",
        capabilityBack: "Recherche",
        capabilitySearch: "Rechercher",
        capabilityPlaceholder: "Rechercher un outil, une action MCP ou une compétence… ex. rechercher des fichiers, écrire un fichier, exécuter une commande",
        capabilityHint: "Saisissez une intention pour chercher dans les registres actifs d'outils et de compétences ; sélectionnez un résultat pour le pré-vérifier.",
        capabilityGlobalHint: "Vue du registre global : les outils limités au preset (comme bash ou write) peuvent ne pas apparaître ici.",
        capabilityTotal: "Correspondances : {n}",
        capabilityPreflight: "Pré-vérification",
        capabilityRisk: "risque : {level}",
        capabilityApproval: "approbation : {approval}",
        capabilityEmpty: "Aucune capacité correspondante · essayez une autre intention",
        capabilityError: "Échec de la requête de capacités : ",
        capabilityPreflightResult: "Pré-vérification de {id} → appelable : {value}",
        capabilityPreflightFailed: "Échec de la pré-vérification de {id} : {error}",
        requestFailed: "échec de la requête",
        copiedPath: "Chemin copié",
        revealed: "Révélé dans le gestionnaire de fichiers",
        opened: "Ouvert",
        inserted: "@file inséré",
        insertFailed: "Échec de l’insertion ; @file copié",
        jumped: "Session ouverte",
        jumpFailed: "Session ouverte, mais correspondance introuvable",
        footer: "↑↓ sélectionner · Entrée ouvrir/aller à · Ctrl+Entrée insérer une mention @ · Ctrl+I preuve · Ctrl+Maj+C copier le chemin · Ctrl+O ouvrir · Alt+1–3 portées · Échap fermer",
        results: "contenu {content} · fichiers {files} · dossiers {dirs} · {ms} ms",
        launcher: "Recherche de fichiers locale (Ctrl+Shift+F)",
        justNow: "à l’instant",
        minutesAgo: "il y a {n} min",
        hoursAgo: "il y a {n} h",
        phraseNotFound: "Aucune correspondance dans la conversation (pas encore chargée ?)",
        findOpen: "Rechercher dans la conversation",
        findTitle: "Rechercher dans la conversation",
        findAria: "Rechercher dans la conversation",
        findPlaceholder: "Rechercher dans la conversation…",
        findPlaceholderSelection: "Rechercher dans la sélection…",
        findPrev: "Correspondance précédente (Shift+F3)",
        findNext: "Correspondance suivante (F3)",
        findClose: "Fermer (Échap)",
        findCase: "Respecter la casse",
        findWhole: "Mot entier",
        findWrap: "Boucler",
        findReverse: "Rechercher en arrière",
        findMode: "Mode",
        modeNormal: "Normal",
        modeExtended: "Étendu",
        modeRegex: "Regex",
        findScope: "Dans la sélection",
        findScopeChip: "sélection {n} car.",
        findSessionChip: "cette conversation",
        findNoMatch: "Aucune correspondance",
        findEmpty: "Saisissez pour rechercher dans la conversation",
        findInvalidRegex: "Expression régulière invalide : {message}",
        findInvalidEscape: "Séquence d’échappement étendue invalide : {token}",
        findTimeout: "Délai d’exécution de la regex dépassé ; simplifiez l’expression",
        findRegexUnavailable: "Recherche par regex indisponible ici (worker bloqué)",
        findWrappedTop: "Retour en haut",
        findWrappedBottom: "Retour en bas",
        findNoWrapEnd: "Dernière correspondance atteinte (boucle désactivée)",
        findNoWrapStart: "Première correspondance atteinte (boucle désactivée)",
        findOlder: "Chargez les messages plus anciens et réessayez",
        findLoadingOlder: "Chargement des messages plus anciens…",
        findLoadedOnly: "fenêtre chargée uniquement · historique antérieur non chargé",
        findCapped: "limité",
        findCopied: "Correspondance copiée",
        findSelectionLost: "Sélection expirée ; recherche dans toute la conversation",
        findNoSession: "Ouvrez d’abord une conversation",
        findOptions: "Options",
        findExtendedHelp: "Étendu : \\n \\r \\t \\0 \\xHH \\\\",
        panelTotal: "sélectionné {index}/{total}",
        panelRangeAll: "Tout l’index",
        panelRangeSession: "Cette conversation",
        panelSessionHint: "Cette portée ne cherche que dans les messages de session indexés ; appuyez sur Ctrl+F pour une recherche en direct dans la conversation",
        panelRegexPaused: "Portée contenu suspendue en mode regex",
        panelCountBounded: "≥ {n}",
        panelCountExact: "{n}",
        contentWarning: "Avertissement d’index : {list}",
        contentBudget: "Budget de l’index de contenu atteint ; certains fichiers ne sont pas indexés",
        contentTooShort: "Le contenu nécessite au moins 3 caractères (utilisez Ctrl+F pour les recherches plus courtes)",
        contentTimeout: "Délai de recherche de contenu dépassé ; affinez la requête ou la portée",
        contentBadChars: "La recherche de contenu ne prend pas en charge les caractères NUL/de contrôle",
        shortQueryFallback: "Résultats approximatifs : une requête de 2 caractères utilise le repli par sous-chaîne borné (plus lent ou limité)",
        panelCaseShort: "Aa",
        panelWholeShort: "Mot",
        panelModeLabel: "Mode",
        watchDegraded: "surveillance dégradée ; actualisation périodique active",
        copyAll: "Copier les chemins",
        copiedAll: "{n} chemins copiés",
        contentFullIndex: "full-index",
        contentReasoningIndex: "reasoning-indexed",
        panelFilter: "Filtrer les résultats chargés…",
        filterEmpty: "Aucun résultat chargé ne correspond à ce filtre",
        panelLoadMore: "Charger plus",
        panelHistory: "Recherches récentes",
        panelHistoryClear: "Effacer",
        rootFilter: "Racine",
        allRoots: "Toutes les racines",
        exportTitle: "Exporter les résultats",
        exportCsv: "CSV",
        exportJson: "JSON",
        exportDone: "Exporté",
        exportFailed: "Échec de l’export",
        includeArchived: "Sessions archivées", contentToolResultsIndex: "résultats d’outils indexés",
        insertFile: "Insérer @file", insertSession: "Insérer une mention @session",
        insertedSession: "Mention @session insérée", insertSessionFailed: "Échec de l’insertion ; mention @session copiée",
        mentionUnsupported: "Ce chemin ne peut pas être écrit comme mention @file ; le chemin a été copié",
        copyMarkdown: "Copier la citation Markdown", copiedMarkdown: "Citation Markdown copiée", copyRefShort: "Copier la réf.",
        evidenceTitle: "Détails de la preuve", evidenceClose: "Fermer les détails de la preuve",
        evidenceHint: "Cliquez sur un résultat ou appuyez sur Ctrl+I pour inspecter sa réf., sa fraîcheur et ses permissions.",
        evidenceKind: "Type", evidenceRef: "Réf.", evidenceTitleField: "Titre", evidenceFreshness: "Fraîcheur",
        evidencePermissions: "Autorisations", evidenceHash: "Empreinte", evidenceNoHash: "non signalée",
        evidenceSession: "ID de session", evidenceMessage: "ID de message", evidenceMention: "Insérer la mention",
        evidenceObserved: "observé {time}",
        freshnessFresh: "à jour", freshnessStale: "périmée", freshnessMissing: "absente", freshnessUnknown: "inconnue",
        permissionAllowed: "autorisé", permissionDenied: "refusé",
        evidenceStaleHint: "Cette preuve a changé après son indexation ; relancez la recherche avant de la citer.",
        evidenceMissingHint: "La cible indexée n’existe plus ; l’ouverture et la localisation échoueront.",
        evidenceDeniedHint: "L’espace de travail actuel n’est pas autorisé à lire cette preuve ; les actions sont désactivées.",
        evidenceUnknownHint: "L’hôte n’a pas signalé la fraîcheur de ce résultat ; il ne reflète que l’instantané de l’index.",
        evidenceOmittedHint: "Les preuves de cette ligne ne sont pas chargées (seuls les {n} premiers résultats en portent) ; affinez la requête pour les charger à la demande.",
        evidenceOpenFile: "Ouvrir le fichier", evidenceOpenSession: "Ouvrir la session", evidenceReveal: "Localiser",
        quickSwitchTitle: "Bascule rapide",
        quickSwitchHint: "Collez une référence de preuve (ref://…) ou une mention @chemin / @session : Entrée l’ouvre ou y accède.",
        quickSwitchInvalid: "Référence ou mention invalide : {value}",
        quickSwitchUnsupported: "Le panneau ne peut pas ouvrir ce type de référence : {kind}",
        openAction: "Ouvrir",
        errorMissingTarget: "la cible n’existe plus", errorOutsideRoots: "le chemin est hors des racines indexées",
        errorNotAFile: "la cible n’est pas un fichier ordinaire",
        openFailed: "Échec de l’ouverture : {reason}", revealFailed: "Échec de la localisation : {reason}",
      },
      de: {
        scopeContent: "Inhalt",
        scopeFiles: "Dateien",
        scopeDirs: "Ordner",
        placeholder: "Namen, Pfade, Texte oder Sitzungen suchen… z. B. ext:pdf size:>10mb dm:thisweek path:src",
        searchLabel: "Dateien suchen",
        dialog: "Lokale Dateisuche",
        closeTitle: "Schließen (Esc)",
        closeLabel: "Schließen",
        sortLabel: "Sortieren",
        sortMtime: "Geändert",
        sortName: "Name",
        sortSize: "Größe",
        sortPath: "Pfad",
        asc: "Aufsteigend",
        descOrder: "Absteigend",
        groupContent: "Inhalt",
        groupFiles: "Dateien",
        groupDirs: "Ordner",
        relevance: "nach Relevanz",
        contentBuilding: "Indexierung läuft… {files} Dateien / {messages} Nachrichten",
        contentProgressFiles: "Indexierung läuft… {scanned}/{total} Dateien",
        contentProgressSessions: "Indexierung läuft… {scanned}/{total} Sitzungen",
        contentShort: "Mindestens 3 Zeichen eingeben, um Texte und Sitzungen zu durchsuchen (Ctrl+F für kürzere Suchbegriffe)",
        contentDisabled: "Inhaltsindex ist deaktiviert (contentIndex: false)",
        contentCapped: "erste {n}",
        showing: "erste {n}",
        deduped: "{n} Namensreffer in Inhalt zusammengeführt",
        loading: "Suche…",
        emptyQuery: "Tippen, um Dateinamen, Pfade, Texte und Sitzungen zu durchsuchen",
        emptyResults: "Keine Treffer · weniger Bereiche oder anderen Suchbegriff versuchen",
        emptyScopes: "Mindestens einen Bereich auswählen (Inhalt, Dateien, Ordner)",
        errorPrefix: "Suche fehlgeschlagen: ",
        retry: "Erneut versuchen",
        indexing: "Indexierung läuft, Ergebnisse evtl. unvollständig",
        statusLoading: "Indexstatus wird gelesen…",
        status: "Index {entries} Einträge · {mode} · {roots} Stammverzeichnisse",
        live: "live",
        snapshot: "Snapshot",
        usn: "USN",
        copyRef: "Evidenz-Referenz kopieren",
        copiedRef: "Referenz kopiert",
        urlRefTitle: "URL-Referenz · {url} · Quelle {origin}",
        capabilityTab: "Fähigkeiten",
        capabilityBack: "Suche",
        capabilitySearch: "Suchen",
        capabilityPlaceholder: "Werkzeug, MCP-Aktion oder Skill finden… z. B. Dateien suchen, Datei schreiben, Befehl ausführen",
        capabilityHint: "Absicht eingeben, um die aktiven Werkzeug- und Skill-Registries zu durchsuchen; Ergebnis auswählen, um es vorab zu prüfen.",
        capabilityGlobalHint: "Globale Registry-Ansicht: preset-beschränkte Werkzeuge (z. B. bash oder write) erscheinen hier möglicherweise nicht.",
        capabilityTotal: "Treffer: {n}",
        capabilityPreflight: "Vorabprüfung",
        capabilityRisk: "Risiko: {level}",
        capabilityApproval: "Freigabe: {approval}",
        capabilityEmpty: "Keine passende Fähigkeit · andere Absicht versuchen",
        capabilityError: "Fähigkeits-Anfrage fehlgeschlagen: ",
        capabilityPreflightResult: "Vorabprüfung von {id} → aufrufbar: {value}",
        capabilityPreflightFailed: "Vorabprüfung von {id} fehlgeschlagen: {error}",
        requestFailed: "Anfrage fehlgeschlagen",
        copiedPath: "Pfad kopiert",
        revealed: "Im Dateimanager angezeigt",
        opened: "Geöffnet",
        inserted: "@file eingefügt",
        insertFailed: "Einfügen fehlgeschlagen; @file kopiert",
        jumped: "Sitzung geöffnet",
        jumpFailed: "Sitzung geöffnet, Treffer aber nicht gefunden",
        footer: "↑↓ auswählen · Enter öffnen/springen · Ctrl+Enter @-Erwähnung einfügen · Ctrl+I Evidenz · Ctrl+Shift+C Pfad kopieren · Ctrl+O öffnen · Alt+1–3 Bereiche · Esc schließen",
        results: "Inhalt {content} · Dateien {files} · Ordner {dirs} · {ms} ms",
        launcher: "Lokale Dateisuche (Ctrl+Shift+F)",
        justNow: "gerade eben",
        minutesAgo: "vor {n} Min.",
        hoursAgo: "vor {n} Std.",
        phraseNotFound: "Kein Treffer in der Unterhaltung (evtl. noch nicht geladen)",
        findOpen: "In Unterhaltung suchen",
        findTitle: "In Unterhaltung suchen",
        findAria: "In Unterhaltung suchen",
        findPlaceholder: "In Unterhaltung suchen…",
        findPlaceholderSelection: "In Auswahl suchen…",
        findPrev: "Vorheriger Treffer (Shift+F3)",
        findNext: "Nächster Treffer (F3)",
        findClose: "Schließen (Esc)",
        findCase: "Groß-/Kleinschreibung beachten",
        findWhole: "Ganzes Wort",
        findWrap: "Umlaufend suchen",
        findReverse: "Rückwärts suchen",
        findMode: "Modus",
        modeNormal: "Normal",
        modeExtended: "Erweitert",
        modeRegex: "Regex",
        findScope: "In Auswahl",
        findScopeChip: "Auswahl {n} Zeichen",
        findSessionChip: "diese Unterhaltung",
        findNoMatch: "Keine Treffer",
        findEmpty: "Tippen, um in dieser Unterhaltung zu suchen",
        findInvalidRegex: "Ungültiger regulärer Ausdruck: {message}",
        findInvalidEscape: "Ungültige Extended-Escape-Sequenz: {token}",
        findTimeout: "Zeitüberschreitung bei Regex; Ausdruck vereinfachen",
        findRegexUnavailable: "Regex-Suche ist hier nicht verfügbar (Worker blockiert)",
        findWrappedTop: "Am Anfang fortgesetzt",
        findWrappedBottom: "Am Ende fortgesetzt",
        findNoWrapEnd: "Letzter Treffer erreicht (Umlauf aus)",
        findNoWrapStart: "Erster Treffer erreicht (Umlauf aus)",
        findOlder: "Frühere Nachrichten laden und erneut versuchen",
        findLoadingOlder: "Frühere Nachrichten werden geladen…",
        findLoadedOnly: "nur geladener Bereich · frühere Historie nicht geladen",
        findCapped: "begrenzt",
        findCopied: "Treffer kopiert",
        findSelectionLost: "Auswahl abgelaufen; gesamte Unterhaltung wird durchsucht",
        findNoSession: "Zuerst eine Unterhaltung öffnen",
        findOptions: "Optionen",
        findExtendedHelp: "Erweitert: \\n \\r \\t \\0 \\xHH \\\\",
        panelTotal: "ausgewählt {index}/{total}",
        panelRangeAll: "Gesamter Index",
        panelRangeSession: "Diese Unterhaltung",
        panelSessionHint: "Dieser Bereich durchsucht nur indizierte Sitzungsnachrichten; Ctrl+F für die Live-Suche in der Unterhaltung",
        panelRegexPaused: "Inhaltssuche im Regex-Modus pausiert",
        panelCountBounded: "≥ {n}",
        panelCountExact: "{n}",
        contentWarning: "Indexwarnung: {list}",
        contentBudget: "Budget des Inhaltsindex erreicht; einige Dateien sind nicht indiziert",
        contentTooShort: "Inhalt braucht mindestens 3 Zeichen (Ctrl+F für kürzere Suchen)",
        contentTimeout: "Zeitüberschreitung bei der Inhaltssuche; Suchanfrage oder Bereich einschränken",
        contentBadChars: "Inhaltssuche unterstützt keine NUL-/Steuerzeichen",
        shortQueryFallback: "Ungefähre Ergebnisse: 2-Zeichen-Abfragen nutzen den begrenzten Teilstring-Fallback (evtl. langsamer oder gekürzt)",
        panelCaseShort: "Aa",
        panelWholeShort: "Wort",
        panelModeLabel: "Modus",
        watchDegraded: "Watcher eingeschränkt; regelmäßige Aktualisierung aktiv",
        copyAll: "Pfade kopieren",
        copiedAll: "{n} Pfade kopiert",
        contentFullIndex: "full-index",
        contentReasoningIndex: "reasoning-indexed",
        panelFilter: "Geladene Ergebnisse filtern…",
        filterEmpty: "Kein geladenes Ergebnis entspricht diesem Filter",
        panelLoadMore: "Mehr laden",
        panelHistory: "Letzte Suchen",
        panelHistoryClear: "Löschen",
        rootFilter: "Stammverzeichnis",
        allRoots: "Alle Stammverzeichnisse",
        exportTitle: "Ergebnisse exportieren",
        exportCsv: "CSV",
        exportJson: "JSON",
        exportDone: "Exportiert",
        exportFailed: "Export fehlgeschlagen",
        includeArchived: "Archivierte Sitzungen", contentToolResultsIndex: "Tool-Ergebnisse indiziert",
        insertFile: "@file einfügen", insertSession: "@session-Erwähnung einfügen",
        insertedSession: "@session-Erwähnung eingefügt", insertSessionFailed: "Einfügen fehlgeschlagen; @session-Erwähnung kopiert",
        mentionUnsupported: "Dieser Pfad lässt sich nicht als @file-Erwähnung schreiben; der Pfad wurde kopiert",
        copyMarkdown: "Markdown-Zitat kopieren", copiedMarkdown: "Markdown-Zitat kopiert", copyRefShort: "Referenz kopieren",
        evidenceTitle: "Evidenzdetails", evidenceClose: "Evidenzdetails schließen",
        evidenceHint: "Klicke ein Ergebnis an oder drücke Ctrl+I, um Referenz, Frische und Berechtigungen zu prüfen.",
        evidenceKind: "Art", evidenceRef: "Referenz", evidenceTitleField: "Titel", evidenceFreshness: "Frische",
        evidencePermissions: "Berechtigungen", evidenceHash: "Prüfsumme", evidenceNoHash: "nicht gemeldet",
        evidenceSession: "Sitzungs-ID", evidenceMessage: "Nachrichten-ID", evidenceMention: "Erwähnung einfügen",
        evidenceObserved: "beobachtet {time}",
        freshnessFresh: "aktuell", freshnessStale: "veraltet", freshnessMissing: "fehlend", freshnessUnknown: "unbekannt",
        permissionAllowed: "erlaubt", permissionDenied: "verweigert",
        evidenceStaleHint: "Diese Evidenz hat sich nach der Indexierung geändert; suche vor dem Zitieren erneut.",
        evidenceMissingHint: "Das indexierte Ziel existiert nicht mehr; Öffnen und Anzeigen werden fehlschlagen.",
        evidenceDeniedHint: "Der aktuelle Arbeitsbereich darf diese Evidenz nicht lesen; Aktionen sind deaktiviert.",
        evidenceUnknownHint: "Der Host meldet für diesen Treffer keine Frische; er spiegelt nur den Index-Snapshot wider.",
        evidenceOmittedHint: "Für diese Zeile wurden keine Belege geladen (nur die ersten {n} Ergebnisse enthalten sie); schränke die Abfrage ein, um sie bei Bedarf zu laden.",
        evidenceOpenFile: "Datei öffnen", evidenceOpenSession: "Sitzung öffnen", evidenceReveal: "Anzeigen",
        quickSwitchTitle: "Schnellwechsel",
        quickSwitchHint: "Füge eine Evidenzreferenz (ref://…) oder eine @Pfad- / @Sitzung-Erwähnung ein: Enter öffnet sie.",
        quickSwitchInvalid: "Keine gültige Evidenzreferenz oder Erwähnung: {value}",
        quickSwitchUnsupported: "Diese Referenzart kann das Panel nicht öffnen: {kind}",
        openAction: "Öffnen",
        errorMissingTarget: "das Ziel existiert nicht mehr", errorOutsideRoots: "der Pfad liegt außerhalb der indizierten Wurzeln",
        errorNotAFile: "das Ziel ist keine reguläre Datei",
        openFailed: "Öffnen fehlgeschlagen: {reason}", revealFailed: "Anzeigen fehlgeschlagen: {reason}",
      },
      ru: {
        scopeContent: "Содержимое",
        scopeFiles: "Файлы",
        scopeDirs: "Папки",
        placeholder: "Поиск по именам, путям, содержимому или сессиям… напр. ext:pdf size:>10mb dm:thisweek path:src",
        searchLabel: "Поиск файлов",
        dialog: "Локальный поиск файлов",
        closeTitle: "Закрыть (Esc)",
        closeLabel: "Закрыть",
        sortLabel: "Сортировка",
        sortMtime: "По изменению",
        sortName: "По имени",
        sortSize: "По размеру",
        sortPath: "По пути",
        asc: "По возрастанию",
        descOrder: "По убыванию",
        groupContent: "Содержимое",
        groupFiles: "Файлы",
        groupDirs: "Папки",
        relevance: "по релевантности",
        contentBuilding: "индексация… {files} файлов / {messages} сообщений",
        contentProgressFiles: "индексация… {scanned}/{total} файлов",
        contentProgressSessions: "индексация… {scanned}/{total} сессий",
        contentShort: "Введите не менее 3 символов для поиска по содержимому и сессиям (для коротких запросов используйте Ctrl+F)",
        contentDisabled: "Индекс содержимого отключён (contentIndex: false)",
        contentCapped: "первые {n}",
        showing: "первые {n}",
        deduped: "{n} совпадений по именам объединено с содержимым",
        loading: "Поиск…",
        emptyQuery: "Введите запрос для поиска по именам файлов, путям, содержимому и сессиям",
        emptyResults: "Нет совпадений · сократите области поиска или смените запрос",
        emptyScopes: "Выберите хотя бы одну область (Содержимое, Файлы, Папки)",
        errorPrefix: "Ошибка поиска: ",
        retry: "Повторить",
        indexing: "идёт индексация, результаты могут быть неполными",
        statusLoading: "Чтение состояния индекса…",
        status: "Индекс: {entries} записей · {mode} · корней: {roots}",
        live: "в реальном времени",
        snapshot: "снимок",
        usn: "USN",
        copyRef: "Копировать ссылку-доказательство",
        copiedRef: "Ссылка скопирована",
        urlRefTitle: "Ссылка URL · {url} · источник {origin}",
        capabilityTab: "Возможности",
        capabilityBack: "Поиск",
        capabilitySearch: "Найти",
        capabilityPlaceholder: "Найдите инструмент, действие MCP или навык… напр. поиск файлов, запись файла, запуск команды",
        capabilityHint: "Введите задачу, чтобы искать в живых реестрах инструментов и навыков; выберите результат для предварительной проверки.",
        capabilityGlobalHint: "Просмотр глобального реестра: инструменты, ограниченные пресетом (например, bash или write), могут здесь не отображаться.",
        capabilityTotal: "Совпадения: {n}",
        capabilityPreflight: "Предпроверка",
        capabilityRisk: "риск: {level}",
        capabilityApproval: "одобрение: {approval}",
        capabilityEmpty: "Нет подходящих возможностей · попробуйте другую задачу",
        capabilityError: "Запрос возможностей не удался: ",
        capabilityPreflightResult: "Предпроверка {id} → вызываемо: {value}",
        capabilityPreflightFailed: "Предпроверка {id} не удалась: {error}",
        requestFailed: "запрос не выполнен",
        copiedPath: "Путь скопирован",
        revealed: "Показано в файловом менеджере",
        opened: "Открыто",
        inserted: "Вставлено @file",
        insertFailed: "Вставка не удалась; @file скопирован",
        jumped: "Сессия открыта",
        jumpFailed: "Сессия открыта, но совпадение не найдено",
        footer: "↑↓ выбрать · Enter открыть/перейти · Ctrl+Enter вставить упоминание @ · Ctrl+I доказательство · Ctrl+Shift+C копировать путь · Ctrl+O открыть · Alt+1–3 области · Esc закрыть",
        results: "содержимое {content} · файлы {files} · папки {dirs} · {ms} мс",
        launcher: "Локальный поиск файлов (Ctrl+Shift+F)",
        justNow: "только что",
        minutesAgo: "{n} мин назад",
        hoursAgo: "{n} ч назад",
        phraseNotFound: "В беседе нет совпадений (возможно, она ещё не загружена)",
        findOpen: "Найти в беседе",
        findTitle: "Найти в беседе",
        findAria: "Найти в беседе",
        findPlaceholder: "Найти в беседе…",
        findPlaceholderSelection: "Найти в выделении…",
        findPrev: "Предыдущее совпадение (Shift+F3)",
        findNext: "Следующее совпадение (F3)",
        findClose: "Закрыть (Esc)",
        findCase: "С учётом регистра",
        findWhole: "Слово целиком",
        findWrap: "Переход по кругу",
        findReverse: "Обратный поиск",
        findMode: "Режим",
        modeNormal: "Обычный",
        modeExtended: "Расширенный",
        modeRegex: "Regex",
        findScope: "В выделении",
        findScopeChip: "выделено {n} симв.",
        findSessionChip: "эта беседа",
        findNoMatch: "Нет совпадений",
        findEmpty: "Введите текст для поиска в этой беседе",
        findInvalidRegex: "Некорректное регулярное выражение: {message}",
        findInvalidEscape: "Некорректный escape в расширенном режиме: {token}",
        findTimeout: "Время ожидания regex истекло; упростите выражение",
        findRegexUnavailable: "Поиск по regex здесь недоступен (worker заблокирован)",
        findWrappedTop: "Переход к началу",
        findWrappedBottom: "Переход к концу",
        findNoWrapEnd: "Достигнуто последнее совпадение (переход по кругу выключен)",
        findNoWrapStart: "Достигнуто первое совпадение (переход по кругу выключен)",
        findOlder: "Загрузите более ранние сообщения и повторите",
        findLoadingOlder: "Загрузка более ранних сообщений…",
        findLoadedOnly: "только загруженное окно · ранняя история не загружена",
        findCapped: "ограничено",
        findCopied: "Совпадение скопировано",
        findSelectionLost: "Выделение сброшено; поиск по всей беседе",
        findNoSession: "Сначала откройте беседу",
        findOptions: "Параметры",
        findExtendedHelp: "Расширенный: \\n \\r \\t \\0 \\xHH \\\\",
        panelTotal: "выбрано {index}/{total}",
        panelRangeAll: "Весь индекс",
        panelRangeSession: "Эта беседа",
        panelSessionHint: "Эта область ищет только проиндексированные сообщения сессий; для поиска в текущей беседе нажмите Ctrl+F",
        panelRegexPaused: "В режиме regex поиск по содержимому приостановлен",
        panelCountBounded: "≥ {n}",
        panelCountExact: "{n}",
        contentWarning: "Предупреждение индекса: {list}",
        contentBudget: "Достигнут лимит индекса содержимого; часть файлов не проиндексирована",
        contentTooShort: "Для поиска по содержимому нужно не менее 3 символов (для коротких запросов используйте Ctrl+F)",
        contentTimeout: "Время ожидания поиска по содержимому истекло; сузьте запрос или область",
        contentBadChars: "Поиск по содержимому не поддерживает NUL и управляющие символы",
        shortQueryFallback: "Приблизительные результаты: запрос из 2 символов использует ограниченный резервный поиск по подстроке (может быть медленнее или ограничен)",
        panelCaseShort: "Aa",
        panelWholeShort: "Слово",
        panelModeLabel: "Режим",
        watchDegraded: "watcher работает в ограниченном режиме; включено периодическое обновление",
        copyAll: "Копировать пути",
        copiedAll: "Скопировано путей: {n}",
        contentFullIndex: "full-index",
        contentReasoningIndex: "reasoning-indexed",
        panelFilter: "Фильтр загруженных результатов…",
        filterEmpty: "Ни один загруженный результат не соответствует фильтру",
        panelLoadMore: "Загрузить ещё",
        panelHistory: "Недавние запросы",
        panelHistoryClear: "Очистить",
        rootFilter: "Корень",
        allRoots: "Все корни",
        exportTitle: "Экспорт результатов",
        exportCsv: "CSV",
        exportJson: "JSON",
        exportDone: "Экспортировано",
        exportFailed: "Не удалось экспортировать",
        includeArchived: "Архивные сессии", contentToolResultsIndex: "результаты инструментов",
        insertFile: "Вставить @file", insertSession: "Вставить упоминание @session",
        insertedSession: "Упоминание @session вставлено", insertSessionFailed: "Вставка не удалась; упоминание @session скопировано",
        mentionUnsupported: "Этот путь нельзя записать как упоминание @file; путь скопирован",
        copyMarkdown: "Копировать цитату Markdown", copiedMarkdown: "Цитата Markdown скопирована", copyRefShort: "Копировать ссылку",
        evidenceTitle: "Детали доказательства", evidenceClose: "Закрыть детали доказательства",
        evidenceHint: "Нажмите на результат или Ctrl+I, чтобы увидеть ссылку, актуальность и права.",
        evidenceKind: "Тип", evidenceRef: "Ссылка", evidenceTitleField: "Заголовок", evidenceFreshness: "Актуальность",
        evidencePermissions: "Права", evidenceHash: "Хеш", evidenceNoHash: "не сообщается",
        evidenceSession: "ID сессии", evidenceMessage: "ID сообщения", evidenceMention: "Вставить упоминание",
        evidenceObserved: "наблюдалось {time}",
        freshnessFresh: "актуально", freshnessStale: "устарело", freshnessMissing: "отсутствует", freshnessUnknown: "неизвестно",
        permissionAllowed: "разрешено", permissionDenied: "запрещено",
        evidenceStaleHint: "Доказательство изменилось после индексации; повторите поиск перед цитированием.",
        evidenceMissingHint: "Проиндексированный объект больше не существует; открытие и поиск не удадутся.",
        evidenceDeniedHint: "Текущее рабочее пространство не имеет права читать это доказательство; действия отключены.",
        evidenceUnknownHint: "Хост не сообщил актуальность для этого результата; показан только снимок индекса.",
        evidenceOmittedHint: "Для этой строки доказательства не загружены (их содержат только первые {n} результатов); сузьте запрос, чтобы загрузить их по требованию.",
        evidenceOpenFile: "Открыть файл", evidenceOpenSession: "Открыть сессию", evidenceReveal: "Показать в папке",
        quickSwitchTitle: "Быстрый переход",
        quickSwitchHint: "Вставьте ссылку на доказательство (ref://…) или упоминание @путь / @сессия: Enter откроет или перейдёт.",
        quickSwitchInvalid: "Это не допустимая ссылка или упоминание: {value}",
        quickSwitchUnsupported: "Панель не может открыть этот тип ссылки: {kind}",
        openAction: "Открыть",
        errorMissingTarget: "объект больше не существует", errorOutsideRoots: "путь вне проиндексированных корней",
        errorNotAFile: "объект не является обычным файлом",
        openFailed: "Не удалось открыть: {reason}", revealFailed: "Не удалось показать: {reason}",
      },
    }
    // Resolve the panel locale on every lookup: the host sets <html lang>
    // from the active DSH locale after client boot, so a module-load constant
    // can stay stale (the served document starts as lang="en" even when the
    // product language is Chinese). Unsupported/absent tags default to zh.
    const LOCALE_TAGS = ['zh', 'es', 'pt', 'hi', 'ja', 'fr', 'de', 'ru', 'en']
    function currentLang() {
      const hostTag = typeof document !== 'undefined' && document.documentElement ? document.documentElement.lang : ''
      const tag = String(hostTag || (typeof navigator !== 'undefined' && navigator.language) || '').toLowerCase()
      for (const id of LOCALE_TAGS) {
        if (tag.startsWith(id)) return id
      }
      return 'zh'
    }
    function t(key, vars) {
      const text = STRINGS[currentLang()] || STRINGS.en
      let value = text[key] || STRINGS.en[key] || key
      if (vars) value = value.replace(/\{(\w+)\}/g, (_, name) => String(vars[name] ?? ''))
      return value
    }

    function formatRelative(ms) {
      const diff = Date.now() - ms
      if (diff >= 0 && diff < 60_000) return t('justNow')
      if (diff >= 0 && diff < 3_600_000) return t('minutesAgo', { n: Math.floor(diff / 60_000) })
      if (diff >= 0 && diff < 86_400_000) return t('hoursAgo', { n: Math.floor(diff / 3_600_000) })
      return ''
    }

    // A `ref://url?...` ref carries the readable URL as a query parameter. The
    // panel has no server route that returns URL occurrences, so this only
    // formats a URL ref that already arrived on a hit: file/session refs keep
    // the plain "ref" chip, URL refs show the readable URL plus origin/title.
    function parseUrlRefInfo(ref) {
      if (typeof ref !== 'string' || !ref.startsWith('ref://url?')) return null
      try {
        const parsed = new URL(ref)
        const target = parsed.searchParams.get('url') || parsed.searchParams.get('u')
        if (target === null || target === '') return null
        const address = new URL(target)
        const origin = address.origin && address.origin !== 'null' ? address.origin : (address.host || 'url')
        return { url: target, origin }
      } catch {
        return null
      }
    }

    /** Readable one-line URL for the ref chip: drop the scheme, cap the width. */
    function shortUrlLabel(url, max) {
      const limit = typeof max === 'number' && max > 8 ? max : 56
      const text = String(url).replace(/^[a-z][a-z0-9+.-]*:\/\//i, '')
      return text.length <= limit ? text : text.slice(0, limit - 1) + '…'
    }

    function copyText(text) {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') return navigator.clipboard.writeText(text)
      return new Promise((resolve, reject) => {
        const area = document.createElement('textarea')
        area.value = text
        document.body.appendChild(area)
        area.select()
        try {
          if (document.execCommand('copy')) resolve()
          else reject(new Error('copy failed'))
        } finally {
          area.remove()
        }
      })
    }

    // ── evidence refs: official @file/@session interop ──────────────────────
    // The host composer owns fixed mention grammars (file-reference: `@path` /
    // `@"path with spaces"`; session-reference: `@[label](dsh-session:<b64url>)`).
    // These helpers reproduce them byte-for-byte, map `ref://file` back to the
    // `@path` grammar, and turn one hit (or one pasted ref) into the evidence
    // model the detail pane and Quick Switch render.
    /** Encode a session id exactly like the host's `encodeSessionReferenceUri`. */
    function encodeSessionRefId(sessionId) {
      if (typeof sessionId !== 'string' || sessionId === '') return null
      try {
        const bytes = new TextEncoder().encode(JSON.stringify(sessionId))
        let binary = ''
        for (let index = 0; index < bytes.length; index++) binary += String.fromCharCode(bytes[index])
        if (typeof btoa !== 'function') return null
        const encoded = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
        return encoded === '' ? null : 'dsh-session:' + encoded
      } catch { return null }
    }

    /** Decode a canonical `dsh-session:` URI back to its id (null when not canonical). */
    function decodeSessionRefId(ref) {
      if (typeof ref !== 'string' || !ref.startsWith('dsh-session:')) return null
      const payload = ref.slice('dsh-session:'.length)
      if (payload === '' || !/^[A-Za-z0-9_-]+$/.test(payload)) return null
      try {
        const padded = payload.replace(/-/g, '+').replace(/_/g, '/')
        const full = padded + '='.repeat((4 - padded.length % 4) % 4)
        const binary = typeof atob === 'function' ? atob(full) : ''
        const bytes = new Uint8Array(binary.length)
        for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index)
        const sessionId = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
        if (typeof sessionId !== 'string' || sessionId === '') return null
        return encodeSessionRefId(sessionId) === ref ? sessionId : null
      } catch { return null }
    }

    /** Decode one base64url JSON string parameter (`sid` in event/spill refs). */
    function decodeSessionIdParamValue(value) {
      if (typeof value !== 'string' || value === '' || !/^[A-Za-z0-9_-]+$/.test(value)) return null
      try {
        const padded = value.replace(/-/g, '+').replace(/_/g, '/')
        const full = padded + '='.repeat((4 - padded.length % 4) % 4)
        const binary = typeof atob === 'function' ? atob(full) : ''
        const bytes = new Uint8Array(binary.length)
        for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index)
        const sessionId = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
        return typeof sessionId === 'string' && sessionId !== '' ? sessionId : null
      } catch { return null }
    }

    /** Format one file path with the host's official `@file` grammar. */
    function fileMentionFor(path) {
      if (typeof path !== 'string' || path === '') return null
      if (/[\u0000-\u001f\u007f-\u009f"]/u.test(path)) return null
      return /\s/u.test(path) ? '@"' + path + '"' : '@' + path
    }

    /** Format one directory with the host's `@folder` grammar (trailing slash). */
    function folderMentionFor(path) {
      if (typeof path !== 'string' || path === '') return null
      const directory = /[\\/]$/.test(path) ? path : path + '/'
      if (/[\u0000-\u001f\u007f-\u009f"]/u.test(directory)) return null
      return /\s/u.test(directory) ? '@"' + directory + '"' : '@' + directory
    }

    /** Parse a complete `@path`/`@"path"` mention (null outside that grammar). */
    function parseFileMention(text) {
      const value = typeof text === 'string' ? text.trim() : ''
      if (value.length < 2 || value.charAt(0) !== '@' || value.startsWith('@[')) return null
      if (value.charAt(1) === '"') {
        if (value.length < 4 || !value.endsWith('"')) return null
        const inner = value.slice(2, -1)
        if (inner === '' || inner.includes('"') || /[\u0000-\u001f\u007f-\u009f]/u.test(inner)) return null
        return inner
      }
      // The host strips sentence punctuation after an unquoted path token.
      const token = value.slice(1).replace(/[.,;:!?\u3002\u3001\uff1b\uff1a\uff01\uff1f]+$/u, '')
      return token === '' || /\s/u.test(token) || /[\u0000-\u001f\u007f-\u009f]/u.test(token) ? null : token
    }

    /** Parse a complete official `@[label](dsh-session:…)` session mention. */
    function parseSessionMention(text) {
      const value = typeof text === 'string' ? text.trim() : ''
      const match = /^@\[((?:\\.|[^\\\]])*)\]\((dsh-session:[^\s)]*)\)$/u.exec(value)
      if (match === null) return null
      const sessionId = decodeSessionRefId(match[2])
      if (sessionId === null) return null
      return { ref: match[2], sessionId, label: match[1].replace(/\\(.)/gu, '$1') }
    }

    /** Build the canonical `ref://file` URI for one path (mirrors src/refs.ts fileRef). */
    function fileRefForPath(path) {
      if (typeof path !== 'string' || path === '') return null
      return 'ref://file?' + new URLSearchParams({ path }).toString()
    }

    /** Parse one evidence ref URI into its identity fields (null when unsupported). */
    function parseRefUri(ref) {
      if (typeof ref !== 'string' || ref === '') return null
      const sessionId = decodeSessionRefId(ref)
      if (sessionId !== null) return { kind: 'session', ref, sessionId }
      if (!ref.startsWith('ref://')) return null
      let url
      try { url = new URL(ref) } catch { return null }
      const digest = () => {
        const value = (url.searchParams.get('sha256') || '').toLowerCase()
        return /^[0-9a-f]{64}$/.test(value) ? value : ''
      }
      if (url.host === 'file') {
        const path = url.searchParams.get('path') || ''
        if (path === '') return null
        const sha256 = digest()
        return { kind: 'file', ref, path, ...(sha256 === '' ? {} : { sha256 }) }
      }
      if (url.host === 'url') {
        const target = url.searchParams.get('url') || url.searchParams.get('u') || ''
        if (target === '') return null
        const sha256 = digest()
        return { kind: 'url', ref, url: target, ...(sha256 === '' ? {} : { sha256 }) }
      }
      if (url.host === 'session-event') {
        // Mirror src/refs.ts: a missing seq parameter reads as 0 there too.
        const sid = decodeSessionIdParamValue(url.searchParams.get('sid'))
        const seq = Number(url.searchParams.get('seq') ?? '')
        if (sid === null || !Number.isInteger(seq) || seq < 0) return null
        return { kind: 'session-event', ref, sessionId: sid, seq }
      }
      if (url.host === 'spill') {
        // Mirror src/refs.ts: a missing seq is omitted, not zero.
        const path = url.searchParams.get('path') || ''
        if (path === '') return null
        const sid = decodeSessionIdParamValue(url.searchParams.get('sid'))
        const seqRaw = url.searchParams.get('seq')
        const seq = seqRaw === null ? -1 : Number(seqRaw)
        return { kind: 'spill', ref, path, ...(sid === null ? {} : { sessionId: sid }), ...(Number.isInteger(seq) && seq >= 0 ? { seq } : {}) }
      }
      if (url.host === 'attachment') {
        const sha256 = (url.searchParams.get('sha256') || '').toLowerCase()
        if (!/^[0-9a-f]{64}$/.test(sha256)) return null
        return { kind: 'attachment', ref, sha256 }
      }
      return null
    }

    /** Last path segment, for a readable evidence title. */
    function baseNameOf(path) {
      const parts = String(path).split(/[\\/]/u).filter(part => part !== '')
      return parts.length === 0 ? '' : parts[parts.length - 1]
    }

    /** Render one session mention with the host's label escaping. */
    function sessionMentionFor(ref, label) {
      if (typeof ref !== 'string' || !ref.startsWith('dsh-session:')) return null
      const value = typeof label === 'string' && label !== '' ? label : ref.slice('dsh-session:'.length)
      return '@[' + value.replace(/[\\\]]/gu, match => '\\' + match) + '](' + ref + ')'
    }

    /** Validate/read the additive `freshness` block a hit may carry. */
    function normalizeFreshness(value) {
      if (value === null || typeof value !== 'object') return null
      const state = value.state
      if (state !== 'fresh' && state !== 'stale' && state !== 'missing' && state !== 'unknown') return null
      return {
        state,
        ...(typeof value.observedAt === 'number' && Number.isFinite(value.observedAt) ? { observedAt: value.observedAt } : {}),
        ...(typeof value.mtime === 'number' && Number.isFinite(value.mtime) ? { mtime: value.mtime } : {}),
      }
    }

    /** Validate/read the additive `permissions` block a hit may carry. */
    function normalizePermissions(value) {
      if (value === null || typeof value !== 'object') return null
      if (value.read !== 'allowed' && value.read !== 'denied') return null
      const visibility = value.visibility
      if (visibility !== 'workspace' && visibility !== 'roots' && visibility !== 'session' && visibility !== 'external') return null
      return { read: value.read, visibility, reason: typeof value.reason === 'string' ? value.reason : '' }
    }

    /** Permissions implied by the scope a hit was returned from (no server block). */
    function defaultPermissionsFor(kind) {
      if (kind === 'session' || kind === 'session-event') return { read: 'allowed', visibility: 'session', reason: '' }
      if (kind === 'file' || kind === 'dir' || kind === 'spill') return { read: 'allowed', visibility: 'roots', reason: '' }
      return { read: 'allowed', visibility: 'external', reason: '' }
    }

    /** One-line Markdown citation for an evidence model ('' when it has no address). */
    function markdownCitationFor(model) {
      if (model === null || typeof model !== 'object') return ''
      const target = model.kind === 'url' && typeof model.url === 'string' && model.url !== ''
        ? model.url
        : typeof model.sessionRef === 'string' && model.sessionRef !== '' ? model.sessionRef : model.ref
      if (typeof target !== 'string' || target === '') return ''
      const label = (typeof model.title === 'string' && model.title !== '' ? model.title : target).replace(/[\\\]]/gu, match => '\\' + match)
      return '[' + label + '](' + target + ')'
    }

    /**
     * Normalize one panel hit into the evidence detail model. Server-reported
     * freshness/permissions/hash win; when the host does not report them the
     * model still exposes a derived view (scope permissions, unknown freshness).
     */
    function evidenceForHit(group, hit) {
      const record = hit !== null && typeof hit === 'object' ? hit : {}
      const ref = typeof record.ref === 'string' ? record.ref : ''
      const parsed = parseRefUri(ref)
      const parsedSession = parsed !== null && (parsed.kind === 'session' || parsed.kind === 'session-event')
      const isSession = parsed !== null ? parsedSession : group === 'content' && record.kind === 'session'
      const kind = parsed !== null
        ? parsed.kind
        : isSession ? 'session'
          : record.dir === true || group === 'dirs' ? 'dir'
            : group === 'files' || group === 'content' ? 'file' : 'unknown'
      const path = typeof record.path === 'string' && record.path !== ''
        ? record.path
        : parsed !== null && (parsed.kind === 'file' || parsed.kind === 'spill') ? parsed.path : ''
      const url = parsed !== null && parsed.kind === 'url' ? parsed.url : ''
      const sessionId = parsedSession ? parsed.sessionId : typeof record.sessionId === 'string' ? record.sessionId : ''
      const sessionRef = parsed !== null && parsed.kind === 'session'
        ? ref
        : sessionId === '' ? '' : (encodeSessionRefId(sessionId) || '')
      const hashValue = typeof record.hash === 'string'
        ? record.hash
        : record.hash !== null && typeof record.hash === 'object' && typeof record.hash.value === 'string' ? record.hash.value : ''
      const reportedHash = /^[0-9a-fA-F]{64}$/.test(hashValue) ? hashValue.toLowerCase() : ''
      const refHash = parsed !== null && typeof parsed.sha256 === 'string' ? parsed.sha256 : ''
      const hash = reportedHash !== '' ? reportedHash : refHash
      const title = typeof record.title === 'string' && record.title !== ''
        ? record.title
        : typeof record.name === 'string' && record.name !== ''
          ? record.name
          : path !== '' ? baseNameOf(path) : sessionId !== '' ? sessionId : url !== '' ? url : ref
      const mention = isSession
        ? (sessionRef === '' ? null : sessionMentionFor(sessionRef, title))
        : path === '' ? null : kind === 'dir' ? folderMentionFor(path) : fileMentionFor(path)
      const reportedFreshness = normalizeFreshness(record.freshness)
      const reportedPermissions = normalizePermissions(record.permissions)
      const freshness = reportedFreshness === null ? { state: 'unknown' } : reportedFreshness
      const permissions = reportedPermissions === null ? defaultPermissionsFor(kind) : reportedPermissions
      const denied = permissions.read === 'denied'
      const messageId = typeof record.messageId === 'string' ? record.messageId : ''
      const model = {
        ref, kind, title, path, url, sessionId, sessionRef, messageId, hash, hashShort: hash.slice(0, 12),
        freshness, permissions, mention, denied,
        freshnessReported: reportedFreshness !== null,
        permissionsReported: reportedPermissions !== null,
        canOpen: kind === 'file' && path !== '' && !denied,
        canReveal: (kind === 'file' || kind === 'dir') && path !== '' && !denied,
        canJump: isSession && sessionId !== '',
      }
      model.cite = markdownCitationFor(model)
      return model
    }

    /**
     * Recognize a pasted evidence token instead of a search query: a supported
     * ref URI, an official `@path` mention, or a `@[label](dsh-session:…)`
     * mention. Ordinary queries return null so search behaviour is unchanged.
     */
    function parseQuickSwitch(query) {
      const value = typeof query === 'string' ? query.trim() : ''
      if (value === '') return null
      const sessionMention = parseSessionMention(value)
      if (sessionMention !== null) {
        return { mode: 'session', ref: sessionMention.ref, sessionId: sessionMention.sessionId, label: sessionMention.label }
      }
      const path = parseFileMention(value)
      if (path !== null) return { mode: 'file', ref: fileRefForPath(path) || '', path }
      const parsed = parseRefUri(value)
      if (parsed !== null) {
        if (parsed.kind === 'file' || parsed.kind === 'spill') return { mode: 'file', ref: value, path: parsed.path }
        if (parsed.kind === 'session' || parsed.kind === 'session-event') return { mode: 'session', ref: value, sessionId: parsed.sessionId, label: '' }
        if (parsed.kind === 'url') return { mode: 'url', ref: value, url: parsed.url }
        return { mode: 'unsupported', ref: value, kind: parsed.kind }
      }
      if (/^ref:\/\//iu.test(value) || /^dsh-session:/iu.test(value) || /^@\[/u.test(value)) {
        return { mode: 'invalid', ref: value }
      }
      return null
    }
    /** Resolve the live composer input, preferring the host's composer seat. */
    function composerTarget() {
      const selectors = [
        '[data-composer-seat] [data-composer-input]',
        '[data-composer-seat] [contenteditable="true"]',
        '[data-composer-seat] [role="textbox"]',
        '[data-composer-input]',
        '[contenteditable="true"][role="textbox"]',
      ]
      for (const selector of selectors) {
        const element = document.querySelector(selector)
        if (element !== null && element.closest('.dsh-locator-panel') === null) return element
      }
      // Older hosts have no composer-seat marker; any editable surface outside
      // this panel is still a better target than the panel's own search box.
      const candidates = document.querySelectorAll('textarea, input[type="text"], [contenteditable="true"]')
      for (const element of candidates) {
        if (element.closest('.dsh-locator-panel') !== null || element.closest('.dsh-locator-findbar') !== null) continue
        if (element.disabled === true || element.readOnly === true) continue
        return element
      }
      return null
    }

    /** Put a collapsed caret at the end when the composer has no usable selection. */
    function ensureCaret(element) {
      if (element.tagName === 'TEXTAREA' || element.tagName === 'INPUT') {
        if (typeof element.selectionStart !== 'number') return null
        return { start: element.selectionStart, end: typeof element.selectionEnd === 'number' ? element.selectionEnd : element.selectionStart }
      }
      const selection = typeof window.getSelection === 'function' ? window.getSelection() : null
      if (selection === null) return null
      if (selection.rangeCount > 0 && element.contains(selection.getRangeAt(0).commonAncestorContainer)) return null
      const range = document.createRange()
      range.selectNodeContents(element)
      range.collapse(false)
      selection.removeAllRanges()
      selection.addRange(range)
      return null
    }

    function insertIntoComposer(text) {
      const element = composerTarget()
      if (element === null) return false
      element.focus()
      if (element.tagName === 'TEXTAREA' || element.tagName === 'INPUT') {
        const range = ensureCaret(element)
        const start = range === null ? element.value.length : range.start
        const end = range === null ? start : range.end
        if (typeof element.setRangeText === 'function') element.setRangeText(text, start, end, 'end')
        else element.value = element.value.slice(0, start) + text + element.value.slice(end)
        element.dispatchEvent(new Event('input', { bubbles: true }))
        return true
      }
      ensureCaret(element)
      if (typeof document.execCommand === 'function' && document.execCommand('insertText', false, text)) return true
      // Fallback for engines without execCommand: insert the text node into the
      // current range and let the host's input listener reconcile the draft.
      const selection = typeof window.getSelection === 'function' ? window.getSelection() : null
      if (selection === null || selection.rangeCount === 0) return false
      const range = selection.getRangeAt(0)
      const node = document.createTextNode(text)
      range.deleteContents()
      range.insertNode(node)
      range.setStartAfter(node)
      range.collapse(true)
      selection.removeAllRanges()
      selection.addRange(range)
      const inputEvent = typeof InputEvent === 'function'
        ? new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text })
        : new Event('input', { bubbles: true })
      element.dispatchEvent(inputEvent)
      return true
    }

    function formatSize(bytes) {
      if (!bytes) return ''
      if (bytes < 1024) return bytes + ' B'
      const units = ['KB', 'MB', 'GB', 'TB']
      let value = bytes / 1024
      let unit = 0
      while (value >= 1024 && unit < units.length - 1) {
        value /= 1024
        unit++
      }
      return value.toFixed(value >= 10 ? 0 : 1) + ' ' + units[unit]
    }

    function formatTime(ms) {
      if (!ms) return ''
      const date = new Date(ms)
      if (Number.isNaN(date.getTime())) return ''
      const relative = formatRelative(ms)
      if (relative !== '') return relative
      const pad = value => String(value).padStart(2, '0')
      return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate())
    }

    function escapeRegExp(text) {
      return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    }

    function queryWords(query) {
      const words = String(query || '').split(/\s+/).filter(word => word !== ''
        && !word.includes(':') && !word.startsWith('!') && !word.includes('*') && !word.includes('?'))
      return words.map(word => word.replace(/^"|"$/g, '')).filter(word => word.length > 0)
    }

    function highlight(text, query) {
      const expression = highlightExpression(query, highlightCache)
      if (expression === null) return text
      const parts = String(text).split(expression)
      return parts.map((part, index) => (index % 2 === 1 ? h('mark', { className: 'dsh-locator-hit', key: index }, part) : part))
    }

    // ── panel preferences ───────────────────────────────────────────────────
    const PREFS_KEY = 'dsh-locator.panel.v1'
    const SORTS = ['mtime', 'name', 'size', 'path']
    function readPrefs() {
      const fallback = { scopes: { content: true, files: true, dirs: true }, sort: 'mtime', desc: true,
        matchMode: 'normal', caseSensitive: false, wholeWord: false }
      try {
        const raw = window.localStorage.getItem(PREFS_KEY)
        if (raw === null) return fallback
        const value = JSON.parse(raw)
        if (typeof value !== 'object' || value === null) return fallback
        const scopes = value.scopes
        return {
          scopes: {
            content: typeof scopes?.content === 'boolean' ? scopes.content : true,
            files: typeof scopes?.files === 'boolean' ? scopes.files : true,
            dirs: typeof scopes?.dirs === 'boolean' ? scopes.dirs : true,
          },
          sort: SORTS.includes(value.sort) ? value.sort : 'mtime',
          desc: typeof value.desc === 'boolean' ? value.desc : true,
          matchMode: ['normal', 'extended', 'regex'].includes(value.matchMode) ? value.matchMode : 'normal',
          caseSensitive: typeof value.caseSensitive === 'boolean' ? value.caseSensitive : false,
          wholeWord: typeof value.wholeWord === 'boolean' ? value.wholeWord : false,
        }
      } catch {
        return fallback
      }
    }
    function writePrefs(prefs) {
      try { window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)) } catch { /* storage unavailable */ }
    }

    // ── find highlight: CSS Custom Highlight API ────────────────────────────
    const HL_BASE = 'dsh-locator-find'
    const HL_ACTIVE = 'dsh-locator-find-active'
    const GESTURES = ['wheel', 'touchstart', 'pointerdown', 'keydown']
    const EXCLUDED = '[hidden],[data-chat-history],[data-text-interaction-surface],[data-composer-seat],script,style,'
      + '.sr-only,[class*="visuallyHidden"],[role="status"],[aria-live]'
    const BLOCK_SELECTOR = 'p,li,pre,td,th,h1,h2,h3,h4,h5,h6,blockquote,dd,dt'
    const legacyTargets = new Set()

    function highlightsAvailable() {
      return typeof Highlight === 'function' && typeof CSS !== 'undefined' && CSS !== null
        && typeof CSS.highlights === 'object' && CSS.highlights !== null
    }

    function clearLegacyTargets() {
      for (const element of legacyTargets) element.classList.remove('dsh-locator-target')
      legacyTargets.clear()
    }

    const HL_SCOPE = 'dsh-locator-find-scope'
    let highlightOwner = null

    function clearFindHighlight(owner) {
      if (owner && highlightOwner !== null && owner !== highlightOwner) return
      highlightOwner = null
      clearLegacyTargets()
      if (!highlightsAvailable()) return
      CSS.highlights.delete(HL_BASE)
      CSS.highlights.delete(HL_ACTIVE)
      CSS.highlights.delete(HL_SCOPE)
    }

    function setFindHighlight(ranges, activeIndex, owner) {
      clearFindHighlight()
      if (ranges.length === 0) return
      highlightOwner = owner || null
      const active = ranges[Math.max(0, Math.min(ranges.length - 1, activeIndex || 0))]
      if (!highlightsAvailable()) {
        const node = active.startContainer
        const element = node instanceof Element ? node : node.parentElement
        const row = element === null ? null : element.closest('[data-chat-node-key]')
        if (row !== null) { row.classList.add('dsh-locator-target'); legacyTargets.add(row) }
        return
      }
      CSS.highlights.set(HL_BASE, new Highlight(...ranges))
      CSS.highlights.set(HL_ACTIVE, new Highlight(active))
    }

    function setFindScope(range) {
      if (!highlightsAvailable()) return
      CSS.highlights.delete(HL_SCOPE)
      if (range !== null) CSS.highlights.set(HL_SCOPE, new Highlight(range))
    }

    function isVisible(element) {
      if (element.getClientRects().length === 0) return false
      return getComputedStyle(element).visibility !== 'hidden'
    }

    function conversationScope(sessionId) {
      const id = sessionId === undefined || sessionId === null ? '' : String(sessionId)
      let visibleMain = null
      let visibleEmbedded = null
      for (const element of document.querySelectorAll('[data-conversation-content][data-conversation-session]')) {
        if (id !== '' && element.getAttribute('data-conversation-session') !== id) continue
        if (!isVisible(element)) continue
        if (element.closest('[data-sidebar-chat]') === null) visibleMain = element
        else visibleEmbedded = element
      }
      return visibleMain ?? visibleEmbedded
    }

    function chatFlow(scope) {
      return scope === null ? null : scope.querySelector('[data-chat-flow]')
    }

    function findMessageRows(flow, messageId, nodeKey) {
      if (flow === null) return []
      const rows = flow.querySelectorAll('[data-chat-node-key]')
      const exact = []
      if (nodeKey) {
        for (const row of rows) {
          if (row.getAttribute('data-chat-node-key') === String(nodeKey)) exact.push(row)
        }
      }
      if (exact.length === 0 && messageId) {
        const id = String(messageId)
        for (const row of rows) {
          const key = row.getAttribute('data-chat-node-key') || ''
          if (key === id || key.endsWith(id)) exact.push(row)
        }
      }
      // A single assistant step can be rendered as a reasoning row and a
      // response row under the same node key; prefer the response row.
      return exact.sort((left, right) => {
        const score = row => row.getAttribute('data-chat-group-part') === 'response' ? 0 : 1
        return score(left) - score(right)
      })
    }

    function needlesFromQuery(query) {
      const raw = String(query || '').trim()
      const words = queryWords(raw).filter(word => word.length >= 1)
      if (words.length === 0 && raw.length >= 2) return [raw]
      return [...new Set(words)].sort((a, b) => b.length - a.length).slice(0, 8)
    }

    function projectGroups(root, excluded) {
      if (root === null) return []
      const groups = new Map()
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
        acceptNode(node) {
          if (node.nodeType === Node.ELEMENT_NODE) {
            if (node.matches(excluded)) return NodeFilter.FILTER_REJECT
            if (node.tagName === 'BR') return NodeFilter.FILTER_ACCEPT
            return NodeFilter.FILTER_SKIP
          }
          return NodeFilter.FILTER_ACCEPT
        },
      })
      const groupFor = block => {
        let group = groups.get(block)
        if (group === undefined) {
          group = {
            block, raw: '', rawLength: 0, text: '', runs: [], nodes: [], breaks: [],
            collapse: !(block instanceof Element && block.tagName === 'PRE'),
          }
          groups.set(block, group)
        }
        return group
      }
      const appendText = (group, node) => {
        const value = node.nodeValue || ''
        if (value === '') return
        group.nodes.push({ node, start: group.raw.length, end: group.raw.length + value.length })
        group.raw += value
      }
      const appendBreak = group => {
        group.breaks.push(group.raw.length)
        group.raw += '\u0000'
      }
      let node = walker.nextNode()
      while (node !== null) {
        const parent = node.parentElement
        if (node.nodeType === Node.ELEMENT_NODE && node.tagName === 'BR') {
          if (parent !== null && parent.closest(excluded) === null) {
            const block = parent.closest(BLOCK_SELECTOR)
              || parent.closest('[data-text-interaction-source]')
              || parent.closest('[data-chat-node-key]')
              || root
            appendBreak(groupFor(block))
          }
        } else if (parent !== null && parent.closest(excluded) === null) {
          const block = parent.closest(BLOCK_SELECTOR)
            || parent.closest('[data-text-interaction-source]')
            || parent.closest('[data-chat-node-key]')
            || root
          appendText(groupFor(block), node)
        }
        node = walker.nextNode()
      }
      // Project the concatenated raw text once per block. Soft newlines and
      // repeated whitespace become one space outside <pre>; <br> becomes a
      // separator. rums maps projected offsets back to raw offsets without
      // allocating one object per character (a multi-MB transcript would
      // otherwise create millions of position objects).
      for (const group of groups.values()) {
        const raw = group.raw
        group.rawLength = raw.length
        if (!group.collapse) {
          group.text = raw.replace(/\u0000/g, '\n')
          group.runs = []
          continue
        }
        let text = ''
        const runs = []
        let index = 0
        while (index < raw.length) {
          const char = raw[index]
          if (char === '\u0000' || /\s/u.test(char)) {
            const start = index
            while (index < raw.length && (raw[index] === '\u0000' || /\s/u.test(raw[index]))) index++
            runs.push({ rawStart: start, rawLength: index - start, projectedStart: text.length })
            text += ' '
          } else {
            text += char
            index++
          }
        }
        group.text = text
        group.runs = runs
      }
      return [...groups.values()]
    }

    function inlineGroups(root) {
      return projectGroups(root, EXCLUDED)
    }

    function projectedToRaw(group, index, isEnd) {
      if (!group.collapse) return Math.max(0, Math.min(group.rawLength, index))
      let extra = 0
      for (const run of group.runs) {
        if (run.projectedStart < index || (isEnd && run.projectedStart === index)) extra += run.rawLength - 1
        else break
      }
      return Math.max(0, Math.min(group.rawLength, index + extra))
    }

    function rawToProjected(group, raw) {
      if (!group.collapse) return Math.max(0, Math.min(group.rawLength, raw))
      let extra = 0
      for (const run of group.runs) {
        const end = run.rawStart + run.rawLength
        if (raw >= end) extra += run.rawLength - 1
        else if (raw > run.rawStart) return run.projectedStart
        else break
      }
      return Math.max(0, Math.min(group.rawLength, raw - extra))
    }

    function pointForRaw(group, raw, isEnd) {
      for (const entry of group.nodes) {
        if (raw < entry.start) continue
        if (raw <= entry.end) return { node: entry.node, offset: Math.min(raw - entry.start, entry.end - entry.start) }
      }
      for (const br of group.breaks) {
        if (raw !== br) continue
        if (isEnd) {
          for (let i = group.nodes.length - 1; i >= 0; i--) {
            const entry = group.nodes[i]
            if (entry.end <= br) return { node: entry.node, offset: entry.end - entry.start }
          }
        } else {
          for (const entry of group.nodes) {
            if (entry.start > br) return { node: entry.node, offset: 0 }
          }
        }
      }
      const last = group.nodes[group.nodes.length - 1]
      return last === undefined ? null : { node: last.node, offset: last.end - last.start }
    }

    function positionAt(group, index, isEnd) {
      const raw = projectedToRaw(group, index, isEnd)
      return pointForRaw(group, raw, isEnd)
    }

    function rangeAt(group, start, end) {
      const from = positionAt(group, start, false)
      const to = positionAt(group, end, true)
      if (from === null || to === null) return null
      const range = document.createRange()
      try {
        range.setStart(from.node, from.offset)
        range.setEnd(to.node, to.offset)
        return range
      } catch {
        return null
      }
    }

    function rangesForNeedles(root, needles) {
      const ranges = []
      if (root === null || needles.length === 0) return ranges
      const patterns = needles.map(escapeRegExp)
      const expression = new RegExp(patterns.join('|'), 'giu')
      for (const group of inlineGroups(root)) {
        expression.lastIndex = 0
        let match
        while (ranges.length < 200 && (match = expression.exec(group.text)) !== null) {
          if (match[0].length === 0) { expression.lastIndex++; continue }
          const range = rangeAt(group, match.index, match.index + match[0].length)
          if (range !== null) ranges.push(range)
        }
      }
      return ranges
    }

    function normalizePhrase(text) {
      return String(text || '').replace(/[\u0001\u0002\u2026]/g, ' ').replace(/\s+/g, ' ').trim()
    }

    function phraseCandidates(snippet) {
      const clean = normalizePhrase(snippet)
      const out = []
      const push = value => {
        const text = String(value || '').trim()
        if (text.length >= 2 && !out.includes(text)) out.push(text)
      }
      if (clean === '') return out
      push(clean)
      const words = clean.split(' ')
      if (words.length > 1) {
        push(words.slice(0, 8).join(' '))
        push(words.slice(0, 4).join(' '))
        push(words.slice(0, 2).join(' '))
      }
      push(clean.slice(0, 24))
      push(clean.slice(0, 12))
      return out
    }

    function phraseRange(root, snippet) {
      if (root === null) return null
      for (const phrase of phraseCandidates(snippet)) {
        const expression = new RegExp(escapeRegExp(phrase), 'iu')
        for (const group of inlineGroups(root)) {
          const match = expression.exec(group.text)
          if (match === null) continue
          const range = rangeAt(group, match.index, match.index + match[0].length)
          if (range !== null) return range
        }
      }
      return null
    }

    function rangeRect(range) {
      for (const rect of range.getClientRects()) if (rect.width > 0 && rect.height > 0) return rect
      const rect = range.getBoundingClientRect()
      return rect.width > 0 && rect.height > 0 ? rect : null
    }

    function isScrollable(element) {
      if (!(element instanceof HTMLElement)) return false
      return /(auto|scroll|overlay)/u.test(getComputedStyle(element).overflowY)
        && element.scrollHeight - element.clientHeight > 2
    }

    function scrollChain(element) {
      const chain = []
      for (let node = element; node !== null; node = node.parentElement) if (isScrollable(node)) chain.push(node)
      return chain
    }

    function visibleBand(scroller) {
      const rect = scroller.getBoundingClientRect()
      const seat = scroller.querySelector('[data-composer-seat]')
      const seatRect = seat === null ? null : seat.getBoundingClientRect()
      const bottom = seatRect !== null && seatRect.height > 0 ? Math.min(rect.bottom, seatRect.top) : rect.bottom
      return { top: rect.top, bottom, height: Math.max(0, bottom - rect.top) }
    }

    function centerRange(range) {
      const start = range.startContainer
      const element = start instanceof Element ? start : start.parentElement
      if (element === null) return false
      let moved = false
      for (const scroller of scrollChain(element)) {
        const rect = rangeRect(range)
        if (rect === null) return moved
        const band = visibleBand(scroller)
        if (band.height <= 0) continue
        const next = Math.max(0, Math.min(
          Math.max(0, scroller.scrollHeight - scroller.clientHeight),
          scroller.scrollTop + (rect.top + rect.height / 2) - (band.top + band.height / 2),
        ))
        if (Math.abs(next - scroller.scrollTop) > 1) { scroller.scrollTop = next; moved = true }
      }
      return moved
    }

    function expandHidden(node) {
      let element = node instanceof Element ? node : node.parentElement
      for (; element !== null; element = element.parentElement) {
        if (element.getAttribute('hidden') === 'until-found') {
          element.dispatchEvent(new Event('beforematch'))
        }
      }
    }

    function waitFor(scope, test, timeoutMs, intervalMs) {
      return new Promise(resolve => {
        let settled = false
        const finish = value => {
          if (settled) return
          settled = true
          clearInterval(timer)
          clearTimeout(timeout)
          resolve(value)
        }
        const check = () => {
          try {
            const value = test()
            if (value !== null && value !== undefined) finish(value)
          } catch { /* DOM not ready yet */ }
        }
        const timer = setInterval(check, intervalMs || 120)
        const timeout = setTimeout(() => finish(null), timeoutMs)
        check()
      })
    }

    function waitForScope(sessionId, timeoutMs) {
      return waitFor(document, () => conversationScope(sessionId), timeoutMs, 120)
    }

    function revealOlder(scope) {
      const button = scope === null ? null : scope.querySelector('[data-chat-history] button')
      if (button === null || button.disabled === true) return false
      button.click()
      return true
    }

    let jumpSeq = 0
    let activeHighlight = null

    function clearJumpHighlight() {
      clearFindHighlight('jump')
      if (activeHighlight !== null) {
        const clear = activeHighlight
        activeHighlight = null
        clear()
      }
    }

    function cancelJump() {
      jumpSeq++
      clearJumpHighlight()
    }

    async function jumpToContentHit(hit, query, notify) {
      cancelJump()
      const token = jumpSeq
      const stale = () => token !== jumpSeq
      if (!hit || hit.kind !== 'session' || !hit.sessionId) return false
      if (!workspaceService || typeof workspaceService.openSession !== 'function') return false
      try { workspaceService.openSession(hit.sessionId) } catch { return false }
      const scope = await waitForScope(hit.sessionId, 10_000)
      if (stale()) return false
      if (scope === null) { showNotice(t('jumpFailed')); return false }
      const flow = chatFlow(scope)
      if (flow === null) { showNotice(t('jumpFailed')); return false }
      const needles = needlesFromQuery(query)
      const finder = () => {
        const rows = findMessageRows(flow, hit.messageId, hit.nodeKey)
        if (rows.length > 0) {
          for (const row of rows) {
            expandHidden(row)
            const ranges = rangesForNeedles(row, needles)
            if (ranges.length > 0) return { row, ranges }
            const phrase = phraseRange(row, hit.snippet)
            if (phrase !== null) {
              // Keep the phrase range inside the anchored row instead of
              // falling through to a wrong copy elsewhere in the transcript.
              const inside = row.contains(phrase.commonAncestorContainer)
              if (inside) return { row, ranges: [phrase] }
            }
          }
          return null
        }
        // With an exact node key there is nothing safe to fall back to in the
        // already loaded window; wait for older pages instead of landing on a
        // similar phrase in a different message.
        if (hit.nodeKey || hit.messageId) return null
        const phrase = phraseRange(flow, hit.snippet)
        if (phrase === null) return null
        expandHidden(phrase.startContainer)
        const phraseRow = phrase.startContainer instanceof Element
          ? phrase.startContainer.closest('[data-chat-node-key]')
          : phrase.startContainer.parentElement?.closest('[data-chat-node-key]') ?? null
        const ranges = phraseRow === null ? [phrase] : rangesForNeedles(phraseRow, needles)
        return { row: phraseRow, ranges: ranges.length > 0 ? ranges : [phrase] }
      }
      let target = await waitFor(flow, finder, 6_000, 120)
      for (let attempt = 0; target === null && attempt < 10; attempt++) {
        if (stale()) return false
        if (!revealOlder(scope)) break
        target = await waitFor(flow, finder, 1_500, 150)
      }
      if (stale()) return false
      if (target === null) { showNotice(t('phraseNotFound')); return false }
      setFindHighlight(target.ranges, 0, 'jump')
      centerRange(target.ranges[0])
      const start = target.ranges[0].startContainer
      const chain = scrollChain(start instanceof Element ? start : start.parentElement)
      const scroller = chain.length > 0 ? chain[chain.length - 1] : null
      const lockCleanup = []
      const highlightCleanup = []
      const unlock = () => {
        while (lockCleanup.length > 0) {
          const fn = lockCleanup.pop()
          try { fn() } catch { /* ignore */ }
        }
      }
      const clearHighlight = () => {
        while (highlightCleanup.length > 0) {
          const fn = highlightCleanup.pop()
          try { fn() } catch { /* ignore */ }
        }
        clearFindHighlight('jump')
      }
      // Cancelling must drop the scroll lock too, not only the paint: the lock
      // owns timers and scroll/pointer listeners that would otherwise outlive
      // the highlight.
      activeHighlight = () => { unlock(); clearHighlight() }
      if (scroller !== null) {
        let writing = false
        let expected = scroller.scrollTop
        const recenter = () => {
          if (token !== jumpSeq) return
          const rect = rangeRect(target.ranges[0])
          if (rect === null) { cancelJump(); return }
          writing = true
          centerRange(target.ranges[0])
          expected = scroller.scrollTop
          requestAnimationFrame(() => { writing = false })
        }
        for (const delay of [80, 240, 800, 1600]) {
          const id = setTimeout(recenter, delay)
          lockCleanup.push(() => clearTimeout(id))
        }
        const onUser = () => { if (!writing) unlock() }
        for (const type of GESTURES) {
          scroller.addEventListener(type, onUser, true)
          lockCleanup.push(() => scroller.removeEventListener(type, onUser, true))
        }
        const onScroll = event => {
          if (writing) return
          if (event.target === scroller && Math.abs(scroller.scrollTop - expected) <= 2) return
          unlock()
        }
        scroller.addEventListener('scroll', onScroll, true)
        lockCleanup.push(() => scroller.removeEventListener('scroll', onScroll, true))
      }
      const onKey = event => {
        if (event.key === 'Escape') cancelJump()
      }
      document.addEventListener('keydown', onKey, true)
      highlightCleanup.push(() => document.removeEventListener('keydown', onKey, true))
      const sessionWatch = setInterval(() => {
        if (conversationScope(hit.sessionId) === null) { cancelJump(); return }
        if (target.ranges[0].startContainer.isConnected) return
        const next = finder()
        if (next === null) { cancelJump(); return }
        target = next
        setFindHighlight(target.ranges, 0, 'jump')
        centerRange(target.ranges[0])
      }, 1_000)
      highlightCleanup.push(() => clearInterval(sessionWatch))
      showNotice(t('jumped'))
      return true
    }

    // ── panel ───────────────────────────────────────────────────────────────
    let workspaceService = null
    const PAGE_NAME = 50
    const PAGE_CONTENT = 30

    // ── in-conversation find bar ────────────────────────────────────────────
    const FIND_MAX_MATCHES = 2000
    const FIND_MAX_CHARS = 4_000_000
    const FIND_BLOCK_SELECTOR = 'p,li,pre,td,th,h1,h2,h3,h4,h5,h6,blockquote,dd,dt'
    const FIND_EXCLUDED = '[hidden]:not([hidden="until-found"]),[data-chat-history],[data-text-interaction-surface],'
      + '[data-composer-seat],[data-text-interaction-exclude],script,style,button,input,textarea,select,'
      + '.sr-only,[class*="visuallyHidden"],[role="status"],[aria-live],.katex-mathml,[aria-hidden="true"]:not(.katex-html)'

    function createFindStore() {
      const listeners = new Set()
      let state = {
        open: false, sessionId: '', scope: 'session', selection: null, query: '',
        mode: 'normal', caseSensitive: false, wholeWord: false, wrap: true, direction: 1,
        optionsOpen: false, count: 0, index: -1, capped: false, status: 'idle', error: '', hint: '',
      }
      return {
        get: () => state,
        subscribe(listener) {
          listeners.add(listener)
          return () => listeners.delete(listener)
        },
        set(patch) {
          state = { ...state, ...patch }
          for (const listener of listeners) listener()
        },
      }
    }
    const findStore = createFindStore()
    const findApi = { move: () => false, cancel: () => {}, focus: () => {} }
    function useFindState() {
      return useSyncExternalStore(findStore.subscribe, findStore.get, findStore.get)
    }

    function selectionSnapshot(scope) {
      if (scope === null || typeof window.getSelection !== 'function') return null
      const selection = window.getSelection()
      if (selection === null || selection.rangeCount !== 1 || selection.isCollapsed) return null
      const range = selection.getRangeAt(0).cloneRange()
      if (!scope.contains(range.commonAncestorContainer)) return null
      const startEl = range.startContainer instanceof Element ? range.startContainer : range.startContainer.parentElement
      if (startEl !== null && startEl.closest('[data-composer-seat]') !== null) return null
      const text = String(selection.toString() || '').replace(/\s+/g, ' ').trim()
      if (text === '') return null
      return { range, text: text.slice(0, 500), chars: text.length }
    }

    function openFind(options) {
      const opts = options || {}
      let scope = opts.sessionId ? conversationScope(opts.sessionId) : null
      if (scope === null) scope = conversationScope('')
      if (scope === null) { showNotice(t('findNoSession')); return false }
      const sessionId = scope.getAttribute('data-conversation-session') || opts.sessionId || ''
      const selection = opts.selection === false ? null : selectionSnapshot(scope)
      const useSelection = opts.selection === true && selection !== null
      findApi.cancel()
      cancelJump()
      if (store.isOpen()) store.set(false)
      findStore.set({
        open: true, sessionId, scope: useSelection ? 'selection' : 'session',
        selection: useSelection ? selection : null, query: '', mode: 'normal',
        caseSensitive: false, wholeWord: false, wrap: true, direction: 1,
        optionsOpen: false, count: 0, index: -1, capped: false, status: 'idle', error: '', hint: '',
      })
      return true
    }

    function closeFind() {
      if (!findStore.get().open) return
      findStore.set({ open: false, selection: null, query: '', error: '', hint: '', status: 'idle' })
      findApi.cancel()
      clearFindHighlight('find')
      setFindScope(null)
    }

    const FIND_WORKER_SRC = `
self.onmessage = event => {
  const { id, pattern, flags, texts } = event.data
  try {
    const re = new RegExp(pattern, flags)
    const out = []
    for (let ti = 0; ti < texts.length; ti++) {
      const text = texts[ti]
      re.lastIndex = 0
      let match
      while ((match = re.exec(text)) !== null) {
        if (match[0].length === 0) { re.lastIndex++; continue }
        out.push([ti, match.index, match.index + match[0].length])
        if (out.length >= 2000) break
      }
      if (out.length >= 2000) break
    }
    self.postMessage({ id, ok: true, matches: out, capped: out.length >= 2000 })
  } catch (error) {
    self.postMessage({ id, ok: false, error: String(error && error.message || error) })
  }
}
`

    function scanRegexInWorker(texts, source, flags) {
      if (typeof Worker !== 'function' || typeof Blob !== 'function' || typeof URL.createObjectURL !== 'function') {
        return Promise.resolve(null)
      }
      return new Promise(resolve => {
        let worker = null
        let url = ''
        let done = false
        const finish = value => {
          if (done) return
          done = true
          clearTimeout(timer)
          try { if (worker !== null) worker.terminate() } catch { /* ignore */ }
          try { if (url !== '') URL.revokeObjectURL(url) } catch { /* ignore */ }
          resolve(value)
        }
        const timer = setTimeout(() => finish({ timeout: true }), 500)
        try {
          const blob = new Blob([FIND_WORKER_SRC], { type: 'text/javascript' })
          url = URL.createObjectURL(blob)
          worker = new Worker(url)
          worker.onmessage = event => finish(event.data)
          worker.onerror = () => finish(null)
          worker.postMessage({ id: 1, pattern: source, flags, texts })
        } catch {
          finish(null)
        }
      })
    }

    function expandExtended(input) {
      let out = ''
      for (let index = 0; index < input.length; index++) {
        const char = input[index]
        if (char !== '\\') { out += char; continue }
        const next = input[index + 1]
        if (next === undefined) { out += '\\'; continue }
        index++
        if (next === 'n') out += '\n'
        else if (next === 'r') out += '\r'
        else if (next === 't') out += '\t'
        else if (next === '0') out += '\u0000'
        else if (next === '\\') out += '\\'
        else if (next === 'x') {
          const hex = input.slice(index + 1, index + 3)
          if (!/^[0-9a-fA-F]{2}$/u.test(hex)) return { error: '\\x' }
          out += String.fromCharCode(parseInt(hex, 16))
          index += 2
        } else if (next === 'u') {
          const hex = input.slice(index + 1, index + 5)
          if (!/^[0-9a-fA-F]{4}$/u.test(hex)) return { error: '\\u' }
          out += String.fromCharCode(parseInt(hex, 16))
          index += 4
        } else out += '\\' + next
      }
      return { value: out }
    }

    function compileFind(query, mode, caseSensitive) {
      let source = String(query || '')
      if (mode === 'extended') {
        const expanded = expandExtended(source)
        if (expanded.error !== undefined) return { error: t('findInvalidEscape', { token: expanded.error }) }
        source = expanded.value
      }
      if (mode !== 'regex') source = escapeRegExp(source)
      const flags = 'g' + (caseSensitive ? '' : 'i')
      // Prefer the Unicode flag so \p{...}, astral literals and modern syntax
      // behave as users expect. Fall back once for legacy patterns that the
      // unicode grammar rejects (for example some lone escapes).
      try {
        return { source, flags: flags + 'u', re: new RegExp(source, flags + 'u') }
      } catch (error) {
        try {
          return { source, flags, re: new RegExp(source, flags) }
        } catch (fallbackError) {
          return { error: t('findInvalidRegex', { message: String(fallbackError && fallbackError.message || fallbackError).slice(0, 140) }) }
        }
      }
    }

    function isWordCharacter(char) {
      return typeof char === 'string' && char !== '' && /^[A-Za-z0-9_]$/u.test(char)
    }

    function wholeWordAt(text, start, end) {
      return !isWordCharacter(text[start - 1]) && !isWordCharacter(text[end])
    }

    function collectFindGroups(root) {
      return projectGroups(root, FIND_EXCLUDED)
    }

    function clipForGroup(group, range) {
      if (range === null) return null
      let rawStart = null
      let rawEnd = null
      for (const entry of group.nodes) {
        const node = entry.node
        const length = entry.end - entry.start
        try {
          if (!range.intersectsNode(node)) continue
        } catch { continue }
        let nodeStart = 0
        let nodeEnd = length
        if (node === range.startContainer) nodeStart = range.startOffset
        if (node === range.endContainer) nodeEnd = range.endOffset
        if (nodeStart < nodeEnd) {
          if (rawStart === null) rawStart = entry.start + nodeStart
          rawEnd = entry.start + nodeEnd
        }
      }
      if (rawStart === null || rawEnd === null) return null
      const start = rawToProjected(group, rawStart)
      const end = rawToProjected(group, rawEnd)
      if (start >= end) return null
      return [start, end]
    }

    function rangeForGroupOffsets(group, start, end) {
      if (group.nodes.length === 0) return null
      return rangeAt(group, start, end)
    }

    function findHistoryButton(scope) {
      return scope === null ? null : scope.querySelector('[data-chat-history] button')
    }

    function FindToggle(props) {
      const onClick = () => { openFind({ sessionId: props && props.sessionId ? props.sessionId : '', selection: false }) }
      return h('button', {
        className: 'dsh-locator-findtoggle',
        title: t('findOpen') + ' (Ctrl+F)',
        'aria-label': t('findOpen'),
        onClick,
      }, h('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' },
        h('circle', { cx: '11', cy: '11', r: '7' }),
        h('path', { d: 'M20 20l-3.6-3.6' })))
    }

    function FindBar() {
      const state = useFindState()
      const inputRef = useRef(null)
      const barRef = useRef(null)
      const scopeRef = useRef(null)
      const matchesRef = useRef([])
      const activeRef = useRef(-1)
      const sequenceRef = useRef(0)
      const debounceRef = useRef(0)
      const observerRef = useRef(null)
      const revealTimersRef = useRef([])
      const revealFrameRef = useRef(0)
      const loadOlderTimerRef = useRef(0)
      const returnFocusRef = useRef(null)
      const [anchor, setAnchor] = useState(null)
      const [queryHistory, setQueryHistory] = useState(readFindHistory)
      const composingRef = useRef(false)

      useEffect(() => {
        if (!state.open) return undefined
        const text = state.query.trim()
        if (text.length < 2) return undefined
        const timer = setTimeout(() => {
          setQueryHistory(previous => {
            if (previous[0] === text) return previous
            const next = [text, ...previous.filter(value => value !== text)].slice(0, 20)
            writeFindHistory(next)
            return next
          })
        }, 1200)
        return () => clearTimeout(timer)
      }, [state.open, state.query])

      const applyHighlight = useCallback((index) => {
        const matches = matchesRef.current
        if (matches.length === 0) { clearFindHighlight('find'); setFindScope(null); return }
        const safe = Math.max(0, Math.min(matches.length - 1, index))
        activeRef.current = safe
        setFindHighlight(matches.map(match => match.range), safe, 'find')
        setFindScope(state.scope === 'selection' && state.selection ? state.selection.range : null)
      }, [state.scope, state.selection])

      const revealActive = useCallback(() => {
        const match = matchesRef.current[activeRef.current]
        if (!match || !match.range.startContainer.isConnected) return false
        expandHidden(match.range.startContainer)
        const run = () => {
          if (!match.range.startContainer.isConnected) return
          centerRange(match.range)
        }
        if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(revealFrameRef.current)
        revealFrameRef.current = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(run) : 0
        if (revealFrameRef.current === 0) run()
        for (const delay of [80, 240]) {
          const timer = setTimeout(run, delay)
          revealTimersRef.current.push(timer)
        }
        return true
      }, [])

      const move = useCallback(delta => {
        const matches = matchesRef.current
        if (matches.length === 0) return false
        const direction = delta === 0 ? (findStore.get().direction === -1 ? -1 : 1) : delta
        if (!findStore.get().wrap && (activeRef.current + direction >= matches.length || activeRef.current + direction < 0)) {
          findStore.set({ hint: direction > 0 ? t('findNoWrapEnd') : t('findNoWrapStart') })
          return false
        }
        let next = activeRef.current + direction
        if (next >= matches.length) next = 0
        if (next < 0) next = matches.length - 1
        const wrapped = (activeRef.current + direction >= matches.length) || (activeRef.current + direction < 0)
        activeRef.current = next
        applyHighlight(next)
        findStore.set({
          index: next,
          hint: wrapped ? (direction > 0 ? t('findWrappedTop') : t('findWrappedBottom')) : '',
        })
        revealActive()
        return true
      }, [applyHighlight, revealActive])

      const runScan = useCallback(async (keepActive) => {
        const token = ++sequenceRef.current
        const scope = scopeRef.current || conversationScope(state.sessionId) || conversationScope('')
        if (scope === null) { return }
        scopeRef.current = scope
        if (state.query === '') {
          matchesRef.current = []
          activeRef.current = -1
          clearFindHighlight('find')
          setFindScope(state.scope === 'selection' && state.selection ? state.selection.range : null)
          findStore.set({ count: 0, index: -1, capped: false, status: 'idle', error: '', hint: '' })
          return
        }
        const compiled = compileFind(state.query, state.mode, state.caseSensitive)
        if (compiled.error !== undefined) {
          matchesRef.current = []
          activeRef.current = -1
          clearFindHighlight('find')
          findStore.set({ count: 0, index: -1, capped: false, status: 'error', error: compiled.error })
          return
        }
        let selectionRange = null
        if (state.scope === 'selection' && state.selection) {
          selectionRange = state.selection.range
          let selectionDead = !selectionRange.startContainer.isConnected || selectionRange.collapsed
          if (!selectionDead) {
            try { selectionDead = selectionRange.toString().trim() === '' } catch { selectionDead = true }
          }
          if (selectionDead) {
            findStore.set({ scope: 'session', selection: null, hint: t('findSelectionLost') })
            return
          }
        }
        const groups = collectFindGroups(scope)
        const texts = []
        const clips = []
        let chars = 0
        for (const group of groups) {
          const clip = selectionRange === null ? null : clipForGroup(group, selectionRange)
          if (selectionRange !== null && clip === null) { texts.push(null); clips.push(null); continue }
          const start = clip === null ? 0 : clip[0]
          const end = clip === null ? group.text.length : clip[1]
          const text = group.text.slice(start, end)
          chars += text.length
          if (chars > FIND_MAX_CHARS) { texts.push(null); clips.push(null); continue }
          texts.push(text)
          clips.push(clip === null ? [0, group.text.length] : clip)
        }
        if (selectionRange !== null && clips.every(clip => clip === null)) {
          findStore.set({ scope: 'session', selection: null, hint: t('findSelectionLost') })
          return
        }
        let rawMatches = null
        let capped = false
        if (state.mode === 'regex') {
          try {
            const result = await scanRegexInWorker(texts.filter(text => text !== null), compiled.source, compiled.flags)
            if (token !== sequenceRef.current) return
            if (result === null) {
              findStore.set({ count: 0, index: -1, capped: false, status: 'error', error: t('findRegexUnavailable') })
              return
            }
            if (result !== null) {
              if (result.timeout === true) {
                matchesRef.current = []
                clearFindHighlight('find')
                findStore.set({ count: 0, index: -1, capped: false, status: 'error', error: t('findTimeout') })
                return
              }
              if (result.ok === false) {
                matchesRef.current = []
                clearFindHighlight('find')
                findStore.set({ count: 0, index: -1, capped: false, status: 'error', error: t('findInvalidRegex', { message: String(result.error || '') }) })
                return
              }
              const compact = []
              let cursor = 0
              for (let groupIndex = 0; groupIndex < texts.length; groupIndex++) {
                if (texts[groupIndex] === null) continue
                compact.push(groupIndex)
                cursor++
              }
              rawMatches = []
              for (const item of result.matches) {
                const groupIndex = compact[item[0]]
                if (groupIndex === undefined) continue
                rawMatches.push({ groupIndex, start: item[1] + clips[groupIndex][0], end: item[2] + clips[groupIndex][0] })
              }
              capped = result.capped === true
            }
          } catch { /* fall back below */ }
        }
        if (rawMatches === null) {
          rawMatches = []
          const re = new RegExp(compiled.source, compiled.flags)
          const started = performance.now()
          for (let groupIndex = 0; groupIndex < texts.length; groupIndex++) {
            const text = texts[groupIndex]
            if (text === null) continue
            re.lastIndex = 0
            let match
            while ((match = re.exec(text)) !== null) {
              if (match[0].length === 0) { re.lastIndex++; continue }
              const start = clips[groupIndex][0] + match.index
              const end = start + match[0].length
              if (state.wholeWord && !wholeWordAt(groups[groupIndex].text, start, end)) continue
              rawMatches.push({ groupIndex, start, end })
              if (rawMatches.length >= FIND_MAX_MATCHES) break
            }
            if (rawMatches.length >= FIND_MAX_MATCHES) break
            if (performance.now() - started > 1500) { capped = true; break }
          }
          capped = capped || rawMatches.length >= FIND_MAX_MATCHES
        } else if (state.wholeWord) {
          rawMatches = rawMatches.filter(raw => {
            const group = groups[raw.groupIndex]
            return group !== undefined && wholeWordAt(group.text, raw.start, raw.end)
          })
          capped = capped || rawMatches.length >= FIND_MAX_MATCHES
        }
        if (token !== sequenceRef.current) return
        const matches = []
        for (const raw of rawMatches) {
          const group = groups[raw.groupIndex]
          if (group === undefined) continue
          const range = rangeForGroupOffsets(group, raw.start, raw.end)
          if (range === null) continue
          const row = group.block.closest('[data-chat-node-key]')
          matches.push({ range, rowKey: row === null ? '' : (row.getAttribute('data-chat-node-key') || '') })
        }
        if (token !== sequenceRef.current) return
        matchesRef.current = matches
        const next = matches.length === 0 ? -1 : (keepActive && activeRef.current >= 0 ? Math.min(activeRef.current, matches.length - 1) : 0)
        activeRef.current = next
        const history = findHistoryButton(scopeRef.current)
        findStore.set({
          count: matches.length,
          index: next,
          capped,
          status: matches.length === 0 ? 'none' : 'idle',
          error: '',
          hint: matches.length === 0 && history !== null && !history.disabled ? t('findLoadedOnly') : '',
        })
        if (next >= 0) { applyHighlight(next); revealActive() }
        else { clearFindHighlight('find'); setFindScope(state.scope === 'selection' && state.selection ? state.selection.range : null) }
      }, [applyHighlight, revealActive, state.caseSensitive, state.mode, state.query, state.scope, state.selection, state.sessionId, state.wholeWord])
      const runScanRef = useRef(runScan)
      runScanRef.current = runScan

      useEffect(() => {
        if (!state.open) return undefined
        returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
        const measure = () => {
          const scope = conversationScope(findStore.get().sessionId) || conversationScope('')
          if (scope === null) { closeFind(); return }
          scopeRef.current = scope
          const rect = scope.getBoundingClientRect()
          const width = Math.max(280, Math.min(560, rect.width - 24))
          setAnchor({ top: Math.max(8, rect.top + 8), right: Math.max(8, window.innerWidth - rect.right + 12), width })
        }
        measure()
        const timer = setTimeout(() => {
          if (inputRef.current !== null) { inputRef.current.focus(); inputRef.current.select() }
        }, 0)
        const onResize = () => measure()
        window.addEventListener('resize', onResize)
        let observer = null
        const schedule = () => {
          clearTimeout(debounceRef.current)
          debounceRef.current = setTimeout(() => { if (findStore.get().open) void runScanRef.current(true) }, 400)
        }
        const scope = scopeRef.current
        const observed = scope === null ? null : (chatFlow(scope) || scope)
        if (observed !== null) {
          try {
            observer = new MutationObserver(schedule)
            observer.observe(observed, { childList: true, subtree: true, characterData: true })
          } catch { /* observer unavailable */ }
        }
        return () => {
          clearTimeout(timer)
          window.removeEventListener('resize', onResize)
          clearTimeout(debounceRef.current)
          if (observer !== null) observer.disconnect()
          for (const id of revealTimersRef.current) clearTimeout(id)
          revealTimersRef.current = []
          if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(revealFrameRef.current)
          clearTimeout(loadOlderTimerRef.current)
          sequenceRef.current++
          clearFindHighlight('find')
          setFindScope(null)
          const target = returnFocusRef.current
          if (target !== null && target.isConnected) target.focus({ preventScroll: true })
        }
      }, [state.open])

      useEffect(() => {
        if (!state.open) return undefined
        const timer = setTimeout(() => { void runScan(false) }, 150)
        return () => clearTimeout(timer)
      }, [state.open, state.query, state.mode, state.caseSensitive, state.wholeWord, state.scope, state.sessionId, state.selection, runScan])

      // Close when the conversation is switched, hidden, or the panel opens.
      useEffect(() => {
        if (!state.open) return undefined
        const timer = setInterval(() => {
          if (!findStore.get().open) return
          if (store.isOpen()) { closeFind(); return }
          if (conversationScope(findStore.get().sessionId) === null) closeFind()
        }, 800)
        return () => clearInterval(timer)
      }, [state.open])

      useEffect(() => {
        findApi.move = delta => move(delta)
        findApi.cancel = () => { sequenceRef.current++ }
        findApi.focus = () => { if (inputRef.current !== null) { inputRef.current.focus(); inputRef.current.select() } }
        return () => { findApi.move = () => false; findApi.cancel = () => {}; findApi.focus = () => {} }
      }, [move])

      if (!state.open) return null
      const onInput = event => { findStore.set({ query: event.target.value, error: '', hint: '' }) }
      const onKeyDown = event => {
        if (composingRef.current || event.isComposing) return
        if (event.key === 'Enter') { event.preventDefault(); move(event.shiftKey ? -1 : 0); return }
        if (event.key === 'Escape') { event.preventDefault(); closeFind(); return }
        if ((event.ctrlKey || event.metaKey) && event.shiftKey && String(event.key).toLowerCase() === 'c') {
          const match = matchesRef.current[activeRef.current]
          const text = match && match.range.startContainer.isConnected ? match.range.toString() : findStore.get().query
          if (text !== '') { event.preventDefault(); copyText(text).then(() => findStore.set({ hint: t('findCopied') })).catch(() => {}) }
        }
      }
      const pickMode = event => {
        findStore.set({ mode: event.target.value })
        if (inputRef.current !== null) inputRef.current.focus()
      }
      const toggle = key => { findStore.set({ [key]: !findStore.get()[key] }) }
      const toggleScope = () => {
        if (state.scope === 'selection') findStore.set({ scope: 'session', selection: null, hint: '' })
        else {
          const scope = scopeRef.current
          const selection = scope === null ? null : selectionSnapshot(scope)
          if (selection === null) { findStore.set({ hint: t('findPlaceholderSelection') }); return }
          findStore.set({ scope: 'selection', selection })
        }
      }
      const countText = state.query === '' ? '—'
        : (state.count === 0 ? '0/0' : (state.index < 0 ? '…' : (state.index + 1) + '/' + state.count + (state.capped ? '+' : '')))
      const history = scopeRef.current === null ? null : findHistoryButton(scopeRef.current)
      const canLoadOlder = history !== null && !history.disabled
      const loadOlder = () => {
        if (scopeRef.current === null || !revealOlder(scopeRef.current)) return
        findStore.set({ hint: t('findLoadingOlder') })
        clearTimeout(loadOlderTimerRef.current)
        loadOlderTimerRef.current = setTimeout(() => { if (findStore.get().open) void runScanRef.current(true) }, 700)
      }
      return h('div', {
        ref: barRef,
        className: 'dsh-locator-findbar',
        role: 'search',
        'aria-label': t('findAria'),
        style: anchor === null ? { top: 12, right: 12, width: 'min(560px,calc(100vw - 24px))' } : { top: anchor.top, right: anchor.right, width: anchor.width },
      },
        h('div', { className: 'dsh-locator-findbar-main' },
          h('span', { className: 'dsh-locator-findbar-glyph', 'aria-hidden': 'true' }, '⌕'),
          h('input', {
            ref: inputRef,
            className: 'dsh-locator-findbar-input',
            value: state.query,
            placeholder: state.scope === 'selection' ? t('findPlaceholderSelection') : t('findPlaceholder'),
            'aria-label': t('findAria'),
            'aria-invalid': state.error !== '' ? 'true' : undefined,
            list: 'dsh-locator-find-history',
            spellCheck: false,
            autoComplete: 'off',
            onInput,
            onKeyDown,
            onCompositionStart: () => { composingRef.current = true },
            onCompositionEnd: () => { composingRef.current = false; void runScan(false) },
          }),
          h('span', { className: 'dsh-locator-findbar-count', 'aria-hidden': 'true' }, countText),
          h('span', { style: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }, role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' },
            state.error !== '' ? state.error
              : state.query === '' ? ''
                : state.count === 0 ? t('findNoMatch')
                  : (state.index + 1) + '/' + state.count),
          h('button', { className: 'dsh-locator-findbar-btn', title: t('findPrev'), 'aria-label': t('findPrev'),
            disabled: state.count === 0, onMouseDown: event => event.preventDefault(), onClick: () => move(-1) }, '↑'),
          h('button', { className: 'dsh-locator-findbar-btn', title: t('findNext'), 'aria-label': t('findNext'),
            disabled: state.count === 0, onMouseDown: event => event.preventDefault(), onClick: () => move(1) }, '↓'),
          h('button', { className: 'dsh-locator-findbar-btn', title: t('findClose'), 'aria-label': t('findClose'),
            onClick: () => closeFind() }, '×'),
        ),
        h('div', { className: 'dsh-locator-findbar-opts', onMouseDown: event => {
          if (event.target instanceof HTMLSelectElement) return
          event.preventDefault()
        } },
          h('label', { className: 'dsh-locator-findbar-label' }, t('findMode'),
            h('select', { value: state.mode, onChange: pickMode, 'aria-label': t('findMode') },
              h('option', { value: 'normal' }, t('modeNormal')),
              h('option', { value: 'extended' }, t('modeExtended')),
              h('option', { value: 'regex' }, t('modeRegex')),
            )),
          h('button', { className: 'dsh-locator-findbar-btn', title: t('findCase'), 'aria-label': t('findCase'),
            'aria-pressed': state.caseSensitive ? 'true' : 'false', onClick: () => toggle('caseSensitive') }, t('panelCaseShort')),
          h('button', { className: 'dsh-locator-findbar-btn', title: t('findWhole'), 'aria-label': t('findWhole'),
            'aria-pressed': state.wholeWord ? 'true' : 'false', onClick: () => toggle('wholeWord') }, t('panelWholeShort')),
          h('button', { className: 'dsh-locator-findbar-btn', title: t('findWrap'), 'aria-label': t('findWrap'),
            'aria-pressed': state.wrap ? 'true' : 'false', onClick: () => toggle('wrap') }, '↻'),
          h('button', { className: 'dsh-locator-findbar-btn', title: t('findReverse'), 'aria-label': t('findReverse'),
            'aria-pressed': state.direction === -1 ? 'true' : 'false', onClick: () => findStore.set({ direction: state.direction === -1 ? 1 : -1 }) }, '⇅'),
          h('button', { className: 'dsh-locator-findbar-btn', title: t('findScope'), 'aria-label': t('findScope'),
            'aria-pressed': state.scope === 'selection' ? 'true' : 'false', onClick: toggleScope }, '⛶'),
          state.scope === 'selection' && state.selection
            ? h('span', { className: 'dsh-locator-findbar-chip' }, t('findScopeChip', { n: state.selection.chars }),
              h('button', { onClick: () => findStore.set({ scope: 'session', selection: null, hint: '' }), 'aria-label': t('findClose') }, '×'))
            : h('span', { className: 'dsh-locator-findbar-chip' }, t('findSessionChip')),
          state.mode === 'extended' ? h('span', { className: 'dsh-locator-findbar-label', style: { opacity: .55 } }, t('findExtendedHelp')) : null,
        ),
        state.error !== '' ? h('div', { className: 'dsh-locator-findbar-error', role: 'alert' }, state.error) : null,
        h('div', { className: 'dsh-locator-findbar-status' },
          h('span', null, state.query === '' ? t('findEmpty') : state.count === 0 ? t('findNoMatch') : (state.capped ? t('findCapped') : '')),
          state.hint !== '' ? h('span', null, state.hint) : null,
          h('span', { className: 'grow' }),
          canLoadOlder && state.query !== '' && state.count === 0
            ? h('button', { className: 'dsh-locator-dirbtn', onClick: loadOlder }, t('findOlder'))
            : null,
          h('kbd', null, 'Enter'), h('span', null, '↓'),
          h('kbd', null, 'Shift+Enter'), h('span', null, '↑'),
          h('kbd', null, 'Esc'),
        ),
        queryHistory.length > 0
          ? h('datalist', { id: 'dsh-locator-find-history' }, queryHistory.map(value => h('option', { key: value, value })))
          : null,
      )
    }

    const PANEL_HISTORY_KEY = 'dsh-locator-panel-history-v1'
    function readPanelHistory() {
      try {
        const parsed = JSON.parse(localStorage.getItem(PANEL_HISTORY_KEY) || '[]')
        return Array.isArray(parsed) ? parsed.filter(value => typeof value === 'string').slice(0, 10) : []
      } catch { return [] }
    }
    function writePanelHistory(list) {
      try { localStorage.setItem(PANEL_HISTORY_KEY, JSON.stringify(list.slice(0, 10))) } catch { /* ignore */ }
    }

    const FIND_HISTORY_KEY = 'dsh-locator-find-history-v1'
    function readFindHistory() {
      try {
        const parsed = JSON.parse(localStorage.getItem(FIND_HISTORY_KEY) || '[]')
        return Array.isArray(parsed) ? parsed.filter(value => typeof value === 'string').slice(0, 20) : []
      } catch { return [] }
    }
    function writeFindHistory(list) {
      try { localStorage.setItem(FIND_HISTORY_KEY, JSON.stringify(list.slice(0, 20))) } catch { /* ignore */ }
    }

    // ── panel search pipeline ───────────────────────────────────────────────
    // Body/session search is expensive (index build, ranking, evidence
    // enrichment), so the panel never runs all of it on every keystroke: the
    // name index answers first, bodies/sessions join after the typing pause,
    // and one full request upgrades the settled query with evidence blocks and
    // exact counts. The pure helpers below are unit-tested out of this bundle
    // (see test/client.spec.ts), so the browser code holds no hidden logic.
    /** Names-first debounce; short, but still coalesces very fast typing. */
    const SEARCH_NAMES_DELAY = 90
    /** Bodies/sessions are only queried after this pause (the 250–350ms window). */
    const SEARCH_CONTENT_DELAY = 300
    /** A settled query is upgraded once (rich evidence + exact count) at this idle. */
    const SEARCH_SETTLE_DELAY = 900
    /** Per-phase LRU: retyping/backspacing a previous query is instant. */
    const SEARCH_CACHE_SIZE = 20
    /** Hard DOM row cap: the list never grows with loaded pages past this. */
    const SEARCH_ROW_LIMIT = 300
    /** `content-query-too-short` threshold shared with the content index. */
    const SEARCH_MIN_CONTENT_CHARS = 3
    /** 2-codepoint queries use the bounded LIKE fallback when the server enables it. */
    const SEARCH_SHORT_CONTENT_CHARS = 2
    /** `/combined full` enriches only this many hits; later rows stay evidence-free. */
    const SEARCH_EVIDENCE_LIMIT = 10
    /** The panel's bounded-count budget (mirrors src/combined.ts's default). */
    const SEARCH_COUNT_LIMIT = 1000
    /** Highlight expressions are compiled once per query, not twice per row. */
    const HIGHLIGHT_CACHE_SIZE = 8

    /** Bounded LRU cache; Map insertion order doubles as the recency list. */
    function createLruCache(size) {
      const limit = typeof size === 'number' && Number.isFinite(size) ? Math.max(1, Math.trunc(size)) : 1
      const entries = new Map()
      return {
        get(key) {
          if (!entries.has(key)) return undefined
          const value = entries.get(key)
          entries.delete(key)
          entries.set(key, value)
          return value
        },
        set(key, value) {
          entries.delete(key)
          entries.set(key, value)
          while (entries.size > limit) entries.delete(entries.keys().next().value)
        },
        has(key) { return entries.has(key) },
        delete(key) { return entries.delete(key) },
        clear() { entries.clear() },
        size() { return entries.size },
        keys() { return [...entries.keys()] },
      }
    }

    /**
     * Compile (and cache) the highlight expression for one query. The cache is
     * keyed by the raw query, so every row of one result page reuses the same
     * RegExp instead of compiling two new ones per row per keystroke.
     * @returns the case-insensitive expression, or null when nothing is highlighted.
     */
    function highlightExpression(query, cache) {
      const key = typeof query === 'string' ? query : ''
      const cached = cache.get(key)
      if (cached !== undefined) return cached
      const words = queryWords(key)
      let expression = null
      if (words.length > 0) {
        try {
          expression = new RegExp('(' + words.map(escapeRegExp).join('|') + ')', 'gi')
        } catch {
          expression = null
        }
      }
      // A null result is cached too: filter-only queries highlight nothing.
      cache.set(key, expression)
      return expression
    }
    const highlightCache = createLruCache(HIGHLIGHT_CACHE_SIZE)

    /**
     * Decide which phases one panel query runs. Names always run; bodies and
     * sessions need an enabled content index, a non-regex match mode and at
     * least `minChars` characters. The panel passes 2 for normal mode (the
     * server's bounded short-query fallback) and 3 for extended mode (the
     * trigram floor), so callers keep control of the effective threshold.
     */
    function searchPhasePlan(input) {
      const settings = input !== null && typeof input === 'object' ? input : {}
      const query = typeof settings.query === 'string' ? settings.query : ''
      const text = query.trim()
      const scopes = settings.scopes !== null && typeof settings.scopes === 'object' ? settings.scopes : {}
      const matchMode = settings.matchMode === 'extended' || settings.matchMode === 'regex' ? settings.matchMode : 'normal'
      const minChars = typeof settings.minChars === 'number' && settings.minChars > 0 ? Math.trunc(settings.minChars) : 3
      const contentEnabled = settings.contentEnabled !== false
      return {
        text,
        minChars,
        contentEnabled,
        matchMode,
        names: scopes.files === true || scopes.dirs === true,
        content: scopes.content === true && contentEnabled && matchMode !== 'regex' && text.length >= minChars,
      }
    }

    /**
     * Build the POST body for one search phase:
     * - `names`: compact name page only, no counting work (`count: 'none'`);
     * - `content`: compact bodies/sessions with a cheap bounded count;
     * - `full`: rich evidence blocks plus an exact count (settled upgrade);
     * - `more`: one extra rich page for load-more.
     * Compact requests tell the server to skip ref/hash/freshness/permissions
     * enrichment (src/combined.ts); browsing rows do not need them, the settled
     * full request and the evidence inspector do.
     */
    function combinedBody(input, phase) {
      const settings = input !== null && typeof input === 'object' ? input : {}
      const scopes = settings.scopes !== null && typeof settings.scopes === 'object' ? settings.scopes : {}
      const contentScope = scopes.content === true
      const filesScope = scopes.files === true
      const dirsScope = scopes.dirs === true
      const body = {
        query: typeof settings.query === 'string' ? settings.query : '',
        content: false,
        files: false,
        dirs: false,
        limit: typeof settings.limit === 'number' ? settings.limit : 50,
        contentLimit: typeof settings.contentLimit === 'number' ? settings.contentLimit : 30,
        countLimit: typeof settings.countLimit === 'number' ? settings.countLimit : 1000,
        filesOffset: typeof settings.filesOffset === 'number' ? settings.filesOffset : 0,
        dirsOffset: typeof settings.dirsOffset === 'number' ? settings.dirsOffset : 0,
        contentOffset: typeof settings.contentOffset === 'number' ? settings.contentOffset : 0,
        sort: typeof settings.sort === 'string' ? settings.sort : 'mtime',
        desc: settings.desc === true,
        matchMode: settings.matchMode === 'extended' || settings.matchMode === 'regex' ? settings.matchMode : 'normal',
        caseSensitive: settings.caseSensitive === true,
        wholeWord: settings.wholeWord === true,
        sessionId: typeof settings.sessionId === 'string' ? settings.sessionId : '',
        root: typeof settings.root === 'string' ? settings.root : '',
        includeArchived: settings.includeArchived === true,
        count: 'none',
      }
      // Only the settled full request carries evidence, and it enriches just the
      // visible head: a stat/hash round-trip per row would undo the 0.20.1 win.
      // The renderer tolerates the missing fields on later rows (on-demand hint).
      if (phase === 'full') {
        // Literal (not the module constant): this pure helper is evaluated on
        // its own by the static tests, so it must stay self-contained.
        const requested = typeof settings.evidenceLimit === 'number' && Number.isFinite(settings.evidenceLimit)
          ? Math.trunc(settings.evidenceLimit)
          : 10
        body.evidenceLimit = Math.max(0, Math.min(50, requested))
      }
      if (phase === 'names') {
        body.files = filesScope
        body.dirs = dirsScope
        body.compact = true
      } else if (phase === 'content') {
        body.content = contentScope
        body.count = 'bounded'
        body.compact = true
      } else if (phase === 'more') {
        body.content = contentScope
        body.files = filesScope
        body.dirs = dirsScope
        body.compact = false
      } else {
        body.content = contentScope
        body.files = filesScope
        body.dirs = dirsScope
        body.count = 'exact'
      }
      return body
    }

    /**
     * The synthetic content group shown between the names preview and the body
     * phase: it keeps build counters/progress visible and mirrors the server's
     * guards, so the body group never disappears mid-search.
     */
    function contentPlaceholderGroup(state, matchMode, queryLength, minChars) {
      const content = state !== null && typeof state === 'object' ? state : null
      const group = {
        hits: [],
        returned: 0,
        capped: false,
        count: { value: 0, kind: 'unknown' },
        warnings: [],
        building: content !== null && content.building === true,
        files: content !== null && typeof content.files === 'number' ? content.files : 0,
        sessions: content !== null && typeof content.sessions === 'number' ? content.sessions : 0,
        messages: content !== null && typeof content.messages === 'number' ? content.messages : 0,
        truncated: content !== null && content.truncated === true,
        tookMs: 0,
        pending: true,
        shortQueryFallback: false,
      }
      if (content !== null && content.progress !== null && typeof content.progress === 'object') group.progress = content.progress
      if (matchMode === 'regex') group.error = 'content-regex-not-supported'
      else if (typeof queryLength === 'number' && queryLength > 0 && queryLength < (typeof minChars === 'number' ? minChars : 3)) group.error = 'content-query-too-short'
      else if (matchMode === 'normal' && queryLength === 2) group.shortQueryFallback = true
      return group
    }

    /** One row identity, shared by the preview/settle/load-more merge rules. */
    function hitIdentity(hit) {
      const record = hit !== null && typeof hit === 'object' ? hit : {}
      return String(record.path || '') + '|' + String(record.messageId || '')
    }

    /**
     * Merge a names-phase response into the loaded groups. Normally it replaces
     * the preview, but a slow name snapshot may arrive after the body phase; in
     * that case the newer body rows win and file rows are de-duplicated again.
     */
    function mergeNamePhase(groups, data) {
      const previous = groups !== null && typeof groups === 'object' ? groups : {}
      const next = data !== null && typeof data === 'object' ? data : {}
      const merged = { ...previous }
      if (next.files !== undefined) merged.files = next.files
      if (next.dirs !== undefined) merged.dirs = next.dirs
      const contentHits = merged.content !== undefined && Array.isArray(merged.content.hits) ? merged.content.hits : []
      if (contentHits.length > 0 && merged.files !== undefined) {
        const contentPaths = new Set(contentHits.map(hit => hit.path).filter(path => typeof path === 'string'))
        const hits = Array.isArray(merged.files.hits) ? merged.files.hits : []
        const kept = contentPaths.size === 0 ? hits : hits.filter(hit => !contentPaths.has(hit.path))
        merged.files = {
          ...merged.files,
          hits: kept,
          returned: kept.length,
          deduped: (merged.files.deduped ?? 0) + (hits.length - kept.length),
        }
      }
      return merged
    }

    /** Merge a body/session page into the preview groups, de-duplicating file rows. */
    function mergeContentPhase(groups, data) {
      const previous = groups !== null && typeof groups === 'object' ? groups : {}
      const next = data !== null && typeof data === 'object' ? data : {}
      const content = next.content
      if (content === undefined) return previous
      const merged = { ...previous, content }
      const contentHits = Array.isArray(content && content.hits) ? content.hits : []
      const contentPaths = new Set(contentHits.map(hit => hit.path).filter(path => typeof path === 'string'))
      if (merged.files !== undefined) {
        const hits = Array.isArray(merged.files.hits) ? merged.files.hits : []
        const kept = contentPaths.size === 0 ? hits : hits.filter(hit => !contentPaths.has(hit.path))
        merged.files = {
          ...merged.files,
          hits: kept,
          returned: kept.length,
          deduped: (merged.files.deduped ?? 0) + (hits.length - kept.length),
        }
      }
      return merged
    }

    /**
     * Append one load-more page to the loaded groups: new rows only (one row per
     * path/message), the exact count already shown wins, and the one-row-per-path
     * invariant holds across pages (content rows win over file rows).
     */
    function appendCombinedPages(groups, data) {
      const previous = groups !== null && typeof groups === 'object' ? groups : {}
      const next = data !== null && typeof data === 'object' ? data : {}
      const merged = { ...previous }
      for (const key of ['content', 'files', 'dirs']) {
        const oldGroup = previous[key]
        const nextGroup = next[key]
        if (oldGroup === undefined || nextGroup === undefined) continue
        const oldHits = Array.isArray(oldGroup.hits) ? oldGroup.hits : []
        const nextHits = Array.isArray(nextGroup.hits) ? nextGroup.hits : []
        const seen = new Set(oldHits.map(hitIdentity))
        const added = nextHits.filter(hit => !seen.has(hitIdentity(hit)))
        merged[key] = {
          ...nextGroup,
          hits: [...oldHits, ...added],
          returned: oldHits.length + added.length,
          total: Math.max(typeof oldGroup.total === 'number' ? oldGroup.total : 0, typeof nextGroup.total === 'number' ? nextGroup.total : 0),
          count: oldGroup.count !== undefined && oldGroup.count !== null && oldGroup.count.kind === 'exact' ? oldGroup.count : nextGroup.count,
        }
      }
      const contentHits = merged.content !== undefined && Array.isArray(merged.content.hits) ? merged.content.hits : []
      const contentPaths = new Set(contentHits.map(hit => hit.path).filter(path => typeof path === 'string'))
      if (merged.files !== undefined) {
        const hits = Array.isArray(merged.files.hits) ? merged.files.hits : []
        const kept = contentPaths.size === 0 ? hits : hits.filter(hit => !contentPaths.has(hit.path))
        merged.files = { ...merged.files, hits: kept, returned: kept.length }
      }
      return merged
    }

    /** Slice the rendered list at the hard row cap (the loaded list is untouched). */
    function capResultRows(rows, limit) {
      const list = Array.isArray(rows) ? rows : []
      const max = typeof limit === 'number' && Number.isFinite(limit) ? Math.max(1, Math.trunc(limit)) : 300
      const capped = list.length > max
      return { rows: capped ? list.slice(0, max) : list, capped, total: list.length, limit: max }
    }

    function Panel() {
      const open = useOpen()
      const prefs = useMemo(readPrefs, [])
      const [query, setQuery] = useState('')
      const [sort, setSort] = useState(prefs.sort)
      const [desc, setDesc] = useState(prefs.desc)
      const [scopes, setScopes] = useState(prefs.scopes)
      const [groups, setGroups] = useState(null)
      // True once the settled `full` request painted: only then is a missing
      // evidence block an "outside the evidence window" row rather than a
      // preview row that is about to be enriched.
      const [settled, setSettled] = useState(false)
      const [loading, setLoading] = useState(false)
      const [loadingMore, setLoadingMore] = useState(false)
      const [filter, setFilter] = useState('')
      const [history, setHistory] = useState(readPanelHistory)
      const [offsets, setOffsets] = useState({ files: 0, dirs: 0, content: 0 })
      const [error, setError] = useState('')
      const [took, setTook] = useState(0)
      const [status, setStatus] = useState(null)
      const [contentState, setContentState] = useState(null)
      const [availableContent, setAvailableContent] = useState(true)
      const [matchMode, setMatchMode] = useState(prefs.matchMode || 'normal')
      const [caseSensitive, setCaseSensitive] = useState(prefs.caseSensitive === true)
      const [wholeWord, setWholeWord] = useState(prefs.wholeWord === true)
      const [sessionOnly, setSessionOnly] = useState(false)
      const [rootFilter, setRootFilter] = useState('')
      const [includeArchived, setIncludeArchived] = useState(false)
      const [selected, setSelected] = useState(0)
      const [toast, setToast] = useState('')
      const [refreshTick, setRefreshTick] = useState(0)
      const [view, setView] = useState('search')
      const [evidenceOpen, setEvidenceOpen] = useState(false)
      const [capIntent, setCapIntent] = useState('')
      const [capBusy, setCapBusy] = useState(false)
      const [capResult, setCapResult] = useState(null)
      const [capDetail, setCapDetail] = useState(null)
      const inputRef = useRef(null)
      const panelRef = useRef(null)
      const listRef = useRef(null)
      const toastTimerRef = useRef(0)
      const insertTimerRef = useRef(0)
      // Search generation + in-flight controllers: every keystroke cancels the
      // previous phases, and the LRU keeps 20 phase responses so a retyped query
      // renders from memory instead of the network.
      const searchRef = useRef({ generation: 0, controllers: [] })
      const searchCacheRef = useRef(null)
      if (searchCacheRef.current === null) searchCacheRef.current = createLruCache(SEARCH_CACHE_SIZE)
      // Follows the content build across /status polls; a true→false edge means
      // the build finished, so the visible results get one refresh.
      const buildingRef = useRef(false)

      const close = useCallback(() => store.set(false), [])
      const activeScope = conversationScope('')
      const activeSessionId = activeScope === null ? '' : (activeScope.getAttribute('data-conversation-session') || '')
      const effectiveScopes = sessionOnly
        ? { content: scopes.content, files: false, dirs: false }
        : { content: scopes.content, files: scopes.files, dirs: scopes.dirs }
      const anyScope = effectiveScopes.content || effectiveScopes.files || effectiveScopes.dirs
      // Normal mode searches bodies from 2 characters (the server's bounded
      // short-query fallback); extended mode needs the trigram floor of 3. The
      // same threshold drives the search plan and the placeholder guard.
      const contentMinChars = matchMode === 'normal' ? SEARCH_SHORT_CONTENT_CHARS : SEARCH_MIN_CONTENT_CHARS
      // Adopt the content half of a /status response: counters, live progress
      // and the building flag drive the panel without any extra search request.
      const adoptStatus = useCallback(next => {
        if (next === null || typeof next !== 'object') return null
        const content = next.content !== null && typeof next.content === 'object' ? next.content : null
        if (content !== null) setContentState(content)
        if (content !== null && content.enabled === false) {
          setAvailableContent(false)
          setScopes(value => (value.content ? { ...value, content: false } : value))
        }
        return content
      }, [])

      useEffect(() => {
        writePrefs({ scopes, sort, desc, matchMode, caseSensitive, wholeWord })
      }, [scopes, sort, desc, matchMode, caseSensitive, wholeWord])

      useEffect(() => {
        if (!open) return undefined
        const text = query.trim()
        if (text.length < 2) return undefined
        const timer = setTimeout(() => {
          setHistory(previous => {
            if (previous[0] === text) return previous
            const next = [text, ...previous.filter(value => value !== text)].slice(0, 10)
            writePanelHistory(next)
            return next
          })
        }, 900)
        return () => clearTimeout(timer)
      }, [open, query])

      useEffect(() => {
        if (!open) return undefined
        if (sessionOnly && activeSessionId === '') setSessionOnly(false)
        closeFind()
        setGroups(null)
        const previous = document.activeElement
        setError('')
        const timer = setTimeout(() => {
          if (inputRef.current) {
            inputRef.current.focus()
            if (inputRef.current.value !== '') inputRef.current.select()
          }
        }, 30)
        return () => {
          clearTimeout(timer)
          const search = searchRef.current
          search.generation += 1
          for (const controller of search.controllers) controller.abort()
          search.controllers = []
          setGroups(null)
          if (previous instanceof HTMLElement && previous.isConnected) previous.focus()
        }
      }, [open, sessionOnly, activeSessionId])

      // A closed panel should not keep phase payloads (evidence blocks are
      // large-ish); reopening starts from a clean LRU.
      useEffect(() => {
        if (open) return undefined
        searchCacheRef.current.clear()
        return undefined
      }, [open])

      useEffect(() => {
        if (!open) return undefined
        const onDocumentKey = event => {
          if (event.key !== 'Escape' || event.defaultPrevented) return
          const target = event.target
          if (target instanceof Element && target.closest('.dsh-locator-panel') !== null) return
          event.preventDefault()
          close()
        }
        document.addEventListener('keydown', onDocumentKey, true)
        return () => document.removeEventListener('keydown', onDocumentKey, true)
      }, [open, close])

      // The initial status read feeds the footer, the root picker, the content
      // capability flag and the build state; it never runs a search.
      useEffect(() => {
        if (!open) return undefined
        let cancelled = false
        post('/dsh-locator/status', {}).then(next => {
          if (cancelled) return
          setStatus(next)
          adoptStatus(next)
        }).catch(() => {})
        return () => { cancelled = true }
      }, [open, adoptStatus])

      const statusScanning = status !== null && status.scanning === true
      const contentBuilding = contentState !== null && contentState.building === true

      // Building/scans poll ONLY /dsh-locator/status: it carries the phase,
      // progress and the building flag, so the counters animate without
      // re-running the combined search. A build that finishes while the panel
      // is open drops the cached partial pages and refreshes the results once.
      useEffect(() => {
        if (!open) return undefined
        if (!contentBuilding && !statusScanning) return undefined
        let cancelled = false
        let timer = 0
        const tick = () => {
          post('/dsh-locator/status', {}).then(next => {
            if (cancelled) return
            setStatus(next)
            const content = adoptStatus(next)
            const building = content !== null && content.building === true
            if (buildingRef.current && !building) {
              searchCacheRef.current.clear()
              setRefreshTick(value => value + 1)
            }
            buildingRef.current = building
            const scanning = next !== null && typeof next === 'object' && next.scanning === true
            if (building || scanning) timer = setTimeout(tick, building ? 2500 : 1500)
          }).catch(() => {
            if (!cancelled) timer = setTimeout(tick, 2500)
          })
        }
        timer = setTimeout(tick, contentBuilding ? 2500 : 1500)
        return () => { cancelled = true; clearTimeout(timer) }
      }, [open, contentBuilding, statusScanning, adoptStatus])

      // Two-phase search. Phase 1 (names, 90ms debounce) is a compact
      // files/dirs page and paints in ~20-30ms. Phase 2 (bodies/sessions) runs
      // only after the 300ms typing pause and only for queries that meet
      // `contentMinChars` (2 normal / 3 extended); it is compact and asks for a
      // cheap bounded count. Phase 3 is one full settled request (evidence on
      // the first SEARCH_EVIDENCE_LIMIT hits + exact count) at 900ms idle;
      // queries that cannot query content get that full request directly at
      // 300ms. Every phase is cancellable and cached in the 20-entry LRU, and an
      // empty search box sends no request at all.
      useEffect(() => {
        if (!open) return undefined
        // An empty search box is not a query: cancel the in-flight phases and
        // clear the list without sending the names/full requests (0.20.1 spent
        // two requests and ~100 stat calls on an empty box).
        if (query.trim() === '') {
          const idle = searchRef.current
          idle.generation += 1
          for (const controller of idle.controllers) controller.abort()
          idle.controllers = []
          setGroups({})
          setSettled(false)
          setLoading(false)
          setLoadingMore(false)
          setOffsets({ files: 0, dirs: 0, content: 0 })
          setError('')
          setTook(0)
          return undefined
        }
        if (!anyScope) {
          // Cancel whatever was in flight: with every scope off there is no
          // generation that may still apply its response to the cleared list.
          const idle = searchRef.current
          idle.generation += 1
          for (const controller of idle.controllers) controller.abort()
          idle.controllers = []
          setGroups(null)
          setSettled(false)
          setLoading(false)
          setOffsets({ files: 0, dirs: 0, content: 0 })
          setError('')
          return undefined
        }
        const cache = searchCacheRef.current
        const search = searchRef.current
        search.generation += 1
        const generation = search.generation
        for (const controller of search.controllers) controller.abort()
        search.controllers = []
        setSettled(false)
        const isCurrent = () => search.generation === generation
        const isAbort = cause => cause !== null && typeof cause === 'object' && cause.name === 'AbortError'
        const fetchPhase = async (body, cacheKey) => {
          const cached = cache.get(cacheKey)
          if (cached !== undefined) return cached
          const controller = new AbortController()
          search.controllers.push(controller)
          const data = await post('/dsh-locator/combined', body, controller.signal)
          if (isCurrent()) cache.set(cacheKey, data)
          return data
        }
        const settings = {
          query,
          scopes: effectiveScopes,
          sort,
          desc,
          matchMode,
          caseSensitive,
          wholeWord,
          sessionId: sessionOnly ? activeSessionId : '',
          root: rootFilter,
          includeArchived,
          limit: PAGE_NAME,
          contentLimit: PAGE_CONTENT,
          countLimit: SEARCH_COUNT_LIMIT,
          evidenceLimit: SEARCH_EVIDENCE_LIMIT,
        }
        const plan = searchPhasePlan({ query, scopes: effectiveScopes, contentEnabled: availableContent, matchMode, minChars: contentMinChars })
        const contentScopeOn = effectiveScopes.content && availableContent
        const applied = { content: false, full: false }
        // True once any phase painted rows: later background failures must not
        // replace visible results with a global error banner.
        let rendered = false
        let contentController = null
        const adoptSearchState = data => {
          if (data === null || typeof data !== 'object') return
          const content = data.content
          if (content === undefined || content === null || typeof content !== 'object') return
          setContentState(previous => ({
            ...(previous !== null && typeof previous === 'object' ? previous : { enabled: true }),
            building: content.building === true,
            files: typeof content.files === 'number' ? content.files : 0,
            sessions: typeof content.sessions === 'number' ? content.sessions : 0,
            messages: typeof content.messages === 'number' ? content.messages : 0,
            truncated: content.truncated === true,
            ...(content.progress !== undefined && content.progress !== null && typeof content.progress === 'object' ? { progress: content.progress } : {}),
          }))
        }
        const fail = cause => {
          if (!isCurrent()) return
          setError(cause instanceof Error ? cause.message : String(cause))
          setLoading(false)
        }
        const runPreview = async () => {
          if (!isCurrent()) return
          setLoading(true)
          setError('')
          const body = combinedBody(settings, 'names')
          try {
            const data = await fetchPhase(body, 'names:' + JSON.stringify(body))
            if (!isCurrent()) return
            if (applied.full) { setLoading(false); return }
            if (applied.content) {
              setGroups(previous => mergeNamePhase(previous, data))
              setOffsets(current => ({
                files: typeof data.files?.returned === 'number' ? data.files.returned : current.files,
                dirs: typeof data.dirs?.returned === 'number' ? data.dirs.returned : current.dirs,
                content: current.content,
              }))
            } else {
              const preview = {}
              if (contentScopeOn) preview.content = contentPlaceholderGroup(contentState, matchMode, plan.text.length, contentMinChars)
              if (data.files !== undefined) preview.files = data.files
              if (data.dirs !== undefined) preview.dirs = data.dirs
              setGroups(preview)
              setOffsets({
                files: typeof data.files?.returned === 'number' ? data.files.returned : 0,
                dirs: typeof data.dirs?.returned === 'number' ? data.dirs.returned : 0,
                content: 0,
              })
            }
            if (typeof data.contentEnabled === 'boolean') setAvailableContent(data.contentEnabled)
            adoptSearchState(data)
            setTook(typeof data.tookMs === 'number' ? data.tookMs : 0)
            rendered = true
            setLoading(false)
          } catch (cause) {
            if (isAbort(cause)) return
            if (rendered) return
            fail(cause)
          }
        }
        const runContent = async () => {
          if (!isCurrent() || !plan.content) return
          const body = combinedBody(settings, 'content')
          const cacheKey = 'content:' + JSON.stringify(body)
          try {
            const cached = cache.get(cacheKey)
            let data
            if (cached !== undefined) {
              data = cached
            } else {
              if (contentController !== null) contentController.abort()
              contentController = new AbortController()
              search.controllers.push(contentController)
              data = await post('/dsh-locator/combined', body, contentController.signal)
              if (!isCurrent() || applied.full) return
              cache.set(cacheKey, data)
            }
            if (!isCurrent() || applied.full) return
            applied.content = true
            rendered = true
            setGroups(previous => mergeContentPhase(previous, data))
            setOffsets(current => ({
              ...current,
              content: typeof data.content?.returned === 'number' ? data.content.returned : 0,
            }))
            adoptSearchState(data)
          } catch (cause) {
            if (isAbort(cause) || !isCurrent() || applied.full) return
            const fallback = contentPlaceholderGroup(contentState, matchMode, plan.text.length, contentMinChars)
            fallback.pending = false
            fallback.error = cause instanceof Error ? cause.message : String(cause)
            setGroups(previous => mergeContentPhase(previous, { content: fallback }))
          }
        }
        const runFull = async () => {
          if (!isCurrent()) return
          if (contentController !== null) { contentController.abort(); contentController = null }
          const body = combinedBody(settings, 'full')
          // A short/regex query must not ask the server to touch bodies at all;
          // the preview placeholder already carries the localized guard message.
          if (!plan.content) body.content = false
          try {
            const data = await fetchPhase(body, 'full:' + JSON.stringify(body))
            if (!isCurrent()) return
            applied.full = true
            setSettled(true)
            const full = {}
            if (contentScopeOn) {
              const placeholder = contentPlaceholderGroup(contentState, matchMode, plan.text.length, contentMinChars)
              placeholder.pending = false
              full.content = data.content !== undefined ? data.content : placeholder
            }
            if (data.files !== undefined) full.files = data.files
            if (data.dirs !== undefined) full.dirs = data.dirs
            setGroups(full)
            setOffsets({
              files: typeof data.files?.returned === 'number' ? data.files.returned : 0,
              dirs: typeof data.dirs?.returned === 'number' ? data.dirs.returned : 0,
              content: typeof data.content?.returned === 'number' ? data.content.returned : 0,
            })
            if (typeof data.contentEnabled === 'boolean') setAvailableContent(data.contentEnabled)
            adoptSearchState(data)
            setTook(typeof data.tookMs === 'number' ? data.tookMs : 0)
            rendered = true
            setError('')
            setLoading(false)
          } catch (cause) {
            if (isAbort(cause)) return
            // The settled upgrade is background polish: keep the preview rows.
            if (rendered) return
            fail(cause)
          }
        }
        setError('')
        const namesPhase = effectiveScopes.files === true || effectiveScopes.dirs === true
        if (namesPhase) {
          setLoading(true)
        } else {
          // Content-only scopes (e.g. the session filter): a names request would
          // be empty, so paint the placeholder now and let the body phase fill it.
          const preview = {}
          if (contentScopeOn) preview.content = contentPlaceholderGroup(contentState, matchMode, plan.text.length, contentMinChars)
          setGroups(preview)
          setOffsets({ files: 0, dirs: 0, content: 0 })
          setLoading(false)
        }
        const namesTimer = namesPhase ? setTimeout(() => { void runPreview() }, SEARCH_NAMES_DELAY) : 0
        const contentTimer = plan.content ? setTimeout(() => { void runContent() }, SEARCH_CONTENT_DELAY) : 0
        const fullTimer = namesPhase || plan.content
          ? setTimeout(() => { void runFull() }, plan.content ? SEARCH_SETTLE_DELAY : SEARCH_CONTENT_DELAY)
          : 0
        return () => {
          clearTimeout(namesTimer)
          clearTimeout(contentTimer)
          clearTimeout(fullTimer)
          search.generation += 1
          for (const controller of search.controllers) controller.abort()
          search.controllers = []
        }
      }, [open, query, sort, desc, scopes.content, scopes.files, scopes.dirs, matchMode, caseSensitive, wholeWord, sessionOnly, activeSessionId, rootFilter, includeArchived, refreshTick, anyScope, availableContent, effectiveScopes.content, effectiveScopes.files, effectiveScopes.dirs])

      const panelHitKey = (group, hit) => group + '|' + hitIdentity(hit)
      const loadedRows = useMemo(() => {
        if (groups === null) return []
        const needle = filter.trim().toLowerCase()
        const out = []
        for (const group of ['content', 'files', 'dirs']) {
          if (!effectiveScopes[group]) continue
          const hits = groups[group] && Array.isArray(groups[group].hits) ? groups[group].hits : []
          for (const hit of hits) {
            if (needle !== '') {
              const haystack = [hit.path, hit.name, hit.title, hit.snippet].filter(value => typeof value === 'string').join(' ').toLowerCase()
              if (!haystack.includes(needle)) continue
            }
            out.push({ group, hit })
          }
        }
        return out
      }, [groups, effectiveScopes.content, effectiveScopes.files, effectiveScopes.dirs, filter])
      const rowCap = useMemo(() => capResultRows(loadedRows, SEARCH_ROW_LIMIT), [loadedRows])
      const rows = rowCap.rows
      const rowIndexByKey = useMemo(() => new Map(rows.map((entry, index) => [panelHitKey(entry.group, entry.hit), index])), [rows])
      // A pasted evidence token in the search box turns into a one-line Quick
      // Switch instead of being sent to the name/content engines unchanged.
      const quickSwitch = useMemo(() => parseQuickSwitch(query), [query])
      const quickEvidence = useMemo(() => {
        if (quickSwitch === null) return null
        if (quickSwitch.mode === 'session') {
          return evidenceForHit('content', {
            kind: 'session', ref: quickSwitch.ref, sessionId: quickSwitch.sessionId,
            title: quickSwitch.label || quickSwitch.sessionId,
          })
        }
        if (quickSwitch.mode === 'url') return evidenceForHit('content', { ref: quickSwitch.ref, title: quickSwitch.url, url: quickSwitch.url })
        if (quickSwitch.mode !== 'file') return null
        return evidenceForHit('files', { ref: quickSwitch.ref, path: quickSwitch.path, title: baseNameOf(quickSwitch.path) })
      }, [quickSwitch])
      const evidence = useMemo(() => {
        if (!evidenceOpen || rows.length === 0) return null
        const entry = rows[Math.min(Math.max(0, selected), rows.length - 1)]
        return evidenceForHit(entry.group, entry.hit)
      }, [evidenceOpen, rows, selected])

      useEffect(() => {
        setSelected(value => Math.min(Math.max(0, value), Math.max(0, rows.length - 1)))
      }, [rows.length])

      useEffect(() => {
        if (!open) return
        const row = document.getElementById('dsh-locator-opt-' + selected)
        if (row !== null) row.scrollIntoView({ block: 'nearest' })
      }, [open, selected, rows.length])

      const notify = useCallback(message => {
        setToast(message)
        clearTimeout(toastTimerRef.current)
        toastTimerRef.current = setTimeout(() => setToast(''), 1600)
      }, [])
      useEffect(() => () => {
        clearTimeout(toastTimerRef.current)
        clearTimeout(insertTimerRef.current)
      }, [])

      // Retry means "do not trust the cached phases": drop the LRU first, then
      // let the search effect re-run every phase for the current query.
      const retrySearch = useCallback(() => {
        searchCacheRef.current.clear()
        setRefreshTick(value => value + 1)
      }, [])

      const copy = useCallback(hit => {
        if (!hit) return
        const value = typeof hit.path === 'string' && hit.path !== ''
          ? hit.path
          : typeof hit.sessionId === 'string' ? hit.sessionId : ''
        if (value === '') return
        copyText(value).then(() => notify(t('copiedPath'))).catch(() => {})
      }, [notify])

      // The panel never invents an error string for a failed open/locate: known
      // route errors get the localized reason, anything else stays verbatim.
      const actionErrorText = useCallback(cause => {
        const message = cause instanceof Error ? cause.message : String(cause)
        if (message === 'path does not exist') return t('errorMissingTarget')
        if (message === 'path is outside the indexed roots') return t('errorOutsideRoots')
        if (message === 'not a file' || message === 'not a file or directory') return t('errorNotAFile')
        return message
      }, [])
      const openPath = useCallback((path, line) => post('/dsh-locator/open', { path, line }).then(() => true).catch(cause => {
        showNotice(t('openFailed', { reason: actionErrorText(cause) }))
        return false
      }), [actionErrorText])
      const revealPath = useCallback(path => post('/dsh-locator/reveal', { path }).then(() => true).catch(cause => {
        showNotice(t('revealFailed', { reason: actionErrorText(cause) }))
        return false
      }), [actionErrorText])
      const insertMention = useCallback((mention, successKey, failureKey) => {
        if (typeof mention !== 'string' || mention === '') return
        close()
        clearTimeout(insertTimerRef.current)
        insertTimerRef.current = setTimeout(() => {
          if (insertIntoComposer(mention + ' ')) showNotice(t(successKey))
          else copyText(mention).then(() => showNotice(t(failureKey))).catch(() => {})
        }, 80)
      }, [close])
      // Session evidence uses the host's Markdown mention; a denied target or a
      // path the grammar cannot represent falls back to copying, never to a
      // malformed token.
      const insertEvidence = useCallback(model => {
        if (model === null || model === undefined) return
        if (model.mention === null) {
          // The grammar cannot represent this path (quote/control characters);
          // copy the address so the action still produces something usable.
          const fallback = model.path !== '' ? model.path : model.ref
          if (fallback === '') { notify(t('mentionUnsupported')); return }
          copyText(fallback).then(() => notify(t('mentionUnsupported'))).catch(() => notify(t('mentionUnsupported')))
          return
        }
        const session = model.kind === 'session' || model.kind === 'session-event'
        insertMention(model.mention, session ? 'insertedSession' : 'inserted', session ? 'insertSessionFailed' : 'insertFailed')
      }, [insertMention, notify])
      const openEvidence = useCallback(model => {
        if (model === null || model === undefined) return
        if (model.denied) { notify(t('evidenceDeniedHint')); return }
        if (model.canJump) {
          if (!workspaceService || typeof workspaceService.openSession !== 'function') { notify(t('jumpFailed')); return }
          close()
          try {
            workspaceService.openSession(model.sessionId)
            showNotice(t('jumped'))
          } catch { showNotice(t('jumpFailed')) }
          return
        }
        if (model.canOpen) { openPath(model.path).then(ok => { if (ok) notify(t('opened')) }); return }
        if (model.canReveal) { revealPath(model.path).then(ok => { if (ok) notify(t('revealed')) }); return }
        notify(t('quickSwitchUnsupported', { kind: model.kind }))
      }, [close, notify, openPath, revealPath])
      const activateQuickSwitch = useCallback(() => {
        if (quickEvidence !== null) { openEvidence(quickEvidence); return }
        if (quickSwitch !== null && quickSwitch.mode === 'unsupported') {
          notify(t('quickSwitchUnsupported', { kind: quickSwitch.kind }))
          return
        }
        if (quickSwitch !== null && quickSwitch.mode === 'invalid') {
          notify(t('quickSwitchInvalid', { value: quickSwitch.ref }))
        }
      }, [notify, openEvidence, quickEvidence, quickSwitch])

      const runCapabilitySearch = useCallback(async () => {
        const intent = capIntent.trim()
        if (intent === '') return
        setCapBusy(true)
        setCapDetail(null)
        try {
          const data = await post('/dsh-locator/capabilities', { intent, limit: 8 })
          setCapResult(data)
        } catch (err) {
          setCapResult({ ok: false, error: String((err && err.message) || err) })
        } finally {
          setCapBusy(false)
        }
      }, [capIntent])

      const runCapabilityPreflight = useCallback(async card => {
        try {
          const data = await post('/dsh-locator/capabilities', { capability: card.id })
          setCapDetail({ card, result: data })
        } catch (err) {
          setCapDetail({ card, result: { ok: false, error: String((err && err.message) || err) } })
        }
      }, [])

      const renderCapabilityView = () => [
        h('div', { className: 'dsh-locator-filterbar' },
          h('input', {
            className: 'dsh-locator-filter',
            value: capIntent,
            placeholder: t('capabilityPlaceholder'),
            spellCheck: false,
            'aria-label': t('capabilityPlaceholder'),
            onChange: event => setCapIntent(event.target.value),
            onKeyDown: event => { if (event.key === 'Enter') { event.preventDefault(); void runCapabilitySearch() } },
          }),
          h('button', { className: 'dsh-locator-dirbtn', disabled: capBusy, onClick: () => void runCapabilitySearch() },
            capBusy ? t('loading') : t('capabilitySearch'))),
        h('div', { className: 'dsh-locator-groupempty' }, t('capabilityGlobalHint')),
        capResult === null
          ? h('div', { className: 'dsh-locator-empty' }, t('capabilityHint'))
          : capResult.ok === false
            ? h('div', { className: 'dsh-locator-empty', role: 'alert' }, t('capabilityError') + String(capResult.error || t('requestFailed')))
            : [
                h('div', { className: 'dsh-locator-grouphead' },
                  h('span', null, t('capabilityTotal', { n: capResult.total || 0 }))),
                ...(capResult.hits || []).map(hit => h('div', {
                  key: hit.card.id,
                  className: 'dsh-locator-row dsh-locator-rowcontent',
                  title: hit.card.id,
                  onClick: () => void runCapabilityPreflight(hit.card),
                },
                  h('div', { className: 'dsh-locator-title' },
                    h('span', { className: 'dsh-locator-badge' }, hit.card.kind),
                    h('span', { className: 'dsh-locator-name' }, hit.card.name),
                    h('span', { className: 'dsh-locator-meta', style: { marginLeft: 'auto' } },
                      t('capabilityRisk', { level: hit.card.risk.level }) + ' · ' + t('capabilityApproval', { approval: hit.card.permission.approval }))),
                  h('div', { className: 'dsh-locator-snippet' }, hit.card.summary))),
                (capResult.hits || []).length === 0
                  ? h('div', { className: 'dsh-locator-groupempty' }, t('capabilityEmpty'))
                  : null,
                capDetail === null
                  ? null
                  : h('div', { className: 'dsh-locator-groupempty' },
                      capDetail.result && capDetail.result.ok === false
                        ? t('capabilityPreflightFailed', { id: capDetail.card.id, error: String(capDetail.result.error || t('requestFailed')) })
                        : t('capabilityPreflightResult', {
                            id: capDetail.card.id,
                            value: String(capDetail.result && capDetail.result.next && capDetail.result.next.callable),
                          })),
              ],
      ]

      // Copy/export use every loaded row, not just the capped DOM window.
      const copyAll = useCallback(() => {
        const paths = loadedRows.map(entry => entry.hit.path).filter(path => typeof path === 'string' && path !== '')
        if (paths.length === 0) return
        copyText(paths.join('\n')).then(() => notify(t('copiedAll', { n: paths.length }))).catch(() => {})
      }, [notify, loadedRows])

      const exportRows = useCallback(format => {
        if (loadedRows.length === 0) return
        const records = loadedRows.map(({ group, hit }) => ({
          group,
          kind: typeof hit.kind === 'string' ? hit.kind : group,
          path: typeof hit.path === 'string' ? hit.path : '',
          name: typeof hit.name === 'string' ? hit.name : (typeof hit.title === 'string' ? hit.title : ''),
          size: typeof hit.size === 'number' ? hit.size : null,
          mtime: typeof hit.mtime === 'number' ? hit.mtime : null,
          line: typeof hit.line === 'number' ? hit.line : null,
          sessionId: typeof hit.sessionId === 'string' ? hit.sessionId : null,
          messageId: typeof hit.messageId === 'string' ? hit.messageId : null,
          snippet: typeof hit.snippet === 'string' ? hit.snippet : '',
        }))
        let text, mime, extension
        if (format === 'json') {
          text = JSON.stringify(records, null, 2)
          mime = 'application/json'
          extension = 'json'
        } else {
          const columns = ['group', 'kind', 'path', 'name', 'size', 'mtime', 'line', 'sessionId', 'messageId', 'snippet']
          const cell = value => {
            const string = value === null || value === undefined ? '' : String(value)
            return /[",\r\n]/.test(string) ? '"' + string.replace(/"/g, '""') + '"' : string
          }
          text = [columns.join(','), ...records.map(record => columns.map(column => cell(record[column])).join(','))].join('\r\n')
          mime = 'text/csv'
          extension = 'csv'
        }
        try {
          const blob = new Blob([text], { type: mime + ';charset=utf-8' })
          const url = URL.createObjectURL(blob)
          const link = document.createElement('a')
          link.href = url
          link.download = 'dsh-locator-results-' + Date.now() + '.' + extension
          document.body.appendChild(link)
          link.click()
          link.remove()
          setTimeout(() => URL.revokeObjectURL(url), 1000)
          notify(t('exportDone'))
        } catch {
          notify(t('exportFailed'))
        }
      }, [loadedRows, notify])

      const reveal = useCallback(hit => {
        if (!hit || loading || typeof hit.path !== 'string' || hit.path === '') return
        if (evidenceForHit('files', hit).denied) { notify(t('evidenceDeniedHint')); return }
        revealPath(hit.path).then(ok => { if (ok) notify(t('revealed')) })
      }, [loading, notify, revealPath])

      const openFile = useCallback(hit => {
        if (!hit || hit.dir || loading || typeof hit.path !== 'string' || hit.path === '') return
        if (evidenceForHit('files', hit).denied) { notify(t('evidenceDeniedHint')); return }
        const line = typeof hit.line === 'number' ? hit.line : undefined
        openPath(hit.path, line).then(ok => { if (ok) notify(t('opened')) })
      }, [loading, notify, openPath])

      const activate = useCallback(hit => {
        if (!hit || loading) return
        const model = evidenceForHit(hit.kind === 'session' ? 'content' : hit.dir ? 'dirs' : 'files', hit)
        if (model.denied) { notify(t('evidenceDeniedHint')); return }
        if (hit.kind === 'session' && hit.sessionId) {
          if (!workspaceService || typeof workspaceService.openSession !== 'function') { notify(t('jumpFailed')); return }
          close()
          void jumpToContentHit(hit, query, notify)
          return
        }
        reveal(hit)
      }, [close, loading, notify, query, reveal])

      const insert = useCallback(hit => {
        if (!hit || loading) return
        const isSession = hit.kind === 'session'
        const model = evidenceForHit(isSession ? 'content' : hit.dir ? 'dirs' : 'files', hit)
        insertEvidence(model)
      }, [insertEvidence, loading])

      const toggleScope = useCallback(key => {
        if (key === 'content' && !availableContent) return
        setScopes(value => ({ ...value, [key]: !value[key] }))
      }, [availableContent])

      const onKeyDown = useCallback(event => {
        if (event.key === 'Escape') {
          event.preventDefault()
          // Esc unwinds one layer at a time: evidence details first, panel second.
          if (evidenceOpen) setEvidenceOpen(false)
          else close()
          return
        }
        if (event.key === 'Tab') {
          const panel = panelRef.current
          if (!panel) return
          const focusables = [...panel.querySelectorAll('input,select,button')].filter(element => !element.disabled)
          if (focusables.length === 0) return
          const first = focusables[0]
          const last = focusables[focusables.length - 1]
          if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
          if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
          return
        }
        const interactive = event.target instanceof HTMLElement
          && (event.target.tagName === 'BUTTON' || event.target.tagName === 'SELECT'
            || (event.target.tagName === 'INPUT' && event.target.type !== 'text'))
        if (interactive) return
        const altGraph = typeof event.getModifierState === 'function' && event.getModifierState('AltGraph')
        const scopeDigit = event.altKey && !event.ctrlKey && !event.metaKey && !altGraph
          ? (event.code === 'Digit1' ? '1' : event.code === 'Digit2' ? '2' : event.code === 'Digit3' ? '3' : ['1', '2', '3'].includes(event.key) ? event.key : '')
          : ''
        if (scopeDigit !== '') {
          event.preventDefault()
          toggleScope(scopeDigit === '1' ? 'content' : scopeDigit === '2' ? 'files' : 'dirs')
          return
        }
        if (event.key === 'F3') {
          event.preventDefault()
          if (rows.length > 0) setSelected(value => (value + (event.shiftKey ? -1 : 1) + rows.length) % rows.length)
          return
        }
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault()
          setSelected(value => Math.max(0, Math.min(rows.length - 1, value + (event.key === 'ArrowDown' ? 1 : -1))))
          return
        }
        if ((event.key === 'Home' || event.key === 'End') && event.target === inputRef.current) return
        if (event.key === 'Home' || event.key === 'End') {
          event.preventDefault()
          setSelected(event.key === 'Home' ? 0 : Math.max(0, rows.length - 1))
          return
        }
        if (event.key === 'PageDown' || event.key === 'PageUp') {
          event.preventDefault()
          setSelected(value => Math.max(0, Math.min(rows.length - 1, value + (event.key === 'PageDown' ? 8 : -8))))
          return
        }
        if (event.key === 'Enter' && !event.isComposing && !event.ctrlKey && !event.metaKey && !event.altKey) {
          event.preventDefault()
          // A pasted ref/mention is a command, not a query: with no result rows
          // Enter switches to it instead of doing nothing.
          if (rows.length === 0 && quickSwitch !== null) activateQuickSwitch()
          else activate(rows[selected]?.hit)
          return
        }
        if (event.altKey && !event.ctrlKey && !event.metaKey && event.key === 'Enter' && !event.isComposing) {
          event.preventDefault()
          activateQuickSwitch()
          return
        }
        const modifier = event.ctrlKey || event.metaKey
        if (modifier && !event.shiftKey && String(event.key).toLowerCase() === 'i') {
          event.preventDefault()
          setEvidenceOpen(value => !value)
          return
        }
        if (modifier && event.shiftKey && String(event.key).toLowerCase() === 'c') {
          event.preventDefault()
          copy(rows[selected]?.hit)
          return
        }
        if (modifier && event.shiftKey && String(event.key).toLowerCase() === 'o') {
          event.preventDefault()
          reveal(rows[selected]?.hit)
          return
        }
        if (modifier && String(event.key).toLowerCase() === 'o') {
          event.preventDefault()
          openFile(rows[selected]?.hit)
          return
        }
        if (modifier && event.key === 'Enter' && !event.isComposing) {
          event.preventDefault()
          insert(rows[selected]?.hit)
        }
      }, [activate, activateQuickSwitch, close, copy, evidenceOpen, insert, loading, openFile, quickSwitch, reveal, rows, selected, toggleScope])

      useEffect(() => {
        const list = listRef.current
        if (!list) return
        const row = list.querySelector('[data-index="' + selected + '"]')
        if (row && typeof row.scrollIntoView === 'function') row.scrollIntoView({ block: 'nearest' })
      }, [selected])

      // Load-more appends one rich page to the loaded groups instead of
      // re-rendering a re-fetched list; the request is tied to the current
      // search generation, so a slow page can never land in a newer query.
      const loadMore = useCallback(async () => {
        if (loading || loadingMore || groups === null) return
        const search = searchRef.current
        const generation = search.generation
        const controller = new AbortController()
        search.controllers.push(controller)
        setLoadingMore(true)
        setError('')
        try {
          const body = combinedBody({
            query,
            scopes: effectiveScopes,
            sort,
            desc,
            matchMode,
            caseSensitive,
            wholeWord,
            sessionId: sessionOnly ? activeSessionId : '',
            root: rootFilter,
            includeArchived,
            limit: PAGE_NAME,
            contentLimit: PAGE_CONTENT,
            countLimit: SEARCH_COUNT_LIMIT,
            filesOffset: offsets.files,
            dirsOffset: offsets.dirs,
            contentOffset: offsets.content,
          }, 'more')
          const data = await post('/dsh-locator/combined', body, controller.signal)
          if (search.generation !== generation) return
          setGroups(previous => appendCombinedPages(previous, data))
          setOffsets(current => ({
            files: current.files + (typeof data.files?.returned === 'number' ? data.files.returned : 0),
            dirs: current.dirs + (typeof data.dirs?.returned === 'number' ? data.dirs.returned : 0),
            content: current.content + (typeof data.content?.returned === 'number' ? data.content.returned : 0),
          }))
        } catch (cause) {
          if (controller.signal.aborted || search.generation !== generation) return
          setError(cause instanceof Error ? cause.message : String(cause))
        } finally {
          setLoadingMore(false)
        }
      }, [activeSessionId, caseSensitive, desc, effectiveScopes.content, effectiveScopes.dirs, effectiveScopes.files, groups, includeArchived, loading, loadingMore, matchMode, offsets, query, rootFilter, sessionOnly, sort, wholeWord])

      const canLoadMore = groups !== null && rowCap.capped === false && ['content', 'files', 'dirs'].some(key => {
        if (!effectiveScopes[key]) return false
        const group = groups[key]
        if (group === undefined) return false
        const fetched = offsets[key]
        if (key === 'content') {
          const count = group.count
          if (count !== undefined && count.kind === 'exact') return count.value > fetched
          return (group.returned ?? 0) >= PAGE_CONTENT && typeof group.error !== 'string'
        }
        return (group.total ?? 0) > fetched
      })

      if (!open) return null

      const content = groups !== null ? groups.content : undefined
      const files = groups !== null ? groups.files : undefined
      const dirs = groups !== null ? groups.dirs : undefined
      const countLabel = (group, fallback) => {
        const count = group && group.count
        if (count && typeof count.value === 'number' && Number.isFinite(count.value)) {
          return (count.kind === 'bounded' ? '≥ ' : '') + String(count.value)
        }
        return String(fallback)
      }
      const contentCount = content === undefined ? 0 : (content.returned ?? 0)
      const filesCount = files === undefined ? 0 : (files.returned ?? files.hits?.length ?? 0)
      const dirsCount = dirs === undefined ? 0 : (dirs.returned ?? dirs.hits?.length ?? 0)
      const contentCountText = content === undefined ? '' : countLabel(content, contentCount)
      const filesCountText = files === undefined ? '' : countLabel(files, filesCount)
      const dirsCountText = dirs === undefined ? '' : countLabel(dirs, dirsCount)
      const totalRows = rows.length

      const scopeBox = (key, label, count) => h('label', {
        className: 'dsh-locator-check' + (key === 'content' && !availableContent ? ' disabled' : '')
          + (sessionOnly && key !== 'content' ? ' disabled' : ''),
        title: key === 'content' && !availableContent ? t('contentDisabled')
          : sessionOnly && key !== 'content' ? t('panelSessionHint') : label,
      },
        h('input', {
          type: 'checkbox',
          checked: scopes[key],
          disabled: (key === 'content' && !availableContent) || (sessionOnly && key !== 'content'),
          onChange: () => toggleScope(key),
        }),
        label,
        count ? h('span', { className: 'dsh-locator-count' }, count) : null,
      )

      const groupHead = (key, label, count, note) => h('div', {
        className: 'dsh-locator-grouphead',
        id: 'dsh-locator-group-' + key,
        onMouseDown: event => event.preventDefault(),
      },
        h('span', null, label),
        h('span', { className: 'dsh-locator-count' }, String(count)),
        h('span', { className: 'grow' }),
        note === null ? null : h('span', { className: 'dsh-locator-count' }, note),
      )

      const rowFor = (group, hit, index) => {
        const isContent = group === 'content'
        const isSession = isContent && hit.kind === 'session'
        const badge = isContent
          ? (isSession ? t('groupContent') : (hit.title || '').split('.').pop() || t('groupFiles'))
          : (hit.dir ? t('groupDirs') : (hit.ext || t('groupFiles')))
        const name = isSession ? (hit.title || hit.path) : (hit.name || hit.path)
        const meta = isContent
          ? formatTime(hit.mtime)
          : [formatSize(hit.size), formatTime(hit.mtime)].filter(Boolean).join(' · ')
        // URL refs are metadata-only evidence; show the readable URL instead of
        // the opaque "ref" label and keep origin/title in the tooltip.
        const urlRef = typeof hit.ref === 'string' ? parseUrlRefInfo(hit.ref) : null
        const model = evidenceForHit(group, hit)
        // The settled request enriches only a page head; later rows stay
        // actionable (path/actions) and are flagged for the on-demand hint.
        const evidenceLoaded = model.freshnessReported || model.permissionsReported
        const stateBadge = model.denied
          ? h('span', { className: 'dsh-locator-badge dsh-locator-badge-deny' }, t('permissionDenied'))
          : model.freshness.state === 'stale' || model.freshness.state === 'missing'
            ? h('span', { className: 'dsh-locator-fresh dsh-locator-fresh-' + model.freshness.state },
              t(model.freshness.state === 'stale' ? 'freshnessStale' : 'freshnessMissing'))
            : null
        const urlTitle = urlRef !== null && typeof hit.title === 'string' && hit.title !== '' ? hit.title : ''
        const refTitle = urlRef === null
          ? t('copyRef')
          : t('copyRef') + ' · ' + t('urlRefTitle', { url: urlRef.url, origin: urlRef.origin }) + (urlTitle === '' ? '' : ' · ' + urlTitle)
        return h('div', {
          key: group + ':' + hit.path + ':' + String(hit.messageId || index),
          id: 'dsh-locator-opt-' + index,
          role: 'option',
          'aria-selected': index === selected ? 'true' : 'false',
          'data-index': index,
          'data-evidence': evidenceLoaded ? 'rich' : settled ? 'omitted' : 'pending',
          className: 'dsh-locator-row' + (isContent ? ' dsh-locator-rowcontent' : '') + (index === selected ? ' sel' : ''),
          title: hit.path,
          // Row click opens the evidence details; the same inspector is on
          // Ctrl+I so keyboard-only users can reach it without the mouse.
          onClick: () => { setSelected(index); setEvidenceOpen(true) },
          onMouseDown: event => event.preventDefault(),
          onDoubleClick: () => activate(hit),
        },
          h('div', { className: 'dsh-locator-title' },
            h('span', { className: 'dsh-locator-badge' + (isSession ? ' chat' : '') }, String(badge).slice(0, 6)),
            h('span', { className: 'dsh-locator-name' }, isSession ? name : highlight(name, query)),
            stateBadge,
            h('span', { className: 'dsh-locator-meta', style: { marginLeft: 'auto' } }, meta),
          ),
          isContent && hit.snippet
            ? h('div', { className: 'dsh-locator-snippet' }, highlight(hit.snippet, query))
            : null,
          h('div', { className: 'dsh-locator-path' },
            h('span', { className: 'dsh-locator-pathlabel' }, hit.path),
            hit.ref
              ? h('button', {
                  className: 'dsh-locator-refchip' + (urlRef === null ? '' : ' dsh-locator-refchip-url'),
                  type: 'button',
                  title: refTitle,
                  'aria-label': refTitle,
                  onMouseDown: event => event.preventDefault(),
                  onClick: event => {
                    event.stopPropagation()
                    copyText(hit.ref).then(() => notify(t('copiedRef'))).catch(() => {})
                  },
                }, urlRef === null ? 'ref' : shortUrlLabel(urlRef.url))
              : null,
          ),
        )
      }

      const freshnessLabel = state => {
        if (state === 'fresh') return t('freshnessFresh')
        if (state === 'stale') return t('freshnessStale')
        if (state === 'missing') return t('freshnessMissing')
        return t('freshnessUnknown')
      }

      // One-line command row for a pasted ref/mention; invalid input is a
      // readable error instead of a silent empty result list.
      const renderQuickSwitch = () => {
        if (quickSwitch === null) return null
        if (quickSwitch.mode === 'invalid') {
          return h('div', { className: 'dsh-locator-quickswitch', role: 'alert', 'data-quick-switch': 'invalid' },
            h('span', { className: 'dsh-locator-badge' }, t('quickSwitchTitle')),
            h('span', { className: 'dsh-locator-quickswitch-text', title: quickSwitch.ref },
              t('quickSwitchInvalid', { value: quickSwitch.ref })))
        }
        if (quickSwitch.mode === 'unsupported') {
          return h('div', { className: 'dsh-locator-quickswitch', role: 'status', 'data-quick-switch': 'unsupported' },
            h('span', { className: 'dsh-locator-badge' }, t('quickSwitchTitle')),
            h('span', { className: 'dsh-locator-quickswitch-text' },
              t('quickSwitchUnsupported', { kind: quickSwitch.kind })))
        }
        const target = quickEvidence === null
          ? quickSwitch.ref
          : (quickEvidence.path || quickEvidence.sessionId || quickEvidence.url || quickEvidence.title)
        const actionable = quickEvidence !== null && (quickEvidence.canOpen || quickEvidence.canJump || quickEvidence.canReveal)
        return h('div', { className: 'dsh-locator-quickswitch', role: 'group', 'aria-label': t('quickSwitchTitle'), 'data-quick-switch': quickSwitch.mode, title: t('quickSwitchHint') },
          h('span', { className: 'dsh-locator-badge' }, t('quickSwitchTitle')),
          quickEvidence === null ? null : h('span', { className: 'dsh-locator-badge' + (quickEvidence.kind === 'session' ? ' chat' : '') }, quickEvidence.kind),
          // The tooltip carries the canonical address so ref://file <-> @path
          // mapping is inspectable from the Quick Switch row itself.
          h('span', {
            className: 'dsh-locator-quickswitch-text',
            title: quickEvidence !== null && quickEvidence.ref !== '' ? quickEvidence.ref : undefined,
          }, String(target)),
          quickEvidence !== null && quickEvidence.denied ? h('span', { className: 'dsh-locator-fresh denied' }, t('permissionDenied')) : null,
          h('span', { className: 'grow' }),
          actionable ? h('span', { className: 'dsh-locator-kbd' }, 'Enter') : null,
          actionable
            ? h('button', { className: 'dsh-locator-dirbtn', onClick: () => openEvidence(quickEvidence) },
              quickEvidence.canJump ? t('evidenceOpenSession') : quickEvidence.canOpen ? t('openAction') : t('evidenceReveal'))
            : null,
          quickEvidence !== null && quickEvidence.mention !== null
            ? h('button', { className: 'dsh-locator-dirbtn', onClick: () => insertEvidence(quickEvidence), title: quickEvidence.kind === 'session' ? t('insertSession') : t('insertFile') }, t('evidenceMention'))
            : null,
          quickEvidence !== null && quickEvidence.ref !== ''
            ? h('button', { className: 'dsh-locator-dirbtn', title: t('copyRef'), onClick: () => copyText(quickEvidence.ref).then(() => notify(t('copiedRef'))).catch(() => {}) }, t('copyRefShort'))
            : null,
        )
      }

      // The evidence inspector: the selected row's normalized ref, freshness,
      // permissions, hash prefix and session/message anchors, plus the three
      // actions that make a hit actionable (copy ref, copy cite, insert mention).
      const renderEvidence = () => {
        if (evidence === null) return null
        const fresh = freshnessLabel(evidence.freshness.state)
        // The settled full response carries evidence only on its first
        // SEARCH_EVIDENCE_LIMIT hits; rows past that window get an explicit
        // on-demand hint instead of a misleading "unknown" freshness.
        const omitted = settled && !evidence.freshnessReported && !evidence.permissionsReported
        const hint = evidence.denied ? t('evidenceDeniedHint')
          : evidence.freshness.state === 'stale' ? t('evidenceStaleHint')
            : evidence.freshness.state === 'missing' ? t('evidenceMissingHint')
              : omitted ? t('evidenceOmittedHint', { n: SEARCH_EVIDENCE_LIMIT })
                : evidence.freshnessReported ? '' : t('evidenceUnknownHint')
        const observed = typeof evidence.freshness.observedAt === 'number'
          ? t('evidenceObserved', { time: formatTime(evidence.freshness.observedAt) })
          : ''
        const field = (label, value, title) => h('div', { className: 'dsh-locator-evidence-field' },
          h('span', { className: 'dsh-locator-evidence-label' }, label),
          h('span', { className: 'dsh-locator-evidence-value', ...(title === undefined ? {} : { title }) }, value))
        const action = evidence.denied ? null
          : evidence.canOpen ? h('button', { className: 'dsh-locator-dirbtn', onClick: () => openEvidence(evidence) }, t('evidenceOpenFile'))
            : evidence.canJump ? h('button', { className: 'dsh-locator-dirbtn', onClick: () => openEvidence(evidence) }, t('evidenceOpenSession'))
              : evidence.canReveal ? h('button', { className: 'dsh-locator-dirbtn', onClick: () => openEvidence(evidence) }, t('evidenceReveal'))
                : null
        return h('div', {
          className: 'dsh-locator-evidence',
          id: 'dsh-locator-evidence',
          role: 'region',
          'aria-label': t('evidenceTitle'),
          'data-evidence-kind': evidence.kind,
          'data-evidence-freshness': evidence.freshness.state,
          'data-evidence-permission': evidence.permissions.read,
        },
          h('div', { className: 'dsh-locator-evidence-head' },
            h('span', { className: 'dsh-locator-badge' }, evidence.kind),
            h('span', { className: 'dsh-locator-evidence-title', title: evidence.title }, evidence.title),
            h('span', { className: 'dsh-locator-fresh dsh-locator-fresh-' + evidence.freshness.state + (evidence.denied ? ' denied' : '') }, fresh),
            evidence.denied ? h('span', { className: 'dsh-locator-fresh denied' }, t('permissionDenied')) : null,
            h('span', { className: 'grow' }),
            evidence.ref === '' ? null : h('button', { className: 'dsh-locator-dirbtn', title: t('copyRef'), onClick: () => copyText(evidence.ref).then(() => notify(t('copiedRef'))).catch(() => {}) }, t('copyRefShort')),
            evidence.cite === '' ? null : h('button', { className: 'dsh-locator-dirbtn', title: t('copyMarkdown'), onClick: () => copyText(evidence.cite).then(() => notify(t('copiedMarkdown'))).catch(() => {}) }, t('copyMarkdown')),
            evidence.mention === null ? null : h('button', { className: 'dsh-locator-dirbtn', title: evidence.kind === 'session' ? t('insertSession') : t('insertFile'), onClick: () => insertEvidence(evidence) }, t('evidenceMention')),
            action,
            h('button', { className: 'dsh-locator-close', title: t('evidenceClose'), 'aria-label': t('evidenceClose'), onClick: () => setEvidenceOpen(false) }, '×'),
          ),
          h('div', { className: 'dsh-locator-evidence-grid' },
            evidence.ref === '' ? null : field(t('evidenceRef'), evidence.ref),
            field(t('evidenceTitleField'), evidence.title),
            field(t('evidenceKind'), evidence.kind),
            field(t('evidenceFreshness'), fresh + (observed === '' ? '' : ' · ' + observed)),
            field(t('evidencePermissions'),
              (evidence.permissions.read === 'denied' ? t('permissionDenied') : t('permissionAllowed')) + ' · ' + evidence.permissions.visibility,
              evidence.permissions.reason === '' ? undefined : evidence.permissions.reason),
            field(t('evidenceHash'), evidence.hashShort === '' ? t('evidenceNoHash') : evidence.hashShort,
              evidence.hash === '' ? undefined : evidence.hash),
            evidence.sessionId === '' ? null : field(t('evidenceSession'), evidence.sessionId),
            evidence.messageId === '' ? null : field(t('evidenceMessage'), evidence.messageId),
          ),
          hint === '' ? null : h('div', { className: 'dsh-locator-evidence-hint', role: 'status' }, hint),
        )
      }

      const contentErrorText = code => {
        if (code === 'content-regex-not-supported') return t('panelRegexPaused')
        if (code === 'content-query-too-short') return t('contentTooShort')
        if (code === 'content-search-timeout') return t('contentTimeout')
        if (code === 'invalid-control-char') return t('contentBadChars')
        return code
      }
      // Show the live build counters (phase + scanned/total + current path) when
      // the host publishes them; fall back to the aggregate counters otherwise.
      const shortProgressPath = value => {
        const text = String(value)
        return text.length <= 48 ? text : '…' + text.slice(-47)
      }
      const contentProgressText = () => {
        // Live phase/progress comes from the /status poll (or the latest
        // combined response), never from a re-run search.
        const live = contentState !== null && typeof contentState === 'object' ? contentState : null
        const progress = live !== null && live.progress !== null && typeof live.progress === 'object'
          ? live.progress
          : (content !== undefined && content.progress ? content.progress : null)
        const liveFiles = live !== null && typeof live.files === 'number' ? live.files : null
        const liveMessages = live !== null && typeof live.messages === 'number' ? live.messages : null
        const aggregate = () => t('contentBuilding', {
          files: liveFiles !== null ? liveFiles : (content?.files ?? 0),
          messages: liveMessages !== null ? liveMessages : (content?.messages ?? 0),
        })
        if (progress === null || typeof progress.scanned !== 'number') return aggregate()
        const total = typeof progress.total === 'number' && progress.total > 0 ? progress.total.toLocaleString() : ''
        if (total === '') return aggregate()
        const text = t(progress.phase === 'sessions' ? 'contentProgressSessions' : 'contentProgressFiles', {
          scanned: progress.scanned.toLocaleString(),
          total,
        })
        return typeof progress.path === 'string' && progress.path !== '' ? text + ' · ' + shortProgressPath(progress.path) : text
      }
      // A 2-codepoint normal-mode query is the server's bounded substring
      // fallback; mark it as approximate even before the response arrives (and
      // when the server predates the shortQueryFallback field).
      const shortFallbackQuery = matchMode === 'normal' && query.trim().length === 2
      const isShortFallbackWarning = code => typeof code === 'string'
        && (code === 'short-query-fallback' || code.startsWith('content-query-short-fallback'))
      const renderGroup = (key, label, group, extra) => {
        if (!scopes[key] || group === undefined) return null
        const hits = Array.isArray(group.hits) ? group.hits : []
        const visibleHits = hits.filter(hit => rowIndexByKey.has(panelHitKey(key, hit)))
        const count = typeof group.returned === 'number' ? group.returned : hits.length
        // Known short-query fallback warning codes are explained by the
        // localized approximate-results note; unknown codes stay verbatim.
        const warningCodes = Array.isArray(group.warnings) ? group.warnings.filter(code => !isShortFallbackWarning(code)) : []
        const warnings = warningCodes.length > 0
          ? t('contentWarning', { list: warningCodes.join(', ') })
          : null
        const fallbackWarnings = Array.isArray(group.warnings) && group.warnings.some(isShortFallbackWarning)
        const shortFallback = key === 'content' && typeof group.error !== 'string'
          && (group.shortQueryFallback === true || fallbackWarnings || shortFallbackQuery)
          ? t('shortQueryFallback')
          : null
        const budget = key === 'content' && group.truncated === true ? t('contentBudget') : null
        const note = key === 'content'
          ? (matchMode === 'regex' ? t('panelRegexPaused')
            : contentBuilding ? contentProgressText()
              : (content?.capped ? t('contentCapped', { n: count }) : (query.trim() !== '' ? t('relevance') : null)))
          : (group.deduped > 0 ? t('deduped', { n: group.deduped }) : (group.truncated ? t('showing', { n: hits.length }) : null))
        const combinedNote = [note, shortFallback, warnings, budget].filter(value => value !== null && value !== '').join(' · ')
        if (typeof group.error === 'string' && group.error !== '') {
          const informational = ['content-regex-not-supported', 'content-query-too-short', 'invalid-control-char'].includes(group.error)
          const message = contentErrorText(group.error)
          return h('div', { className: 'dsh-locator-group', role: 'group', 'aria-labelledby': 'dsh-locator-group-' + key },
            groupHead(key, label, countLabel(group, count), combinedNote === '' ? null : combinedNote),
            h('div', { className: 'dsh-locator-groupempty', role: informational ? 'status' : 'alert' },
              informational ? message : t('errorPrefix') + message,
              informational ? null : h('button', { className: 'dsh-locator-dirbtn dsh-locator-retry', onClick: retrySearch }, t('retry'))),
          )
        }
        return h('div', { className: 'dsh-locator-group', role: 'group', 'aria-labelledby': 'dsh-locator-group-' + key },
          groupHead(key, label, countLabel(group, count), combinedNote === '' ? null : combinedNote),
          extra === undefined ? null : extra,
          visibleHits.length === 0
            ? h('div', { className: 'dsh-locator-groupempty' },
                filter.trim() !== '' && hits.length > 0
                  ? t('filterEmpty')
                  : (key === 'content' && scopes.content
                    ? (sessionOnly && query.trim().length >= contentMinChars ? t('panelSessionHint')
                      : query.trim().length < contentMinChars ? t('contentShort')
                        : (group.pending === true || contentBuilding ? t('loading') : t('emptyResults')))
                    : (query.trim() === '' ? t('emptyQuery') : t('emptyResults'))))
            : visibleHits.map(hit => rowFor(key, hit, rowIndexByKey.get(panelHitKey(key, hit)))),
        )
      }

      return h('div', {
        className: 'dsh-locator-overlay',
        onMouseDown: event => { if (event.target === event.currentTarget) close() },
      }, h('div', {
        ref: panelRef,
        className: 'dsh-locator-panel',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': t('dialog'),
        onKeyDown,
      },
        h('div', { className: 'dsh-locator-head' },
          h('span', { className: 'dsh-locator-glyph' }, '🔎'),
          h('input', {
            ref: inputRef,
            className: 'dsh-locator-input',
            value: query,
            spellCheck: false,
            autoComplete: 'off',
            placeholder: t('placeholder'),
            onChange: event => { setQuery(event.target.value); setFilter(''); setSelected(0) },
            onInput: event => { setQuery(event.target.value); setFilter(''); setSelected(0) },
            'aria-label': t('searchLabel'),
            role: 'combobox',
            'aria-expanded': 'true',
            'aria-controls': 'dsh-locator-results',
            'aria-autocomplete': 'list',
            'aria-activedescendant': totalRows > 0 ? 'dsh-locator-opt-' + selected : undefined,
          }),
          h('span', { className: 'dsh-locator-count', 'aria-hidden': 'true' },
            loading ? t('loading') : totalRows > 0 ? t('panelTotal', { index: selected + 1, total: totalRows }) : ''),
          h('span', { className: 'dsh-locator-kbd' }, 'Ctrl+Shift+F'),
          h('button', {
            className: 'dsh-locator-dirbtn',
            title: t('capabilityTab'),
            onClick: () => setView(previous => previous === 'capabilities' ? 'search' : 'capabilities'),
          }, view === 'capabilities' ? t('capabilityBack') : t('capabilityTab')),
          h('button', { className: 'dsh-locator-close', onClick: close, title: t('closeTitle'), 'aria-label': t('closeLabel') }, '×'),
        ),
        h('div', { className: 'dsh-locator-bar' },
          scopeBox('content', t('scopeContent'), contentCountText),
          scopeBox('files', t('scopeFiles'), filesCountText),
          scopeBox('dirs', t('scopeDirs'), dirsCountText),
          status !== null && Array.isArray(status.roots) && status.roots.length > 1
            ? h('label', { className: 'dsh-locator-check', title: t('rootFilter') }, t('rootFilter'),
                h('select', {
                  className: 'dsh-locator-sort',
                  value: rootFilter,
                  'aria-label': t('rootFilter'),
                  onChange: event => { setRootFilter(event.target.value); setSelected(0) },
                },
                  h('option', { value: '' }, t('allRoots')),
                  status.roots.map(root => h('option', { key: root, value: root, title: root }, String(root).split(/[\\/]/).filter(Boolean).pop() || root)),
                ))
            : null,
          h('span', { className: 'grow' }),
          h('label', { className: 'dsh-locator-check', title: t('includeArchived') },
            h('input', { type: 'checkbox', checked: includeArchived, onChange: () => setIncludeArchived(value => !value) }),
            t('includeArchived')),
          h('label', { className: 'dsh-locator-check' + (activeSessionId === '' ? ' disabled' : ''),
            title: activeSessionId === '' ? t('findNoSession') : t('panelSessionHint') },
            h('input', { type: 'checkbox', checked: sessionOnly, disabled: activeSessionId === '',
              onChange: () => setSessionOnly(value => !value) }),
            t('panelRangeSession')),
          h('label', { className: 'dsh-locator-check' }, t('panelModeLabel'),
            h('select', { className: 'dsh-locator-sort', value: matchMode,
              onChange: event => setMatchMode(['normal', 'extended', 'regex'].includes(event.target.value) ? event.target.value : 'normal') },
              h('option', { value: 'normal' }, t('modeNormal')),
              h('option', { value: 'extended' }, t('modeExtended')),
              h('option', { value: 'regex' }, t('modeRegex')),
            )),
          h('button', { className: 'dsh-locator-dirbtn', title: t('findCase'),
            'aria-pressed': caseSensitive ? 'true' : 'false', onClick: () => setCaseSensitive(value => !value) }, t('panelCaseShort')),
          h('button', { className: 'dsh-locator-dirbtn', title: t('findWhole'),
            'aria-pressed': wholeWord ? 'true' : 'false', onClick: () => setWholeWord(value => !value) }, t('panelWholeShort')),
          h('label', { className: 'dsh-locator-check' }, t('sortLabel'),
            h('select', {
              className: 'dsh-locator-sort',
              value: sort,
              onChange: event => setSort(SORTS.includes(event.target.value) ? event.target.value : 'mtime'),
              'aria-label': t('sortLabel'),
            },
              h('option', { value: 'mtime' }, t('sortMtime')),
              h('option', { value: 'name' }, t('sortName')),
              h('option', { value: 'size' }, t('sortSize')),
              h('option', { value: 'path' }, t('sortPath')),
            )),
          h('button', {
            className: 'dsh-locator-dirbtn',
            onClick: () => setDesc(value => !value),
            title: desc ? t('descOrder') : t('asc'),
            'aria-label': desc ? t('descOrder') : t('asc'),
          }, desc ? '↓' : '↑'),
          h('span', { className: 'dsh-locator-status' },
            status === null
              ? t('statusLoading')
              : t('status', {
                  entries: (status.entries || 0).toLocaleString(),
                  mode: status.watching ? t('live') : t('snapshot'),
                  roots: (status.roots || []).length,
                }) + (status.watchDegraded === true || status.refreshFallback === true
                  ? ' · ' + t('watchDegraded')
                  : '')
                  + (status.content && status.content.fullIndex === true ? ' · ' + t('contentFullIndex') : '')
                  + (status.content && status.content.reasoningIndex === true ? ' · ' + t('contentReasoningIndex') : '')
                  + (status.content && status.content.toolResultsIndex === true ? ' · ' + t('contentToolResultsIndex') : '')),
        ),
        history.length > 0
          ? h('div', { className: 'dsh-locator-history' },
              h('span', { className: 'dsh-locator-history-label' }, t('panelHistory')),
              history.map(text => h('span', { key: 'hist-' + text, className: 'dsh-locator-chip' },
                h('button', { className: 'dsh-locator-chip-go', onClick: () => { setQuery(text); setFilter(''); setSelected(0) } }, text),
                h('button', { className: 'dsh-locator-chip-x', 'aria-label': t('panelHistoryClear'),
                  onClick: () => setHistory(previous => { const next = previous.filter(value => value !== text); writePanelHistory(next); return next }) }, '×'))),
              h('button', { className: 'dsh-locator-dirbtn', onClick: () => { setHistory([]); writePanelHistory([]) } }, t('panelHistoryClear')),
            )
          : null,
        h('div', { className: 'dsh-locator-filterbar' },
          h('input', {
            className: 'dsh-locator-filter',
            value: filter,
            placeholder: t('panelFilter'),
            spellCheck: false,
            'aria-label': t('panelFilter'),
            onChange: event => { setFilter(event.target.value); setSelected(0) },
            onInput: event => { setFilter(event.target.value); setSelected(0) },
          }),
          filter.trim() === '' ? null : h('span', { className: 'dsh-locator-count' }, String(rows.length)),
        ),
        sessionOnly ? h('div', { className: 'dsh-locator-groupempty' }, t('panelSessionHint')) : null,
        renderQuickSwitch(),
        h('div', { id: 'dsh-locator-results', className: 'dsh-locator-scroll', ref: listRef, role: 'listbox', 'aria-busy': loading || loadingMore ? 'true' : 'false' },
          view === 'capabilities'
            ? renderCapabilityView()
            : error !== ''
            ? h('div', { className: 'dsh-locator-empty', role: 'alert' }, t('errorPrefix') + error,
                h('button', { className: 'dsh-locator-dirbtn dsh-locator-retry', onClick: retrySearch }, t('retry')))
            : null,
          !anyScope
            ? h('div', { className: 'dsh-locator-empty' }, t('emptyScopes'))
            : groups === null
              ? (error === '' ? h('div', { className: 'dsh-locator-empty' }, t('loading')) : null)
              : rows.length === 0 && query.trim() === '' && error === ''
                ? h('div', { className: 'dsh-locator-empty', role: 'status' }, t('emptyQuery'))
                : [
                  renderGroup('content', t('groupContent'), content),
                  renderGroup('files', t('groupFiles'), files),
                  renderGroup('dirs', t('groupDirs'), dirs),
                ],
        ),
        renderEvidence(),
        h('div', { className: 'dsh-locator-foot' },
          h('span', null, (loading ? t('loading') + ' · ' : '') + t('results', {
            content: contentCountText || '0',
            files: filesCountText || '0',
            dirs: dirsCountText || '0',
            ms: took.toFixed(1),
          })
            + (status && status.scanning ? ' · ' + t('indexing') : '')
            + (contentBuilding ? ' · ' + t('indexing') : '')
            // The DOM keeps at most SEARCH_ROW_LIMIT rows; the rest stays loaded
            // for copy/export once the list is narrowed with the filter box.
            + (rowCap.capped ? ' · ' + t('showing', { n: rows.length }) : '')),
          h('span', { className: 'grow' }),
          rows.length > 0
            ? h('button', {
                className: 'dsh-locator-dirbtn',
                title: t('evidenceHint'),
                'aria-pressed': evidenceOpen ? 'true' : 'false',
                'aria-controls': 'dsh-locator-evidence',
                onClick: () => setEvidenceOpen(value => !value),
              }, t('evidenceTitle'))
            : null,
          rows.length > 0
            ? h('button', { className: 'dsh-locator-dirbtn', onClick: copyAll, title: t('copyAll') }, t('copyAll'))
            : null,
          rows.length > 0
            ? h('button', { className: 'dsh-locator-dirbtn', onClick: () => exportRows('csv'), title: t('exportTitle') }, t('exportCsv'))
            : null,
          rows.length > 0
            ? h('button', { className: 'dsh-locator-dirbtn', onClick: () => exportRows('json'), title: t('exportTitle') }, t('exportJson'))
            : null,
          canLoadMore
            ? h('button', { className: 'dsh-locator-dirbtn', disabled: loadingMore, onClick: loadMore }, loadingMore ? t('loading') : t('panelLoadMore'))
            : null,
          toast === '' ? null : h('span', { className: 'dsh-locator-toast' }, toast),
          h('span', null, t('footer') + ' · Ctrl+F ' + t('findOpen')),
        ),
        h('div', { style: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }, role: 'status', 'aria-live': 'polite' },
          t('results', { content: contentCount, files: filesCount, dirs: dirsCount, ms: Math.round(took) })),
      ))
    }


    // ── plugin ──────────────────────────────────────────────────────────────
    const plugin = {
      name: 'dsh-locator-client',
      inject: ['slots', 'uiWorkspace'],
      apply(ctx) {
        workspaceService = ctx.uiWorkspace ?? (typeof ctx.get === 'function' ? ctx.get('uiWorkspace') : null)
        // DSH 0.3 owns configurable Client shortcuts. Register the panel
        // command when the service exists; the raw keydown listener below stays
        // as the fallback for hosts without it and for Linux Web, whose policy
        // does not admit Ctrl+Shift+F as a default.
        ctx.inject(['shortcuts'], (shortcutCtx) => {
          if (ctx?.fiber?.isDisposed || ctx?.fiber?.signal?.aborted || shortcutCtx?.fiber?.isDisposed || shortcutCtx?.fiber?.signal?.aborted) return
          if (typeof shortcutCtx.shortcuts?.register !== 'function') return
          shortcutCtx.effect(() => {
            try {
              return shortcutCtx.shortcuts.register({
            id: 'locator.panel.toggle',
            label: () => currentLang() === 'zh' ? 'Locator：搜索文件' : 'Locator: search files',
            aliases: ['locator', 'search files', 'find files'],
            defaults: {
              'web:macos': { code: 'KeyF', modifiers: ['primary', 'shift'] },
              'web:windows': { code: 'KeyF', modifiers: ['primary', 'shift'] },
              'web:linux': { code: 'Slash', modifiers: ['primary'] },
              'desktop:macos': { code: 'KeyF', modifiers: ['primary', 'shift'] },
              'desktop:windows': { code: 'KeyF', modifiers: ['primary', 'shift'] },
              'desktop:linux': { code: 'KeyF', modifiers: ['primary', 'shift'] },
            },
            regions: ['page', 'editable', 'terminal'],
            modals: [],
            resolve: ({ target, modal }) => {
              if (modal !== null) return { status: 'pass' }
              if (target instanceof Element && target.closest('.xterm,.monaco-editor,[data-code-editor]') !== null) return { status: 'pass' }
              return { status: 'handled', run: () => { closeFind(); store.toggle() } }
            },
              })
            } catch (error) {
              console.warn('dsh-locator: shortcut registration failed', error)
              return undefined
            }
          }, 'dsh-locator: shortcut')
        })
        ctx.effect(() => {
          ensureStyles()
          return () => {
            const tag = document.querySelector('style[data-plugin-css="' + NS + '"]')
            if (tag !== null) tag.remove()
          }
        }, 'dsh-locator: styles')
        ctx.effect(() => {
          const onKey = event => {
            if (event.defaultPrevented || event.isComposing || event.repeat) return
            // When the host exposes the Client shortcut registry and it owns
            // this command, that registry handles the configurable binding.
            // Keep the raw listener for Linux Web (whose policy rejects the
            // Ctrl+Shift+F default) and for hosts without the service.
            const shortcutService = typeof ctx.get === 'function' ? ctx.get('shortcuts', false) : undefined
            if (shortcutService !== undefined && shortcutService.catalog?.getSnapshot?.().some(row => row.id === 'locator.panel.toggle')
              && !(shortcutService.runtime === 'web' && /Linux/i.test(navigator.platform || ''))) return
            if (!((event.metaKey || event.ctrlKey) && event.shiftKey && String(event.key).toLowerCase() === 'f')) return
            const target = event.target
            if (target instanceof Element && target.closest('.xterm,.monaco-editor,[data-code-editor]') !== null) return
            const foreignModal = document.querySelector('[role="dialog"][aria-modal="true"]:not(.dsh-locator-panel)')
            if (foreignModal !== null) return
            event.preventDefault()
            event.stopPropagation()
            closeFind()
            store.toggle()
          }
          document.addEventListener('keydown', onKey, true)
          return () => document.removeEventListener('keydown', onKey, true)
        }, 'dsh-locator: search hotkey')
        ctx.effect(() => {
          const onFindKey = event => {
            if (event.defaultPrevented || event.isComposing) return
            const target = event.target
            if (target instanceof Element && target.closest('.xterm,.monaco-editor,[data-code-editor]') !== null) return
            const inFind = target instanceof Element && target.closest('.dsh-locator-findbar') !== null
            const ctrl = event.ctrlKey || event.metaKey
            if (ctrl && !event.shiftKey && !event.altKey && event.code === 'KeyF') {
              if (store.isOpen()) {
                event.preventDefault()
                event.stopPropagation()
                const panelInput = document.querySelector('.dsh-locator-input')
                if (panelInput !== null) { panelInput.focus(); panelInput.select() }
                return
              }
              if (document.querySelector('[role="dialog"][aria-modal="true"]') !== null && !inFind) return
              if (findStore.get().open) { event.preventDefault(); event.stopPropagation(); findApi.focus(); return }
              if (conversationScope('') === null) return
              event.preventDefault()
              event.stopPropagation()
              openFind({ selection: true })
              return
            }
            if (!ctrl && !event.altKey && event.code === 'F3') {
              if (!findStore.get().open) return
              event.preventDefault()
              event.stopPropagation()
              findApi.move(event.shiftKey ? -1 : 1)
              return
            }
            if (event.key === 'Escape' && findStore.get().open) {
              event.preventDefault()
              event.stopPropagation()
              closeFind()
            }
          }
          document.addEventListener('keydown', onFindKey, true)
          return () => document.removeEventListener('keydown', onFindKey, true)
        }, 'dsh-locator: find hotkeys')
        ctx.effect(() => () => {
          closeFind()
          cancelJump()
          store.set(false)
        }, 'dsh-locator: find cleanup')
        try {
          ctx.slots.inject('shell.overlay', () => {
            const disposers = [
              ctx.slots.register({ name: 'shell.overlay', id: 'dsh-locator-findbar', order: 59 }, FindBar),
              ctx.slots.register({ name: 'shell.overlay', id: 'dsh-locator-panel', order: 60 }, Panel),
              ctx.slots.register({ name: 'shell.overlay', id: 'dsh-locator-notice', order: 61 }, Notice),
            ]
            return () => {
              for (const dispose of disposers.reverse()) {
                if (typeof dispose === 'function') dispose()
              }
            }
          })
        } catch (error) {
          console.error('dsh-locator: overlay slot unavailable', error)
        }
        try {
          ctx.slots.inject('conversation.session.header.utilities', () =>
            ctx.slots.register({ name: 'conversation.session.header.utilities', id: 'dsh-locator-find-toggle', order: 30 }, FindToggle))
        } catch (error) {
          console.error('dsh-locator: session header slot unavailable', error)
        }
      },
    }
    return plugin
  },
})
