#!/usr/bin/env node
'use strict';
/* HEAD-check every PDF in the routing catalog (EN and FR). Exit 1 if any link is dead. */
const { CATALOG } = require('../lib/routing');

async function head(url) {
  try {
    const res = await fetch(url, { method: 'HEAD', redirect: 'follow' });
    return res.status;
  } catch (e) {
    return `ERR ${e.message}`;
  }
}

(async () => {
  let bad = 0;
  for (const [key, entry] of Object.entries(CATALOG)) {
    for (const [lang, url] of [['en', entry.url], ['fr', entry.urlFr]]) {
      if (!url) continue;
      const status = await head(url);
      const ok = status === 200;
      if (!ok) bad++;
      console.log(`${ok ? 'OK ' : 'BAD'} ${key.padEnd(18)} ${lang} ${status} ${url}`);
    }
  }
  console.log(bad ? `\n${bad} broken link(s)` : '\nAll PDF links resolve.');
  process.exit(bad ? 1 : 0);
})();
