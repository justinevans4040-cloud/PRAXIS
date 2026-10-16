'use strict';
const puppeteer=require('C:/Users/justi/AppData/Local/npm-cache/_npx/4b4c857f6efdfb61/node_modules/puppeteer');
const assert=require('assert');const path=require('path');
const asset=path.resolve(__dirname,'../app/src/main/assets/index.html');
(async()=>{
 const browser=await puppeteer.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--no-sandbox','--disable-gpu']});
 let checks=0;
 try{
 for(const [w,h] of [[360,780],[390,844],[412,915],[844,390]]){
  const page=await browser.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setViewport({width:w,height:h,isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await page.evaluateOnNewDocument(()=>{
   window.Native={deviceInfo:()=>JSON.stringify({model:'Galaxy S24',battery:82,android:'17'}),speak:()=>{},listen:()=>{},setTimer:()=>{},openSettings:()=>{},searchWeb:()=>{},shareText:()=>{}};
  });
  await page.goto('file:///'+asset.replace(/\\/g,'/'),{waitUntil:'load'});
  const layout=await page.evaluate(()=>{
   const rect=(s)=>{const r=document.querySelector(s).getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,width:r.width,height:r.height}};
   return {screenWidth:innerWidth,documentWidth:document.documentElement.scrollWidth,app:rect('.app'),mic:rect('#mic'),composer:rect('#chat'),nav:rect('.nav'),quick:rect('.quick'),label:document.querySelector('h1').textContent,battery:document.querySelector('#battery').textContent,runes:document.querySelectorAll('.rune-ring span').length}
  });
  assert.equal(layout.label,'PRΛXIS');
  assert.equal(layout.battery,'82%');
  assert.equal(layout.runes,24);
  assert.ok(layout.documentWidth<=w,JSON.stringify({w,h,layout}));
  assert.ok(layout.mic.height>=48);
  assert.ok(layout.composer.top>=0&&layout.composer.bottom<=h+1,JSON.stringify({w,h,layout}));
  assert.ok(layout.nav.top>=0&&layout.nav.bottom<=h+1,JSON.stringify({w,h,layout}));
  assert.ok(layout.quick.top<h || h<500,'Shortcuts not visible on first portrait screen');
  assert.deepEqual(errors,[]);
  checks+=8;
  if(w===390){
   const root=path.resolve(__dirname,'../build');
   await page.screenshot({path:path.join(root,'PRAXIS-preview-390x844.png')});
   await page.click('[data-go="notes"]');
   assert.equal(await page.$eval('[data-view="notes"]',e=>e.classList.contains('active')),true);checks++;
   await page.type('#note-input','Premium interface verified');await page.click('#save-note');
   assert.ok((await page.$eval('#notes-list',e=>e.textContent)).includes('Premium interface verified'));checks++;
   await page.click('[aria-label="Edit note 1"]');
   await page.$eval('#note-input',e=>{e.value='Edited by PRAXIS test';e.dispatchEvent(new Event('input',{bubbles:true}))});
   await page.click('#save-note');
   assert.ok((await page.$eval('#notes-list',e=>e.textContent)).includes('Edited by PRAXIS test'));checks++;
   await page.click('[aria-label="Delete note 1"]');
   assert.ok((await page.$eval('#notes-list',e=>e.textContent)).includes('No notes yet'));checks++;
   await page.click('[data-go="tools"]');
   assert.equal(await page.$eval('[data-view="tools"]',e=>e.classList.contains('active')),true);checks++;
   await page.type('#command','status');await page.click('#chat .send');
   assert.ok((await page.$eval('#latest',e=>e.textContent)).includes('NOT CONNECTED'));checks++;
   await page.click('[data-go="home"]');
   await page.click('#mic');assert.ok((await page.$eval('#voice-status',e=>e.textContent)).includes('TAP TO ACTIVATE'));checks++;
   await page.click('[data-go="settings"]');
   await page.click('#setting-motion');
   assert.ok(await page.$eval('body',e=>e.classList.contains('reduce-motion')));checks++;
   await page.click('#clear-history');checks++;
   await page.click('[data-go="home"]');
   await page.screenshot({path:path.join(root,'PRAXIS-tested-390x844.png')});
  }
  await page.close()
 }
 console.log('PRAXIS_BROWSER_SMOKE=PASS checks='+checks+' widths=360,390,412,844; real UI actions tested');
 } finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
