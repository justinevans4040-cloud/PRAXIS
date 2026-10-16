import {createOllamaProvider} from '../src/ollama.mjs';
const provider=createOllamaProvider();
const started=Date.now();
try{
 const model='llama3.2:3b';
 const answer=await provider.chat({model,messages:[{role:'user',content:'For a local connectivity test, answer only the word READY.'}]});
 if(answer.source!=='ollama'||answer.model!==model||!answer.text)throw new Error('INCOMPLETE_OLLAMA_OUTPUT');
 console.log('LIVE_MODEL_CHAT_OK');
 console.log('SOURCE='+answer.source+' MODEL='+answer.model+' LATENCY_MS='+(Date.now()-started));
 console.log('REPLY='+JSON.stringify(answer.text.slice(0,130)));
}catch(err){console.error('LIVE_MODEL_CHAT_FAILED '+err.message);process.exitCode=1}
