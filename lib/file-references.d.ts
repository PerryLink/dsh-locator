import type { Context } from '@deepseek-ai/cordis';
import type { LocatorRuntime } from './runtime.ts';
/** One path-only `@file` candidate (mirrors DSH's FileReferenceCandidate). */
export interface FileReferenceCandidate {
    path: string;
    kind: 'file' | 'directory';
}
/** Minimal structural view of DSH's file-reference service. */
export interface FileReferenceServiceLike {
    list(agent: unknown, query: string, signal?: AbortSignal): Promise<readonly FileReferenceCandidate[]>;
    config?: {
        maxResults?: number;
    };
}
/** Runtime diagnostic surfaced by locator_status detail:"full". */
export interface FileReferenceAugmentStatus {
    enabled: boolean;
    installed: boolean;
    lastQueryAt?: number;
    lastQueryMs?: number;
    lastError?: string;
}
/** Whether a bare query is worth a whole-disk probe. */
export declare function shouldAugmentFileReferenceQuery(query: string): boolean;
/** The session cwd used to canonicalize relative local candidates. */
export declare function fileReferenceCwd(agent: unknown): string;
/**
 * Merge workspace candidates first, then whole-disk extras, deduplicated and
 * capped. Local candidates keep their exact spelling; extras become relative
 * paths when they live under the session cwd.
 */
export declare function mergeFileReferenceCandidates(local: readonly FileReferenceCandidate[], extra: readonly FileReferenceCandidate[], cwd: string, maxResults: number): FileReferenceCandidate[];
/**
 * Run the workspace provider, then fill its unused slots from the locator name
 * index. Failures on either side degrade to the workspace result.
 */
export declare function augmentFileReferenceList(rt: LocatorRuntime, agent: unknown, query: string, signal: AbortSignal | undefined, workspace: () => Promise<readonly FileReferenceCandidate[]>, maxResults?: number): Promise<FileReferenceCandidate[]>;
/**
 * Wrap the mounted `ctx.fileReferences` service when it appears. The wrapper is
 * optional: profiles without the DSH file-reference provider keep working.
 */
export declare function installFileReferenceAugment(ctx: Context, rt: LocatorRuntime, status?: FileReferenceAugmentStatus): void;
//# sourceMappingURL=file-references.d.ts.map