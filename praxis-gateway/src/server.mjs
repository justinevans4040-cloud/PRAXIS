import {protocolResponse,safeEnvelope,validateInput} from './protocol.mjs';
import {createAuthStore,beginPairing,verifyRequest} from './auth.mjs';
import {createOllamaProvider} from './ollama.mjs';
import {createTitanProvider} from './titan.mjs';

function publicError(code,status=400){const e=new Error(code);e.code=code;e.status=status;e.publicMessage=code.replaceAll('_',' ').toLowerCase();return e}
function requireSigned(input,store){
 const h=input.headers||{};
 const payload={method:input.method,path:input.path,body:input.body||'',
  deviceId:h['x-praxis-device'],timestamp:Number(h['x-praxis-timestamp']),
  nonce:h['x-praxis-nonce'],signature:h['x-praxis-signature']};
 try{return verifyRequest(payload,store)}
 catch(e){
  const code=e.message;
  throw publicError(code,['NOT_PAIRED','EXPIRED','INVALID_REQUEST'].includes(code)?401:code==='REPLAY'?409:403);
 }
}
function requiresExecution(text){
 return /^(?:please\s+)?(?:delete|remove|restart|shutdown|execute|run|deploy|publish|post|send|email|trade|buy|sell|transfer|change|modify|overwrite|stop)\b/i.test(text.trim());
}
export function createGatewayRouter({store=createAuthStore(),ollamaProvider=createOllamaProvider(),titanProvider=createTitanProvider({ownerToken:process.env.PRAXIS_TITAN_OWNER_TOKEN||''})}={}){
 const routes={
  GET:{'/v1/health':async()=>({status:'ready',version:'0.4-dev',connectedSources:[]}),
  '/v1/agents':async input=>{requireSigned(input,store);if(!titanProvider)throw publicError('TITAN_AUTH_REQUIRED',424);
    let team;try{team=await titanProvider.team()}catch(e){throw publicError(e.message||'TITAN_DOWN',424)}
    return {agents:Array.isArray(team?.enabledAgents)?team.enabledAgents:[]};}},
  POST:{
   '/v1/pair/request':async({body})=>{
     const data=validateInput(body);
     try{return beginPairing({deviceId:data.deviceId,deviceLabel:data.deviceLabel||'',publicKey:data.publicKey},store)}
     catch(e){throw publicError(e.message,e.message==='PAIRING_LIMIT'?429:400)}
   },
   '/v1/chat':async input=>{
     requireSigned(input,store);
     const data=validateInput(input.body);
     if(typeof data.message!=='string'||!data.message.trim()||Buffer.byteLength(data.message)>2048)throw publicError('INVALID_MESSAGE',400);
     if(requiresExecution(data.message))throw publicError('ACTION_NOT_ENABLED',409);
     if(data.selected_agent!==undefined){
       if(typeof data.selected_agent!=='string'||data.selected_agent.length>70)throw publicError('TITAN_AGENT_INVALID',400);
       if(!titanProvider||typeof titanProvider.chat!=='function')throw publicError('TITAN_AUTH_REQUIRED',424);
       let answer;try{answer=await titanProvider.chat({agentId:data.selected_agent,text:data.message})}
       catch(e){throw publicError(e.message||'TITAN_DOWN',424)}
       return {message:answer.text,source:'titan',agent:answer.agentId};
     }
     if(!ollamaProvider)throw publicError('AI_UNAVAILABLE',503);
     let reply;
     try{reply=await ollamaProvider.chat({model:'llama3.2:3b',messages:[{role:'user',content:data.message}]})}
     catch(e){throw publicError(e.message||'AI_UNAVAILABLE',503)}
     return {message:reply.text,source:reply.source,model:reply.model||null};
   },
   '/v1/capabilities':async input=>{
     requireSigned(input,store);
     let local='UNAVAILABLE';
     if(ollamaProvider){local='DEGRADED';if(typeof ollamaProvider.models==='function'){
       try{const models=await ollamaProvider.models();if(Array.isArray(models)&&models.includes('llama3.2:3b'))local='AVAILABLE'}catch{}
     }}
     let titan='AUTH_REQUIRED';
     if(titanProvider&&typeof titanProvider.team==='function'){
       try{const roster=await titanProvider.team();if(Array.isArray(roster?.enabledAgents))titan='AVAILABLE'}catch{}
     }
     return {capabilities:[{id:'ollama.chat',status:local,operation:'advisory'},{id:'titan.chat',status:titan,operation:'advisory'}]};
   }
  }
 };
 const fallback=protocolResponse(routes);
 return async input=>{
  const match=input.method==='GET'&&/^\/v1\/pair\/status\/([a-f0-9]{40})$/.exec(input.path);
  if(match){
    const id=match[1], pending=store.pending.get(id),completed=store.completed.get(id);
    const state=pending&&pending.expiresAt>Date.now()?'AWAITING_OWNER':completed&&completed.expiresAt>Date.now()?'PAIRED':'NOT_FOUND';
    if(state==='NOT_FOUND')return {status:404,json:safeEnvelope({ok:false,error:{code:'PAIRING_NOT_FOUND',message:'Pairing request expired or unavailable'}})};
    return {status:200,json:safeEnvelope({data:{state}})};
  }
  return fallback(input);
 };
}
