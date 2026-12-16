import test from "node:test";
import assert from "node:assert/strict";
import { createAdapter, payload, decision, advisory, invoke } from "./adapter.mjs";
const cwd = "/tmp", ctx = { cwd };
const read = { toolName: "read", input: { path: "a.txt" }, content: [{ type: "text", text: "a" }] };
const edit = { toolName: "edit", input: { path: "a.txt", edits: [{ oldText: "a", newText: "b" }] } };
function handlers(call) {
  const h = {};
  createAdapter({ binary: "/test/nomos", call })({ on: (k, f) => h[k] = f });
  return h;
}
test("generic envelope", () => assert.deepEqual(payload(read, cwd, "s"), {
  hook_event_name: "tool.execute.before", session_id: "s", cwd, tool_name: "read", tool_input: { path: "a.txt" },
}));
test("edit mapping", () => assert.deepEqual(payload(edit, cwd, "s").tool_input.edits, [{ old_string: "a", new_string: "b" }]));
test("bash command", () => assert.equal(payload({ toolName: "bash", input: { command: "echo a" } }, cwd, "s").tool_input.command, "echo a"));
test("empty write valid", () => assert.equal(payload({ toolName: "write", input: { path: "a", content: "" } }, cwd, "s").tool_input.content, ""));
for (const [label, event] of [
  ["unknown tool", { toolName: "mcp", input: {} }],
  ["prototype tool", { toolName: "constructor", input: {} }],
  ["missing path", { toolName: "read", input: {} }],
  ["cwd override", { toolName: "read", input: { path: "a", cwd: "/" } }],
  ["path alias", { toolName: "read", input: { path: "a", Path: "b" } }],
  ["malformed edit", { toolName: "edit", input: { path: "a", edits: [{ newText: "b" }] } }],
]) test(label, () => assert.throws(() => payload(event, cwd, "s")));
test("relative cwd", () => assert.throws(() => payload(read, ".", "s")));
test("explicit allow", () => assert.equal(decision({ decision: "allow" }), undefined));
for (const d of ["deny", "ask"]) test(d + " blocks", () => assert.equal(decision({ decision: d }).block, true));
for (const out of [{}, { decision: "continue" }, null]) test("invalid decision " + JSON.stringify(out), () => assert.throws(() => decision(out)));
test("transport error blocks", async () => assert.equal((await handlers(async () => { throw Error(); }).tool_call(read, ctx)).block, true));
test("allow propagates", async () => assert.equal(await handlers(async () => ({ decision: "allow" })).tool_call(read, ctx), undefined));
test("post advisory", async () => assert.match((await handlers(async () => ({ hookSpecificOutput: { additionalContext: "review" } })).tool_result(read, ctx)).content[1].text, /review/));
test("post fault is sticky", async () => {
  const h = handlers(async (_b, sub) => sub === "post-tool" ? null : { decision: "allow" });
  assert.equal((await h.tool_result(read, ctx)).isError, true);
  assert.equal((await h.tool_call(read, ctx)).block, true);
  h.session_start();
  assert.equal(await h.tool_call(read, ctx), undefined);
});
test("empty post response", () => assert.equal(advisory({}), ""));
test("invalid advisory", () => assert.throws(() => advisory({ arbitrary: true })));
test("absolute binary", async () => assert.rejects(invoke("nomos", "pre-tool", {}, cwd)));
test("missing binary", async () => assert.rejects(invoke("/does-not-exist/nomos", "pre-tool", {}, cwd)));
test("subprocess invalid JSON", async () => assert.rejects(invoke("/bin/echo", "pre-tool", {}, cwd)));
test("aborted", async () => {
  const ac = new AbortController(); ac.abort();
  await assert.rejects(invoke("/bin/echo", "pre-tool", {}, cwd, { signal: ac.signal }));
});
test("oversized payload", async () => assert.rejects(invoke("/bin/echo", "pre-tool", { data: "1234" }, cwd, { maxBytes: 1 })));
