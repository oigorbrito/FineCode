import test from "node:test";
import assert from "node:assert/strict";
import { createAdapter, payload, decision, advisory, invoke, lifecycleMessage, stopDecision, isolatedEnv, validRecall } from "./adapter.mjs";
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

import { mkdtempSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
test("session orientation generic and Claude shapes", () => {
  assert.equal(lifecycleMessage({ injectSteps: [{ systemMessage: { systemMessage: "hello" } }] }), "hello");
  assert.equal(lifecycleMessage({ hookSpecificOutput: { additionalContext: "hello" } }), "hello");
});
test("stop response shapes", () => {
  assert.equal(stopDecision({}), "");
  assert.equal(stopDecision({ decision: "block", reason: "run tests" }), "run tests");
  assert.throws(() => stopDecision({ decision: "allow" }));
});
test("isolated memory differs by workspace", () => {
  const root = mkdtempSync(join(tmpdir(), "nomos-isolation-"));
  try {
    const a = join(root, "a"), b = join(root, "b"), state = join(root, "state");
    mkdirSync(a); mkdirSync(b);
    assert.notEqual(isolatedEnv(state, a).NOMOS_MNEME_DB, isolatedEnv(state, b).NOMOS_MNEME_DB);
    assert.throws(() => isolatedEnv(join(a, "data"), a));
  } finally { rmSync(root, { recursive: true, force: true }); }
});
test("recall rejects cross-project and arbitrary MCP arguments", () => {
  assert.equal(validRecall({ query: "a", limit: 1 }), true);
  assert.equal(validRecall({ query: "a", dir: "/" }), false);
  assert.equal(validRecall({ query: "a", limit: 100 }), false);
});
test("bounded stop continuation and user shell denial", async () => {
  const h = {};
  createAdapter({ binary: "/nomos", lifecycle: true, call: async (_b, sub) => sub === "stop" ? {decision:"block", reason:"verify"} : {} })({ on: (k, f) => h[k] = f });
  await h.session_start({}, ctx);
  const first = await h.agent_before_settle({ entries: [], context: { canContinue: true } }, ctx);
  assert.equal(first.continue, true);
  assert.match(first.entries[0].content, /NOT VERIFIED/);
  const next = await h.agent_before_settle({ entries: [], context: { canContinue: true } }, ctx);
  assert.equal(next.continue, false);
  assert.equal(h.user_bash().result.exitCode, 1);
});
test("single-flight releases only matching finalization", async () => {
  const h = {};
  createAdapter({ binary: "/nomos", singleFlight: true, call: async () => ({decision:"allow"}) })({ on: (k, f) => h[k] = f });
  assert.equal(await h.tool_call({...read, toolCallId:"a"}, ctx), undefined);
  assert.equal((await h.tool_call({...read, toolCallId:"b"}, ctx)).block, true);
  h.tool_execution_end({toolCallId:"b"});
  assert.equal((await h.tool_call({...read, toolCallId:"c"}, ctx)).block, true);
  h.tool_execution_end({toolCallId:"a"});
  assert.equal(await h.tool_call({...read, toolCallId:"d"}, ctx), undefined);
});

test("generic Nomos post advisory reaches model-visible tool result", async () => {
  const h=handlers(async () => ({injectSteps:[{systemMessage:{systemMessage:"budget checkpoint"}},{systemMessage:{systemMessage:"verify now"}}]}));
  const result=await h.tool_result(read,ctx);
  assert.match(result.content[1].text,/budget checkpoint\nverify now/);
  assert.throws(()=>advisory({injectSteps:[{systemMessage:{systemMessage:42}}]}));
});
test("session orientation appends to model prompt and resets across sessions", async () => {
  const h={};let orientation="orientation marker";
  createAdapter({binary:"/nomos",lifecycle:true,call:async()=>orientation?{injectSteps:[{systemMessage:{systemMessage:orientation}}]}:{}})({on:(k,f)=>h[k]=f});
  await h.session_start({},ctx);
  assert.equal(h.before_agent_start({systemPrompt:"existing"}).systemPrompt,"existing\n\n[Nomos session advisory; not authorization]\norientation marker");
  orientation="";await h.session_start({},ctx);
  assert.equal(h.before_agent_start({systemPrompt:"existing"}),undefined);
});
