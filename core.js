/* Shared pure functions; no network or browser permissions. */
globalThis.LC = (() => {
  const defaults = { sites: [], magnet: true, ed2k: true, dedup: true };
  function normalizeSite(input) {
    const value = input.trim();
    if (!value || /\s|\*/.test(value)) throw Error('请输入有效的网站域名或 HTTP(S) 网址。');
    const u = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(value) ? value : 'https://' + value);
    if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password || !u.hostname || u.hostname.includes('%') || u.hostname.startsWith('['))
      throw Error('仅支持普通 HTTP(S) 域名或 IPv4 地址。');
    return u.hostname.toLowerCase().replace(/\.$/, '');
  }
  // Request exactly the schemes declared in optional_host_permissions.
  const isDomain = host => host.includes('.') && !/^\d+\.\d+\.\d+\.\d+$/.test(host);
  const patterns = host => ['http','https'].map(scheme => scheme + '://' + (isDomain(host) ? '*.' : '') + host + '/*');
  const matchesHost = (hostname, site) => {
    const h = hostname.toLowerCase();
    return h === site || (isDomain(site) && h.endsWith('.' + site));
  };
  const matchesSite = (hostname, sites) => sites.some(site => matchesHost(hostname, site));
  const siteKey = host => 'position:' + host;
  const isLink = s => typeof s === 'string' && !/[\r\n\u0000]/.test(s) &&
    (/^magnet:\?[^\s<>]+$/i.test(s) || /^ed2k:\/\/\|[^\r\n<>]+\|\/$/i.test(s));
  function extract(input, opts = defaults, direct = false) {
    const str = String(input || '').trim();
    const matches = [];
    if (direct && isLink(str)) matches.push(str);
    else {
      // ED2K filenames may contain spaces. Match until the protocol terminator.
      const re = /magnet:\?[^\s<>"'\x60]+|ed2k:\/\/\|[^\r\n<>"]*?\|\//gi;
      for (const m of str.matchAll(re)) {
        let s = m[0];
        if (/^magnet:/i.test(s)) {
          s = s.replace(/[，。；、！？）》】」』]+$/u, '');
          for (const [open, close] of [['(', ')'], ['[', ']'], ['{', '}']]) {
            while (s.endsWith(close) && s.split(close).length > s.split(open).length) s = s.slice(0,-1);
          }
        }
        if (isLink(s)) matches.push(s);
      }
    }
    return matches.filter(s => /^magnet:/i.test(s) ? opts.magnet : opts.ed2k);
  }
  function prepareAppend(existing, links, dedup) {
    const unique = [...new Set(links.filter(isLink))];
    const known = new Set(existing.split(/\r\n|\r|\n/).map(s => s.trim()).filter(Boolean));
    const added = dedup ? unique.filter(s => !known.has(s)) : unique;
    const eol = existing.includes('\r\n') ? '\r\n' : '\n';
    return {
      added: added.length, duplicates: unique.length - added.length,
      text: added.length ? (existing && !/[\r\n]$/.test(existing) ? eol : '') + added.join(eol) + eol : ''
    };
  }
  return {defaults, normalizeSite, patterns, matchesHost, matchesSite, siteKey, isLink, extract, prepareAppend};
})();
