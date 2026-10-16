import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {createAuthStore,beginPairing} from '../src/auth.mjs';
import {formatPending,confirmOwnerApproval} from '../src/pair-cli.mjs';
test('owner pairing confirmation requires exact device-specific typed consent',()=>{
 const {publicKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'}),store=createAuthStore();
 const p=beginPairing({deviceId:'s24',deviceLabel:'Galaxy S24',publicKey:publicKey.export({format:'pem',type:'spki'})},store);
 assert.throws(()=>confirmOwnerApproval(store,p.challengeId,'YES'),/OWNER_APPROVAL_REQUIRED/);
 assert.throws(()=>confirmOwnerApproval(store,p.challengeId,'APPROVE OTHER'),/OWNER_APPROVAL_REQUIRED/);
 assert.equal(confirmOwnerApproval(store,p.challengeId,'APPROVE s24').state,'PAIRED');
});
test('pending device display masks public key and includes fingerprint',()=>{
 const {publicKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'}),store=createAuthStore();
 const pem=publicKey.export({format:'pem',type:'spki'});
 beginPairing({deviceId:'s24',deviceLabel:'Galaxy S24',publicKey:pem},store);
 const text=formatPending(store);
 assert.ok(text.includes('s24'));assert.ok(text.includes('Galaxy S24'));assert.ok(text.includes('fingerprint='));
 assert.equal(text.includes(pem),false);
});
