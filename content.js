(() => {
  // Dynamic injection may run twice when a previously opened tab is authorized.
  if (globalThis.__linkCollectorMounted) return;
  globalThis.__linkCollectorMounted = true;
  const host = location.hostname;
  const key = LC.siteKey(host);
  const margin = 8;
  let root, button, toast, position, drag, busy = false, timer, revision = 0;
  const request = msg => chrome.runtime.sendMessage(msg);
  const defaultPos = {x:1,y:0.5};
  function place() {
    if (!root || !button) return;
    const w = button.offsetWidth, h = button.offsetHeight;
    const xRange = Math.max(0, innerWidth - w - margin*2);
    const yRange = Math.max(0, innerHeight - h - margin*2);
    root.style.setProperty('left', Math.min(Math.max(0,innerWidth-w), margin + xRange * position.x)+'px','important');
    root.style.setProperty('top', Math.min(Math.max(0,innerHeight-h), margin + yRange * position.y)+'px','important');
    toast.classList.toggle('below', innerHeight - root.getBoundingClientRect().bottom > 100);
    toast.classList.toggle('left', root.getBoundingClientRect().left < innerWidth/2);
  }
  const clamp = n => Math.max(0,Math.min(1,n));
  function getPosition(x,y) {
    return {x:clamp((x-margin)/Math.max(1,innerWidth-button.offsetWidth-margin*2)),
      y:clamp((y-margin)/Math.max(1,innerHeight-button.offsetHeight-margin*2))};
  }
  function notify(message, fail=false, setup=false) {
    if (!toast) return;
    clearTimeout(timer);
    toast.replaceChildren();
    toast.append(document.createTextNode(message));
    toast.classList.toggle('error',fail);
    if (setup) {
      const link = document.createElement('button');
      link.type = 'button'; link.textContent = '打开设置';
      link.addEventListener('click',e => { e.stopPropagation(); request({type:'openSettings'}).catch(()=>{}); });
      toast.append(link);
    }
    toast.hidden = false;
    timer = setTimeout(()=>{if(toast) toast.hidden = true;},setup?6500:3000);
  }
  function collectLinks(opts) {
    const found = new Set();
    const add = (s,direct=false) => LC.extract(s,opts,direct).forEach(x=>found.add(x));
    // Walk the main document and open shadow roots. No network requests, no iframe injection.
    function scan(scope) {
      for (const el of scope.querySelectorAll('[href], input, textarea, [data-magnet], [data-ed2k], [data-clipboard-text]')) {
        if (el === root || el.closest('script,style,noscript,template')) continue;
        for (const attr of ['href','data-magnet','data-ed2k','data-clipboard-text']) {
          if (el.hasAttribute(attr)) add(el.getAttribute(attr),true);
        }
        if ((el.tagName === 'INPUT' && ['text','url','search','hidden'].includes(el.type)) || el.tagName === 'TEXTAREA') add(el.value,true);
      }
      // Join text inside inline elements using rendered text where available.
      const text = scope === document ? document.body?.innerText : scope.textContent;
      if (text) add(text);
      for (const el of scope.querySelectorAll('*')) if (el !== root && el.shadowRoot) scan(el.shadowRoot);
    }
    scan(document);
    return [...found];
  }
  async function collect() {
    if (busy || !button) return;
    busy = true; button.setAttribute('aria-busy','true');
    button.querySelector('span').textContent = '收集中…';
    try {
      const allowed = await request({type:'checkSite'});
      if (!allowed.ok) { unmount(); return; }
      const opts = await chrome.storage.local.get(LC.defaults);
      if (!LC.matchesSite(host,opts.sites)) { unmount(); return; }
      const links = collectLinks(opts);
      if (!links.length) { notify('当前页面未发现启用的链接类型。'); return; }
      const result = await request({type:'collect',links});
      if (!result.ok) notify(result.message || '保存失败',true,result.setup);
      else notify('已保存 '+result.added+' 条'+(result.duplicates?' · 跳过重复 '+result.duplicates+' 条':''));
    } catch (e) { notify('插件已更新或失去连接，请刷新页面。',true); }
    finally {
      busy = false;
      if (button) {button.removeAttribute('aria-busy'); button.querySelector('span').textContent = '抓取链接'; place();}
    }
  }
  function mount() {
    if (root?.isConnected) return;
    root = document.createElement('div');
    root.setAttribute('data-link-collector','');
    const shadow = root.attachShadow({mode:'closed'});
    root.style.cssText = 'all:initial!important;position:fixed!important;z-index:2147483647!important;display:block!important;width:max-content!important;height:max-content!important;margin:0!important;padding:0!important;pointer-events:auto!important;';
    const style = document.createElement('style');
    style.textContent = `
      :host{color-scheme:light;font:14px system-ui,sans-serif}
      #grab{display:flex;align-items:center;gap:8px;border:1px solid #ffffff40;border-radius:12px;background:#2259cc;color:#fff;box-shadow:0 4px 16px #182e6440;padding:10px 14px;font:600 13px system-ui,sans-serif;cursor:grab;white-space:nowrap;touch-action:none;user-select:none;outline-offset:3px}
      #grab:hover{background:#174bb7} #grab.dragging{cursor:grabbing} #grab[aria-busy=true]{opacity:.8}
      .grip{font-size:18px;line-height:1;opacity:.8}
      #toast{position:absolute;right:0;bottom:calc(100% + 8px);box-sizing:border-box;background:#153c2d;color:#fff;box-shadow:0 4px 15px #0003;border-radius:9px;padding:10px 12px;min-width:150px;width:max-content;max-width:min(260px,85vw);font:13px/1.5 system-ui,sans-serif;word-break:break-word}
      #toast.below{top:calc(100% + 8px);bottom:auto} #toast.left{left:0;right:auto} #toast.error{background:#942d33} #toast[hidden]{display:none}
      #toast button{display:block;margin-top:6px;border:1px solid #fff9;border-radius:5px;background:transparent;color:white;padding:4px 8px;cursor:pointer;font:inherit}
    `;
    button = document.createElement('button');
    button.id='grab'; button.type='button'; button.title='点击收集链接；按住拖动';
    button.setAttribute('aria-label','抓取链接（可拖动）');
    button.innerHTML='<b class="grip" aria-hidden="true">⠿</b><span>抓取链接</span>';
    toast = document.createElement('div'); toast.id='toast'; toast.hidden=true; toast.setAttribute('role','status');
    shadow.append(style,button,toast);
    document.documentElement.append(root);
    place();
    button.addEventListener('pointerdown',e=>{
      if(e.button!==0 || busy || drag) return;
      const r=root.getBoundingClientRect();
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,dx:e.clientX-r.left,dy:e.clientY-r.top,moved:false};
      button.setPointerCapture(e.pointerId);
      e.stopPropagation();
    });
    button.addEventListener('pointermove',e=>{
      if(!drag||drag.id!==e.pointerId) return;
      if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5) drag.moved=true;
      if(drag.moved){button.classList.add('dragging');position=getPosition(e.clientX-drag.dx,e.clientY-drag.dy);place();}
    });
    async function finish(e,cancelled=false){
      if(!drag||drag.id!==e.pointerId) return;
      const moved=drag.moved; drag=null;
      button.classList.remove('dragging');
      if(moved) {try{await chrome.storage.local.set({[key]:position});}catch{}}
      else if(!cancelled) void collect();
    }
    button.addEventListener('pointerup',e=>{e.stopPropagation();void finish(e);});
    button.addEventListener('pointercancel',e=>{void finish(e,true);});
    button.addEventListener('lostpointercapture',e=>{void finish(e,true);});
    // Keyboard or assistive-tech click; pointer click is already handled above.
    button.addEventListener('click',e=>{e.stopPropagation();e.preventDefault();if(e.detail===0 && e.isTrusted) void collect();});
  }
  function unmount() {clearTimeout(timer); root?.remove();root=button=toast=null;drag=null;}
  async function reconcile() {
    const seq=++revision;
    try {
      const data=await chrome.storage.local.get({...LC.defaults,[key]:defaultPos});
      if(seq!==revision)return;
      if(!LC.matchesSite(host,data.sites)) {unmount();return;}
      const allowed=await request({type:'checkSite'});
      if(seq!==revision)return;
      if(!allowed.ok){unmount();return;}
      if(!drag) {const p=data[key];position={x:Number.isFinite(p?.x)?clamp(p.x):1,y:Number.isFinite(p?.y)?clamp(p.y):.5};}
      mount();place();
    } catch {unmount();}
  }
  chrome.storage.onChanged.addListener((changes,area)=>{
    if(area==='local' && ('sites' in changes || key in changes || 'permissionRevision' in changes)) void reconcile();
  });
  addEventListener('resize',place);
  addEventListener('focus',()=>void reconcile());
  void reconcile();
})();
