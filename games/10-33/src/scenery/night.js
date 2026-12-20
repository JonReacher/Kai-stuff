import * as THREE from 'three'
import { box, cable, glow, group, randomStream, texture, batch } from './paint.js'

// A wrapping pixel skyline, painted once. The moon and hills stay at infinity.
export function addSky(scene) {
  const random = randomStream(2983)
  const map = texture(2400, 1200, (ctx, w, h) => {
    const horizon = h / 2
    const sky = ctx.createLinearGradient(0, 370, 0, horizon + 8)
    for (const [y, color] of [[0, '#070f31'], [.42, '#182358'], [.73, '#493877'], [.94, '#b35681'], [1, '#e0817d']]) {
      sky.addColorStop(y, color)
    }
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 2050; i++) {
      const x = Math.floor(random() * w)
      const y = Math.floor(random() * horizon)
      ctx.fillStyle = random() > .85 ? '#fff8dd' : '#a6bdff9a'
      ctx.fillRect(x, y, 1, 1)
      if (i % 29 === 0) {
        ctx.fillStyle = '#a6bdff88'
        ctx.fillRect(x - 1, y, 3, 1)
        ctx.fillRect(x, y - 1, 1, 3)
      }
    }
    for (let i = 0; i < 130; i++) {
      const x = Math.floor(random() * w)
      const y = Math.floor(horizon - 15 - random() * 100)
      ctx.fillStyle = y < horizon - 77 ? '#23265c' : '#4b3774'
      for (let j = 0; j < 15; j++) {
        ctx.fillRect(x + Math.floor(random() * 65), y + Math.floor(random() * 6), 10 + Math.floor(random() * 46), 1 + Math.floor(random() * 3))
      }
    }
    const mx = w / 4 - 16, my = horizon - 142
    const light = ctx.createRadialGradient(mx, my, 12, mx, my, 76)
    light.addColorStop(0, '#ffdfb852')
    light.addColorStop(1, '#747ce700')
    ctx.fillStyle = light
    ctx.fillRect(mx - 76, my - 76, 152, 152)
    for (let y = -14; y <= 14; y++) {
      const dx = Math.round(Math.sqrt(14.4 ** 2 - y * y))
      ctx.fillStyle = y > 7 ? '#ffdfb8' : '#fff4ce'
      ctx.fillRect(mx - dx, my + y, 2 * dx, 1)
    }
    for (let layer = 0; layer < 3; layer++) {
      ctx.fillStyle = ['#3e346c', '#232558', '#101737'][layer]
      for (let x = 0; x < w; x++) {
        const y = horizon - 31 + layer * 11 + Math.floor(
          9 * Math.cos(x * .036 + layer) + 6 * Math.sin(x * .086) + 3 * Math.cos(x * .182) + random() * 4)
        ctx.fillRect(x, y, 1, 300)
        if (layer === 2 && random() < .25) {
          const height = Math.floor(8 + random() ** 3 * 43)
          for (let j = 0; j < height; j++) {
            const r = Math.floor(j * (.08 + random() * .15))
            ctx.fillRect(x - r, y - height + j, r * 2 + 1, 1)
          }
        }
      }
    }
  })
  map.mapping = THREE.EquirectangularReflectionMapping
  scene.background = map
}

export function roadside(parent) {
  const roadside = group(parent)
  for (let i = -2; i < 3; i++) {
    const x = i * 16 - 2.9
    const z = -6 - i * 9
    const pole = group(roadside, x, 0, z, .51)
    box(pole, 0x17152c, 0, 3.5, 0, .19, 7, .2)
    for (const y of [6.15, 6.67]) {
      box(pole, 0x121429, 0, y, 0, 2.6, .12, .13)
      for (const side of [-1, 1]) {
        box(pole, 0x11142b, side, y + .13, 0, .1, .25, .12)
        if (i < 2 && (side > 0 || y > 6.2)) {
          cable(pole, [[side, y + .2, 0], [9 + side, y - .9, 0], [18.36 + side, y + .2, 0]], 0x111126)
        }
      }
    }
    box(pole, 0x282541, .31, 5.25, 0, .46, .89, .47)
  }
  for (const [x, z] of [[-1.6, -4.2], [17, -1], [-10, 9], [15, 13]]) {
    box(roadside, 0x282c48, x, 2.6, z, .13, 5.2, .13)
    box(roadside, 0x56516a, x + .55, 5.13, z, 1.2, .1, .12)
    box(roadside, 0xffdda0, x + 1.18, 5.08, z, .54, .14, .4)
    glow(roadside, 0xff8642, x + 1.18, 5, z + .1, 4.5, 4.5)
    glow(roadside, 0xffad60, x + 1.18, 5, z + .2, 3.1, .28)
  }
  for (let x = -20; x < 27; x++) {
    box(roadside, 0x1b2042, x, .62, -18, .95, 1.26, .1)
    box(roadside, 0x131836, x, .62, 18, .95, 1.26, .1)
  }
  batch(roadside)
}

// Render a mirrored camera into a small buffer and break up the reflection
// in world space. Only the fallback forecourt has a known flat ground plane.
export function wetRoad(scene) {
  const target = new THREE.WebGLRenderTarget(480, 270, {
    magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter,
  })
  const mirror = new THREE.PerspectiveCamera()
  const material = new THREE.ShaderMaterial({
    uniforms: {
      reflected: { value: target.texture },
      resolution: { value: new THREE.Vector2() },
    },
    vertexShader: `
      varying vec3 world;
      void main(){
        world = (modelMatrix * vec4(position, 1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
      }`,
    fragmentShader: `
      varying vec3 world;
      uniform sampler2D reflected;
      uniform vec2 resolution;
      float hash(vec2 p) {
        vec3 v = fract(p.xyx * vec3(.1031, .1030, .0973));
        v += dot(v,v.yzx + 33.33);
        return fract((v.x + v.y) * v.z);
      }
      void main(){
        vec2 p = world.xz;
        vec2 uv = gl_FragCoord.xy / resolution;
        uv.y = 1. - uv.y;
        float grain = hash(floor(p * 29.));
        float ripple = hash(floor(p * vec2(3., 24.)));
        float pools = sin(p.x*2.4 + sin(p.y*5.)) + sin(p.y*4. + p.x) + ripple;
        float wet = smoothstep(.4, 1.9, pools);
        uv += vec2((grain-.5)*.019, (ripple-.45)*.11 + (grain-.45)*.04);
        vec3 reflection = texture2D(reflected, uv).rgb;
        vec3 color = vec3(.009,.014,.043) * (.46 + .83*grain);
        color += reflection * (.036 + .13 * wet + .052 * ripple) * (.55 + grain);
        color += vec3(.028,.019,.016) * max(0.,1. - length((p-vec2(5.,-3.))*vec2(.1,.23)));
        gl_FragColor = vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  })
  const road = new THREE.Mesh(new THREE.PlaneGeometry(115, 115), material)
  road.rotation.x = -Math.PI / 2
  scene.add(road)
  return function reflect(renderer, camera) {
    road.visible = false
    renderer.getDrawingBufferSize(material.uniforms.resolution.value)
    mirror.copy(camera, false)
    mirror.position.y *= -1
    mirror.rotation.set(-camera.rotation.x, camera.rotation.y, 0, 'YXZ')
    renderer.setRenderTarget(target)
    renderer.render(scene, mirror)
    renderer.setRenderTarget(null)
    road.visible = true
  }
}
