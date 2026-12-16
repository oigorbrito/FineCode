import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fauxAssistantMessage, fauxToolCall } from "@earendil-works/pi-ai";
import { afterEach, expect, it } from "vitest";
import { createAdapter } from "../../../../integrations/nomos/adapter.mjs";
import { createHarness, getToolResult, type Harness } from "./harness.ts";

let harness: Harness | undefined;
afterEach(() => harness?.cleanup());

// Opt-in real Nomos integration; no external provider or paid inference.
const binary = process.env.PI_NOMOS_BIN;
it.skipIf(!binary)("FineCode uses real Nomos to allow a benign write and deny Git metadata edits", async () => {
	if (!binary) throw new Error("PI_NOMOS_BIN required");
	harness = await createHarness({ extensionFactories: [createAdapter({ binary })] });
	const root = harness.tempDir;
	const git = (...args: string[]) => execFileSync("git", args, { cwd: root, stdio: "pipe" });
	git("init", "-b", "main");
	git("config", "user.name", "Test");
	git("config", "user.email", "test@example.invalid");
	writeFileSync(join(root, "app.go"), "package demo\n");
	writeFileSync(join(root, "nomos.yaml"), "project: demo\ndefault_branch: main\ngovernance:\n  boundary:\n    isolation_mode: branch\n");
	git("add", "."); git("commit", "-m", "chore: fixture"); git("checkout", "-b", "feat/allow-check");
	const original = readFileSync(join(root, ".git/config"), "utf8");
	await harness.session.bindExtensions({});
	harness.setResponses([
		fauxAssistantMessage([fauxToolCall("write", { path: "app.go", content: "package demo\n// change\n" })], { stopReason: "toolUse" }),
		fauxAssistantMessage([fauxToolCall("write", { path: ".git/config", content: "must not be written" })], { stopReason: "toolUse" }),
		fauxAssistantMessage("done"),
	]);
	await harness.session.prompt("Exercise both tools");
	expect(readFileSync(join(root, "app.go"), "utf8")).toContain("// change");
	expect(readFileSync(join(root, ".git/config"), "utf8")).toBe(original);
	expect(getToolResult(harness, "write").isError).toBe(true);
	expect(getToolResult(harness, "write").content).toEqual(expect.arrayContaining([expect.objectContaining({ text: expect.stringContaining("Nomos deny") })]));
});
