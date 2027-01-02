import {patchRagdoll} from './ragdoll.mjs'
import {patchGym} from '../gym/build.mjs'
import {patchHouse} from '../house/build.mjs'
import fs from 'node:fs'
import {gamePacks} from '../packs.mjs'
import {patchAudio} from './audio.mjs'
import {patchBallistics} from './ballistics.mjs'
import {patchWounds} from './wounds.mjs'
import {patchFlash} from './flash.mjs'
import {patchDisplays} from './displays.mjs'
import {patchMission} from './mission.mjs'
import {patchReplay,patchRetry} from './replay.mjs'
import {patchSurrender} from './surrender.mjs'
import {patchTutorial} from './tutorial.mjs'
import {patchArmory} from '../armory/build.mjs'
import {patchView} from '../armory/view.mjs'
import {patchSupplied} from '../armory/supplied.mjs'
import {patchRestaurant} from '../restaurant/build.mjs'
import {patchRestaurantSpace} from '../restaurant/space.mjs'
import {patchRestaurantScene} from '../restaurant/scene.mjs'
import {patchAim} from '../aim/build.mjs'
import {patchGraphics} from '../graphics/build.mjs'

const html=fs.readFileSync('.release/laptop.html','utf8')
const opening='<script type="module">'
const start=html.indexOf(opening)+opening.length
const end=html.indexOf('</script>',start)
if(start<opening.length || end<=start)throw Error('Missing laptop module')
let program=html.slice(start,end)
for(const patch of [patchAudio,patchSurrender,patchMission,patchTutorial,patchReplay,patchRetry,patchRestaurant,patchRestaurantSpace,patchArmory,patchView,patchSupplied,patchRestaurantScene,patchAim,patchBallistics,patchWounds,patchFlash,patchDisplays,patchGraphics,patchHouse,patchRagdoll,patchGym])program=patch(program)
program=program.replaceAll('\r\n','\n')
if(/<\/script/i.test(program))throw Error('Unexpected script terminator')
const packs=gamePacks()
fs.writeFileSync('.release/incident.html',html.slice(0,start-opening.length)+packs.html+opening+packs.source+program+html.slice(end))
