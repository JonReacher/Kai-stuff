import { Part, model } from './shape.js'

// Built-in rig, sharing hand anchors and sight height with the patrol arms.
export function patrolRifle() {
  const rifle = model('Service rifle')
  const steel = 0x44475b, metal = 0x6e7080, black = 0x292b3a
  const frame = new Part()
  frame.profile(steel, 'z', [[-132,48,71], [117,48,75], [163,44,68]], 7)
  frame.profile(metal, 'z', [[-120,44,39,0,26], [132,44,40,0,24], [163,40,25,0,18]])
  for (const z of [-86,-61,22,51]) frame.box(steel,0,30,z,45,36,4)
  frame.rod(black, [0,-2,-297], [0,-2,-502], 11)
  frame.rod(steel, [0,18,-240], [0,18,-384], 10)
  frame.rod(metal, [0,18,-310], [0,-2,-400], 8)
  frame.rod(metal, [0,-2,-471], [0,-2,-503], 14)
  frame.box(steel,0,17,-448,18,45,21)
  frame.box(black,0,46,-448,4,20,4)
  for (const s of [-1,1]) {
    frame.box(steel,s*12,49,-448,4,27,10)
    frame.box(black,s*12,48,-109,15,15,20)
    frame.box(metal,s*12,55,-109,13,2,18)
  }
  frame.build(rifle,'Receiver','steel')
  const stock = new Part()
  stock.profile(0xa05332, 'z', [[-305,40,49], [-254,49,62], [-145,48,71], [-130,42,67]], 10)
  for (let z=-265;z<-165;z+=26) stock.box(0x4c2a24,0,14,z,50,9,15)
  stock.profile(0x7b4231, 'z', [[159,40,57], [305,52,83,0,-26], [452,49,120,0,-46]], 9)
  stock.profile(0x643527, 'y', [[-151,35,52,0,140], [-29,38,54,0,105]], 7)
  stock.build(rifle,'Stock')
  const mag = new Part()
  mag.profile(black, 'y', [
    [-213,34,81,0,-104], [-140,32,84,0,-67], [-82,32,87,0,-50], [-25,32,84,0,-44],
  ], 5)
  mag.box(metal,0,-50,-45,35,9,83)
  mag.build(rifle,'Magazine','steel')
  return rifle
}
