import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, delimiter } from "node:path";
import { invoke, payload, isolatedEnv, recallMemory, stopDecision, lifecycleMessage } from "./adapter.mjs";

const binary = process.env.PI_NOMOS_BIN;
if (!binary) throw Error("Real Nomos required");
function fixture(t) {
  const temp = mkdtempSync(join(tmpdir(), "finecode-gates-"));
  t.after(() => rmSync(temp, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }));
  const root = join(temp, "repo"), state = join(temp, "state");
  mkdirSync(root);
  const env = isolatedEnv(state, root);
  env.GOTMPDIR = join(state, "go-tmp");
  mkdirSync(env.GOTMPDIR, { recursive: true });
  if (process.platform === "win32") env.GOFLAGS = "-work";
  const pathKey = Object.keys(env).find((key) => key.toLowerCase() === "path") ?? "PATH";
  env[pathKey] = [dirname(binary), env[pathKey]].filter(Boolean).join(delimiter);
  const git = (...args) => execFileSync("git", args, { cwd: root, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  const cli = (...args) => execFileSync(binary, args, { cwd: root, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  git("init", "-b", "main"); git("config", "user.name", "Fixture"); git("config", "user.email", "fixture@example.invalid");
  git("config", "core.hooksPath", ".git/hooks");
  writeFileSync(join(root, "nomos.yaml"), "project: finecode-fixture\ndefault_branch: main\ngovernance:\n  boundary:\n    enforce: true\n    isolation_mode: branch\n  quality_gates:\n    strict_mode: false\n");
  writeFileSync(join(root, "README.md"), "# Fixture\n");
  writeFileSync(join(root, "app.go"), "package demo\n\nfunc Add(a, b int) int { return a + b }\n");
  writeFileSync(join(root, "app_test.go"), "package demo\n\nimport \"testing\"\n\nfunc TestAdd(t *testing.T) { if Add(2, 3) != 5 { t.Fatal(\"wrong result\") } }\n");
  writeFileSync(join(root, "go.mod"), "module fixture.example/demo\n\ngo 1.22\n");
  git("add", "."); git("commit", "-m", "chore: fixture");
  const hook = (sub, body) => invoke(binary, sub, { cwd: root, session_id: "fixture", ...body }, root, { env, timeout: 15000 });
  return { root, state, env, git, cli, hook };
}

test("G4: native Git hooks reject direct trunk commits and invoke real verification", async (t) => {
  const { root, env, git, hook, cli } = fixture(t);
  lifecycleMessage(await hook("session-start", { hook_event_name: "SessionStart" }));
  assert.ok(existsSync(join(root, ".git/hooks/pre-commit")), "Nomos installed native hook");
  const original = git("rev-parse", "HEAD").trim();
  writeFileSync(join(root, "README.md"), "# Fixture\n\nDocumentation update.\n");
  git("add", "README.md");
  const denied = spawnSync("git", ["commit", "-m", "docs: direct trunk change"], { cwd: root, env, encoding: "utf8" });
  assert.notEqual(denied.status, 0);
  assert.match(denied.stdout + denied.stderr, /Direct commits|Branch Guard|Root Mutability Hook/);
  assert.equal(git("rev-parse", "HEAD").trim(), original);
  git("switch", "-c", "feat/docs");
  // Actual verify must succeed before the real feature commit; no hook bypass.
  cli("verify");
  git("commit", "-m", "docs: permitted feature change");
  assert.notEqual(git("rev-parse", "HEAD").trim(), original);
  assert.equal(git("status", "--porcelain").includes("README.md"), false);
});

test("G5: real stop blocks after source edit; real verify clears the trace", async (t) => {
  const { root, env, git, hook, cli } = fixture(t);
  git("switch", "-c", "feat/change");
  lifecycleMessage(await hook("session-start", { hook_event_name: "SessionStart" }));
  const stop = () => hook("stop", { hook_event_name: "finecode.stop" });
  assert.equal(stopDecision(await stop()), "");
  const event = { toolName: "write", input: { path: "app.go", content: "package demo\n\nfunc Add(a, b int) int { return b + a }\n" } };
  const pre = await invoke(binary, "pre-tool", payload(event, root, "fixture"), root, { env });
  assert.equal(pre.decision, "allow");
  writeFileSync(join(root, "app.go"), event.input.content);
  await invoke(binary, "post-tool", payload({ ...event, content: [{ type: "text", text: "Successfully wrote app.go" }] }, root, "fixture", "after"), root, { env });
  assert.match(stopDecision(await stop()), /verify|verification|test/i);
  const output = cli("verify");
  await invoke(binary, "post-tool", payload({ toolName: "bash", input: { command: "nomos verify" }, content: [{ type: "text", text: output }] }, root, "fixture", "after"), root, { env });
  assert.equal(stopDecision(await stop()), "");
});

test("G6: real advisory memory persists and does not cross workspace databases", async (t) => {
  const { root, state, env, cli } = fixture(t);
  const marker = "quartzmemory20261216";
  cli("mem", "save", marker + " keep separate contracts", "--kind", "decision", "--topic", marker, "--json");
  assert.ok(existsSync(env.NOMOS_MNEME_DB), "dedicated SQLite database");
  assert.match(await recallMemory(binary, state, root, { query: marker }), new RegExp(marker));
  const sibling = join(dirname(root), "other");
  mkdirSync(sibling);
  assert.doesNotMatch(await recallMemory(binary, state, sibling, { query: marker }), new RegExp(marker));
  const forbidden = spawnSync(binary, ["mem", "save", "fake verified pitfall", "--kind", "pitfall"], { cwd: root, env, encoding: "utf8" });
  assert.notEqual(forbidden.status, 0, "manual statutory memory is rejected");
});

test("G7: linked Git worktree edit stays in separate checkout", (t) => {
  const { root, git } = fixture(t);
  const other = join(dirname(root), "parallel");
  const before = readFileSync(join(root, "app.go"), "utf8");
  git("worktree", "add", "-b", "feat/parallel", other);
  writeFileSync(join(other, "app.go"), before + "\n// parallel\n");
  assert.equal(readFileSync(join(root, "app.go"), "utf8"), before);
  assert.match(readFileSync(join(other, "app.go"), "utf8"), /parallel/);
  assert.equal(git("status", "--porcelain"), "");
});

test("G7: concurrent sessions can use the same workspace state without hook failures", async (t) => {
  const { root, env } = fixture(t);
  const sessions = ["agent-a", "agent-b"];
  const base = (sessionId, hook_event_name) => ({ hook_event_name, session_id: sessionId, cwd: root });

  const starts = await Promise.all(sessions.map((sessionId) =>
    invoke(binary, "session-start", base(sessionId, "SessionStart"), root, { env })));
  for (const result of starts) lifecycleMessage(result);

  const calls = sessions.map((sessionId, i) => ({
    sessionId,
    event: { toolName: "read", input: { path: i ? "README.md" : "app.go" } },
  }));
  const before = await Promise.all(calls.map(({ sessionId, event }) =>
    invoke(binary, "pre-tool", payload(event, root, sessionId), root, { env })));
  assert.ok(before.every((result) => result.decision === "allow"), "all concurrent reads remain allowed");

  await Promise.all(calls.map(({ sessionId, event }) => invoke(binary, "post-tool",
    payload({ ...event, content: [{ type: "text", text: "read complete" }] }, root, sessionId, "after"), root, { env })));
  const stops = await Promise.all(sessions.map((sessionId) =>
    invoke(binary, "stop", base(sessionId, "finecode.stop"), root, { env })));
  for (const result of stops) assert.equal(stopDecision(result), "");
});
