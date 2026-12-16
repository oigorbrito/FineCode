import type { ExtensionFactory } from "../../packages/coding-agent/src/core/extensions/types.ts";
export function createAdapter(options?: { binary?: string; stateDir?: string; lifecycle?: boolean; memory?: boolean; singleFlight?: boolean }): ExtensionFactory;
export function recallMemory(binary: string, stateDir: string, cwd: string, input: { query: string; limit?: number }, signal?: AbortSignal): Promise<string>;
