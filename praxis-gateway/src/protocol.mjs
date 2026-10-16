import {randomUUID} from 'node:crypto';

export function safeEnvelope({ok=true,data=null,error=null,source='PRAXIS',requestId=randomUUID()}={}){
  const result={ok:Boolean(ok),request_id:requestId,source,observed_at:new Date().toISOString()};
  if(ok) result.data=data;
  else result.error={code:String(error?.code||'ERROR'),message:String(error?.message||'Request failed')};
  return result;
}
export function validateInput(body,contentType='application/json',maxBytes=65536){
  if(!String(contentType||'').toLowerCase().startsWith('application/json')) throw new Error('UNSUPPORTED_MEDIA');
  if(Buffer.byteLength(String(body||''),'utf8')>maxBytes)throw new Error('TOO_LARGE');
  try{let value=JSON.parse(String(body));if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('BAD_JSON');return value}
  catch(e){throw new Error('BAD_JSON')}
}
export function protocolResponse(routes){
  return async function handle({method,path,headers={},body=''}) {
    const methods=Object.keys(routes);
    if(!methods.some(m=>routes[m]?.[path]))return {status:404,json:safeEnvelope({ok:false,error:{code:'NOT_FOUND',message:'Route not found'}})};
    if(!routes[method]?.[path])return {status:405,json:safeEnvelope({ok:false,error:{code:'METHOD_NOT_ALLOWED',message:'Method not allowed'}})};
    if(method!=='GET'){
      try{validateInput(body,headers['content-type'])}
      catch(e){const status=e.message==='TOO_LARGE'?413:e.message==='UNSUPPORTED_MEDIA'?415:400;return {status,json:safeEnvelope({ok:false,error:{code:e.message,message:'Invalid request'}})}}
    }
    try{return {status:200,json:safeEnvelope({data:await routes[method][path]({method,path,headers,body})})}}
    catch(e){return {status:e.status||503,json:safeEnvelope({ok:false,error:{code:e.code||'SERVICE_UNAVAILABLE',message:e.publicMessage||'Service is unavailable'}})}}
  };
}
