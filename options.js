document.getElementById('version').textContent = 'v' + chrome.runtime.getManifest().version;
const $ = id => document.getElementById(id);
let currentHandle, statusTimer, fileBusy=false, siteBusy=false;
function status(msg,error=false) {
  clearTimeout(statusTimer); $('status').textContent=msg; $('status').classList.toggle('error',error);
  statusTimer=setTimeout(()=>$('status').textContent='',6000);
}
async function msg(payload) {
  const result = await chrome.runtime.sendMessage(payload);
  if (!result?.ok) throw Error(result?.message || '操作失败，请重试。');
  return result;
}
async function renderSites() {
  const {sites}=await chrome.storage.local.get(LC.defaults);
  const items=await Promise.all(sites.map(async host=>({host,allowed:await chrome.permissions.contains({origins:LC.patterns(host)})})));
  const list=$('sites'); list.replaceChildren();
  if(!items.length){const li=document.createElement('li');li.className='empty';li.textContent='尚未添加网站';list.append(li);}
  for(const {host,allowed} of items){
    const li=document.createElement('li'), name=document.createElement('span');
    name.className='host';name.textContent=host;li.append(name);
    const badge=document.createElement('span');badge.className='badge '+(allowed?'good':'warn');badge.textContent=allowed?'已授权':'未授权';li.append(badge);
    if(!allowed){
      const retry=document.createElement('button');retry.className='secondary';retry.textContent='授权';
      retry.onclick=()=>void add(host);li.append(retry);
    }
    const reset=document.createElement('button');reset.className='secondary';reset.textContent='重置位置';
    reset.onclick=async()=>{
      const data=await chrome.storage.local.get(null);
      const keys=Object.keys(data).filter(k=>k.startsWith('position:')&&LC.matchesHost(k.slice(9),host));
      if(keys.length)await chrome.storage.local.remove(keys);
      status('已重置 '+host+' 及其子域名的按钮位置。');
    };li.append(reset);
    const remove=document.createElement('button');remove.className='quiet';remove.textContent='删除';
    remove.onclick=async()=>{if(siteBusy)return;siteBusy=true;try{await msg({type:'removeSite',host});await renderSites();status('已删除网站授权；仍被其他白名单域名覆盖的网站不受影响。');}catch(e){status(e.message,true);}finally{siteBusy=false;}};li.append(remove);
    list.append(li);
  }
}
async function add(input) {
  if(siteBusy)return;siteBusy=true;$('addSite').disabled=true;
  try{
    const host=LC.normalizeSite(input);
    if(!await chrome.permissions.request({origins:LC.patterns(host)})){status('未授予网站访问权限。',true);return;}
    await msg({type:'addSite',host});$('siteInput').value='';await renderSites();
    status('已添加 '+host+'（包括其子域名）。若网页未显示按钮，请刷新页面。');
  }catch(e){status(e.message||String(e),true);}
  finally{siteBusy=false;$('addSite').disabled=false;}
}
$('siteForm').onsubmit=e=>{e.preventDefault();void add($('siteInput').value);};
async function renderFile() {
  currentHandle=await FileStore.get();
  let granted=false;
  if(currentHandle)try{granted=(await currentHandle.queryPermission({mode:'readwrite'}))==='granted';}catch{}
  $('fileName').textContent=currentHandle?.name||'尚未选择文件';
  $('fileStatus').textContent=currentHandle?(granted?'具有读写权限，可以追加链接。':'需要重新授予读写权限。'):'请选择已有文件或创建新文件。';
  $('fileBadge').className='badge '+(granted?'good':currentHandle?'warn':'');
  $('fileBadge').textContent=granted?'已授权':currentHandle?'待授权':'未设置';
  $('reauthorize').disabled=!currentHandle||granted||fileBusy;$('clearFile').disabled=!currentHandle||fileBusy;
  $('openFile').disabled=$('newFile').disabled=fileBusy;
}
const types=[{description:'文本文件 (TXT)',accept:{'text/plain':['.txt']}}];
async function setFile(create) {
  if(fileBusy)return;fileBusy=true;
  try {
    const h=create?await showSaveFilePicker({suggestedName:'Links.txt',types,excludeAcceptAllOption:true}):
      (await showOpenFilePicker({types,excludeAcceptAllOption:true,multiple:false,mode:'readwrite'}))[0];
    if(!h.name.toLowerCase().endsWith('.txt'))throw Error('请选择 .txt 文件。');
    if(await h.requestPermission({mode:'readwrite'})!=='granted')throw Error('未授予文件读写权限。');
    await FileStore.set(h);status('已绑定 '+h.name+'。原有文件内容不会被覆盖。');
  }catch(e){if(e.name!=='AbortError')status(e.message||String(e),true);}
  finally{fileBusy=false;await renderFile();}
}
$('openFile').onclick=()=>void setFile(false);
$('newFile').onclick=()=>void setFile(true);
$('reauthorize').onclick=async()=>{
  if(!currentHandle||fileBusy)return;fileBusy=true;
  try{const permission=await currentHandle.requestPermission({mode:'readwrite'});status(permission==='granted'?'文件已重新授权，请返回网页再次点击抓取。':'尚未获得读写权限。',permission!=='granted');}
  catch(e){status(e.message,true);}finally{fileBusy=false;await renderFile();}
};
$('clearFile').onclick=async()=>{if(fileBusy)return;await FileStore.clear();await renderFile();status('已取消绑定，原文件未删除。');};
for(const k of ['magnet','ed2k','dedup'])$(k).onchange=async()=>{await chrome.storage.local.set({[k]:$(k).checked});status('设置已保存。');};
$('resetPositions').onclick=async()=>{const data=await chrome.storage.local.get(null);await chrome.storage.local.remove(Object.keys(data).filter(k=>k.startsWith('position:')));status('已恢复所有按钮的默认位置。');};
chrome.permissions.onRemoved.addListener(()=>void renderSites());
addEventListener('focus',()=>{if(!fileBusy)void renderFile();});
(async()=>{try{const opts=await chrome.storage.local.get(LC.defaults);for(const k of ['magnet','ed2k','dedup'])$(k).checked=opts[k];await Promise.all([renderSites(),renderFile()]);}catch(e){status(e.message,true);}})();
