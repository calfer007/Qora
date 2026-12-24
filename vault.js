import {createHash, argon2Sync, randomBytes, generateKeyPairSync, createPrivateKey,
  encapsulate, decapsulate, hkdfSync, createCipheriv, createDecipheriv} from 'node:crypto';

const encode = b => b.toString('base64');
const decode = s => Buffer.from(s,'base64');

function derive(pass, salt) {
  if (typeof pass !== 'string' || pass.length < 12 || salt.length !== 16) throw Error();
  return argon2Sync('argon2id', {message:pass, nonce:salt, memory:65536,
    passes:3, parallelism:4, tagLength:32});
}
function seal(key, bytes, label) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm',key,iv);
  c.setAAD(Buffer.from(label));
  return encode(Buffer.concat([iv,c.update(bytes),c.final(),c.getAuthTag()]));
}
function open(key, box, label) {
  const b = decode(box);
  const c = createDecipheriv('aes-256-gcm',key,b.subarray(0,12),{authTagLength:16});
  c.setAAD(Buffer.from(label));
  c.setAuthTag(b.subarray(-16));
  return Buffer.concat([c.update(b.subarray(12,-16)),c.final()]);
}
function dataKey(secret, header) {
  // Bind the encrypted private key and encapsulation to the payload.
  return Buffer.from(hkdfSync('sha256',secret,decode(header.salt),
    'Qora/v1/data/'+createHash('sha256').update(decode(header.kem)).digest('hex'),32));
}
export function create(pass) {
  const salt = randomBytes(16);
  const kek = derive(pass,salt);
  const {publicKey,privateKey} = generateKeyPairSync('ml-kem-768');
  const {sharedKey,ciphertext} = encapsulate(publicKey);
  const der = privateKey.export({type:'pkcs8',format:'der'});
  const header = {version:1,salt:encode(salt),kem:encode(ciphertext),
    wrapped:seal(kek,der,'Qora/v1/private')};
  const key = dataKey(sharedKey,header);
  der.fill(0); kek.fill(0); sharedKey.fill(0);
  return {header,key,items:[]};
}
export function save({header,key,items}) {
  return JSON.stringify({...header,box:seal(key,Buffer.from(JSON.stringify(items)),
    JSON.stringify(header))});
}
export function unlock(pass,raw) {
  const {version,salt,kem,wrapped,box} = JSON.parse(raw);
  if(version !== 1) throw Error();
  const header = {version,salt,kem,wrapped};
  const kek = derive(pass,decode(salt));
  const der = open(kek,wrapped,'Qora/v1/private');
  const privateKey = createPrivateKey({key:der,type:'pkcs8',format:'der'});
  der.fill(0); kek.fill(0);
  const secret = decapsulate(privateKey,decode(kem));
  const key = dataKey(secret,header);
  secret.fill(0);
  const items = JSON.parse(open(key,box,JSON.stringify(header)));
  return {header,key,items};
}

