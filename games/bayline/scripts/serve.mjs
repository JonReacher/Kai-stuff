import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const port = Number(process.env.PORT) || 3000;
createServer(async (req, res) => {
  const file = req.url.split('?')[0];
  if (!['/', '/index.html', '/Bayline.html', '/Bayline.apk'].includes(file)) {
    res.writeHead(404).end();
    return;
  }
  const apk = file === '/Bayline.apk';
  try {
    const body = await readFile(apk ? 'Bayline.apk' : 'dist/index.html');
    res.writeHead(200, {
      'Content-Type': apk ? 'application/vnd.android.package-archive' : 'text/html; charset=utf-8',
      'Cache-Control': 'no-cache',
      'Content-Length': body.length,
    });
    res.end(body);
  } catch {
    res.writeHead(404).end('Build the requested file first.');
  }
}).listen(port, '0.0.0.0', () => console.log('Bayline running on port ' + port));
