import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,createSign} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createAuthStore,beginPairing,approvePairing,revokeDevice,verifyRequest,canonicalRequest} from '../src/auth.mjs';

const keys=()=>generateKeyPairSync('ec',{namedCurve:'prime256v1'});
function signed({privateKey,method='POST',path='/v1/chat',body='{"message":"hello"}',timestamp=Date.now(),nonce='nonce-one',deviceId='s24'}){
 const toSign=canonicalRequest({method,path,body,timestamp,nonce});
 const signer=createSign('SHA256');signer.update(toSign);signer.end();
 return {method,path,body,timestamp,nonce,deviceId,signature:signer.sign(privateKey).toString('base64')};
}
test('only owner-approved short-lived pairing enables signed device requests',()=>{
 const pair=keys(), store=createAuthStore();
 const p=beginPairing({deviceId:'s24',publicKey:pair.publicKey.export({type:'spki',format:'pem'}),deviceLabel:'Galaxy S24'},store);
 assert.ok(p.challengeId);
 assert.throws(()=>verifyRequest(signed({privateKey:pair.privateKey}),store),/NOT_PAIRED/);
 assert.throws(()=>approvePairing(p.challengeId,{localOwnerApproved:false},store),/OWNER_APPROVAL_REQUIRED/);
 approvePairing(p.challengeId,{localOwnerApproved:true},store);
 const result=verifyRequest(signed({privateKey:pair.privateKey}),store);
 assert.equal(result.deviceId,'s24');
 assert.throws(()=>verifyRequest(signed({privateKey:pair.privateKey}),store),/REPLAY/);
 revokeDevice('s24',store);
 assert.throws(()=>verifyRequest(signed({privateKey:pair.privateKey,nonce:'fresh'}),store),/REVOKED/);
});
test('wrong signed body or path is denied with no provider call',()=>{
 const pair=keys(),store=createAuthStore(),p=beginPairing({deviceId:'s24',publicKey:pair.publicKey.export({type:'spki',format:'pem'})},store);
 approvePairing(p.challengeId,{localOwnerApproved:true},store);
 const good=signed({privateKey:pair.privateKey});
 assert.throws(()=>verifyRequest({...good,path:'/v1/actions/execute'},store),/BAD_SIGNATURE/);
 assert.throws(()=>verifyRequest({...good,body:'{"message":"delete"}'},store),/BAD_SIGNATURE/);
});
test('expired request, wrong key, invalid challenge and malformed key fail shut',()=>{
 const pair=keys(),different=keys(),store=createAuthStore(),p=beginPairing({deviceId:'s24',publicKey:pair.publicKey.export({type:'spki',format:'pem'})},store);
 assert.throws(()=>approvePairing('invented',{localOwnerApproved:true},store),/PAIRING_NOT_FOUND/);
 approvePairing(p.challengeId,{localOwnerApproved:true},store);
 assert.throws(()=>verifyRequest(signed({privateKey:different.privateKey}),store),/BAD_SIGNATURE/);
 assert.throws(()=>verifyRequest(signed({privateKey:pair.privateKey,timestamp:Date.now()-400000}),store),/EXPIRED/);
 assert.throws(()=>beginPairing({deviceId:'s25',publicKey:'not a key'},store),/INVALID_PUBLIC_KEY/);
 const p2=beginPairing({deviceId:'s26',publicKey:different.publicKey.export({type:'spki',format:'pem'}),now:1000},store);
 assert.throws(()=>approvePairing(p2.challengeId,{localOwnerApproved:true,now:1000+121000},store),/PAIRING_EXPIRED/);
});
test('pair request flood and invalid signed header blocked',()=>{
 const pair=keys(),store=createAuthStore(),key=pair.publicKey.export({type:'spki',format:'pem'});
 for(let i=0;i<3;i++)beginPairing({deviceId:'phone'+i,publicKey:key,peer:'100.83.225.17'},store);
 assert.throws(()=>beginPairing({deviceId:'fourth',publicKey:key,peer:'100.83.225.17'},store),/PAIRING_LIMIT/);
 assert.throws(()=>verifyRequest({method:'POST',path:'/v1/chat',deviceId:'s24',timestamp:Date.now(),nonce:'',signature:'bad',body:''},store),/INVALID_REQUEST/);
});

test('paired identity and nonce replay survive gateway process restart',()=>{
 const temp=mkdtempSync(join(tmpdir(),'praxis-pair-'));
 try{
 const file=join(temp,'owner-devices.json');
 const pair=keys();const store=createAuthStore({file});
 const p=beginPairing({deviceId:'s24',publicKey:pair.publicKey.export({type:'spki',format:'pem'})},store);
 approvePairing(p.challengeId,{localOwnerApproved:true},store);
 const req=signed({privateKey:pair.privateKey});
 verifyRequest(req,store);
 const restarted=createAuthStore({file});
 assert.throws(()=>verifyRequest(req,restarted),/REPLAY/);
 assert.equal(verifyRequest(signed({privateKey:pair.privateKey,nonce:'nonce-two'}),restarted).deviceId,'s24');
 }finally{rmSync(temp,{recursive:true,force:true})}
});
