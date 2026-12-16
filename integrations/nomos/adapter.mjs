import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { isAbsolute } from "node:path";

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

export function invoke(binary, subcommand, body, cwd, { timeout = 5000, maxBytes = 1024 * 1024, signal } = {}) {
  return new Promise((resolve, reject) => {
    if (typeof binary !== "string" || !isAbsolute(binary)) return reject(Error("Absolute Nomos path required"));
    if (signal?.aborted) return reject(Error("Aborted"));
    const raw = JSON.stringify(body);
    if (Buffer.byteLength(raw) > maxBytes) return reject(Error("Payload limit"));
    const child = spawn(binary, ["hook", subcommand], { cwd, stdio: ["pipe", "pipe", "pipe"], shell: false });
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
      try {
        const out = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        if (!record(out)) throw Error("Invalid response");
        finish(null, out);
      } catch (err) { finish(err); }
    });
    if (signal?.aborted) return abort();
    child.stdin.end(raw);
  });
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
  throw Error("Unknown advisory response");
}

export function createAdapter({ binary, call = invoke } = {}) {
  return (pi) => {
    let sessionId = randomUUID(), fault = false;
    pi.on("session_start", () => { sessionId = randomUUID(); fault = false; });
    pi.on("tool_call", async (event, ctx) => {
      if (fault) return { block: true, reason: "Nomos post-tool fault; inspect workspace and restart session" };
      try { return decision(await call(binary, "pre-tool", payload(event, ctx.cwd, sessionId), ctx.cwd, { signal: ctx.signal })); }
      catch { return { block: true, reason: "Nomos pre-tool validation failed or unsupported tool" }; }
    });
    pi.on("tool_result", async (event, ctx) => {
      try {
        const message = advisory(await call(binary, "post-tool", payload(event, ctx.cwd, sessionId, "after"), ctx.cwd, { signal: ctx.signal }));
        if (message) return { content: [...event.content, { type: "text", text: "Nomos advisory (not authorization): " + message }] };
      } catch {
        fault = true;
        return { isError: true, content: [...event.content, { type: "text", text: "Nomos post-tool failure; operation may already have changed files. Inspect workspace." }] };
      }
    });
  };
}
