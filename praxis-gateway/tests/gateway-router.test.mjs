import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,createSign} from 'node:crypto';
import {createAuthStore,beginPairing,approvePairing,canonicalRequest} from '../src/auth.mjs';
import {createGatewayRouter} from '../src/server.mjs';
const keypair=()=>generateKeyPairSync('ec',{namedCurve:'prime256v1'});
const request=(method,path,value={},headers={})=>({method,path,headers:{'content-type':'application/json',...headers},body:JSON.stringify(value)});
function ownerHeaders(pair,body,method='POST',path='/v1/chat',nonce='owner-nonce'){
 const timestamp=Date.now();
 const signature=createSign('sha256').update(canonicalRequest({method,path,body,timestamp,nonce})).end().sign(pair.privateKey).toString('base64');
 return {'x-praxis-device':'s24','x-praxis-timestamp':String(timestamp),'x-praxis-nonce':nonce,'x-praxis-signature':signature};
}
test('pair request cannot activate without local owner approval',async()=>{
 const store=createAuthStore();const key=keypair();
 const gateway=createGatewayRouter({store,ollamaProvider:{chat:async()=>({source:'ollama',model:'llama3.2:3b',text:'Hello'})}});
 const started=await gateway(request('POST','/v1/pair/request',{deviceId:'s24',publicKey:key.publicKey.export({type:'spki',format:'pem'})}));
 assert.equal(started.status,200);assert.equal(started.json.data.state,'AWAITING_OWNER');
 const status=await gateway(request('GET','/v1/pair/status/'+started.json.data.challengeId));
 assert.equal(status.json.data.state,'AWAITING_OWNER');
 const denied=await gateway(request('POST','/v1/chat',{message:'Hello'}));assert.equal(denied.status,401);
 approvePairing(started.json.data.challengeId,{localOwnerApproved:true},store);
 const approved=await gateway(request('GET','/v1/pair/status/'+started.json.data.challengeId));
 assert.equal(approved.json.data.state,'PAIRED');
});
test('authenticated chat calls only the real provider and includes source identity',async()=>{
 const store=createAuthStore(),key=keypair();const p=beginPairing({deviceId:'s24',publicKey:key.publicKey.export({type:'spki',format:'pem'})},store);approvePairing(p.challengeId,{localOwnerApproved:true},store);
 let calls=0;
 const gateway=createGatewayRouter({store,ollamaProvider:{chat:async req=>{calls++;assert.equal(req.messages.at(-1).content,'Who are you?');return {source:'ollama',model:'llama3.2:3b',text:'I am a local model.'}}}});
 const body=JSON.stringify({message:'Who are you?'});
 const result=await gateway({method:'POST',path:'/v1/chat',body,headers:{'content-type':'application/json',...ownerHeaders(key,body)}});
 assert.equal(result.status,200);assert.equal(result.json.data.source,'ollama');assert.equal(result.json.data.message,'I am a local model.');assert.equal(calls,1);
});
test('signed instruction requesting execution is denied before providers run',async()=>{
 const store=createAuthStore(),key=keypair();const p=beginPairing({deviceId:'s24',publicKey:key.publicKey.export({type:'spki',format:'pem'})},store);approvePairing(p.challengeId,{localOwnerApproved:true},store);
 let calls=0;const gateway=createGatewayRouter({store,ollamaProvider:{chat:async()=>{calls++;return {text:'no'};}}});
 const body=JSON.stringify({message:'delete all databases now'});
 const result=await gateway({method:'POST',path:'/v1/chat',body,headers:{'content-type':'application/json',...ownerHeaders(key,body)}});
 assert.equal(result.status,409);assert.equal(result.json.error.code,'ACTION_NOT_ENABLED');assert.equal(calls,0);
});
test('unknown routes, oversized payload, missing model are explicit failures',async()=>{
 const gateway=createGatewayRouter({store:createAuthStore(),ollamaProvider:null});
 assert.equal((await gateway(request('GET','/v1/secret'))).status,404);
 assert.equal((await gateway(request('POST','/v1/pair/request',{deviceId:'s24',publicKey:'a'.repeat(70000)}))).status,413);
});
test('agent discovery and selected authorized Titan chat are source-grounded',async()=>{
 const store=createAuthStore(),key=keypair();const p=beginPairing({deviceId:'s24',publicKey:key.publicKey.export({type:'spki',format:'pem'})},store);approvePairing(p.challengeId,{localOwnerApproved:true},store);
 const provider={team:async()=>({enabledAgents:['agent-vale']}),chat:async({agentId,text})=>({source:'titan',agentId,text:'Agent answer to '+text})};
 const gateway=createGatewayRouter({store,titanProvider:provider,ollamaProvider:null});
 const getBody='';const getHeaders=ownerHeaders(key,getBody,'GET','/v1/agents','agent-list');
 const agents=await gateway({method:'GET',path:'/v1/agents',body:'',headers:getHeaders});
 assert.equal(agents.status,200);assert.deepEqual(agents.json.data.agents,['agent-vale']);
 const body=JSON.stringify({message:'Hello',selected_agent:'agent-vale'});
 const header=ownerHeaders(key,body,'POST','/v1/chat','agent-chat');
 const chat=await gateway({method:'POST',path:'/v1/chat',body,headers:{'content-type':'application/json',...header}});
 assert.equal(chat.status,200);assert.equal(chat.json.data.source,'titan');assert.equal(chat.json.data.agent,'agent-vale');
});
test('unavailable Titan agent source does not silently become a local model persona',async()=>{
 const store=createAuthStore(),key=keypair();const p=beginPairing({deviceId:'s24',publicKey:key.publicKey.export({type:'spki',format:'pem'})},store);approvePairing(p.challengeId,{localOwnerApproved:true},store);
 let called=0;const gateway=createGatewayRouter({store,titanProvider:{team:async()=>{throw new Error('TITAN_AUTH_REQUIRED')}},ollamaProvider:{chat:async()=>{called++;return {text:'generic AI'};}}});
 const body=JSON.stringify({message:'hello',selected_agent:'miss-vale-prime'});
 const answer=await gateway({method:'POST',path:'/v1/chat',body,headers:{'content-type':'application/json',...ownerHeaders(key,body)}});
 assert.notEqual(answer.status,200);assert.equal(called,0);
});
test('source readiness requires actual installed model',async()=>{
 const store=createAuthStore(),key=keypair();
 const p=beginPairing({deviceId:'s24',publicKey:key.publicKey.export({type:'spki',format:'pem'})},store);
 approvePairing(p.challengeId,{localOwnerApproved:true},store);
 const body='{}',headers={'content-type':'application/json',...ownerHeaders(key,body,'POST','/v1/capabilities','capabilities-01')};
 const gateway=createGatewayRouter({store,ollamaProvider:{models:async()=>[],chat:async()=>({source:'ollama',text:'placeholder'})},titanProvider:null});
 const out=await gateway({method:'POST',path:'/v1/capabilities',headers,body});
 assert.equal(out.status,200);
 assert.equal(out.json.data.capabilities.find(x=>x.id==='ollama.chat').status,'DEGRADED');
});
