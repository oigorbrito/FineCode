import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const expectedFields=["task","harness","model","attempt","outcome","flag","cost_usd","input_tokens","cached_tokens","run_seconds"];
const sum=(a)=>a.reduce((s,x)=>s+x,0);
function summarize(rows, costTrusted) {
 const scored=rows.filter(r=>r[4]!==3);
 const passes=scored.filter(r=>r[4]===0&&r[5]===0).length;
 const flags=scored.filter(r=>r[5]>0).length;
 const timed=scored.filter(r=>r[9]!=null),priced=scored.filter(r=>r[6]!=null);
 return {attempts:rows.length,scored:scored.length,passes,flags,infra:rows.length-scored.length,
   timeouts:scored.filter(r=>r[4]===2).length,passRate:passes/scored.length,
   timed:timed.length,secondsPerPass:passes&&timed.length===scored.length?sum(timed.map(r=>r[9]))/passes:null,
   priced:priced.length,costPerPass:costTrusted&&passes&&priced.length===scored.length?sum(priced.map(r=>r[6]))/passes:null,
   costStatus:costTrusted?(priced.length===scored.length?"reported list-price; not invoice":"incomplete"): "UNKNOWN_EXTERNAL: PR 67 reasoning-token accounting discrepancy"};
}
for(const cohort of ["claude","opencode"]){
 const d=JSON.parse(readFileSync(new URL("./arena-"+cohort+"-trials.json",import.meta.url),"utf8"));
 assert.deepEqual(d.trial_fields,expectedFields);
 assert.equal(d.tasks.length,25); assert.equal(d.trials.length,d.models.length*d.harnesses.length*100);
 const unique=new Set();
 for(const r of d.trials){
  assert.equal(r.length,expectedFields.length);
  assert.ok(Number.isInteger(r[0])&&r[0]>=0&&r[0]<25&&r[1]>=0&&r[1]<d.harnesses.length&&r[2]>=0&&r[2]<d.models.length&&[1,2,3,4].includes(r[3]));
  assert.ok([0,1,2,3].includes(r[4])&&[0,1,2].includes(r[5]));
  const key=r.slice(0,4).join(":");assert.ok(!unique.has(key));unique.add(key);
 }
 const groups=d.models.map((model,mi)=>({model,arms:Object.fromEntries(d.harnesses.map((h,hi)=>[h.id,summarize(d.trials.filter(r=>r[1]===hi&&r[2]===mi),!(cohort==="opencode"&&h.id==="nomos"))]))}));
 const pooled=Object.fromEntries(d.harnesses.map((h,hi)=>[h.id,summarize(d.trials.filter(r=>r[1]===hi),!(cohort==="opencode"&&h.id==="nomos"))]));
 if(cohort==="claude"){assert.equal(pooled.nomos.passes,171);assert.equal(pooled["claude-code"].passes,158);}
 else{assert.equal(pooled.nomos.passes,428);assert.equal(pooled.nomos.scored,499);assert.equal(pooled.nomos.timeouts,12);assert.equal(pooled["opencode-2.2.7"].passes,398);assert.equal(pooled["opencode-2.2.7"].timeouts,52);assert.equal(pooled.nomos.costPerPass,null);}
 // Task-level comparison, descriptive only. Same task != same random seed or matched causal exposure.
 const baseId=cohort==="claude"?"claude-code":"opencode-2.2.7",bi=d.harnesses.findIndex(h=>h.id===baseId),ni=d.harnesses.findIndex(h=>h.id==="nomos");
 const byModel=d.models.map((model,mi)=>{
   const pairs=d.tasks.map((task,ti)=>{
    const rate=hi=>summarize(d.trials.filter(r=>r[0]===ti&&r[1]===hi&&r[2]===mi),false).passRate;
    return {task,delta:rate(ni)-rate(bi)};
   });
   return {model,better:pairs.filter(x=>x.delta>0).length,worse:pairs.filter(x=>x.delta<0).length,tied:pairs.filter(x=>x.delta===0).length,meanTaskDelta:sum(pairs.map(x=>x.delta))/pairs.length};
 });
 console.log("ARENA_SUMMARY "+JSON.stringify({cohort,source:d.source,groups,pooled,byModel}));
}
