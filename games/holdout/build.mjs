import { build } from 'esbuild'
import { readFileSync as read, mkdirSync, writeFileSync } from 'node:fs'
const bundled = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  write: false,
  minify: true,
  legalComments: 'inline',
  target: 'es2020',
  format: 'iife',
})
const uri = (mime, path) => 'data:' + mime + ';base64,' + read(path).toString('base64')
let css = read('src/style.css', 'utf8')
for (const [font, weight] of [
  ['anton', 400],
  ['barlow-condensed', 600],
  ['barlow-condensed', 700],
  ['ibm-plex-mono', 500],
]) {
  const file = 'node_modules/@fontsource/' + font + '/files/' + font + '-latin-' + weight + '-normal.woff2'
  css =
    '@font-face{font-family:' +
    font +
    ';font-weight:' +
    weight +
    ';src:url(' +
    uri('font/woff2', file) +
    ')}' +
    css
}
const licenses = ['three', '@fontsource/anton', '@fontsource/barlow-condensed', '@fontsource/ibm-plex-mono']
  .map((p) => p + '\n' + read('node_modules/' + p + '/LICENSE', 'utf8'))
  .join('\n\n')
const html = read('src/template.html', 'utf8')
  .replace('/* styles */', () => css.replace('ridge.png', uri('image/png', 'assets/ridge.png')))
  .replace('/* script */', () => bundled.outputFiles[0].text.replaceAll('</script', '<\\/script'))
  .replace('<!-- licenses -->', () => '<!--\n' + licenses + '\n-->')
mkdirSync('dist', { recursive: true })
writeFileSync('dist/Holdout.html', html)
console.log('Built dist/Holdout.html (' + (html.length / 1048576).toFixed(2) + ' MB)')
