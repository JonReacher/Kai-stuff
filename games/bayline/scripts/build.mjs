import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('..', import.meta.url)));
await mkdir('dist', { recursive: true });
const read = (path) => readFile(path, 'utf8');
const bundle = await build({
  entryPoints: ['src/app.js'],
  bundle: true,
  format: 'iife',
  minify: true,
  target: ['safari16', 'chrome105', 'firefox110'],
  write: false,
  legalComments: 'inline',
});
const dm = 'node_modules/@fontsource-variable/dm-sans/';
const font = await readFile(dm + 'files/dm-sans-latin-wght-normal.woff2');
const licenses = (await read('node_modules/three/LICENSE')) + '\n' + (await read(dm + 'LICENSE'));
const css = (await read('src/style.css')).replace('/*font*/', font.toString('base64'));
const page = (await read('src/index.html'))
  .replace('/*styles*/', () => css)
  .replace('/*bundle*/', () => bundle.outputFiles[0].text.replaceAll('</script', '<\\/script'))
  .replace('</body>', () => '<!--\n' + licenses + '\n-->\n</body>');
await writeFile('dist/index.html', page);
console.log('Built offline HTML (' + Math.ceil(Buffer.byteLength(page) / 1024) + ' KiB)');
