import type { ExtensionFactory } from "../../packages/coding-agent/src/core/extensions/types.ts";

export function createAdapter(options?: { binary?: string }): ExtensionFactory;
