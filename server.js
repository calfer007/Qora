import {create,save,unlock} from './vault.js';
import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {existsSync,readFileSync,writeFileSync,renameSync} from 'node:fs';

const host='127.0.0.1', port=Number(process.env.PORT || 4783);
const file='qora.vault';
let vault, token, timer, snapshot;
function lock(){
  clearTimeout(timer);
  vault?.key.fill(0);
  vault=token=snapshot=undefined;
}
function persist(next){
  const raw=save(next);
  if(snapshot===undefined) writeFileSync(file,raw,{flag:'wx',mode:0o600});
  else {
    if(readFileSync(file,'utf8')!==snapshot) throw Error();
    const tmp=file+'.'+randomBytes(12).toString('hex');
    writeFileSync(tmp,raw,{flag:'wx',mode:0o600,flush:true});
    renameSync(tmp,file);
  }
  snapshot=raw;
  vault=next;
}
createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; form-action 'none'");
  const reply=(data,status=200)=>{
    res.writeHead(status,{'Content-Type':'application/json'});
    res.end(JSON.stringify(data));
  };
  if(req.headers.host!==host+':'+port) return reply({},403);
  try{
    if(req.method==='GET' && ['/', '/app.js'].includes(req.url)){
      res.setHeader('Content-Type',req.url==='/'?'text/html; charset=utf-8':'text/javascript');
      return res.end(readFileSync(req.url==='/'?'index.html':'app.js'));
    }
    if(req.method!=='POST'||req.headers.origin!=='http://'+host+':'+port||
      req.headers['content-type']!=='application/json') return reply({},403);
    let body='';
    req.setEncoding('utf8');
    for await(const chunk of req){
      body+=chunk;
      if(body.length>1000000) return reply({},413);
    }
    const {pass,session,items}=JSON.parse(body);
    if(req.url==='/status') return reply({exists:existsSync(file)});
    if(req.url==='/create'||req.url==='/unlock'){
      lock();
      if(req.url==='/create') persist(create(pass));
      else {
        snapshot=readFileSync(file,'utf8');
        vault=unlock(pass,snapshot);
      }
      token=randomBytes(32).toString('hex');
    }else{
      if(!vault||session!==token) return reply({},401);
      if(req.url==='/lock'){lock();return reply({})}
      if(req.url!=='/save'||!Array.isArray(items)||!items.every(i=>
        i && ['site','user','password'].every(k=>typeof i[k]==='string'))) return reply({},400);
      persist({...vault,items});
    }
    clearTimeout(timer);
    timer=setTimeout(lock,300000);
    reply({session:token,items:vault.items});
  }catch{reply({},400)}
}).listen(port,host,()=>console.log('Qora running at http://'+host+':'+port));
