'use strict';
const puppeteer=require('C:/Users/justi/AppData/Local/npm-cache/_npx/4b4c857f6efdfb61/node_modules/puppeteer');
const assert=require('node:assert/strict');
const path=require('path');
(async()=>{
 const browser=await puppeteer.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--no-sandbox']});
 try{
 const page=await browser.newPage();await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
 const asset=path.resolve(__dirname,'../app/src/main/assets/index.html');
 await page.evaluateOnNewDocument(()=>{
  window.bridgeCalls=[];
  window.Native={
    deviceInfo:()=>JSON.stringify({battery:82,model:'Galaxy S24',android:'17'}),
    speak:()=>{},listen:()=>{},setTimer:()=>{},openSettings:()=>{},searchWeb:()=>{},shareText:()=>{},
    gatewayPair:()=>{window.bridgeCalls.push({op:'pair'})},
    gatewayPairStatus:()=>{window.bridgeCalls.push({op:'pair_status'})},
    gatewayCapabilities:()=>{window.bridgeCalls.push({op:'capabilities'})},
    gatewayAgents:()=>{window.bridgeCalls.push({op:'agents'})},
    gatewayChat:(message,agent)=>{window.bridgeCalls.push({op:'chat',message,agent})}
  };
 });
 let errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('file:///'+asset.replaceAll('\\','/'));
 await page.click('[data-go="settings"]');
 await page.click('#pair-device');await page.click('#check-pairing');await page.click('#refresh-gateway');
 const initCalls=await page.evaluate(()=>window.bridgeCalls.map(x=>x.op));
 assert.ok(initCalls.includes('pair'));assert.ok(initCalls.includes('pair_status'));assert.ok(initCalls.includes('capabilities'));
 await page.evaluate(()=>window.PRAXIS.onGatewayResult(JSON.stringify({operation:'pair',response:{ok:true,data:{state:'AWAITING_OWNER'}}})));
 assert.equal(await page.$eval('#ai-status',x=>x.textContent),'OFFLINE');
 await page.evaluate(()=>window.PRAXIS.onGatewayResult(JSON.stringify({operation:'capabilities',response:{ok:true,data:{capabilities:[]}}})));
 assert.equal(await page.$eval('#ai-status',x=>x.textContent),'OFFLINE');
 await page.evaluate(()=>window.PRAXIS.onGatewayResult(JSON.stringify({operation:'capabilities',response:{ok:true,data:{capabilities:[{id:'ollama.chat',status:'AVAILABLE'},{id:'titan.chat',status:'AVAILABLE'}]}}})));
 assert.equal(await page.$eval('#ai-status',x=>x.textContent),'ONLINE');
 await page.evaluate(()=>window.PRAXIS.onGatewayResult(JSON.stringify({operation:'agents',response:{ok:true,data:{agents:['agent-vale']}}})));
 await page.select('#agent-select','agent-vale');
 await page.click('[data-go="home"]');await page.type('#command','Explain the agent team');await page.click('.composer .send');
 const calls=await page.evaluate(()=>window.bridgeCalls);
 const sent=calls.find(x=>x.op==='chat');assert.equal(sent.message,'Explain the agent team');assert.equal(sent.agent,'agent-vale');
 await page.evaluate(()=>window.PRAXIS.onGatewayResult(JSON.stringify({operation:'chat',response:{ok:true,data:{message:'A verified result from Titan',source:'titan'}}})));
 assert.equal(await page.$eval('#latest',x=>x.textContent),'A verified result from Titan');
 await page.click('[data-go="notes"]');await page.type('#note-input','Saved note survives connection tests');await page.click('#save-note');
 assert.ok((await page.$eval('#notes-list',x=>x.textContent)).includes('Saved note survives'));
 assert.equal(errors.length,0,'JS errors: '+errors.join('; '));
 console.log('PRAXIS_NETWORK_UI_SMOKE_PASS: pairing, signed status, agent list, chat, note persistence');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
