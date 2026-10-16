const ROOT='http://127.0.0.1:11434';
export function createOllamaProvider({fetchImpl=globalThis.fetch}={}){
 async function chat({model='llama3.2:3b',messages=[]}={}){
  if(typeof model!=='string'||!/^[a-zA-Z0-9_.:-]{2,90}$/.test(model))throw new Error('MODEL_INVALID');
  if(!Array.isArray(messages)||messages.length===0||messages.length>12)throw new Error('MESSAGE_TOO_LARGE');
  let total=0;
  for(const m of messages){
    if(!['user','assistant','system'].includes(m?.role)||typeof m.content!=='string')throw new Error('MESSAGE_INVALID');
    total+=Buffer.byteLength(m.content);
    if(total>8192||Buffer.byteLength(m.content)>4096)throw new Error('MESSAGE_TOO_LARGE');
  }
  let response;
  try{
   response=await fetchImpl(ROOT+'/api/chat',{
    method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({model,messages,stream:false,options:{num_predict:512}}),
    signal:AbortSignal.timeout(60000)
   });
  }catch(e){throw new Error('OLLAMA_OFFLINE')}
  if(!response.ok)throw new Error('OLLAMA_ERROR');
  let data;
  try{data=await response.json()}catch{throw new Error('OLLAMA_INVALID')}
  const text=data?.message?.content;
  if(typeof text!=='string'||!text.trim()||Buffer.byteLength(text)>16384)throw new Error('OLLAMA_INVALID');
  return {source:'ollama',model:data.model||model,text:text.trim()};
 }
 async function models(){
  try{
   const r=await fetchImpl(ROOT+'/api/tags',{signal:AbortSignal.timeout(3500)});
   if(!r.ok)throw new Error();
   const data=await r.json();
   return Array.isArray(data.models)?data.models.map(m=>m.name).filter(m=>typeof m==='string').slice(0,40):[];
  }catch{return []}
 }
 return {chat,models};
}
