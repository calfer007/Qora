const $=s=>document.querySelector(s);
let session,items=[],exists,index,timer;
async function api(path,data={}){
  const r=await fetch('/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,session})});
  if(r.status===401) location.reload();
  if(!r.ok) throw Error();
  return r.json();
}
function display(data){
  session=data.session;
  items=data.items;
  $('#gate').hidden=true;
  $('main').hidden=$('#lock').hidden=false;
  $('#msg').textContent='';
  clearTimeout(timer);
  timer=setTimeout(lock,300000);
  render();
}
function lock(){
  $('dialog').close();
  document.body.replaceChildren();
  api('lock').catch(()=>{});
  location.reload();
}
$('#lock').onclick=lock;
api('status').then(data=>{
  exists=data.exists;
  $('#gate').hidden=false;
  $('#heading').textContent=exists?'Welcome back':'Create your vault';
  $('#hint').textContent=exists?'Enter your master password.':'Use at least 12 characters. There is no password recovery.';
  $('#repeat').hidden=exists;
  $('#enter').textContent=exists?'Unlock':'Create vault';
}).catch(()=>$('#msg').textContent='Cannot reach the local server.');
$('#gate').onsubmit=async e=>{
  e.preventDefault();
  const pass=$('#pass').value;
  if(!exists && pass!==$('#confirmPass').value) return $('#msg').textContent='Passwords do not match.';
  $('#enter').disabled=true;
  try{display(await api(exists?'unlock':'create',{pass}));$('#gate').reset()}
  catch{$('#msg').textContent=exists?'Check your password or vault file.':'Could not create vault. Reload and retry.'}
  finally{$('#enter').disabled=false}
};
function render(){
  const list=$('section');
  list.replaceChildren();
  items.forEach((item,i)=>{
    if(!(item.site+' '+item.user).toLowerCase().includes($('#search').value.toLowerCase())) return;
    const row=document.createElement('article');
    row.innerHTML='<div><b></b><br><small></small></div><button>Copy password</button><button>Edit</button>';
    row.querySelector('b').textContent=item.site;
    row.querySelector('small').textContent=item.user;
    row.querySelector('button').onclick=async e=>{
      try{await navigator.clipboard.writeText(item.password);e.target.textContent='Copied';setTimeout(()=>e.target.textContent='Copy password',1600)}
      catch{$('#msg').textContent='Clipboard unavailable. Open Edit to view.'}
    };
    row.lastChild.onclick=()=>edit(i);
    list.append(row);
  });
  if(!list.children.length) list.textContent=items.length?'No matching logins.':'Add your first login to get started.';
}
$('#search').oninput=render;
function edit(i){
  index=i;
  $('#remove').hidden=i===items.length;
  for(const k of ['site','user','password']) $('#'+k).value=items[i]?.[k]??'';
  $('#password').type='password';
  $('#show').textContent='Show';
  $('#error').textContent='';
  $('dialog').showModal();
}
$('#add').onclick=()=>edit(items.length);
$('#cancel').onclick=()=>$('dialog').close();
$('dialog').onclose=()=>$('#edit').reset();
$('#show').onclick=e=>{
  const hidden=$('#password').type==='password';
  $('#password').type=hidden?'text':'password';
  e.target.textContent=hidden?'Hide':'Show';
};
$('#generate').onclick=()=>$('#password').value=Array.from(crypto.getRandomValues(new Uint8Array(24)),n=>'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[n%64]).join('');
async function save(remove){
  const next=items.slice();
  if(remove) next.splice(index,1);
  else next[index]={site:$('#site').value,user:$('#user').value,password:$('#password').value};
  try{display(await api('save',{items:next}));$('dialog').close()}
  catch{$('#error').textContent='Save failed. Check the vault file and try again.'}
}
$('#edit').onsubmit=e=>{e.preventDefault();save(false)};
$('#remove').onclick=()=>{if(confirm('Delete this login permanently?')) save(true)};
