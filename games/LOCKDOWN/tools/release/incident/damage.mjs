// Multipliers from damage-map.svg. Roll per contact, round only after
// combining a shell. A head hit bypasses armor and difficulty scaling.
export const damageBands={
  neck:[1.65,1.85],torso:[.95,1.05],
  upperArm:[.7,.8],forearm:[.55,.65],hand:[.35,.45],
  upperLeg:[.7,.8],lowerLeg:[.55,.65],foot:[.35,.45]
}

export function zoneDamage(zone,base,random=Math.random){
  if(zone==='head')return Infinity
  const [min,max]=damageBands[zone]
  return base*(min+(max-min)*random())
}

// Use the same barycentric weights as the animated skin. Sum influences
// by region so several finger bones or spine joints count together.
export function meshZone(actor,hit,headHit,neckHit){
  if(actor.gear&&hit.object?.parent===actor.gear)return 'torso'
  if(headHit(actor,hit))return 'head'
  if(neckHit(actor,hit))return 'neck'
  if(!actor.model?.geometry?.attributes.skinWeight)return 'torso'
  const {skinIndex,skinWeight}=actor.model.geometry.attributes
  const {bones}=actor.model.skeleton
  const weights={}
  for(const [i,v] of [hit.face.a,hit.face.b,hit.face.c].entries()){
    for(let j=0;j<4;j++){
      const weight=hit.barycoord.getComponent(i)*skinWeight.getComponent(v,j)
      if(!weight)continue
      const name=bones[skinIndex.getComponent(v,j)].name.replace(/^(Left|Right)/,'')
      const zone=name.startsWith('Hand')?'hand':/^(Foot|Toe)/.test(name)?'foot':
        name==='ForeArm'?'forearm':name==='Arm'?'upperArm':
        name==='UpLeg'?'upperLeg':name==='Leg'?'lowerLeg':'torso'
      weights[zone]=(weights[zone]||0)+weight
    }
  }
  return Object.keys(weights).reduce((best,key)=>weights[key]>(weights[best]||0)?key:best,'torso')
}

// The first-person officer has no world mesh. Use the map's proportions
// within the current standing, crouching or downed collision envelope.
export function bodyZone(origin,dir,limit,x,z,bottom,top){
  const flat=dir.x*dir.x+dir.z*dir.z
  if(flat<1e-8||top<=bottom)return null
  const along=((x-origin.x)*dir.x+(z-origin.z)*dir.z)/flat
  if(along<0||along>limit)return null
  const height=(origin.y+dir.y*along-bottom)/(top-bottom)
  const lateral=Math.hypot(origin.x+dir.x*along-x,origin.z+dir.z*along-z)
  if(height<0||height>1||lateral>=(height>.84?.15:.245))return null
  if(height>.888)return 'head'
  if(height>.84)return 'neck'
  if(lateral>.155&&height>.395){
    if(height>.63)return 'upperArm'
    return height>.48?'forearm':'hand'
  }
  if(height>.475)return 'torso'
  if(height>.265)return 'upperLeg'
  return height>.065?'lowerLeg':'foot'
}
