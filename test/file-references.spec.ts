import { describe, expect, it, vi } from 'vitest'
import type { Context } from '@deepseek-ai/cordis'
import type { LocatorRuntime } from '../src/runtime.ts'
import {
  augmentFileReferenceList,
  installFileReferenceAugment,
  mergeFileReferenceCandidates,
  shouldAugmentFileReferenceQuery,
  type FileReferenceCandidate,
} from '../src/file-references.ts'

const candidate = (path: string, kind: 'file' | 'directory' = 'file'): FileReferenceCandidate => ({ path, kind })

function locatorRuntime(hits: Array<{ path: string; dir?: boolean }>, onSearch?: (args: unknown) => void): LocatorRuntime {
  return {
    start: () => undefined,
    search: async (args: unknown) => {
      onSearch?.(args)
      return {
        total: hits.length, returned: hits.length, offset: 0, truncated: false, tookNs: 0,
        hits: hits.map(hit => ({ path: hit.path, name: hit.path.split('/').pop() ?? hit.path, size: 0, mtime: 0, ext: '', dir: hit.dir === true })),
      }
    },
  } as unknown as LocatorRuntime
}

describe('@file whole-disk augmentation', () => {
  it('only probes bare queries of two or more characters', () => {
    expect(shouldAugmentFileReferenceQuery('app')).toBe(true)
    expect(shouldAugmentFileReferenceQuery('a')).toBe(false)
    expect(shouldAugmentFileReferenceQuery('src/app')).toBe(false)
    expect(shouldAugmentFileReferenceQuery('src\\app')).toBe(false)
    expect(shouldAugmentFileReferenceQuery('  ')).toBe(false)
  })

  it('keeps workspace candidates first, deduplicates and normalizes paths', () => {
    const merged = mergeFileReferenceCandidates(
      [candidate('src/app.ts')],
      [candidate('/work/src/app.ts'), candidate('/work/other/b.ts'), candidate('/outside/c.md')],
      '/work',
      4,
    )
    expect(merged).toEqual([
      candidate('src/app.ts'),
      candidate('other/b.ts'),
      candidate('/outside/c.md'),
    ])
  })

  it('fills only the slots the workspace left free', async () => {
    let seen: any
    const rt = locatorRuntime([
      { path: '/work/src/app.ts' },
      { path: '/work/other/b.ts' },
      { path: '/work/dir', dir: true },
    ], args => { seen = args })
    const value = await augmentFileReferenceList(
      rt,
      { session: { header: { cwd: '/work' } } },
      'app',
      undefined,
      async () => [candidate('src/app.ts')],
      5,
    )
    expect(value).toEqual([
      candidate('src/app.ts'),
      candidate('other/b.ts'),
      candidate('dir', 'directory'),
    ])
    expect(seen.query).toBe('app')
    expect(seen.limit).toBe(20)
  })

  it('returns the workspace result when the query is scoped or aborted', async () => {
    const search = vi.fn()
    const rt = { start: () => undefined, search } as unknown as LocatorRuntime
    const scoped = await augmentFileReferenceList(rt, {}, 'src/app', undefined, async () => [candidate('src/app.ts')], 20)
    expect(scoped).toEqual([candidate('src/app.ts')])
    const controller = new AbortController()
    controller.abort()
    const aborted = await augmentFileReferenceList(rt, {}, 'app', controller.signal, async () => [candidate('src/app.ts')], 20)
    expect(aborted).toEqual([candidate('src/app.ts')])
    expect(search).not.toHaveBeenCalled()
  })

  it('keeps the workspace result when the locator engine fails', async () => {
    const rt = { start: () => undefined, search: async () => { throw new Error('engine unavailable') } } as unknown as LocatorRuntime
    const value = await augmentFileReferenceList(rt, {}, 'app', undefined, async () => [candidate('src/app.ts')], 20)
    expect(value).toEqual([candidate('src/app.ts')])
  })

  it('wraps and restores the mounted ctx.fileReferences service', async () => {
    const local = [candidate('src/app.ts')]
    const original = async () => local
    const service: any = { config: { maxResults: 3 }, list: original }
    const disposers: Array<() => void> = []
    const scope = {
      get: (name: string) => name === 'fileReferences' ? service : undefined,
      effect: (callback: () => (() => void) | void) => { const dispose = callback(); if (typeof dispose === 'function') disposers.push(dispose) },
    }
    const ctx = { inject: (_names: string[], callback: (value: typeof scope) => void) => { callback(scope) } } as unknown as Context
    installFileReferenceAugment(ctx, locatorRuntime([{ path: '/work/other/b.ts' }]))
    const wrapped = await service.list({ session: { header: { cwd: '/work' } } }, 'app')
    expect(wrapped).toEqual([candidate('src/app.ts'), candidate('other/b.ts')])
    expect(service.list).not.toBe(original)
    for (const dispose of disposers) dispose()
    expect(service.list).toBe(original)
  })
})
