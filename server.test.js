import {spawn} from 'node:child_process';
import {mkdtempSync,copyFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import test from 'node:test';
test('local vault lifecycle',async()=>{
 const cwd=mkdtempSync(join(tmpdir(),'qora-'));
 for(const f of ['server.js','vault.js','package.json','index.html','app.js']) copyFileSync(f,join(cwd,f));
 const child=spawn(process.execPath,['server.js'],{cwd,env:{...process.env,PORT:34783}});
 try{
 await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('Startup failed')})]);
 const origin='http://127.0.0.1:34783';
 const post=(path,data={})=>fetch(origin+'/'+path,{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(data)});
 assert.equal((await fetch(origin)).status,200);
 const pass='demo password only';
 const {session}=await (await post('create',{pass})).json();
 assert.ok(session);
 const items=[{site:'test',user:'demo',password:'sample'}];
 assert.equal((await post('save',{items,session})).status,200);
 await post('lock',{session});
 assert.equal((await post('save',{items:[],session})).status,401);
 assert.deepEqual((await (await post('unlock',{pass})).json()).items,items);
 }finally{child.kill()}
});
