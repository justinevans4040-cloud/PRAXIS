import test from 'node:test';
import assert from 'node:assert/strict';
import {createOllamaProvider} from '../src/ollama.mjs';
const json=(obj,status=200)=>new Response(JSON.stringify(obj),{status,headers:{'content-type':'application/json'}});
test('local model chat returns source and real model',async()=>{
 let called='';
 const provider=createOllamaProvider({fetchImpl:async(url,opt)=>{called=url;const req=JSON.parse(opt.body);assert.equal(req.model,'llama3.2:3b');assert.equal(req.stream,false);return json({model:req.model,message:{role:'assistant',content:'A local response'},done:true})}});
 const reply=await provider.chat({model:'llama3.2:3b',messages:[{role:'user',content:'hello'}]});
 assert.equal(called,'http://127.0.0.1:11434/api/chat');assert.equal(reply.text,'A local response');assert.equal(reply.source,'ollama');
});
test('local model failures are clearly labeled',async()=>{
 const no=createOllamaProvider({fetchImpl:async()=>{throw new Error('offline')}});
 await assert.rejects(no.chat({model:'llama3.2:3b',messages:[{role:'user',content:'hello'}]}),/OLLAMA_OFFLINE/);
 const bad=createOllamaProvider({fetchImpl:async()=>json({message:{content:''}})});
 await assert.rejects(bad.chat({model:'llama3.2:3b',messages:[{role:'user',content:'hello'}]}),/OLLAMA_INVALID/);
});
test('local model input limits',async()=>{
 const p=createOllamaProvider({fetchImpl:async()=>{throw new Error('unexpected network')}});
 await assert.rejects(p.chat({model:'llama3.2:3b',messages:[{role:'user',content:'X'.repeat(9000)}]}),/MESSAGE_TOO_LARGE/);
});
