'use strict';
const L = require('./_lib');
module.exports = async (req, res) => {
  const id = String((req.query && req.query.id) || new URL(req.url, 'http://x').searchParams.get('id') || '');
  if (!/^[A-Za-z0-9_-]{6,48}$/.test(id) || !L.dbReady()) { res.statusCode = 404; return res.end(); }
  try {
    const v = await L.cmd('GET', 'img:' + id); if (!v) { res.statusCode = 404; return res.end(); }
    const i = v.indexOf('|'), mime = v.slice(0, i), buf = Buffer.from(v.slice(i + 1), 'base64');
    res.statusCode = 200; res.setHeader('Content-Type', mime); res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable'); res.setHeader('Content-Length', buf.length); res.end(buf);
  } catch (e) { res.statusCode = 500; res.end(); }
};
