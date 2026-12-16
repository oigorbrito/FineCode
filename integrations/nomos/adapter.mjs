import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { isAbsolute, join, relative, sep } from "node:path";
import { mkdirSync, realpathSync } from "node:fs";
import { createHash } from "node:crypto";

const fields = {
  read: ["path", "offset", "limit"],
  write: ["path", "content"],
  edit: ["path", "edits"],
  bash: ["command", "timeout"],
};
const record = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const nonempty = (v) => typeof v === "string" && v.trim().length > 0;

export function payload(event, cwd, sessionId, phase = "before") {
  if (!isAbsolute(cwd) || !nonempty(sessionId) || !Object.hasOwn(fields, event.toolName) || !record(event.input)) {
    throw Error("Unsupported tool or invalid context");
  }
  const input = event.input;
  if (Object.keys(input).some((k) => !fields[event.toolName].includes(k))) throw Error("Unknown argument");
  if (!nonempty(input[event.toolName === "bash" ? "command" : "path"])) throw Error("Missing command/path");
  const canonical = { ...input };
  if (event.toolName === "write" && typeof input.content !== "string") throw Error("Missing content");
  if (event.toolName === "edit") {
    if (!Array.isArray(input.edits) || !input.edits.length || input.edits.some((e) =>
      !record(e) || typeof e.oldText !== "string" || typeof e.newText !== "string" ||
      Object.keys(e).some((k) => !["oldText", "newText"].includes(k)))) throw Error("Invalid edits");
    canonical.edits = input.edits.map((e) => ({ old_string: e.oldText, new_string: e.newText }));
  }
  const body = { hook_event_name: "tool.execute." + phase, session_id: sessionId, cwd,
    tool_name: event.toolName, tool_input: canonical };
  if (phase === "after") body.tool_response = {
    output: (event.content ?? []).filter((x) => x.type === "text").map((x) => x.text).join("\n"),
    is_error: Boolean(event.isError),
  };
  return body;
}

// Separate subprocess execution from the hook and MCP wire protocols.
export function runNomos(binary, args, raw, cwd, { timeout = 5000, maxBytes = 1024 * 1024, signal, env } = {}) {
  return new Promise((resolve, reject) => {
    if (typeof binary !== "string" || !isAbsolute(binary)) return reject(Error("Absolute Nomos path required"));
    if (signal?.aborted) return reject(Error("Aborted"));
    if (Buffer.byteLength(raw) > maxBytes) return reject(Error("Payload limit"));
    const child = spawn(binary, args, { cwd, env, stdio: ["pipe", "pipe", "pipe"], shell: false });
    let chunks = [], size = 0, done = false;
    const finish = (err, value) => {
      if (done) return;
      done = true; clearTimeout(timer); signal?.removeEventListener("abort", abort);
      err ? reject(err) : resolve(value);
    };
    const fail = (err) => { child.kill("SIGKILL"); finish(err); };
    const abort = () => fail(Error("Aborted"));
    const timer = setTimeout(() => fail(Error("Nomos timeout")), timeout);
    signal?.addEventListener("abort", abort, { once: true });
    child.on("error", fail); child.stdin.on("error", fail);
    child.stdout.on("data", (b) => {
      size += b.length;
      if (size > maxBytes) fail(Error("Output limit")); else chunks.push(b);
    });
    child.stderr.on("data", (b) => { size += b.length; if (size > maxBytes) fail(Error("Output limit")); });
    child.on("close", (code, sig) => {
      if (done) return;
      if (code !== 0 || sig) return finish(Error("Nomos process failed"));
      finish(null, Buffer.concat(chunks).toString("utf8"));
    });
    if (signal?.aborted) return abort();
    child.stdin.end(raw);
  });
}

export async function invoke(binary, subcommand, body, cwd, options) {
  const out = JSON.parse(await runNomos(binary, ["hook", subcommand], JSON.stringify(body), cwd, options));
  if (!record(out)) throw Error("Invalid response");
  return out;
}

// A dedicated directory for each canonical workspace. Never fall back to the user's global memory.
export function isolatedEnv(stateDir, cwd) {
  if (!isAbsolute(stateDir ?? "") || !isAbsolute(cwd)) throw Error("Absolute state and workspace paths required");
  mkdirSync(stateDir, { recursive: true, mode: 0o700 });
  const base = realpathSync(stateDir), root = realpathSync(cwd);
  const rel = relative(root, base);
  if (rel === "" || (rel !== ".." && !rel.startsWith(".." + sep) && !isAbsolute(rel))) throw Error("State must be outside workspace");
  const key = createHash("sha256").update(root).digest("hex");
  const home = join(base, key);
  mkdirSync(home, { recursive: true, mode: 0o700 });
  if (realpathSync(home) !== home) throw Error("Symlinked state directory");
  const env = { ...process.env, NOMOS_HOME: home, NOMOS_DB: join(home, "global.db"), NOMOS_MNEME_DB: join(home, "mneme.db") };
  delete env.NOMOS_CONFIG;
  return env;
}

export function decision(out) {
  if (!record(out) || !["allow", "deny", "ask"].includes(out.decision)) throw Error("Unknown decision");
  if (out.decision === "allow") return undefined;
  return { block: true, reason: "Nomos " + out.decision + ": " +
    (typeof out.reason === "string" ? out.reason : "Policy refused") };
}

export function advisory(out) {
  if (!record(out)) throw Error("Invalid post-tool response");
  if (!Object.keys(out).length) return "";
  if (typeof out.hookSpecificOutput?.additionalContext === "string") return out.hookSpecificOutput.additionalContext;
  if (Array.isArray(out.injectSteps) && out.injectSteps.every((x) => typeof x.systemMessage?.systemMessage === "string")) {
    return out.injectSteps.map((x) => x.systemMessage.systemMessage).join("\n");
  }
  throw Error("Unknown advisory response");
}

export function lifecycleMessage(out) {
  if (!record(out)) throw Error("Invalid session response");
  if (!Object.keys(out).length) return "";
  if (typeof out.hookSpecificOutput?.additionalContext === "string") return out.hookSpecificOutput.additionalContext;
  if (Array.isArray(out.injectSteps) && out.injectSteps.every((x) => typeof x.systemMessage?.systemMessage === "string")) {
    return out.injectSteps.map((x) => x.systemMessage.systemMessage).join("\n");
  }
  throw Error("Unknown session response");
}

export function stopDecision(out) {
  if (!record(out)) throw Error("Invalid stop response");
  if (!Object.keys(out).length) return "";
  if (out.decision === "block" && nonempty(out.reason)) return out.reason;
  throw Error("Unknown stop decision");
}

export function createAdapter({ binary, call = invoke, lifecycle = false, stateDir, memory = false, singleFlight = false } = {}) {
  return (pi) => {
    let sessionId = randomUUID(), fault = false, active, retry = false, orientation = "";
    const options = (ctx) => ({ signal: ctx.signal, ...(stateDir ? { env: isolatedEnv(stateDir, ctx.cwd) } : {}) });
    const base = (ctx, event) => ({ hook_event_name: event, session_id: sessionId, cwd: ctx.cwd });
    const publish = (ctx, text, level = "warning") => ctx.ui?.notify(text, level);
    pi.on("session_start", async (_event, ctx) => {
      sessionId = randomUUID(); fault = false; active = undefined; retry = false; orientation = "";
      if (!lifecycle) return;
      try {
        const message = lifecycleMessage(await call(binary, "session-start", base(ctx, "SessionStart"), ctx.cwd, options(ctx)));
        orientation = message;
        if (message) publish(ctx, "Nomos orientation: " + message, "info");
      } catch { fault = true; publish(ctx, "Nomos session-start failed; tools blocked.", "error"); }
    });
    // Deliver session orientation to the model, not only to the UI. Preserve the existing prompt.
    if (lifecycle) pi.on("before_agent_start", (event) => {
      if (orientation) return { systemPrompt: event.systemPrompt + "\n\n[Nomos session advisory; not authorization]\n" + orientation };
    });
    pi.on("tool_call", async (event, ctx) => {
      if (fault) return { block: true, reason: "Nomos fault; inspect workspace and restart session" };
      if (singleFlight && active !== undefined) return { block: true, reason: "Nomos single-flight: retry after the active tool completes" };
      if (memory && event.toolName === "nomos_mem_recall") {
        if (!validRecall(event.input) || !stateDir) return { block: true, reason: "Invalid scoped memory query" };
        if (singleFlight) active = event.toolCallId;
        return;
      }
      try {
        const blocked = decision(await call(binary, "pre-tool", payload(event, ctx.cwd, sessionId), ctx.cwd, options(ctx)));
        if (!blocked && singleFlight) active = event.toolCallId;
        return blocked;
      } catch { return { block: true, reason: "Nomos pre-tool validation failed or unsupported tool" }; }
    });
    pi.on("tool_result", async (event, ctx) => {
      if (memory && event.toolName === "nomos_mem_recall") return;
      try {
        const message = advisory(await call(binary, "post-tool", payload(event, ctx.cwd, sessionId, "after"), ctx.cwd, options(ctx)));
        if (message) return { content: [...event.content, { type: "text", text: "Nomos advisory (not authorization): " + message }] };
      } catch {
        fault = true;
        return { isError: true, content: [...event.content, { type: "text", text: "Nomos post-tool failure; operation may already have changed files. Inspect workspace." }] };
      }
    });
    if (singleFlight) pi.on("tool_execution_end", (event) => { if (active === event.toolCallId) active = undefined; });
    if (lifecycle) {
      pi.on("user_bash", () => ({ result: { output: "Direct shell disabled in governed session; use the agent tool or separate terminal.", exitCode: 1, cancelled: false, truncated: false } }));
      pi.on("agent_before_settle", async (event, ctx) => {
        let reason;
        try {
          if (fault || active !== undefined) throw Error("Unresolved tool fault");
          reason = stopDecision(await call(binary, "stop", base(ctx, "finecode.stop"), ctx.cwd, options(ctx)));
        } catch { reason = "Nomos final verification failed or unavailable"; fault = true; }
        if (!reason) { retry = false; return; }
        const continueRun = !fault && !retry && event.context?.canContinue !== false;
        retry = true;
        return { entries: [...event.entries, { type: "custom_message", customType: "nomos-verification",
          content: "NOMOS: NOT VERIFIED. " + reason, display: true }], continue: continueRun };
      });
      pi.on("agent_settled", (event, ctx) => {
        if (event.aborted) publish(ctx, "NOMOS: NOT VERIFIED (aborted before final verification).", "warning");
        retry = false;
      });
    }
  };
}

export function validRecall(input) {
  return record(input) && nonempty(input.query) && input.query.length <= 512 &&
    Object.keys(input).every((k) => ["query", "limit"].includes(k)) &&
    (input.limit === undefined || (Number.isInteger(input.limit) && input.limit >= 1 && input.limit <= 20));
}

// Only the explicitly scoped recall method is exposed, not arbitrary MCP tools or paths.
export async function recallMemory(binary, stateDir, cwd, input, signal) {
  if (!validRecall(input)) throw Error("Invalid recall input");
  const env = isolatedEnv(stateDir, cwd);
  const frames = [
    { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "finecode-nomos", version: "0.1" } } },
    { jsonrpc: "2.0", method: "notifications/initialized" },
    { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "nomos_mem_recall", arguments: { query: input.query, limit: input.limit ?? 5 } } },
  ];
  const raw = await runNomos(binary, ["mcp"], frames.map((x) => JSON.stringify(x)).join("\n") + "\n", cwd, { env, signal });
  const responses = raw.trim().split("\n").map((line) => JSON.parse(line));
  const init = responses.find((x) => x.id === 1), result = responses.find((x) => x.id === 2);
  if (!init?.result || init.error || !result?.result || result.error || result.result.isError ||
      !Array.isArray(result.result.content) || !result.result.content.every((x) => x.type === "text" && typeof x.text === "string")) {
    throw Error("Invalid scoped MCP response");
  }
  return result.result.content.map((x) => x.text).join("\n");
}
