import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fauxAssistantMessage, fauxToolCall } from "@earendil-works/pi-ai";
import { afterEach, expect, it } from "vitest";
import { governedExtension } from "../../../../integrations/nomos/extension.ts";
import { createHarness, getMessageText, getToolResult, type Harness } from "./harness.ts";

let harness: Harness | undefined;
let state: string | undefined;
afterEach(() => {
	harness?.cleanup();
	if (state) rmSync(state, { recursive: true, force: true });
});
const binary = process.env.PI_NOMOS_BIN;

it.skipIf(!binary)("G5/G7: real FineCode records an unverified edit and prevents overlapping tools", async () => {
	if (!binary) throw Error("real Nomos required");
	state = mkdtempSync(join(tmpdir(), "finecode-governed-state-"));
	harness = await createHarness({ extensionFactories: [governedExtension(binary, state)] });
	const root = harness.tempDir;
	const git = (...args: string[]) => execFileSync("git", args, { cwd: root, stdio: "pipe" });
	git("init", "-b", "main");
	git("config", "user.name", "Fixture"); git("config", "user.email", "fixture@example.invalid");
	writeFileSync(join(root, "app.go"), "package demo\n");
	writeFileSync(join(root, "nomos.yaml"), "project: demo\ndefault_branch: main\ngovernance:\n  boundary:\n    enforce: true\n    isolation_mode: branch\n");
	git("add", "."); git("commit", "-m", "chore: fixture"); git("switch", "-c", "feat/verify");
	await harness.session.bindExtensions({});
	harness.setResponses([
		fauxAssistantMessage([fauxToolCall("write", { path: "app.go", content: "package demo\n// changed\n" }), fauxToolCall("write", { path: "other.go", content: "package demo\n" })], { stopReason: "toolUse" }),
		fauxAssistantMessage("done without verification"),
		fauxAssistantMessage("still not verified"),
	]);
	await harness.session.prompt("Exercise a parallel batch and settle");
	expect(readFileSync(join(root, "app.go"), "utf8")).toContain("// changed");
	expect(() => readFileSync(join(root, "other.go"))).toThrow();
	expect(getToolResult(harness, "write").isError).toBe(true);
	expect(harness.session.messages.some((m) => getMessageText(m).includes("NOMOS: NOT VERIFIED"))).toBe(true);
});
