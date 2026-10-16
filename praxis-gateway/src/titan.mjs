const BASE='http://127.0.0.1:5050';
function errorFor(status){
 if(status===401)return 'TITAN_AUTH_REQUIRED';
 if(status===403)return 'TITAN_DENIED';
 if(status===409)return 'TITAN_EXECUTION_NOT_ADVISORY';
 if(status===429)return 'TITAN_BUSY';
 return 'TITAN_DOWN';
}
export function createTitanProvider({ownerToken='',fetchImpl=globalThis.fetch}={}){
 async function request(path,options={}){
  if(typeof ownerToken!=='string'||ownerToken.length<8)throw new Error('TITAN_AUTH_REQUIRED');
  let reply;
  try{
   reply=await fetchImpl(BASE+path,{method:options.method||'GET',
    headers:{Authorization:'Bearer '+ownerToken,...(options.body?{'content-type':'text/plain; charset=utf-8'}:{})},
    ...(options.body?{body:options.body}:{}),signal:AbortSignal.timeout(20000)});
  }catch{throw new Error('TITAN_DOWN')}
  if(!reply.ok)throw new Error(errorFor(reply.status));
  try{return await reply.json()}catch{throw new Error('TITAN_INVALID_RESPONSE')}
 }
 const team=()=>request('/api/team');
 const health=()=>request('/health');
 async function chat({agentId,text}={}){
  if(typeof agentId!=='string'||!/^[a-z][a-z0-9_-]{1,70}$/.test(agentId))throw new Error('TITAN_AGENT_INVALID');
  if(typeof text!=='string'||!text.trim()||Buffer.byteLength(text)>2048)throw new Error('TITAN_MESSAGE_INVALID');
  const roster=await team();
  if(!Array.isArray(roster?.enabledAgents)||!roster.enabledAgents.includes(agentId))throw new Error('TITAN_AGENT_UNAVAILABLE');
  const output=await request('/api/chat?agent='+encodeURIComponent(agentId),{method:'POST',body:text});
  const value=output?.text??output?.message??output?.response;
  if(typeof value!=='string'||!value.trim()||Buffer.byteLength(value)>16384)throw new Error('TITAN_INVALID_RESPONSE');
  return {source:'titan',agentId,text:value.trim()};
 }
 return {team,health,chat};
}
