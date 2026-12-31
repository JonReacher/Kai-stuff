import fs from 'node:fs'
import {patchCPU} from './cpu.mjs'
import {patchVideo} from './video.mjs'
import {patchLighting} from './lighting.mjs'
import {patchSky} from './sky.mjs'

const input = fs.readFileSync('.release/smooth.html', 'utf8')
const tag = '<script type="module">'
const start = input.indexOf(tag) + tag.length
const end = input.indexOf('</script>', start)
if (start < tag.length || end <= start) throw Error('Missing game module')

let source = input.slice(start, end)
for (const patch of [patchCPU, patchVideo, patchLighting, patchSky]) source = patch(source)
// Function.toString() retains source line endings, even on Windows.
source = source.replaceAll('\r\n', '\n')
if (source.includes('</script>')) throw Error('Unexpected script terminator')
fs.writeFileSync('.release/laptop.html', input.slice(0,start) + source + input.slice(end))
