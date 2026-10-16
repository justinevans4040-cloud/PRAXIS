import test from 'node:test';
import assert from 'node:assert/strict';
import {createTitanProvider} from '../src/titan.mjs';
const j=(obj,status=200)=>new Response(JSON.stringify(obj),{status,headers:{'content-type':'application/json'}});
test('unprovisioned Titan cannot be called',async()=>{
 let calls=0;const p=createTitanProvider({fetchImpl:async()=>{calls++;return j({})},ownerToken:''});
 await assert.rejects(p.team(),/TITAN_AUTH_REQUIRED/);
 await assert.rejects(p.chat({agentId:'agent-vale',text:'hello'}),/TITAN_AUTH_REQUIRED/);
 assert.equal(calls,0);
});
test('Titan advisory adapter uses authorized chat route only',async()=>{
 const calls=[];
 const p=createTitanProvider({ownerToken:'synthetic-local-test-credential',fetchImpl:async(url,opts)=>{
  calls.push([url,opts]);return url.endsWith('/api/team')?j({enabledAgents:['agent-vale']}):j({text:'Agent provided an answer'});
 }});
 const team=await p.team();assert.deepEqual(team.enabledAgents,['agent-vale']);
 const answer=await p.chat({agentId:'agent-vale',text:'How are things?'});
 assert.equal(answer.source,'titan');assert.equal(answer.agentId,'agent-vale');assert.equal(answer.text,'Agent provided an answer');
 assert.ok(calls.some(([url])=>url.includes('/api/chat?agent=agent-vale')));
 assert.ok(calls.every(([url])=>!url.includes('/api/commands')));
});
test('HTTP errors map to distinct outcomes',async()=>{
 for(const [code,name] of [[401,'TITAN_AUTH_REQUIRED'],[403,'TITAN_DENIED'],[429,'TITAN_BUSY'],[500,'TITAN_DOWN']]){
  const p=createTitanProvider({ownerToken:'synthetic-test',fetchImpl:async()=>j({error:'unavailable'},code)});
  await assert.rejects(p.team(),new RegExp(name));
 }
});
test('invalid agent name denied before network',async()=>{
 const p=createTitanProvider({ownerToken:'synthetic-test',fetchImpl:async()=>{throw new Error('network should not be reached')}});
 await assert.rejects(p.chat({agentId:'../api/commands',text:'hello'}),/TITAN_AGENT_INVALID/);
 assert.equal(typeof p.execute,'undefined');
});
