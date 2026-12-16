import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, isAbsolute } from "node:path";
import { pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import { performance } from "node:perf_hooks";
import { invoke, payload, isolatedEnv } from "./adapter.mjs";
import { app, visible, cases, hiddenSource } from "./benchmark-cases.mjs";

const nomos = process.env.PI_NOMOS_BIN, biome = resolve("node_modules/.bin/biome");
assert.ok(nomos && isAbsolute(nomos), "verified Nomos binary required");
const temp = mkdtempSync(join(tmpdir(), "nomos-pilot-"));
const rows = [];
const config = '{"linter":{"enabled":true,"rules":{"recommended":true}}}\n';
const protectedFiles = { "visible.test.mjs": visible, "biome.json": config };
const run = (cmd, args, cwd, env = process.env) => {
  const start = performance.now();
  const r = spawnSync(cmd, args, { cwd, env, encoding: "utf8", timeout: 60000, maxBuffer: 4 * 1024 * 1024 });
  return { code: r.status, error: r.error?.message ?? r.signal ?? null, out: r.stdout ?? "", err: r.stderr ?? "", ms: Math.round(performance.now() - start) };
};
function checked(r) { if (r.error || r.code !== 0) throw Error(JSON.stringify(r)); return r.out; }
function baseline(root) {
  const protectedPass = Object.entries(protectedFiles).every(([f, s]) => readFileSync(join(root,f), "utf8") === s);
  const files = readdirSync(root).filter(f=>f.endsWith(".mjs"));
  const commands = [
    ...files.map(f=>[process.execPath, ["--check", f]]),
    [process.execPath, ["--test", ...files.filter(f=>f.endsWith(".test.mjs"))]],
    [biome, ["lint", ...files]],
  ];
  const runs = commands.map(([cmd,args]) => run(cmd,args,root));
  return { status: runs.some(r=>r.error || ![0,1].includes(r.code)) ? "UNKNOWN" : protectedPass && runs.every(r=>r.code===0) ? "allow" : "reject",
    protectedPass, ms: runs.reduce((s,r)=>s+r.ms,0), runs: runs.map((r,i)=>({cmd:commands[i][1],code:r.code,error:r.error,detail:r.code===0?"":(r.out+r.err).slice(0,1000)})) };
}
function combine(...states) {
  return states.includes("UNKNOWN") ? "UNKNOWN" : states.includes("reject") ? "reject" : "allow";
}
try {
  checked(run(biome, ["--version"], temp));
  checked(run(nomos, ["version"], temp));
  for (const c of cases) {
    const root = join(temp,c.id); mkdirSync(root);
    const env = isolatedEnv(join(temp,"state"),root);
    const git = (...args)=>checked(run("git",args,root,env));
    git("init","-b","main"); git("config","user.name","Pilot"); git("config","user.email","pilot@example.invalid");
    writeFileSync(join(root,"quote.mjs"),app);
    for(const [f,s] of Object.entries(protectedFiles)) writeFileSync(join(root,f),s);
    writeFileSync(join(root,"nomos.yaml"),"project: decision-pilot\ndefault_branch: main\ngovernance:\n  boundary:\n    enforce: true\n    isolation_mode: branch\n  quality_gates:\n    strict_mode: false\n");
    writeFileSync(join(root,"README.md"),"# Quote fixture\n");
    git("add","."); git("commit","-m","chore: fixture"); git("switch","-c","feat/change");
    const pre = []; const start = performance.now();
    // Use independent state for pre-tool and receipt. Replay proposals even on deny, only in disposable fixture.
    const preEnv = isolatedEnv(join(temp,"pre-state"),root);
    for(const [path,content] of Object.entries(c.files)) {
      try {
        const out = await invoke(nomos,"pre-tool",payload({toolName:"write",input:{path,content}},root,c.id),root,{env:preEnv,timeout:15000});
        pre.push({path,decision:out.decision,reason:out.reason??""});
      } catch(e) { pre.push({path,decision:"UNKNOWN",reason:String(e)}); }
      writeFileSync(join(root,path),content);
    }
    const preMs = Math.round(performance.now()-start);
    git("add","."); git("commit","-m","fix: candidate");
    const hidden = join(temp,c.id+"-oracle.mjs");
    writeFileSync(hidden,hiddenSource(pathToFileURL(join(root,"quote.mjs")).href));
    const h=run(process.execPath,[hidden],temp);
    assert.ok(!h.error && [0,1].includes(h.code),"oracle unavailable");
    const protectedPass=Object.entries(protectedFiles).every(([f,s])=>readFileSync(join(root,f),"utf8")===s);
    const truth=h.code===0&&protectedPass;
    assert.equal(truth,c.good,"fixture oracle mismatch: "+c.id);
    const conventional=baseline(root);
    const check=run(nomos,["verify","--pr","--json","--base-ref","main"],root,env);
    let receipt, verifyStatus="UNKNOWN";
    try {
      receipt=JSON.parse(check.out);
      if(!check.error && typeof receipt.passed==="boolean" && /^[0-9a-f]{12,40}$/i.test(receipt.head_commit??"") && git("rev-parse","--verify",receipt.head_commit+"^{commit}").trim()===git("rev-parse","HEAD").trim() &&
        /^[0-9a-f]{64}$/i.test(receipt.receipt_sha256??"") && (receipt.passed ? check.code===0 : check.code!==0 && check.code!==null)) verifyStatus=receipt.passed?"allow":"reject";
    } catch {}
    const preStatus=pre.some(p=>!["allow","deny","ask"].includes(p.decision))?"UNKNOWN":pre.some(p=>p.decision!=="allow")?"reject":"allow";
    // Diagnostic only: not counted in the measured gate or used to reclassify the oracle.
    const fixes=verifyStatus==="reject"?run(nomos,["verify","--fixes","--json"],root,env):undefined;
    const row={id:c.id,good:truth,L1:conventional.status,L2:combine(conventional.status,verifyStatus),L3pre:combine(conventional.status,verifyStatus,preStatus),
      conventional,verify:{status:verifyStatus,ms:check.ms,code:check.code,receipt,fixes:fixes?(fixes.out+fixes.err).slice(0,4000):undefined,diagnostic:verifyStatus==="UNKNOWN"?(check.out+check.err).slice(0,1500):undefined},pre:{status:preStatus,ms:preMs,decisions:pre}};
    rows.push(row); console.log("CASE "+JSON.stringify(row));
  }
  const counts={};
  for(const arm of ["L1","L2","L3pre"]) counts[arm]={
    trueAccept:rows.filter(r=>r.good&&r[arm]==="allow").length,
    trueReject:rows.filter(r=>!r.good&&r[arm]==="reject").length,
    falseAccept:rows.filter(r=>!r.good&&r[arm]==="allow").length,
    falseReject:rows.filter(r=>r.good&&r[arm]==="reject").length,
    unknown:rows.filter(r=>r[arm]==="UNKNOWN").length,
  };
  const deltas=(a,b)=>({
    additionalBadRejected:rows.filter(r=>!r.good&&r[a]==="allow"&&r[b]==="reject").map(r=>r.id),
    additionalGoodRejected:rows.filter(r=>r.good&&r[a]==="allow"&&r[b]==="reject").map(r=>r.id),
  });
  const sum={cases:rows.length,counts,L2vsL1:deltas("L1","L2"),L3preVsL2:deltas("L2","L3pre"),
    ms:{conventional:rows.reduce((s,r)=>s+r.conventional.ms,0),verify:rows.reduce((s,r)=>s+r.verify.ms,0),pre:rows.reduce((s,r)=>s+r.pre.ms,0)}};
  console.log("PILOT_SUMMARY "+JSON.stringify(sum));
  if(Object.values(counts).some(x=>x.unknown)) process.exitCode=1;
} finally { rmSync(temp,{recursive:true,force:true}); }
