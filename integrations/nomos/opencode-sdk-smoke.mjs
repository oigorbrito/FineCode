import assert from "node:assert/strict";
import {mkdtemp,mkdir,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {OpenCode} from "@opencode/sdk";
const directory=await mkdtemp(join(tmpdir(),"oc-sdk-"));const config=join(directory,"config");await mkdir(config);
let activations=0,prompts=0;
let opencode;
try{
 opencode=await OpenCode.create({events:{persist:true},config:{directory:config,project:false,content:"{}"},models:{fetch:false},fs:{filewatcher:false},plugins:[{id:"offline-contract",async setup(ctx){activations++;await ctx.session.hook("prompt",event=>{prompts++;event.prompt.text+=":SDK_MARKER"})}}]});
 const location={directory};
 const s=await opencode.sessions.create({location});
 assert.equal((await opencode.sessions.get({sessionID:s.id})).id,s.id);
 // Admission only: no model execution. Same pattern used by upstream packaged SDK test.
 const p=await opencode.sessions.prompt({sessionID:s.id,text:"offline fixture",resume:false});
 assert.match(p.payload.text,/SDK_MARKER/);assert.ok(activations>0);assert.equal(prompts,1);
 const info=await opencode.server.info();
 assert.deepEqual(info.urls,[]);
 console.log("SDK_CONTRACT "+JSON.stringify({sessionCreated:true,pluginPromptHook:true,externalListener:false,activations,prompts}));
}finally{if(opencode)await opencode.close();await rm(directory,{recursive:true,force:true})}
