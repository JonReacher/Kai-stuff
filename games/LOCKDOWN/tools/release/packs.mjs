import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {catalog} from './armory/catalog.mjs'
import {withFastIndices,packFiles} from './armory/detail.mjs'

// The standalone build uses inert, single-byte data blocks. In a hosted game
// the same module fetches only the selected packs, using content-hashed names.
async function loadGamePack(id) {
  const name=gamePackNames[id]
  const local=document.getElementById(name)
  if(!local){
    const response=await fetch('./assets/'+name+'.bin')
    if(!response.ok)throw Error('Missing asset pack '+id)
    return _0(new Uint8Array(await response.arrayBuffer()))
  }
  const raw=local.textContent
  if(Uint8Array.fromBase64)return _0(Uint8Array.fromBase64(raw))
  const binary=atob(raw), bytes=new Uint8Array(binary.length)
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i)
  return _0(bytes)
}

export function gamePacks(){
  const blocks=[],names={}
  function add(id,file,optimize=data=>data){
    const data=optimize(readFileSync(new URL(file,import.meta.url)))
    const hash=createHash('sha256').update(data).digest('hex').slice(0,12)
    const name=names[id]='pack-'+id+'-'+hash
    blocks.push('<script type="text/plain" id="'+name+'">'+data.toString('base64')+'</script>')
  }
  add('gear','armory/gear.bin')
  add('restaurant','restaurant/restaurant.bin',data=>packFiles({
    ...unzipSync(data),...unzipSync(readFileSync(new URL('restaurant/lighting.bin',import.meta.url)))
  }))
  add('house','house/house.bin')
  add('gym','gym/gym.bin')
  for(const {id} of catalog.guns)if(id!=='revolver')add(id,'armory/models/'+id+'.bin',withFastIndices)
  return {html:blocks.join(''),source:'const gamePackNames='+JSON.stringify(names)+';\n'+loadGamePack+'\n'}
}
