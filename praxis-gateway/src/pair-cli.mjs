import {createHash} from 'node:crypto';
import {createInterface} from 'node:readline/promises';
import {pathToFileURL} from 'node:url';
import {createAuthStore,approvePairing,revokeDevice} from './auth.mjs';
const safeLabel=s=>String(s||'').replace(/[^a-zA-Z0-9 ._-]/g,'').slice(0,80);
export function formatPending(store){
 const rows=[];
 for(const [challenge,p] of store.pending){
  if(p.expiresAt<Date.now())continue;
  const fingerprint=createHash('sha256').update(p.publicKey).digest('hex').slice(0,20);
  rows.push('device='+p.deviceId+' label='+safeLabel(p.deviceLabel)+' fingerprint='+fingerprint+' challenge='+challenge+' expires='+new Date(p.expiresAt).toISOString());
 }
 return rows.length?rows.join('\n'):'No pending owner pairing requests';
}
export function confirmOwnerApproval(store,challenge,typed){
 const p=store.pending.get(challenge);
 if(!p)throw new Error('PAIRING_NOT_FOUND');
 if(typed!=='APPROVE '+p.deviceId)throw new Error('OWNER_APPROVAL_REQUIRED');
 return approvePairing(challenge,{localOwnerApproved:true},store);
}
async function main(){
 if(!process.stdin.isTTY||!process.stdout.isTTY)throw new Error('INTERACTIVE_OWNER_TERMINAL_REQUIRED');
 const path=process.env.PRAXIS_STATE_FILE;
 if(!path)throw new Error('STATE_PATH_REQUIRED');
 const store=createAuthStore({file:path}),command=process.argv[2],argument=process.argv[3];
 if(command==='list'){console.log(formatPending(store));return}
 if(command==='approve'){
  const p=store.pending.get(argument);if(!p)throw new Error('PAIRING_NOT_FOUND');
  console.log(formatPending(store));
  const rl=createInterface({input:process.stdin,output:process.stdout});
  try{const typed=await rl.question('To approve this single device, type APPROVE '+p.deviceId+': ');
   console.log(confirmOwnerApproval(store,argument,typed.trim()).state);
  }finally{rl.close()}
  return;
 }
 if(command==='revoke'){
  const rl=createInterface({input:process.stdin,output:process.stdout});
  try{const typed=await rl.question('To revoke this paired device, type REVOKE '+argument+': ');
   if(typed.trim()!=='REVOKE '+argument)throw new Error('OWNER_APPROVAL_REQUIRED');
   revokeDevice(argument,store);console.log('REVOKED');
  }finally{rl.close()}
  return;
 }
 throw new Error('Usage: pair-cli.mjs list | approve <challenge-id> | revoke <device-id>');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){main().catch(e=>{console.error(e.message);process.exitCode=1})}
