importScripts('core.js', 'file-store.js');
const REG = 'link-collector-pages';
let queue = Promise.resolve();
const serial = fn => {
  const job = queue.then(fn);
  queue = job.catch(() => {});
  return job;
};
const settings = () => chrome.storage.local.get(LC.defaults);
async function authorizedSites() {
  const {sites} = await settings();
  const allowed = [];
  for (const host of sites) if (await chrome.permissions.contains({origins:LC.patterns(host)})) allowed.push(host);
  return allowed;
}
async function refreshRegistration(inject = false) {
  const sites = await authorizedSites();
  const matches = sites.flatMap(LC.patterns);
  const old = await chrome.scripting.getRegisteredContentScripts({ids:[REG]});
  if (matches.length) {
    const spec = {id:REG, matches, js:['core.js','content.js'], runAt:'document_idle', allFrames:false, persistAcrossSessions:true};
    if (old.length) await chrome.scripting.updateContentScripts([spec]);
    else await chrome.scripting.registerContentScripts([spec]);
  } else if (old.length) await chrome.scripting.unregisterContentScripts({ids:[REG]});
  if (inject && matches.length) {
    const tabs = await chrome.tabs.query({url:matches});
    await Promise.allSettled(tabs.map(t => chrome.scripting.executeScript({target:{tabId:t.id}, files:['core.js','content.js']})));
  }
}
const sync = () => serial(() => refreshRegistration(true)).catch(console.warn);
chrome.runtime.onInstalled.addListener(sync);
chrome.runtime.onStartup.addListener(sync);
chrome.permissions.onAdded.addListener(sync);
chrome.permissions.onRemoved.addListener(() => { void chrome.storage.local.set({permissionRevision:Date.now()}); sync(); });
chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());
function fromOptions(sender) {
  return sender.id === chrome.runtime.id && sender.url === chrome.runtime.getURL('options.html');
}
async function fromAllowedPage(sender) {
  if (sender.id !== chrome.runtime.id || sender.frameId !== 0 || !sender.tab || !sender.url) return false;
  try { const u = new URL(sender.url); return ['http:','https:'].includes(u.protocol) && LC.matchesSite(u.hostname, await authorizedSites()); }
  catch { return false; }
}
async function append(links) {
  const handle = await FileStore.get();
  if (!handle) return {ok:false, setup:true, message:'尚未选择 TXT 文件，请打开设置。'};
  let stream;
  try {
    if (await handle.queryPermission({mode:'readwrite'}) !== 'granted')
      return {ok:false, setup:true, message:'文件授权已失效，请在设置中重新授权。'};
    const file = await handle.getFile();
    const bytes = new Uint8Array(await file.arrayBuffer());
    if ((bytes[0]===255 && bytes[1]===254) || (bytes[0]===254 && bytes[1]===255) || bytes.includes(0))
      return {ok:false, setup:true, message:'文件不是 UTF-8 文本，请另存为 UTF-8 或选择新 TXT。'};
    let existing;
    try { existing = new TextDecoder('utf-8',{fatal:true}).decode(bytes); }
    catch { return {ok:false, setup:true, message:'文件编码不是 UTF-8，请另存为 UTF-8。'}; }
    const opts = await settings();
    const filtered = links.filter(s => LC.isLink(s) && (/^magnet:/i.test(s) ? opts.magnet : opts.ed2k));
    const result = LC.prepareAppend(existing, filtered, opts.dedup);
    if (result.added) {
      stream = await handle.createWritable({keepExistingData:true});
      await stream.seek(file.size);
      await stream.write(result.text);
      await stream.close();
      stream = null;
    }
    return {ok:true, ...result, text:undefined};
  } catch (e) {
    if (stream) try { await stream.abort(); } catch {}
    if (['NotAllowedError','SecurityError','NotFoundError'].includes(e.name))
      return {ok:false, setup:true, message:'无法访问文件，请重新授权或选择文件。'};
    return {ok:false, message:'写入失败：' + (e.message || e.name || '未知错误')};
  }
}
chrome.runtime.onMessage.addListener((msg,sender,reply) => {
  if (!msg || !['addSite','removeSite','checkSite','collect','openSettings'].includes(msg.type)) return;
  serial(async () => {
    if (msg.type === 'addSite' || msg.type === 'removeSite') {
      if (!fromOptions(sender)) throw Error('无权修改网站设置');
      const host = LC.normalizeSite(msg.host);
      const opts = await settings();
      if (msg.type === 'addSite') {
        if (!await chrome.permissions.contains({origins:LC.patterns(host)})) throw Error('未授予网站权限');
        opts.sites = [...new Set([...opts.sites,host])];
      } else {
        opts.sites = opts.sites.filter(s => s !== host);
      }
      await chrome.storage.local.set({sites:opts.sites});
      await refreshRegistration(msg.type === 'addSite');
      if (msg.type === 'removeSite') {
        // Remove both the new wildcard grant and legacy exact-host grant.
        await chrome.permissions.remove({origins:LC.patterns(host)});
        await chrome.permissions.remove({origins:['http://'+host+'/*','https://'+host+'/*']});
        const data = await chrome.storage.local.get(null);
        const keys = Object.keys(data).filter(k => k.startsWith('position:') &&
          LC.matchesHost(k.slice(9), host) && !LC.matchesSite(k.slice(9),opts.sites));
        if (keys.length) await chrome.storage.local.remove(keys);
        // A child may have inherited the parent's grant; refresh after revocation.
        await refreshRegistration(false);
      }
      return {ok:true};
    }
    const allowed = await fromAllowedPage(sender);
    if (msg.type === 'checkSite') return {ok:allowed};
    if (!allowed) return {ok:false,message:'此网站未授权。'};
    if (msg.type === 'openSettings') { await chrome.runtime.openOptionsPage(); return {ok:true}; }
    if (!Array.isArray(msg.links) || !msg.links.length) return {ok:true, added:0, duplicates:0};
    return append(msg.links);
  }).then(reply, e => reply({ok:false,message:e.message || String(e)}));
  return true;
});
