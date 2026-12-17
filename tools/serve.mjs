// Tiny static file server for the engine (ES modules need http, not file://).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.png': 'image/png' };
export function serve(root, port = 0) {
  return new Promise((res) => {
    const srv = http.createServer((req, rsp) => {
      const p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
      if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); rsp.end(); return; }
      rsp.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' });
      fs.createReadStream(p).pipe(rsp);
    });
    srv.listen(port, '127.0.0.1', () => res({ port: srv.address().port, close: () => srv.close() }));
  });
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const { port } = await serve(path.resolve('.'), +(process.argv[2] || 8080));
  console.log(`preview: http://127.0.0.1:${port}/preview.html?film=ashtray`);
}
