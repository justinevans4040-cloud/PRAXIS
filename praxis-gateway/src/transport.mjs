import http from 'node:http';
import {safeEnvelope} from './protocol.mjs';
const BODY_MAX_BYTES=65536;
export function startServer({host='127.0.0.1',port=18904,router,tlsProxy=false}={}){
  if(host!=='127.0.0.1')throw new Error('LOOPBACK_ONLY');
  if(tlsProxy!==true)throw new Error('TAILSCALE_TLS_REQUIRED');
  if(typeof router!=='function')throw new Error('ROUTER_REQUIRED');
  const server=http.createServer(async(req,res)=>{
    const chunks=[];let size=0;
    try{
      for await (const chunk of req){
        size+=chunk.length;
        if(size>BODY_MAX_BYTES){res.writeHead(413);res.end(JSON.stringify(safeEnvelope({ok:false,error:{code:'TOO_LARGE',message:'Request too large'}})));return;}
        chunks.push(chunk);
      }
      const path=new URL(req.url,'http://localhost').pathname;
      const response=await router({method:req.method,path,headers:req.headers,body:Buffer.concat(chunks).toString('utf8')});
      res.writeHead(response.status,{'content-type':'application/json; charset=utf-8','cache-control':'private, no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','content-security-policy':"default-src 'none'"});
      res.end(JSON.stringify(response.json));
    }catch(e){
      res.writeHead(500,{'content-type':'application/json','cache-control':'no-store'});
      res.end(JSON.stringify(safeEnvelope({ok:false,error:{code:'INTERNAL',message:'Service unavailable'}})));
    }
  });
  server.requestTimeout=15000;
  server.headersTimeout=12000;
  server.keepAliveTimeout=3000;
  server.listen(port,host);
  return server;
}
