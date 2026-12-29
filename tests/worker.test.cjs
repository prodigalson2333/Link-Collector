const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const path=require('node:path'), root=path.resolve(__dirname,'..');
const magnet='magnet:?xt=urn:btih:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',ed='ed2k://|file|sample file.zip|42|BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB|/';
const states={sites:['example.com'],dedup:true,magnet:true,ed2k:true};
let permission=true, filePermission='granted', data=Buffer.from('old line'), registrations=[], handler;
const event=()=>({addListener(){}});
const ctx=vm.createContext({URL,TextDecoder,Uint8Array,console,Buffer});
const handle={
 queryPermission:async()=>filePermission,
 getFile:async()=>({size:data.length,arrayBuffer:async()=>new Uint8Array(data).buffer}),
 createWritable:async(opts)=>{assert.equal(opts.keepExistingData,true);let pos,staged;return{seek:async p=>{pos=p;},write:async t=>{assert.equal(pos,data.length);staged=Buffer.concat([data,Buffer.from(t)]);},close:async()=>{data=staged;},abort:async()=>{}};}
};
ctx.chrome={
 storage:{local:{get:async defaults=>({...defaults,...states}),set:async x=>Object.assign(states,x),remove:async()=>{}}},
 permissions:{contains:async()=>permission,remove:async()=>{permission=false;},onAdded:event(),onRemoved:event()},
 scripting:{getRegisteredContentScripts:async()=>registrations,registerContentScripts:async x=>{registrations=x;},updateContentScripts:async x=>{registrations=x;},unregisterContentScripts:async()=>{registrations=[];},executeScript:async()=>{}},
 tabs:{query:async()=>[]},action:{onClicked:event()},
 runtime:{id:'abc',getURL:p=>'chrome-extension://abc/'+p,onInstalled:event(),onStartup:event(),onMessage:{addListener:f=>{handler=f;}},openOptionsPage:async()=>{}}
};
ctx.importScripts=(...files)=>{for(const f of files){if(f==='file-store.js')ctx.FileStore={get:async()=>handle};else vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),ctx);}};
vm.runInContext(fs.readFileSync(path.join(root,'background.js'),'utf8'),ctx);
const sender={id:'abc',url:'https://example.com/test',frameId:0,tab:{id:1}};
const options={id:'abc',url:'chrome-extension://abc/options.html'};
const send=(msg,s=sender)=>new Promise(r=>handler(msg,s,r));
(async()=>{
 let r=await send({type:'collect',links:[magnet,ed,magnet]});
 assert.equal(r.added,2);assert.equal(data.toString(),'old line\n'+magnet+'\n'+ed+'\n');
 r=await send({type:'collect',links:[magnet,ed]});assert.equal(r.duplicates,2);assert.equal(r.added,0);
 states.dedup=false;r=await send({type:'collect',links:[ed]});assert.equal(r.added,1);assert.ok(data.toString().endsWith(ed+'\n'+ed+'\n'));
 filePermission='prompt';r=await send({type:'collect',links:[magnet]});assert.equal(r.setup,true);assert.equal(r.ok,false);
 filePermission='granted';r=await send({type:'collect',links:[magnet]}, {...sender,url:'https://different.com/'});assert.equal(r.ok,false);
 r=await send({type:'addSite',host:'example.com'},options);assert.equal(r.ok,true);assert.equal(registrations[0].matches.join(','),'http://*.example.com/*,https://*.example.com/*');
 r=await send({type:'checkSite'},{...sender,url:'https://a.b.example.com/'});assert.equal(r.ok,true);
 r=await send({type:'checkSite'},{...sender,url:'https://notexample.com/'});assert.equal(r.ok,false);
 r=await send({type:'checkSite'},{...sender,url:'https://example.com.evil.test/'});assert.equal(r.ok,false);
 r=await send({type:'removeSite',host:'example.com'},options);assert.equal(r.ok,true);assert.equal(permission,false);assert.equal(registrations.length,0);
 r=await send({type:'collect',links:[magnet]});assert.equal(r.ok,false);
 console.log('Worker tests passed: preserve original, append newline, dedup, no dedup, permission failure, deny other site, add/delete registration.');
})().catch(e=>{console.error(e);process.exitCode=1});
