/**
 * Whole-disk augmentation for DSH `@file` completion (0.24.0).
 *
 * DSH's `file-reference-local` provider indexes the session working directory
 * (bounded to 50k entries). locator already holds a whole-disk name index; this
 * module wraps the existing `ctx.fileReferences` service and fills the slots
 * the workspace provider left free. It never replaces the provider: the
 * workspace result order and relative paths stay untouched.
 *
 * @module dsh-locator/file-references
 */
import { isAbsolute, relative, resolve, sep } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import type { LocatorRuntime } from './runtime.ts'

/** One path-only `@file` candidate (mirrors DSH's FileReferenceCandidate). */
export interface FileReferenceCandidate {
  path: string
  kind: 'file' | 'directory'
}

/** Minimal structural view of DSH's file-reference service. */
export interface FileReferenceServiceLike {
  list(agent: unknown, query: string, signal?: AbortSignal): Promise<readonly FileReferenceCandidate[]>
  config?: { maxResults?: number }
}

/** Runtime diagnostic surfaced by locator_status detail:"full". */
export interface FileReferenceAugmentStatus {
  enabled: boolean
  installed: boolean
  lastQueryAt?: number
  lastQueryMs?: number
  lastError?: string
}

/** The subset of the cordis scope used for the optional injection. */
interface ScopeLike {
  get(name: string, strict?: boolean): unknown
  effect(callback: () => (() => void) | void, label?: string): unknown
}

const MIN_QUERY = 2

/** Whether a bare query is worth a whole-disk probe. */
export function shouldAugmentFileReferenceQuery(query: string): boolean {
  const trimmed = query.trim()
  return trimmed.length >= MIN_QUERY && !trimmed.includes('/') && !trimmed.includes('\\')
}

/** The session cwd used to canonicalize relative local candidates. */
export function fileReferenceCwd(agent: unknown): string {
  const header = (agent as { session?: { header?: { cwd?: unknown } } } | undefined)?.session?.header
  return typeof header?.cwd === 'string' && header.cwd !== '' ? header.cwd : process.cwd()
}

/** Stable identity for duplicate detection across relative and absolute paths. */
function candidateKey(path: string, cwd: string): string {
  const absolute = isAbsolute(path) ? path : resolve(cwd, path)
  return process.platform === 'win32' ? absolute.toLowerCase() : absolute
}

/** Display a locator absolute path relative to the session when possible. */
function displayPath(path: string, cwd: string): string {
  const rel = relative(cwd, path)
  if (rel === '' || rel.startsWith('..') || isAbsolute(rel)) return path
  return rel.split(sep).join('/')
}

/**
 * Merge workspace candidates first, then whole-disk extras, deduplicated and
 * capped. Local candidates keep their exact spelling; extras become relative
 * paths when they live under the session cwd.
 */
export function mergeFileReferenceCandidates(
  local: readonly FileReferenceCandidate[],
  extra: readonly FileReferenceCandidate[],
  cwd: string,
  maxResults: number,
): FileReferenceCandidate[] {
  const limit = Number.isFinite(maxResults) && maxResults > 0 ? Math.trunc(maxResults) : 20
  const seen = new Set<string>()
  const merged: FileReferenceCandidate[] = []
  const add = (candidate: FileReferenceCandidate, normalize: boolean): void => {
    if (merged.length >= limit) return
    const key = candidateKey(candidate.path, cwd)
    if (seen.has(key)) return
    seen.add(key)
    merged.push(normalize ? { path: displayPath(candidate.path, cwd), kind: candidate.kind } : candidate)
  }
  for (const candidate of local) add(candidate, false)
  for (const candidate of extra) add(candidate, true)
  return merged
}

/**
 * Run the workspace provider, then fill its unused slots from the locator name
 * index. Failures on either side degrade to the workspace result.
 */
export async function augmentFileReferenceList(
  rt: LocatorRuntime,
  agent: unknown,
  query: string,
  signal: AbortSignal | undefined,
  workspace: () => Promise<readonly FileReferenceCandidate[]>,
  maxResults = 20,
): Promise<FileReferenceCandidate[]> {
  const local = await workspace().catch(() => [])
  const isAborted = (): boolean => signal?.aborted === true
  if (isAborted() || local.length >= maxResults || !shouldAugmentFileReferenceQuery(query)) return [...local]
  try {
    rt.start()
    const page = await rt.search({
      query: query.trim(), limit: Math.min(50, Math.max(20, maxResults * 2)), offset: 0,
      sort: 'name', desc: false, regex: false, caseSensitive: false, wholeWord: false,
      filesOnly: false, dirsOnly: false,
    })
    if (isAborted()) return [...local]
    const extra = page.hits.map(hit => ({ path: hit.path, kind: hit.dir ? 'directory' as const : 'file' as const }))
    return mergeFileReferenceCandidates(local, extra, fileReferenceCwd(agent), maxResults)
  } catch {
    return [...local]
  }
}

/**
 * Wrap the mounted `ctx.fileReferences` service when it appears. The wrapper is
 * optional: profiles without the DSH file-reference provider keep working.
 */
export function installFileReferenceAugment(ctx: Context, rt: LocatorRuntime, status: FileReferenceAugmentStatus = { enabled: true, installed: false }): void {
  const inject = (ctx as unknown as { inject?: (names: readonly string[], callback: (scope: ScopeLike) => void) => unknown }).inject
  if (typeof inject !== 'function') return
  inject.call(ctx, ['fileReferences'], (scope: ScopeLike) => {
    const service = scope.get('fileReferences', false) as FileReferenceServiceLike | undefined
    if (service === undefined || typeof service.list !== 'function') return
    const original = service.list
    const maxResults = typeof service.config?.maxResults === 'number' && service.config.maxResults > 0
      ? Math.trunc(service.config.maxResults) : 20
    const wrapped = async (agent: unknown, query: string, signal?: AbortSignal): Promise<FileReferenceCandidate[]> => {
      const startedAt = Date.now()
      try {
        return await augmentFileReferenceList(rt, agent, query, signal, () => original.call(service, agent, query, signal), maxResults)
      } finally {
        status.lastQueryAt = Date.now()
        status.lastQueryMs = Date.now() - startedAt
      }
    }
    try {
      service.list = wrapped
      status.installed = true
    } catch (error) {
      status.lastError = error instanceof Error ? error.message : String(error)
      return
    }
    const logger = (ctx as unknown as { logger?: (name: string) => { info?: (message: string) => void } }).logger?.('dsh-locator')
    logger?.info?.('@file completion now includes whole-disk name-index results')
    scope.effect(() => () => {
      if (service.list === wrapped) service.list = original
    }, 'dsh-locator: @file augment')
  })
}
