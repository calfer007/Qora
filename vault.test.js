import test from 'node:test';
import assert from 'node:assert/strict';
import {create,save,unlock} from './vault.js';
const pass='demo passphrase only';
const v=create(pass);
v.items.push({site:'Example',user:'alice',password:'secret demo'});
const raw=save(v);
test('round trip and fresh ciphertext',()=>{
  assert.deepEqual(unlock(pass,raw).items,v.items);
  assert(!raw.includes('secret demo'));
  assert.notEqual(raw,save(v));
});
test('reject invalid passwords',()=>{
  assert.throws(()=>create('short'));
  assert.throws(()=>unlock(pass+'!',raw));
});
for(const field of ['wrapped','kem','box']) test('reject altered '+field,()=>{
  const data=JSON.parse(raw);
  const bytes=Buffer.from(data[field],'base64');
  bytes[0]^=1;
  data[field]=bytes.toString('base64');
  assert.throws(()=>unlock(pass,JSON.stringify(data)));
});
