'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const source=fs.readFileSync(__dirname+'/../app/src/main/assets/index.html','utf8');
const js=source.split('<script>')[1].split('</script>')[0];
const ids={};
function make(id){
 return {id,children:[],listeners:{},attrs:{},textContent:'',value:'',scrollTop:0,scrollHeight:60,
  classList:{add(){},remove(){}},
  appendChild(item){this.children.push(item);},
  removeChild(item){const i=this.children.indexOf(item);if(i>=0)this.children.splice(i,1);},
  addEventListener(ev,fn){this.listeners[ev]=fn;},
  getAttribute(k){return this.attrs[k];}};
}
['console','command','orb-area','voice-status','battery','device','clock','chat','mic'].forEach(x=>ids[x]=make(x));
const quick=['status','battery','show notes','set timer for 5 minutes'].map(k=>{const e=make('q');e.attrs['data-command']=k;return e;});
const prefs={};
const say=[],timers=[],queries=[];let settings=0,listens=0;
const window={Native:{
 deviceInfo:()=>JSON.stringify({battery:77,model:'Galaxy S24',android:'16',recognition:true}),
 speak:t=>say.push(t),setTimer:t=>timers.push(t),openSettings:()=>settings++,searchWeb:t=>queries.push(t),listen:()=>listens++
}};
const document={getElementById:id=>ids[id],createElement:tag=>make(tag),querySelectorAll:q=>q==='[data-command]'?quick:[]};
const storage={getItem:k=>prefs[k]||null,setItem:(k,v)=>prefs[k]=v};
const context=vm.createContext({window,document,localStorage:storage,setInterval:()=>0,Date,JSON,Array,Number,String});
vm.runInContext(js,context,{timeout:2000});
function submit(t){ids.command.value=t;ids.chat.listeners.submit({preventDefault(){}});}
assert.equal(ids.battery.textContent,'77%');
assert.equal(ids.device.textContent,'Galaxy S24');
submit('battery');
assert.match(say[say.length-1],/77 percent/);
submit('save note Inspect Jarvis tomorrow');
assert.equal(JSON.parse(prefs['jarvis.notes.v1'])[0],'Inspect Jarvis tomorrow');
submit('show notes');
assert.ok(ids.console.children.some(e=>e.children?.[1]?.textContent?.includes('Inspect Jarvis tomorrow')));
submit('set timer for 5 minutes');
assert.deepEqual(timers,[300]);
submit('open settings');
assert.equal(settings,1);
submit('search for Android permissions');
assert.deepEqual(queries,['Android permissions']);
submit('How is the weather?');
assert.match(say[say.length-1],/AI backend/);
ids.mic.listeners.click();assert.equal(listens,1);
window.JARVIS.onHeard('hello jarvis');
assert.match(say[say.length-1],/JARVIS online/);
const payload='<img src=x onerror=alert(1)>';
submit('save note '+payload);
submit('show notes');
assert.ok(ids.console.children.some(e=>e.children?.[1]?.textContent?.includes(payload)));
submit('set timer for 0 minutes');
submit('set timer for 99999999 minutes');
assert.deepEqual(timers,[300]);
submit('X'.repeat(100000));
assert.ok(ids.console.children[ids.console.children.length-1].children[1].textContent.includes('too long'));
for(let k=0;k<300;k++)submit('status');
assert.ok(ids.console.children.length<=80,'transcript memory must be bounded');
for(let k=0;k<600;k++) {
 const options=['hello jarvis','date','battery','set timer for zero minutes','show notes','???','search for '+k,'save note fuzz '+k];
 submit(options[k%options.length]);
}
assert.ok(ids.console.children.length<=80,'fuzz must not cause unbounded transcript growth');
console.log('UI_SMOKE: commands, injection, timer limits, 900-message stress, memory bounds PASS');
