const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ctx = vm.createContext({URL});
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','core.js'),'utf8'),ctx);
const LC=ctx.LC;
const magnet='magnet:?xt=urn:btih:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA&dn=sample';
const ed='ed2k://|file|sample file.zip|42|BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB|/';
test('normalize URL and explicit HTTP/HTTPS permissions',()=>{
 assert.equal(LC.normalizeSite('https://EXAMPLE.COM/page'),'example.com');
 assert.equal(LC.patterns('example.com').join(','),'http://*.example.com/*,https://*.example.com/*');
 assert.equal(LC.patterns('127.0.0.1').join(','),'http://127.0.0.1/*,https://127.0.0.1/*');
 assert.equal(LC.patterns('localhost').join(','),'http://localhost/*,https://localhost/*');
 assert.throws(()=>LC.normalizeSite('chrome://extensions/'));
});
test('subdomain boundaries and exact local hosts',()=>{
 for(const h of ['example.com','www.example.com','a.b.example.com']) assert.ok(LC.matchesSite(h,['example.com']));
 for(const h of ['notexample.com','example.com.evil.test','example.org']) assert.ok(!LC.matchesSite(h,['example.com']));
 assert.ok(!LC.matchesSite('example.com',['www.example.com']));
 assert.ok(!LC.matchesSite('a.127.0.0.1',['127.0.0.1']));
});
test('extract magnet and ED2K, including filename spaces',()=>{
 assert.equal(LC.extract('('+magnet+') '+ed).join('|'),[magnet,ed].join('|'));
 assert.equal(LC.extract(ed,{magnet:true,ed2k:false}).length,0);
 assert.equal(LC.extract(magnet,{magnet:false,ed2k:true}).length,0);
});
test('append safely and deduplicate, keep CRLF',()=>{
 const res=LC.prepareAppend(magnet,[magnet,ed,ed],true);
 assert.equal(res.added,1);assert.equal(res.duplicates,1);assert.equal(res.text,'\n'+ed+'\n');
 assert.equal(LC.prepareAppend(magnet+'\r\n',[magnet],false).text,magnet+'\r\n');
 assert.equal(LC.prepareAppend('',[magnet,magnet],false).text,magnet+'\n');
});
test('manifest optional host scheme consistency',()=>{
 const m=JSON.parse(fs.readFileSync(path.join(__dirname,'..','manifest.json'),'utf8'));
 assert.equal(m.manifest_version,3);
 for(const p of LC.patterns('example.com')) assert.ok(m.optional_host_permissions.includes(p.split('://')[0]+'://*/*'));
 for(const icon of Object.values(m.icons)) assert.ok(fs.existsSync(path.join(__dirname,'..',icon)));
 for(const file of [m.background.service_worker,m.options_ui.page])assert.ok(fs.existsSync(path.join(__dirname,'..',file)));
});
