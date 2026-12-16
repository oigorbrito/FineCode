import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, isAbsolute } from "node:path";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { invoke, payload, decision, advisory } from "./adapter.mjs";

const binary = process.env.PI_NOMOS_BIN;
if (!binary || !isAbsolute(binary)) throw Error("Set PI_NOMOS_BIN to verified Nomos 4.49.1");
const root = mkdtempSync(join(tmpdir(), "finecode-nomos-"));
try {
  const version = execFileSync(binary, ["version"], { encoding: "utf8" });
  assert.match(version, /\b4\.49\.1\b/);
  console.log(version.trim());
  const git = (...args) => execFileSync("git", args, { cwd: root, stdio: "pipe" });
  git("init", "-b", "main");
  git("config", "user.name", "Test");
  git("config", "user.email", "test@example.invalid");
  writeFileSync(join(root, "app.go"), "package demo\n");
  writeFileSync(join(root, "nomos.yaml"), "project: demo\ndefault_branch: main\ngovernance:\n  boundary:\n    isolation_mode: branch\n");
  git("add", "."); git("commit", "-m", "chore: fixture"); git("checkout", "-b", "feat/allow-check");
  const edit = (path) => ({ toolName: "edit", input: { path, edits: [{ oldText: "before", newText: "after" }] } });
  for (const [path, expected] of [["app.go", "allow"], [".git/config", "deny"], [".git/hooks/pre-commit", "deny"]]) {
    const out = await invoke(binary, "pre-tool", payload(edit(path), root, "smoke"), root);
    assert.equal(out.decision, expected);
    assert.equal(Boolean(decision(out)?.block), expected === "deny");
    console.log("Verified", expected, path);
  }
  const out = await invoke(binary, "post-tool", payload({ ...edit("app.go"), content: [{ type: "text", text: "fixture" }] }, root, "smoke", "after"), root);
  advisory(out);
  console.log("Verified post-tool response shape");
} finally { rmSync(root, { recursive: true, force: true }); }
