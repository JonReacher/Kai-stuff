import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const text = (path) => readFile(path, 'utf8');
const fontDir = 'node_modules/@fontsource-variable/outfit/';
const font = await readFile(fontDir + 'files/outfit-latin-wght-normal.woff2');
const license = await text(fontDir + 'LICENSE');
const css = (await text('src/style.css')).replace(
  'outfit.woff2',
  'data:font/woff2;base64,' + font.toString('base64')
);
const page = (await text('src/index.html'))
  .replace('/* CSS */', () => css)
  .replace('<!-- FONT -->', () => '<!--\n' + license + '\n-->');
await mkdir('dist', { recursive: true });
async function bundle(test = false) {
  const result = await build({
    entryPoints: ['src/app.js'],
    bundle: true,
    format: 'iife',
    target: 'es2019',
    write: false,
    charset: 'utf8',
    define: { __TEST__: test ? 'true' : 'false' },
    minify: !test,
  });
  const script = result.outputFiles[0].text.replaceAll('</script', '<\\/script');
  const html = page.replace('/* JS */', () => script);
  await writeFile(test ? 'dist/test.html' : 'dist/index.html', html);
  if (!test) {
    await writeFile('Bayline.html', html);
    console.log('Offline game built (' + Math.ceil(Buffer.byteLength(html) / 1024) + ' KiB)');
  }
}
await bundle();
if (process.argv.includes('--test')) await bundle(true);
