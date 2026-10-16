import {pathToFileURL} from 'node:url';
import {startServer} from './transport.mjs';
import {createGatewayRouter} from './server.mjs';
import {createAuthStore} from './auth.mjs';
export function launchGateway({tlsTerminated=false,port=18904,statePath=null,ollamaProvider,titanProvider}={}){
 if(tlsTerminated!==true)throw new Error('TAILSCALE_TLS_REQUIRED');
 const store=createAuthStore({file:statePath});
 return startServer({host:'127.0.0.1',port,tlsProxy:true,router:createGatewayRouter({store,ollamaProvider,titanProvider})});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.env.PRAXIS_TAILNET_PROXY_CONFIRMED!=='1')throw new Error('TAILSCALE_TLS_REQUIRED');
 if(!process.env.PRAXIS_STATE_FILE)throw new Error('STATE_PATH_REQUIRED');
 const port=Number(process.env.PRAXIS_LOOPBACK_PORT||18904);
 if(!Number.isSafeInteger(port)||port<1024||port>65535)throw new Error('INVALID_GATEWAY_PORT');
 launchGateway({tlsTerminated:true,port,statePath:process.env.PRAXIS_STATE_FILE});
}
