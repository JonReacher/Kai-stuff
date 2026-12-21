import {clamp,wrap} from './space.js'

// Game balance, in seconds. One trigger cycle is a shot or a short burst.
const rifle={burst:[2,4],interval:.125,pause:[.61,.96],capacity:24,reload:1.7,damage:15}
const pistol={burst:[1,1],interval:0,pause:[.38,.56],capacity:12,reload:1.45,damage:23}
const pump={burst:[1,1],interval:0,pause:[.96,1.22],capacity:6,reload:1.85,damage:32}
export const profiles={
 akm:{...rifle,interval:.14},m4a1:rifle,aug:rifle,scar:{...rifle,interval:.135},xm8:rifle,
 mac10:{...rifle,burst:[3,5],interval:.1,damage:12},
 m1897:pump,usp:pistol,usp_v2:pistol
}
export const reaction=.23
export function face(a,bearing,dt){
 const delta=wrap(bearing-a.yaw)
 // Limit both the turn speed and how far the last step can snap into place.
 a.yaw+=clamp(delta*(1-Math.exp(-15*dt)),-4.8*dt,4.8*dt)
 return Math.abs(wrap(bearing-a.yaw))<.085
}
export function nextShot(a){
 const rule=profiles[a.gunId]
 if(!a.burst){
  const [min,max]=rule.burst
  a.burst=Math.min(a.rounds,min+Math.floor(Math.random()*(max-min+1)))
  a.indexInBurst=0
 }
 a.rounds--;a.burst--
 if(a.rounds===0){
  a.reloadTime=rule.reload
  a.rounds=rule.capacity
  a.burst=0
  a.cool=0
 }else if(a.burst){
  a.cool=rule.interval
 }else{
  const [min,max]=rule.pause
  a.cool=min+Math.random()*(max-min)
 }
 // Carry small frame overruns into the next shot in this group only.
 if(a.burst)a.cool-=Math.min(a.late||0,rule.interval*.5)
 return a.indexInBurst++
}
