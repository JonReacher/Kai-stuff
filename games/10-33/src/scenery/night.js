import * as THREE from 'three'
import { box, cable, glow, group, randomStream, texture, batch } from './paint.js'

// A wrapping pixel skyline, painted once. The moon and hills stay at infinity.
export function addSky(scene) {
  const random = randomStream(2983)
  const map = texture(2400, 1200, (ctx, w, h) => {
    const horizon = h / 2
    const sky = ctx.createLinearGradient(0, 370, 0, horizon + 8)
    for (const [y, color] of [[0,'#05090e'], [.56,'#10222d'], [.89,'#29434a'], [1,'#736f57']]) {
      sky.addColorStop(y, color)
    }
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, w, h)
    for (let i=0;i<370;i++) {
      const x=random()*w, y=horizon-random()*250
      const grad=ctx.createRadialGradient(x,y,1,x,y,120)
      grad.addColorStop(0,'#0208112f')
      grad.addColorStop(1,'#060c1300')
      ctx.fillStyle=grad
      ctx.fillRect(x-120,y-120,240,240)
    }
    for (let layer = 0; layer < 3; layer++) {
      ctx.fillStyle = ['#1b3036', '#16262a', '#0d181e'][layer]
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
// in world space. The two preset forecourts share a ground plane at y=0.
export function wetRoad(scene, station) {
  const hide = station ? ['AsphaltDamaged','Ground','Road'].map(key=>station.getObjectByName(key)).filter(Boolean) : []
  const rain = new THREE.BufferGeometry()
  const random = randomStream(910)
  const streaks = []
  for(let i=0;i<2400;i++){
    const x = random()*29-10, y = random()*11, z = 11-random()*23
    if (station && z>-4 && x>-5 && x<16) continue
    streaks.push(x,y,z,x-.026,y+.105+random()*.105,z)
  }
  rain.setAttribute('position',new THREE.Float32BufferAttribute(streaks,3))
  const drops = new THREE.LineSegments(rain, new THREE.LineBasicMaterial({color:0xb2d1de,transparent:true,opacity:.12,depthWrite:false}))
  scene.add(drops)
  const target = new THREE.WebGLRenderTarget(640, 360, {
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
        float grain = hash(floor(p * 120.));
        float ripple = hash(floor(p * vec2(16., 48.)));
        float pools = sin(p.x*2.4 + sin(p.y*5.)) + sin(p.y*4. + p.x) + ripple;
        float wet = smoothstep(.4, 1.9, pools);
        uv += vec2((grain-.5)*.019, (ripple-.45)*.055 + (grain-.45)*.029);
        vec3 reflection = texture2D(reflected, uv).rgb;
        vec3 color = vec3(.011,.016,.019) * (.46 + .83*grain);
        color += reflection * (.085 + .26 * wet + .095 * ripple) * (.55 + grain);
        color += vec3(.028,.019,.016) * max(0.,1. - length((p-vec2(5.,-3.))*vec2(.1,.23)));
        gl_FragColor = vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  })
  const road = new THREE.Mesh(new THREE.PlaneGeometry(115, 115), material)
  road.rotation.x = -Math.PI / 2
  road.position.y = .006
  if (station) {
    road.scale.set(.305,.274,1)
    road.position.set(8,.006,2.58)
  }
  scene.add(road)
  return function reflect(renderer, camera) {
    const t = performance.now()*.008
    const attr = rain.attributes.position
    for (let i=0;i<attr.count;i+=2){
      const y = (streaks[i*3+1]-t%11+11)%11
      attr.setY(i,y)
      attr.setY(i+1,y+streaks[i*3+4]-streaks[i*3+1])
    }
    attr.needsUpdate=true
    if (station && camera.position.z<-14) return
    hide.forEach(obj=>obj.visible=false)
    road.visible = false
    renderer.getDrawingBufferSize(material.uniforms.resolution.value)
    mirror.copy(camera, false)
    mirror.position.y *= -1
    mirror.rotation.set(-camera.rotation.x, camera.rotation.y, 0, 'YXZ')
    renderer.setRenderTarget(target)
    renderer.render(scene, mirror)
    renderer.setRenderTarget(null)
    road.visible = true
    hide.forEach(obj=>obj.visible=true)
  }
}
