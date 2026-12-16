import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

assert.notEqual(process.getuid(), 0);
assert.match(readFileSync("/proc/self/status", "utf8"), /^NoNewPrivs:\s+1$/m);
assert.match(readFileSync("/proc/self/status", "utf8"), /^CapEff:\s+0+$/m);
assert.equal(readFileSync("/proc/net/route", "utf8").split("\n").slice(1).some((l) => l.trim()), false);
assert.throws(() => writeFileSync("/integration/sandbox-write-test", "no"));
assert.throws(() => writeFileSync(process.env.PI_NOMOS_BIN, "no"));
const root = mkdtempSync(join(tmpdir(), "nomos-container-"));
writeFileSync(join(root, "fixture.txt"), "allowed");
assert.equal(readFileSync(join(root, "fixture.txt"), "utf8"), "allowed");
execFileSync(process.execPath, ["/integration/smoke-real.mjs"], { cwd: root, stdio: "inherit" });
console.log("G7 sandbox: non-root, no capabilities, no default route, read-only code and binary, writable temporary workspace");
