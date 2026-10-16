import {randomBytes,createHash,createPublicKey,createVerify} from 'node:crypto';
import {existsSync,readFileSync,writeFileSync,renameSync,mkdirSync,chmodSync} from 'node:fs';
import {dirname} from 'node:path';
const PAIR_TTL=120000, REQUEST_WINDOW=120000;
function fail(code){throw new Error(code)}
const hexBody=b=>createHash('sha256').update(Buffer.from(String(b),'utf8')).digest('hex');
export function canonicalRequest({method,path,body,timestamp,nonce}) {
 return ['PRAXIS-V1',String(method).toUpperCase(),String(path),hexBody(body),String(timestamp),String(nonce)].join('\n');
}
export function createAuthStore({file=null}={}){
 const data=file&&existsSync(file)?JSON.parse(readFileSync(file,'utf8')):{devices:[],pending:[]};
 const store={devices:new Map(data.devices||[]),pending:new Map(data.pending||[]),completed:new Map(data.completed||[]),used:new Map(data.used||[]),file};
 store.save=()=>{
  if(!file)return;
  mkdirSync(dirname(file),{recursive:true,mode:0o700});
  const temp=file+'.partial-'+process.pid;
  writeFileSync(temp,JSON.stringify({devices:[...store.devices],pending:[...store.pending],completed:[...store.completed],used:[...store.used]}),{mode:0o600,flag:'wx'});
  chmodSync(temp,0o600);renameSync(temp,file);
 };
 return store;
}
function acceptedP256(publicKey){
 try{
  if(typeof publicKey!=='string'||publicKey.length>4096)fail('INVALID_PUBLIC_KEY');
  const key=createPublicKey(publicKey);
  if(key.asymmetricKeyType!=='ec'||key.asymmetricKeyDetails?.namedCurve!=='prime256v1')fail('INVALID_PUBLIC_KEY');
  return key.export({type:'spki',format:'pem'});
 }catch{fail('INVALID_PUBLIC_KEY')}
}
export function beginPairing({deviceId,publicKey,deviceLabel='',peer='local',now=Date.now()},store){
 if(!/^[a-zA-Z0-9_-]{2,64}$/.test(deviceId||''))fail('INVALID_DEVICE');
 const normalized=acceptedP256(publicKey);
 for(const [id,p] of store.pending)if(p.expiresAt<now)store.pending.delete(id);
 if([...store.pending.values()].filter(p=>p.peer===peer).length>=3)fail('PAIRING_LIMIT');
 if(store.devices.get(deviceId)&&!store.devices.get(deviceId).revoked)fail('DEVICE_ALREADY_PAIRED');
 const challengeId=randomBytes(20).toString('hex');
 store.pending.set(challengeId,{deviceId,publicKey:normalized,deviceLabel:String(deviceLabel).slice(0,80),peer,expiresAt:now+PAIR_TTL});
 store.save();
 return {challengeId,deviceId,expiresAt:now+PAIR_TTL,state:'AWAITING_OWNER'};
}
export function approvePairing(challengeId,{localOwnerApproved=false,now=Date.now()}={},store){
 const pending=store.pending.get(challengeId);
 if(!pending)fail('PAIRING_NOT_FOUND');
 if(now>pending.expiresAt){store.pending.delete(challengeId);store.save();fail('PAIRING_EXPIRED')}
 if(localOwnerApproved!==true)fail('OWNER_APPROVAL_REQUIRED');
 store.pending.delete(challengeId);
 store.completed.set(challengeId,{deviceId:pending.deviceId,expiresAt:now+300000});
 store.devices.set(pending.deviceId,{publicKey:pending.publicKey,revoked:false,pairedAt:now});
 store.save();
 return {deviceId:pending.deviceId,state:'PAIRED'};
}
export function revokeDevice(deviceId,store){
 const item=store.devices.get(deviceId);
 if(!item)fail('NOT_PAIRED');
 item.revoked=true;store.devices.set(deviceId,item);store.save();
}
export function verifyRequest(request,store,{now=Date.now()}={}){
 const {method,path,body,timestamp,nonce,deviceId,signature}=request;
 if(!['GET','POST'].includes(method)||typeof path!=='string'||!path.startsWith('/v1/')||
    typeof nonce!=='string'||nonce.length<4||nonce.length>128||
    typeof signature!=='string'||signature.length<8||signature.length>1024||
    !Number.isSafeInteger(Number(timestamp))||!deviceId||typeof body!=='string')fail('INVALID_REQUEST');
 const device=store.devices.get(deviceId);
 if(!device)fail('NOT_PAIRED');
 if(device.revoked)fail('REVOKED');
 if(Math.abs(now-Number(timestamp))>REQUEST_WINDOW)fail('EXPIRED');
 for(const [key,expiresAt] of store.used)if(expiresAt<now)store.used.delete(key);
 if(store.used.has(deviceId+':'+nonce))fail('REPLAY');
 const verifier=createVerify('SHA256');verifier.update(canonicalRequest(request));verifier.end();
 if(!verifier.verify(device.publicKey,Buffer.from(signature,'base64')))fail('BAD_SIGNATURE');
 store.used.set(deviceId+':'+nonce,now+REQUEST_WINDOW);
 store.save();
 return {deviceId};
}
