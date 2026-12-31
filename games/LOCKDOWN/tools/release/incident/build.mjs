import fs from 'node:fs'
import {patchAudio} from './audio.mjs'
import {patchMission} from './mission.mjs'
import {patchReplay,patchRetry} from './replay.mjs'
import {patchSurrender} from './surrender.mjs'
import {patchTutorial} from './tutorial.mjs'

const html=fs.readFileSync('.release/laptop.html','utf8')
const opening='<script type="module">'
const start=html.indexOf(opening)+opening.length
const end=html.indexOf('</script>',start)
if(start<opening.length || end<=start)throw Error('Missing laptop module')
let program=html.slice(start,end)
for(const patch of [patchAudio,patchSurrender,patchMission,patchTutorial,patchReplay,patchRetry])program=patch(program)
program=program.replaceAll('\r\n','\n')
if(/<\/script/i.test(program))throw Error('Unexpected script terminator')
fs.writeFileSync('.release/incident.html',html.slice(0,start)+program+html.slice(end))
