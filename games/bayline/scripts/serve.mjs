import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import './build.mjs';
createServer(async (req, res) => {
  if (!['/', '/index.html'].includes(req.url.split('?')[0])) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(await readFile('dist/index.html'));
}).listen(3000, '0.0.0.0', () => console.log('Bayline running on port 3000'));
