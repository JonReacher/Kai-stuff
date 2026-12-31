import fs from 'node:fs'
import vm from 'node:vm'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const read=p=>fs.readFileSync(p,'utf8').replaceAll('\r\n','\n')
const digest=b=>createHash('sha256').update(b).digest('hex')
const input=read(process.argv[2])
assert.equal(digest(input),'91861a0afd62030e621f74da2f7461198594010c04fc8198e731611c40b46e0b')
const patch=vm.runInNewContext(read('tools/release/patch.js')+'\nreplaceVisibility')
let out=patch(input,read('tools/release/visibility.js'))
assert.ok(out.includes('function Ch(scene,floor)'))
const parallel=vm.runInNewContext(read('tools/release/wire.js')+'\nparallelCPU')
out=parallel(out,read('tools/release/parallel.js'),fs.readFileSync('.release/bands.wasm').toString('base64'))
out=vm.runInNewContext(read('tools/release/support.js')+'\nsupportChanges')(out)
assert.equal(out.split('<script type="module">')[0],input.split('<script type="module">')[0])
assert.equal(out.split('<template id="licenses">')[1],input.split('<template id="licenses">')[1])
fs.writeFileSync('.release/before.html',out)
console.log(digest(out),Buffer.byteLength(out))
