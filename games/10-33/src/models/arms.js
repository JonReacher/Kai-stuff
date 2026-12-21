import { Part, model, joint } from './shape.js'

// Both hands are authored around the grip and fore-end of the local rifle.
export function patrolArms() {
  const arms = model('Officer')
  const jacket = 0x25365a, black = 0x1b1f2e, leather = 0x35323c
  const left = joint(arms, 'Support')
  const sleeve = new Part()
  sleeve.profile(jacket,'z',[
    [-143,86,91,-84,-72],[-109,116,101,-101,-87],[-62,133,123,-119,-103],
    [-40,141,122,-130,-110],[-28,126,120,-132,-115],[12,165,139,-156,-131],
    [96,179,155,-190,-168],[161,178,170,-210,-188],
  ])
  sleeve.profile(black,'z',[[-165,92,84,-71,-61],[-123,114,101,-92,-79]])
  sleeve.profile(0x424d69,'z',[[-136,118,104,-93,-80],[-128,122,108,-96,-84]])
  sleeve.build(left,'Patrol jacket')
  const watch = new Part()
  watch.profile(black,'z',[[-117,126,120,-98,-81],[-84,142,131,-120,-97]])
  watch.profile(0x4b525b,'y',[[-51,78,61,-115,-98],[-17,73,62,-115,-98]],10)
  watch.box(black,-115,-14,-98,67,6,55)
  watch.build(left,'Wristwatch','rubber')
  const display = new Part()
  display.box(0x779a8c,-115,-10,-98,53,3,27)
  const numbers = ['111101101101111','111001111100111','010000010000000','010110010010111','111001001010010']
  numbers.forEach((digit,i) => {
    for(let j=0;j<15;j++) if(digit[j]==='1') display.box(0x151838,-138+i*10+j%3*3,-8,-107+Math.floor(j/3)*4,3,2,4)
  })
  display.build(left,'LCD','lit')
  const support = new Part()
  support.profile(leather,'z',[
    [-256,55,35,-8,-42],[-233,83,51,-13,-46],[-183,97,70,-27,-40],[-143,98,80,-65,-62],
  ])
  // The thumb runs along the left rail. Fingers wrap around from below.
  support.rod(black,[-57,-45,-160],[-47,-7,-204],28,20)
  support.rod(leather,[-47,-7,-204],[-35,2,-250],21,15)
  support.rod(0x423f49,[-35,2,-250],[-33,2,-268],15,10)
  for (let i = 0; i < 4; i++) {
    const z = -251 + i*21
    support.rod(black,[-16,-50,z],[29,-38,z],15,13)
    support.rod(leather,[28,-38,z],[29,-9,z],13,11)
    support.rod(black,[29,-9,z],[18,-1,z],12,9)
  }
  support.build(left,'Support glove','rubber')
  const right = new Part()
  right.profile(jacket,'z',[[193,94,88,56,-123],[237,137,133,81,-144],[410,161,166,133,-186]])
  right.profile(black,'z',[[121,72,104,33,-99],[156,101,109,28,-96],[205,104,104,61,-119]])
  for (let i=0;i<3;i++) {
    right.rod(leather,[30,-76-i*20,125],[-28,-82-i*20,112+i*7],15,12)
    right.rod(black,[-28,-82-i*20,112+i*7],[-25,-80-i*20,145+i*8],13)
  }
  right.rod(leather,[37,-63,142],[35,-48,65],13,9)
  right.build(arms,'Trigger glove','rubber')
  return arms
}
