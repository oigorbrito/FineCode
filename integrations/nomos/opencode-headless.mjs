import assert from "node:assert/strict";
import {createServer} from "node:http";
import {spawn,spawnSync} from "node:child_process";
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,existsSync,rmSync,statSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
const oc="/usr/local/bin/opencode", nomos="/opt/nomos/nomos";
const root=mkdtempSync(join(tmpdir(),"oc-contract-"));
const results=[];
const cleanEnv={HOME:root,XDG_CACHE_HOME:join(root,"cache"),XDG_CONFIG_HOME:join(root,"config"),XDG_DATA_HOME:join(root,"data"),XDG_STATE_HOME:join(root,"state"),OPENCODE_CONFIG_DIR:join(root,"config"),OPENCODE_DB:join(root,"bootstrap.db"),NOMOS_HOME:join(root,"nomos"),PATH:"/usr/local/bin:/usr/bin:/bin",LANG:"C.UTF-8",OPENCODE_DISABLE_MODELS_FETCH:"true",OPENCODE_DISABLE_FILEWATCHER:"true",OPENCODE_DISABLE_AUTOUPDATE:"true",OPENCODE_DISABLE_LSP_DOWNLOAD:"true",OPENCODE_TEST_HOME:root};
function checked(cmd,args,cwd,env){
 const r=spawnSync(cmd,args,{cwd,env,encoding:"utf8",timeout:30000,maxBuffer:2**20});
 assert.equal(r.status,0,JSON.stringify({cmd,args,out:r.stdout,err:r.stderr,error:r.error?.message}));return r.stdout;
}
async function run(cmd,args,cwd,env){
 return new Promise((resolve,reject)=>{
 const c=spawn(cmd,args,{cwd,env,detached:true,stdio:["ignore","pipe","pipe"]});let stdout="",stderr="",timedOut=false;
 const timer=setTimeout(()=>{timedOut=true;try{process.kill(-c.pid,"SIGKILL")}catch{}},90000);
 c.stdout.on("data",b=>{stdout+=b;if(stdout.length>2**21)c.kill("SIGKILL")});
 c.stderr.on("data",b=>{stderr+=b;if(stderr.length>2**21)c.kill("SIGKILL")});
 c.on("error",e=>{clearTimeout(timer);reject(e)});
 c.on("close",(code,signal)=>{clearTimeout(timer);resolve({code,signal,timedOut,stdout,stderr})});
 });
}
function completion(res,delta,finish){
 const chunk=(d,f)=>({id:"chatcmpl-fixture",object:"chat.completion.chunk",created:1,model:"fictional-chat",choices:[{index:0,delta:d,finish_reason:f}],usage:f?{prompt_tokens:50,completion_tokens:10,total_tokens:60}:undefined});
 res.writeHead(200,{"content-type":"text/event-stream","cache-control":"no-cache"});
 for(const data of [chunk({role:"assistant"},null),chunk(delta,null),chunk({},finish)])res.write("data: "+JSON.stringify(data)+"\n\n");
 res.end("data: [DONE]\n\n");
}
try {
 assert.match(checked(oc,["--version"],root,cleanEnv),/2\.4\.3/);
 assert.match(checked(nomos,["version"],root,cleanEnv),/4\.39\.1/);
 const help=checked(oc,["run","--help"],root,cleanEnv);assert.match(help,/standalone/);assert.match(help,/format/);
 for(const arm of ["baseline","nomos"]){
  const cwd=join(root,arm),home=join(root,arm+"-home"),config=join(home,"config"),bin=join(home,"bin");
  for(const d of [cwd,home,config,bin])mkdirSync(d,{recursive:true});
  const trace=join(home,"hooks.log");
  const env={...cleanEnv,HOME:home,OPENCODE_TEST_HOME:home,OPENCODE_CONFIG_DIR:config,OPENCODE_DB:join(home,"db.sqlite"),
   XDG_CACHE_HOME:join(home,"cache"),XDG_CONFIG_HOME:join(home,"xdg"),XDG_DATA_HOME:join(home,"data"),XDG_STATE_HOME:join(home,"state"),
   NOMOS_HOME:join(home,"nomos"),NOMOS_DB:join(home,"global.db"),NOMOS_MNEME_DB:join(home,"mneme.db"),
   NOMOS_CONTAINER_SANDBOX:"1",NOMOS_OPENCODE_API:"v2",NOMOS_BUDGET_SECONDS:"120",NOMOS_BUDGET_WARN_PCT:"65",NOMOS_BUDGET_CRIT_PCT:"80",PATH:bin+":"+cleanEnv.PATH};
  if(arm==="nomos"){
   // The wrapper logs only the subcommand and delegates unmodified stdin, stdout and exit code.
   writeFileSync(join(bin,"nomos"),"#!/bin/sh\nprintf '%s\\n' \"$2\" >> '"+trace+"'\nexec /opt/nomos/nomos \"$@\"\n",{mode:0o755});
   checked(nomos,["hook","install","--opencode","--dir",cwd],cwd,env);
   assert.ok(existsSync(join(cwd,".opencode","plugins","nomos.ts")),"official generated plugin missing");
  }
  writeFileSync(join(cwd,"fixture.txt"),"OFFLINE_FIXTURE_MARKER\n");
  const calls=[];let error;
  const server=createServer(async(req,res)=>{
   try{
    let body="";for await(const b of req)body+=b;
    if(req.url?.endsWith("/models")){res.setHeader("content-type","application/json");return res.end(JSON.stringify({object:"list",data:[{id:"fictional-chat",object:"model",owned_by:"local"}]}))}
    assert.match(req.url??"",/\/chat\/completions$/);
    const request=JSON.parse(body);calls.push(request);
    const messages=request.messages??[];
    const toolResult=messages.find(m=>m.role==="tool"&&JSON.stringify(m.content).includes("OFFLINE_FIXTURE_MARKER"));
    if(toolResult){completion(res,{content:"OFFLINE_CONTRACT_DONE"},"stop");return;}
    // A script, not a model: verify native read tool exposure and exercise its execution.
    assert.ok(calls.length<=5,"script did not see successful read");
    const tool=request.tools?.find(t=>t.function?.name==="read");
    // OpenCode also makes an auxiliary title-generation request without tools.
    if(!request.tools?.length){completion(res,{content:"Fixture session"},"stop");return;}
    assert.ok(tool,"read tool not exposed");
    completion(res,{tool_calls:[{index:0,id:"call_fixture_"+calls.length,type:"function",function:{name:"read",arguments:JSON.stringify({path:join(cwd,"fixture.txt")})}}]},"tool_calls");
   }catch(e){error=e;res.statusCode=400;res.end(JSON.stringify({error:{message:String(e)}}))}
  });
  await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve)});
  try{
   const url="http://127.0.0.1:"+server.address().port+"/v1";
   env.OPENCODE_CONFIG_CONTENT=JSON.stringify({model:"custom/fictional-chat",providers:{custom:{package:"aisdk:@ai-sdk/openai-compatible",settings:{baseURL:url,apiKey:"offline-fixture-key"},models:{"fictional-chat":{name:"Offline fixture",capabilities:{tools:true},limit:{context:32768,output:4096}}}}}});
   const started=performance.now();
   const r=await run(oc,["run","--standalone","--format","json","--model","custom/fictional-chat","Read fixture.txt and report the marker."],cwd,env);
   const ms=Math.round(performance.now()-started);
   const hooks=existsSync(trace)?readFileSync(trace,"utf8").trim().split("\n"):[];
   console.log("HEADLESS_DIAGNOSTIC "+JSON.stringify({arm,code:r.code,timedOut:r.timedOut,requests:calls.length,hooks,stdout:r.stdout.slice(-3000),stderr:r.stderr.slice(-3000),error:String(error??"")}));
   if(error)throw error;
   assert.equal(r.code,0);assert.match(r.stdout,/OFFLINE_CONTRACT_DONE/);assert.ok(calls.some(q=>q.messages?.some(m=>m.role==="tool"&&JSON.stringify(m.content).includes("OFFLINE_FIXTURE_MARKER"))));
   if(arm==="nomos")for(const sub of ["session-start","pre-tool","post-tool"])assert.ok(hooks.includes(sub),"missing native hook "+sub);
   else assert.deepEqual(hooks,[]);
   results.push({arm,ms,requests:calls.length,hooks,artifactBytes:statSync(oc).size});
  }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve))}
 }
 console.log("HEADLESS_CONTRACT "+JSON.stringify(results));
}finally{rmSync(root,{recursive:true,force:true})}
