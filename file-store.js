/* File handles live in the extension's own IndexedDB, not on the website. */
globalThis.FileStore = (() => {
  const open = () => new Promise((resolve, reject) => {
    const r = indexedDB.open('link-collector-files', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('handles');
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  async function op(mode, action) {
    const db = await open();
    try {
      return await new Promise((resolve, reject) => {
        const t = db.transaction('handles', mode);
        const r = action(t.objectStore('handles'));
        t.oncomplete = () => resolve(r.result);
        t.onabort = t.onerror = () => reject(t.error || r.error || Error('文件设置保存失败'));
      });
    } finally { db.close(); }
  }
  return {
    get: () => op('readonly', s => s.get('target')),
    set: h => op('readwrite', s => s.put(h, 'target')),
    clear: () => op('readwrite', s => s.delete('target'))
  };
})();
