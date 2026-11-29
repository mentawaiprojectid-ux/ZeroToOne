'use strict';
const L = require('./_lib');
module.exports = async (req, res) => {
  if (req.method !== 'GET') return L.send(res, 405, { error: 'method' });
  if (!L.dbReady()) return L.send(res, 503, { error: 'db' });
  try {
    const s = await L.getSite(); if (!s) return L.send(res, 200, { empty: true });
    let recent = [];
    const sc = s.social || {};
    if (sc.enabled !== false) {
      const ids = await L.cmd('ZREVRANGE', 'zto:ord', 0, 39);
      if (ids && ids.length) {
        const vals = await L.cmd('MGET', ...ids.map((i) => 'ord:' + i));
        const since = Date.now() - (Number(sc.days) || 14) * 86400e3;
        recent = (vals || []).filter(Boolean).map((v) => JSON.parse(v)).filter((o) => o.status === 'selesai' && o.pub && (o.doneAt || o.ts) > since)
          .slice(0, 8).map((o) => ({ who: L.mask(o.nama), prod: o.prodName, ts: o.doneAt || o.ts }));
      }
    }
    L.send(res, 200, L.publicSite(s, recent), { 'Cache-Control': 'public, s-maxage=15, stale-while-revalidate=60' });
  } catch (e) { L.send(res, 500, { error: 'server' }); }
};
