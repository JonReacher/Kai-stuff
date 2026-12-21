import * as THREE from 'three'
import { box, glow, group, label, panel, texture, batch } from './paint.js'

function tire(parent, x, z, wheels) {
  const sign = Math.sign(x)
  for (const [radius, width, offset, color] of [
    [.395, .26, 0, 0x0b0c0e], [.26, .03, .14, 0x45484d],
    [.228, .04, .155, 0x23242a], [.137, .045, .17, 0x8f9293], [.077, .05, .18, 0x575b63],
  ]) {
    const wheel = radius>.35 ? wheels.rubber : wheels.metal
    const frame = new THREE.Matrix4().makeRotationZ(Math.PI/2)
    frame.scale(new THREE.Vector3(radius,width,radius))
    frame.setPosition(x+sign*offset,.4,z)
    wheel.setMatrixAt(wheel.count,frame)
    wheel.setColorAt(wheel.count++,new THREE.Color(color))
  }
  for (let i=0;i<12;i++) {
    const angle=i*Math.PI/6
    box(parent,0x07080c,x+sign*.178,.4+Math.cos(angle)*.184,z+Math.sin(angle)*.184,.009,.046,.055).rotation.x=angle
  }
  box(parent, 0xcfc6b6, x + sign * .195, .509, z, .012, .014, .08)
}

// A boxy black-and-white sedan with a sloped windshield and period light bar.
export function cruiser(parent) {
  const car = group(parent, 2.6, 0, 5.8, -1.19)
  const wheel = (count,specular) => {
    const result = new THREE.InstancedMesh(new THREE.CylinderGeometry(1,1,1,24),
      new THREE.MeshPhongMaterial({shininess:35,specular}),count)
    result.count=0
    car.add(result)
    return result
  }
  const wheels = {rubber:wheel(4,0x151619), metal:wheel(16,0x72747b)}
  const dark = 0x0c1227, trim = 0x424864, chrome = 0x9292ab
  box(car, 0x060814, 0, .32, 0, 1.93, .23, 5.02)
  box(car, dark, 0, .64, 0, 2, .56, 5.16)
  box(car, 0x192340, 0, .912, 1.64, 1.96, .11, 1.85)
  box(car, 0x202345, 0, .942, -2, 1.98, .09, 1.13)
  box(car, 0x0c0f20, 0, .48, 2.63, 2.08, .2, .26)
  box(car, chrome, 0, .48, 2.773, 2.1, .055, .03)
  box(car, trim, 0, .74, 2.606, 1, .32, .08)
  for (let i = 0; i < 5; i++) box(car, 0x080b1b, 0, .63 + i * .051, 2.65, .94, .035, .06)
  box(car, 0xab9d8d, 0, .743, 2.69, .11, .06, .04)
  panel(car, label('P-07', '#191830', '#efc46b'), 0, .38, 2.8, .42, .19)
  const badge = texture(32, 32, ctx => {
    for (const [size, color] of [[16, '#20223e'], [12, '#d18e38'], [8, '#fcd96d']]) {
      ctx.beginPath()
      for (let i = 0; i < 12; i++) {
        const r = i % 2 === 0 ? size : size * .58
        ctx.lineTo(16 + Math.sin(i * Math.PI / 6) * r, 16 + Math.cos(i * Math.PI / 6) * r)
      }
      ctx.fillStyle = color
      ctx.fill()
    }
  })
  const police = label('POLICE', '#101631', null, 'italic 900 24px sans-serif')
  const strobes = []
  for (const side of [-1, 1]) {
    const x = side * 1.006
    box(car, 0x0b0d1f, side * .76, .745, 2.602, .52, .31, .11)
    box(car, 0xffcf76, side * .956, .76, 2.672, .092, .213, .05)
    box(car, 0xfff0b8, side * .7, .778, 2.675, .355, .19, .08)
    box(car, 0xffaf59, side * .7, .64, 2.675, .355, .039, .08)
    box(car, 0x443c37, side * .7, .778, 2.72, .014, .19, .008)
    for(let i=0;i<4;i++) box(car,0x766042,side*.956,.684+i*.05,2.7,.092,.009,.006)
    box(car, 0xf59b47, x, .74, 2.43, .022, .18, .23)
    glow(car, 0xff8634, side * .72, .78, 2.78, 2.65, 2.26, .79)
    glow(car, 0xffe2ae, side * .72, .78, 2.79, 1.7, .14, .8)
    box(car, 0xff1745, side * .72, .74, -2.61, .56, .22, .08)
    box(car, 0x981131, x, .74, -2.47, .023, .22, .16)
    box(car, 0x141730, x, .47, 0, .025, .09, 5.2)
    box(car, 0x8791bc, x, .945, 0, .018, .027, 5.14)
    box(car, 0xced4eb, x, .683, -.18, .043, .57, 2.27)
    box(car, 0x44465e, x * 1.024, .67, -.26, .013, .55, .019)
    box(car, dark, x * 1.028, .49, -.18, .02, .055, 2.26)
    box(car, 0x1f2340, x * 1.026, .897, -.12, .03, .038, .19)
    box(car, 0x1f2340, x * 1.026, .897, -1.08, .03, .038, .19)
    const yaw = side * Math.PI / 2
    panel(car, badge, x * 1.033, .7, side * .687 - .18, .39, .42, yaw)
    panel(car, police, x * 1.034, .704, side * -.25 - .18, 1.39, .34, yaw)
    panel(car, label('07', '#e4e4f5'), x * 1.01, .86, 1.97, .28, .13, yaw)
    panel(car, label('911', '#ccd9fa'), x * 1.01, .84, -2.08, .36, .14, yaw)
    for (const z of [-1.7, 1.74]) tire(car, side * .931, z, wheels)
    box(car, dark, x * 1.09, 1.048, .746, .28, .12, .17)
    box(car, side > 0 ? 0x405487 : 0xa22048, x * 1.09, 1.11, .75, .25, .024, .16)
    box(car, 0x141a37, x * .927, 1.21, -.2, .048, .51, 2.07)
    box(car, 0x474866, x * .965, 1.206, -.24, .052, .52, .1)
    box(car, 0x182040, x * .94, 1.21, -1.22, .045, .6, .28).rotation.x = .55
    box(car, 0x565778, x * .951, 1.218, .643, .05, .77, .059).rotation.x = -.78
    const color = side > 0 ? 0x116aff : 0xff1232
    box(car, color, side * .45, 1.635, -.32, .69, .147, .29)
    box(car, side > 0 ? 0x86e7ff : 0xff8d94, side * .45, 1.67, -.32, .7, .047, .306)
    const flash = glow(car, color, side * .56, 1.68, -.1, 3.45, 2.86, .95)
    const flare = glow(car, color, side * .53, 1.66, -.07, 3.6, .23, .85)
    const spill = glow(car, color, side * .76, 1.097, .94, 1.94, .48, .42)
    strobes.push({ side, flash, flare, spill })
  }
  box(car, 0x1e294d, 0, 1.222, .648, 1.84, .722, .05).rotation.x = -.78
  box(car, 0x495281, 0, 1.418, .47, 1.8, .115, .056).rotation.x = -.78
  box(car, 0x282843, 0, 1.221, -1.27, 1.8, .7, .09).rotation.x = .62
  box(car, 0x10152d, 0, 1.485, -.32, 1.886, .096, 1.6)
  box(car, 0x020619, 0, 1.555, -.32, 1.65, .077, .38)
  box(car, 0xe3e0ce, 0, 1.635, -.32, .28, .118, .284)
  box(car, 0x13172c, .72, 1.475, -1.963, .021, 1.058, .021).rotation.x = -.105
  box(car, 0x080a19, 0, .015, 0, 2.14, .015, 5.32)
  const panels = batch(car)
  const phase = { value: 0 }
  panels.material.onBeforeCompile = shader => {
    shader.uniforms.phase = phase
    shader.vertexShader = 'varying vec3 bodyPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nbodyPos = (instanceMatrix*vec4(position,1.)).xyz;')
    shader.fragmentShader = 'uniform float phase; varying vec3 bodyPos;\n'+shader.fragmentShader.replace('#include <opaque_fragment>', `
      float h = bodyPos.y;
      float z = bodyPos.z;
      if(h < 1.52 && z < 2.65) {
        float sweep = exp(-abs(h-1.29+z*.057)*18.) + .6*exp(-abs(h-.91)*22.);
        float stripe = smoothstep(.18,.9,h);
        vec3 hue = mix(vec3(1.,.04,.02),vec3(.016,.19,1.),phase);
        float spill = exp(-abs(z+.28)*1.23) * smoothstep(.3,1.68,h);
        outgoingLight *= .24 + .59*stripe;
        outgoingLight += vec3(.021,.034,.046)*sweep + hue*spill*(.12+.42*sweep);
      }
      #include <opaque_fragment>
    `)
  }
  return {
    object: car,
    animate(time) {
      phase.value = .5+.5*Math.sin(time*6)
      for (const { side, flash, flare, spill } of strobes) {
        const k = .55 + .43 * side * Math.sin(time * 6)
        flash.material.opacity = k
        flare.material.opacity = k * .93
        spill.material.opacity = k * .88
      }
    },
  }
}
