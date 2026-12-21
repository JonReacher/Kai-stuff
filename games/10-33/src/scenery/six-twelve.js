import * as THREE from 'three'
import { group, box, batch, label, panel, glow, texture, randomStream } from './paint.js'
import { CollisionWorld } from '../collision.js'
import { siren } from '../models/store-materials.js'
import { Hinges } from '../doors.js'
import { cruiser } from './cruiser.js'

const at = (x, z, y = .125) => new THREE.Vector3(x, y, z)

function detailShop(root) {
  const shop = group(root)
  const teal = 0xc3c2a2, rose = 0xd6381a
  for (const [y, ink] of [[4.04, teal], [4.2, rose], [5.13, teal]]) {
    box(shop, ink, 4.21, y, -13.58, 13.6, .08, .08)
    for (const x of [.5, 8]) glow(shop, ink, x, y, -13.42, 9, 1.1, .4)
  }
  panel(shop, label('6 TWELVE', '#fff4d4', '#143835'), 4.47, 4.64, -13.44, 4.45, .83)
  panel(shop, label('OPEN', '#ff5261', '#330d34'), 4.12, 2.36, -14.08, 1.43, .54)
  glow(shop, rose, 4.12, 2.36, -13.96, 3, 1.544)
  panel(shop, label('ICE', '#0d5299'), -1.05, 1.36, -13.26, 1.61, .66)
  panel(shop, label('24 HOURS', '#102849', '#ffe38b'), 8.83, 2.3, -14.08, 2.16, .55)
  panel(shop,label('RECEIVING   /   06', '#31383d','#ead8ac'), 7.3,2.12,-28.35,2.01,.42)
  panel(shop,label('EXIT', '#aaffdb','#004333'),10.17,2.8,-27.45,.68,.27,-Math.PI/2)
  for (const x of [2.6,7.9]) {
    box(shop,0xffe2ac,x,2.98,-26.3,1.9,.065,.28)
    glow(shop,0xffca72,x,2.85,-26.3,4.2,2.2,.26)
  }
  for (const x of [1, 6.9, 9.7]) {
    glow(shop, 0xffb35b, x, 2.78, -15.1, 6.6, 4.67, .29)
  }
  for (const z of [-15.88,-19.33,-22.76]) {
    for (let y = 0; y < 3; y++) {
      box(shop, 0x8a724e, 6.17, .128, z + y*.118, .88, .005, .059)
    }
  }
  const random = randomStream(31)
  const drinks = texture(256, 576, ctx => {
    ctx.scale(4,4)
    ctx.fillStyle = '#101a28'
    ctx.fillRect(0,0,64,144)
    for (let i = 0; i < 5; i++) {
      for (let j = 0; j < 7; j++) {
        const x = 1 + j * 9, y = 4 + i * 28
        ctx.fillStyle = ['#85332b','#29453e','#8c6335','#34455a'][random()*4|0]
        ctx.fillRect(x,y+5,7,17)
        ctx.fillRect(x+2,y,3,7)
        ctx.fillStyle = '#ffebca'
        ctx.fillRect(x,y+10,7,4)
        ctx.fillRect(x+1,y+6,1,11)
      }
      ctx.fillStyle = '#91a8b9'
      ctx.fillRect(0,26+i*28,64,2)
    }
  })
  panel(shop, label('COLD BEER   •   SOFT DRINKS', '#e4e4ce','#263535'), -1.27,2.99,-18.84,6.78,.48, Math.PI/2)
  for (const [x,word] of [[1,'GROCERIES'],[5.14,'COLD DRINKS']]) {
    panel(shop,label(word, '#ede0bf', '#572621'),x,2.93,-24.52,3.9,.47)
  }
  panel(shop,label('CHECKOUT', '#efe9dc','#22382e'),9.71,2.61,-19.91,1.8,.38, -Math.PI/2)
  for (let i = 0; i < 7; i++) {
    panel(shop, drinks, -1.28, 1.47, -15.68-i, .96, 2.21, Math.PI/2)
    box(shop, 0xd8ffff, -1.26, 2.61, -15.68-i, .06, .052, .94)
  }
  for (const x of [-1.2,12.83]) {
    for (const z of [1.21,6.63]) {
      for (const side of [-1, 1]) {
        const yaw = side * Math.PI/2
        panel(shop, label('6 TWELVE','#dfffe3','#15666a'), x+side*.43, 2.44, z, 1.03,.35,yaw)
        panel(shop, label('$1.09','#8affcf','#192432'), x+side*.44, 1.68, z,.82,.34,yaw)
      }
      for (const offset of [-1.25,1.25]) {
        box(shop, 0xffbf44, x, .59, z+offset,.175,1.1,.18)
        box(shop, 0x1b1732, x, .79, z+offset,.185,.153,.19)
      }
    }
  }
  batch(shop)
}

// Coordinates refer to the assembled Gas_station export, in meters, Y up.
// Keep the movable glass door out of the static triangle hierarchy.
export function sixTwelve(root) {
  const doors = new Hinges(), leaves = new Map()
  for (const mesh of [...root.children]) {
    const id = mesh.userData.door
    if (!id) continue
    if (!leaves.has(id)) leaves.set(id,new THREE.Group())
    leaves.get(id).add(mesh)
  }
  const patrol = cruiser(root)
  patrol.object.position.set(2.48, 0, -6.25)
  const solid = new THREE.Group()
  box(solid, 0, 2.48, .75, -6.25, 2.12, 1.52, 5.42, patrol.object.rotation.y)
  for (const x of [-1.2,12.83]) for (const z of [1.21,6.63]) {
    for (const side of [-1,1]) box(solid,0,x,.59,z+side*1.25,.18,1.1,.18)
  }
  // Exclude decorative meshes from the collision bake.
  root.remove(patrol.object)
  root.add(solid)
  const world = new CollisionWorld(root)
  root.remove(solid)
  root.add(patrol.object)
  for (const [id,leaf] of leaves) {
    doors.add(root,leaf,id)
    if (id==='Door') panel(leaf, label('STAFF ONLY', '#f5e7c8', '#181432'), 8.4, 1.97, -24.52, .82, .22)
  }
  world.doors = doors
  detailShop(root)
  return {
    world, spawn: at(6.18, -2.9, 0), focus: at(6.18,-17.6,0),
    pickups: [at(2.4,-13.68,1.037), at(7.97,-17.47,1.244), at(6.35,-23.94,1.18), at(9.88,-21.59,1.239)],
    people: [at(7.02,-16.97), at(2.7,-19.23), at(6.64,-21.55), at(2.64,-22.7), at(7.5,-26.53)],
    roles: [['wary','nervous'],null,null,['aggressive','volatile'],['wary','defiant']],
    patrolAxis: new THREE.Vector3(1,0,0),
    animate(time, dt, feet) {
      patrol.animate(time)
      siren.value = .5+.5*Math.sin(time*6)
    },
  }
}
