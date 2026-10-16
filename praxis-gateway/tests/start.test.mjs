import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {launchGateway} from '../src/start.mjs';
test('gateway refuses startup without external Tailnet TLS declaration',()=>{
 assert.throws(()=>launchGateway({tlsTerminated:false,port:0}),/TAILSCALE_TLS_REQUIRED/);
});
test('gateway listens only on loopback and responds with redacted health',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'praxis-gateway-start-'));
 let server;
 try{
  server=launchGateway({tlsTerminated:true,port:0,statePath:join(dir,'identity.json'),ollamaProvider:null,titanProvider:null});
  await once(server,'listening');
  assert.equal(server.address().address,'127.0.0.1');
  const r=await fetch('http://127.0.0.1:'+server.address().port+'/v1/health');
  assert.equal(r.status,200);
  const body=await r.json();
  assert.equal(body.data.status,'ready');
  assert.equal(JSON.stringify(body).includes('privateKey'),false);
 }finally{if(server)await new Promise(resolve=>server.close(resolve));rmSync(dir,{recursive:true,force:true})}
});
