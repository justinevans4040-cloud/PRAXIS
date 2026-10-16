import test from 'node:test';
import assert from 'node:assert/strict';
import {protocolResponse, validateInput, safeEnvelope} from '../src/protocol.mjs';
import {startServer} from '../src/transport.mjs';
import {createGatewayRouter} from '../src/server.mjs';

test('uniform timestamped envelopes never leak errors', () => {
  const r=safeEnvelope({ok:false,error:{code:'DENIED',message:'No access'},source:'PRAXIS',requestId:'abc'});
  assert.equal(r.ok,false);assert.equal(r.request_id,'abc');assert.equal(r.source,'PRAXIS');
  assert.equal(r.error.code,'DENIED');assert.ok(Number.isFinite(Date.parse(r.observed_at)));
});
test('bounded JSON rejects oversized and invalid content', () => {
  assert.throws(()=>validateInput('x'.repeat(300000),'application/json'), /TOO_LARGE/);
  assert.throws(()=>validateInput('{no','application/json'),/BAD_JSON/);
  assert.throws(()=>validateInput('{}','text/plain'),/UNSUPPORTED_MEDIA/);
  assert.deepEqual(validateInput('{"hello":1}','application/json'),{hello:1});
});
test('protocol only admits explicitly registered routes', async () => {
  const handle=protocolResponse({GET:{'/v1/health':async()=>({status:'ready'})}});
  const ok=await handle({method:'GET',path:'/v1/health',headers:{},body:''});
  assert.equal(ok.status,200);assert.equal(ok.json.data.status,'ready');
  const denied=await handle({method:'GET',path:'/v1/secret',headers:{},body:''});
  assert.equal(denied.status,404);
  const method=await handle({method:'POST',path:'/v1/health',headers:{},body:'{}'});
  assert.equal(method.status,405);
});
test('transport can bind to loopback only and refuses TLS bypass / public bind',async()=>{
 assert.throws(()=>startServer({host:'0.0.0.0',port:19888,router:()=>{}}),/LOOPBACK_ONLY/);
 assert.throws(()=>startServer({host:'100.77.131.28',port:19888,router:()=>{}}),/LOOPBACK_ONLY/);
 assert.throws(()=>startServer({host:'127.0.0.1',port:19888,router:()=>{},tlsProxy:false}),/TAILSCALE_TLS_REQUIRED/);
});

test('gateway health reports only isolated service readiness', async()=>{
 const router=createGatewayRouter();
 const health=await router({method:'GET',path:'/v1/health',headers:{},body:''});
 assert.equal(health.status,200);
 assert.equal(health.json.source,'PRAXIS');
 assert.equal(health.json.data.status,'ready');
 assert.equal(Object.hasOwn(health.json.data,'ownerToken'),false);
});

test('route handler receives the exact request method and path for signature checks',async()=>{
 let captured;
 const route=protocolResponse({POST:{'/v1/chat':async req=>{captured=req;return {ok:true}}}});
 const reply=await route({method:'POST',path:'/v1/chat',body:'{"x":1}',headers:{'content-type':'application/json'}});
 assert.equal(reply.status,200);
 assert.equal(captured.method,'POST');assert.equal(captured.path,'/v1/chat');
});
