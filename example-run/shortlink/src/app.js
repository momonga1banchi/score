// @ts-check
const http = require('node:http');
const { createLink } = require('./services/linkStore');

const MAX_BODY_BYTES = 16 * 1024;

/** ルーティングとHTTP境界だけを担う。業務ルールは services/ に置く。 */
function createApp() {
  return http.createServer((req, res) => {
    const send = (status, payload, headers = {}) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers });
      res.end(JSON.stringify(payload));
    };
    if (req.method === 'GET' && req.url === '/health') {
      return send(200, { status: 'ok' });
    }
    if (req.method === 'POST' && req.url === '/links') {
      let raw = '';
      let aborted = false;
      req.on('data', (chunk) => {
        raw += chunk;
        if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) {
          aborted = true;
          send(400, { error: 'request body too large' });
          req.destroy();
        }
      });
      req.on('end', () => {
        if (aborted) return;
        let body;
        try {
          body = JSON.parse(raw === '' ? '{}' : raw);
        } catch {
          return send(400, { error: 'invalid JSON body' });
        }
        try {
          const { code } = createLink(body.url);
          return send(201, { code, shortUrl: `/${code}` });
        } catch (err) {
          if (err instanceof TypeError) return send(400, { error: err.message });
          return send(500, { error: 'internal error' });
        }
      });
      return;
    }
    return send(404, { error: 'not found' });
  });
}

module.exports = { createApp };
