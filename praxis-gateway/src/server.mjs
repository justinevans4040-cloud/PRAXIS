import {protocolResponse} from './protocol.mjs';
export function createGatewayRouter(){
 return protocolResponse({GET:{'/v1/health':async()=>({status:'ready',version:'0.4-dev',connectedSources:[]})}});
}
