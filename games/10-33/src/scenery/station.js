import * as THREE from 'three'
import { group, box, batch, glow, panel, label, cable, randomStream, texture } from './paint.js'
import { Hinges } from '../doors.js'
import { cruiser } from './cruiser.js'
import { roadside, wetRoad } from './night.js'

const red = 0xf52938, cream = 0xffedca, steel = 0x58516a, night = 0x151835
const random = randomStream(654)
const stock = [0xd04241, 0xffbb4f, 0x3868a2, 0x438a87, 0xeda56d, 0xefe1b2]

function shelf(parent, x, z, width, rows = 3) {
  const fixture = group(parent, x, 0, z)
  box(fixture, steel, 0, .25 * rows, 0, width, .49 * rows, .53)
  for (let row = 0; row < rows; row++) {
    const y = .13 + row * .48
    box(fixture, 0xc9b49b, 0, y, 0, width, .105, .83)
    for (let i = .16; i < width; i += .26) {
      const height = .21 + random() * .17
      const color = stock[Math.floor(random() * stock.length)]
      box(fixture, color, i - width / 2, y + .05 + height / 2, 0, .226, height, .703)
      box(fixture, 0xffdba2, i - width / 2, y + .16, 0, .229, .065, .711)
    }
  }
  box(fixture, 0xcabc9d, 0, rows * .49 + .08, 0, width, .092, .84)
}

function store(parent, solid) {
  const shop = group(parent, 0, 0, -6)
  const floor = texture(128, 128, ctx => {
    for (let i = 0; i < 128; i += 8) for (let j = 0; j < 128; j += 8) {
      ctx.fillStyle = ((i + j) / 8) % 2 ? '#998786' : '#c2aa95'
      ctx.fillRect(i, j, 8, 8)
    }
  })
  panel(shop, floor, 0, .025, -3.5, 16, 7).rotation.x = -Math.PI / 2
  for (const side of [-1,1]) {
    box(shop,0xdbb98a,side*4.32,1.7,-7,7.36,3.4,.22)
    solid(side*4.32,1.7,-13,7.36,3.4,.22)
    box(shop,0x75514d,side*3,1.7,-8.91,.19,3.4,3.82)
    solid(side*3,1.7,-14.91,.19,3.4,3.82)
  }
  box(shop,0xdbb98a,0,1.7,-10.82,6,3.4,.19)
  solid(0,1.7,-16.82,6,3.4,.19)
  box(shop,0x734c46,0,-.09,-8.92,6,.19,3.82)
  solid(0,-.09,-14.92,6,.19,3.82)
  box(shop,0xaa8a7e,0,3.27,-8.92,6,.16,3.82)
  box(shop,cream,0,3.16,-8.92,2.1,.07,.37)
  shelf(shop,-2,-10.27,1.59,4)
  solid(-2,1,-16.27,1.59,2,.88)
  for (const side of [-1, 1]) {
    box(shop, 0xcc956b, side * 8, 1.7, -3.5, .2, 3.4, 7)
    solid(side * 8, 1.7, -9.5, .2, 3.4, 7)
    solid(side * 4.51, 1.52, -6, 7.04, 3.05, .19)
    box(shop, 0x854958, side * 4.51, .33, 0, 7.04, .66, .23)
    box(shop, 0xc17c68, side * 4.51, .645, 0, 7.04, .083, .27)
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(6.96, 2.32), new THREE.MeshBasicMaterial({
      color: 0xffcb72, transparent: true, opacity: .19, depthWrite: false, side: THREE.DoubleSide,
    }))
    pane.position.set(side * 4.51, 1.86, 0)
    shop.add(pane)
    for (let i = 1; i <= 8; i += 1.75) box(shop, night, i * side, 1.8, .024, .101, 2.73, .15)
    box(shop, 0x29304a, side, 1.36, 0, .18, 2.72, .23)
    for (const z of [-2.3, -5.02]) {
      box(shop, 0xfffddc, side * 3.7, 3.02, z, 5.69, .074, .33)
      glow(shop, 0xffb452, side * 3.7, 2.33, z, 8, 5, .29)
    }
    shelf(shop, side * 4, -6.33, 6.62, 5)
  }
  shelf(shop, 4.1, -2.9, 4.32)
  shelf(shop, -4.9, -4.18, 3.48, 2)
  solid(4.1, .811, -8.9, 4.32, 1.623, .84)
  solid(-4.9, .56, -10.18, 3.48, 1.12, .84)
  for (const x of [-4, 4]) solid(x, 1.3, -12.33, 6.62, 2.6, .86)
  box(shop, 0x814642, -4, .49, -1.82, 4.3, .98, .81)
  box(shop, 0xf1c494, -4, 1.015, -1.82, 4.45, .106, .94)
  solid(-4, .53, -7.82, 4.45, 1.07, .94)
  box(shop, steel, -4.1, 1.25, -1.82, .62, .42, .49)
  box(shop, 0x8ffebf, -4.1, 1.34, -1.559, .42, .12, .045)
  box(shop, 0x977669, 0, 3.21, -3.36, 16.3, .18, 7.87)
  box(shop, night, 0, 3.645, -.02, 16.48, 1.37, .88)
  box(shop, red, 0, 3.22, .458, 16.53, .107, .12)
  box(shop, 0xffb355, 0, 3.086, .458, 16.53, .075, .12)
  panel(shop, label('MINI MART', '#fffac8'), -.86, 3.777, .442, 5.54, .91)
  panel(shop, label('OPEN', '#ff5949', '#390e35'), -3.64, 2.17, .18, 1.51, .61)
  glow(shop, 0xff3434, -3.64, 2.17, .26, 3.2, 1.76)
  for (const x of [-6, 5]) {
    panel(shop, label('24 HRS', '#ffffff', '#be1b39'), x, 2, .16, 1.69, .66)
    glow(shop, 0xffab60, x, 1.95, .61, 6, 4, .32)
  }
}

function pump(parent, x, index) {
  const island = group(parent, x, 0, 0)
  box(island, 0xba8351, 0, .081, 0, 2.7, .16, 1.84)
  box(island, 0x756477, 0, .142, 0, 2.54, .126, 1.76)
  box(island, 0x926562, -.79, 2.04, 0, .37, 4.07, .39)
  box(island, red, -.79, 1.89, 0, .415, .262, .423)
  box(island, 0xb51d31, .19, .68, 0, .947, .96, .73)
  box(island, cream, .19, 1.49, 0, 1.06, .94, .794)
  box(island, red, .19, 2, 0, 1.08, .23, .84)
  for (const side of [-1, 1]) {
    box(island, 0x0f182a, .19, 1.487, side * .41, .877, .552, .061)
    panel(island, label('1.09', '#98e8b9', '#263938'), .19, 1.572, side * .454, .69, .21, side < 0 ? Math.PI : 0)
    for (let i = 0; i < 3; i++) box(island, [red, cream, 0xffbf1a][i], i * .234 - .04, 1.31, side * .45, .16, .091, .028)
    panel(island, label('GAS', '#ffe5b5'), .19, .686, side * .38, .74, .31, side < 0 ? Math.PI : 0)
    box(island, 0xffbb50, side * 1.14, .558, .722, .106, .827, .106)
  }
  cable(island, [[.659, 1.91, .19], [.96, 1.6, .21], [.935, .463, .2], [.748, .468, .34], [.74, 1.26, .35]], night, .051)
  panel(island, label(String(index), '#fffbd8', '#bf263c'), -.79, 2.85, .24, .573, .694)
}

function pylon(parent) {
  const sign = group(parent, 9.1, .61, -2.16, -.33)
  for (const x of [-.84, .84]) box(sign, steel, x, 3.19, 0, .16, 6.38, .22)
  box(sign, 0x311834, 0, 6.75, 0, 3.28, 1.84, .31)
  box(sign, 0xff4133, 0, 6.75, .17, 3.15, 1.73, .072)
  box(sign, 0xffcc79, 0, 6.75, .225, 3.012, 1.59, .071)
  panel(sign, label('GAS', '#fff198', '#cb0c30'), 0, 6.75, .274, 2.91, 1.48)
  glow(sign, 0xff3629, 0, 6.75, .42, 5.9, 3.9, .51)
  box(sign, night, 0, 5.294, 0, 2.675, .994, .3)
  panel(sign, label('1.09', '#ffb637', '#260f26'), 0, 5.294, .16, 2.51, .83)
}

export function buildStation(scene) {
  const root = group(scene)
  root.name = 'Pine County • box station'
  const colliders = new THREE.Group()
  const base = group(root, 6.25, 0, -4, .235)
  const walls = group(colliders, 6.25, 0, -4, .235)
  const solid = (...args) => box(walls, 0, ...args)
  box(colliders, 0, 2, -.12, 0, 40, .24, 36)
  store(base, solid)
  const canopy = group(base, 0, 4.1, 0)
  box(canopy, 0xaf8588, 0, 0, 0, 14.46, .173, 4.86)
  box(canopy, 0xbd1030, 0, .469, 0, 14.56, .826, 4.96)
  box(canopy, 0xff3433, 0, .607, 0, 14.58, .485, 4.98)
  box(canopy, 0xffb83a, 0, .309, 0, 14.61, .116, 5)
  box(canopy, 0xffefd2, 0, .175, 0, 14.63, .144, 5.02)
  box(canopy, 0xff8e57, 0, .875, 0, 14.6, .053, 4.99)
  for (const x of [-5, 0, 5]) {
    pump(base, x, 2 + x / 5)
    solid(x, 1.09, 0, 2.14, 2.18, 1.31)
    box(canopy, 0xfff9ce, x, -.089, 1.371, 1.95, .116, .635)
    glow(canopy, 0xffc871, x, -.26, 1.37, 4, 3, .45)
    glow(canopy, 0xff4534, x, .5, 2.64, 8, 2.1, .312)
    for (const offset of [-1.72, 1.72]) {
      box(base, 0x947356, x + offset, .006, .33, .065, .009, 6.3)
    }
  }
  pylon(root)
  box(colliders, 0, 9.05, 2, -2.16, 1.88, 4, .47, -.33)
  batch(root)
  const doors=new Hinges()
  for(const [z,width,title] of [[-6,1.88,'OPEN'],[-13,1.27,'STAFF ONLY']]) {
    const leaf=new THREE.Group()
    box(leaf,0x4e484d,0,1.35,z,width,2.7,.08)
    box(leaf,0x855d59,0,1.53,z,width-.16,1.92,.088)
    panel(leaf,label(title,'#ffedc6','#242039'),0,1.89,z+.054,.98,.32)
    box(leaf,cream,width/2-.19,1.21,z+.072,.21,.065,.11)
    doors.add(base,leaf,title)
  }
  const patrol = cruiser(root)
  box(colliders, 0, patrol.object.position.x, .75, patrol.object.position.z, 2.1, 1.51, 5.38, patrol.object.rotation.y)
  roadside(root)
  const reflect = wetRoad(scene)
  // Positions below are local to the store, with Z increasing toward the lot.
  const at = (x, z, y = 0) => base.localToWorld(new THREE.Vector3(x, y, z))
  return {
    root, colliders, doors, reflect, animate: patrol.animate,
    spawn: at(-3.64, 6.2), focus: at(0, -6),
    pickups: [at(-2.5, -7.7, 1.074), at(-5.49, -7.7, 1.074), at(2.52, -8.9, 1.625), at(-4.4, -10.18, 1.112)],
    people: [at(-2.39, -9.02), at(1.24, -10.67), at(4.41, -7.34), at(6.96, -10.4),at(1.29,-15.38)],
    roles:[['wary','nervous'],null,null,['aggressive','volatile'],['wary','defiant']],
    patrolAxis: new THREE.Vector3(1, 0, 0).applyQuaternion(base.quaternion),
  }
}
