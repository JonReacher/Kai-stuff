import {edit} from './edit.mjs'

// Bake once at the south entrance. Both renderers use the original sphere
// and its bottom-to-top UVs. All noise uses a local seed.
function paintParkingSky(rgba, width, height) {
  const field = new Float32Array(128 * 128)
  let seed = 5709
  for (let i = 0; i < field.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    field[i] = seed / 4294967296
  }
  const fade = t => t * t * (3 - 2 * t)
  const smooth = t => fade(Math.max(0, Math.min(1, t)))
  const mix = (a, b, t) => a + (b - a) * t
  function noise(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z)
    const dx = fade(x - ix), dz = fade(z - iz)
    const left = ix & 127, right = (ix + 1) & 127
    const top = (iz & 127) * 128, bottom = ((iz + 1) & 127) * 128
    return mix(mix(field[top + left], field[top + right], dx),
               mix(field[bottom + left], field[bottom + right], dx), dz)
  }

  const xs = new Float32Array(width), zs = new Float32Array(width)
  for (let i = 0; i < width; i++) {
    const angle = 2 * Math.PI * (i + .5) / width
    xs[i] = -Math.cos(angle)
    zs[i] = Math.sin(angle)
  }
  // Intersect the viewing direction with a cloud deck so that formations
  // compress toward the horizon and meet continuously at the longitude seam.
  for (let j = 0; j < height; j++) {
    const elevation = Math.PI * ((j + .5) / height - .5)
    const h = Math.max(0, Math.sin(elevation)), radius = Math.cos(elevation)
    const spread = radius * 3.4 / (h + .12)
    const high = smooth(h / .85), low = 1 - smooth(h / .42)
    const visibility = smooth(h * 5)
    const red = 144 - 111 * high + 107 * low
    const green = 176 - 96 * high + 12 * low
    const blue = 199 - 66 * high - 52 * low
    for (let i = 0; i < width; i++) {
      const p = (j * width + i) * 4
      if (!h) {
        rgba[p] = red; rgba[p + 1] = green; rgba[p + 2] = blue; rgba[p + 3] = 255
        continue
      }
      const x = xs[i] * spread + 21, z = zs[i] * spread + 6
      const n = noise(x,z) * .49 + noise(x*2,z*2) * .27 +
                noise(x*4,z*4) * .14 + noise(x*8,z*8) * .07 + noise(x*16,z*16) * .03
      const cloud = visibility * smooth((n - .42) * 4.5)
      const shade = smooth((n - .55) * 3.5)
      // The sun is above the left end of the mall when facing the doors.
      const distance = Math.max(0, 1 - (h * .45 - radius * (.50 * xs[i] + .74 * zs[i])))
      const glow = 1 / (1 + 13 * distance)
      const light = 1 / (1 + 120 * distance)
      const disk = 1 - smooth((distance - .00045) * 3800)
      rgba[p]     = mix(red + 218*glow, 255 - 96*shade + 70*glow, cloud) + 96*light
      rgba[p + 1] = mix(green + 50*glow, 211 - 76*shade + 38*glow, cloud) + 47*light + 55*disk
      rgba[p + 2] = mix(blue - 32*glow, 182 - 30*shade - 20*glow, cloud) + 21*light + 90*disk
      rgba[p + 3] = 255
    }
  }
}

export function patchSky(source) {
  const {replace, block, finish} = edit(source)

  // Fill the existing WASM arena directly. The WebGL map is owned and
  // disposed by the parking scene just like its other local materials.
  block('function X(){const{ptr:P,descriptor:N}=L(1024,512)', 'function ce(O,Y=O.matrixWorld', `
function X(){
  const {ptr,descriptor} = L(1024,512)
  paintParkingSky(new Uint8ClampedArray(n.buffer,ptr,1024*512*4),1024,512)
  t.mip(descriptor)
  return descriptor
}
`)
  replace('this.lot=rE()', 'this.lot=rE(this.world.cpu)')
  replace('function rE(){', `
${paintParkingSky}
function parkingSkyMap(){
  const pixels = new Uint8ClampedArray(1024*512*4)
  paintParkingSky(pixels,1024,512)
  const map = new $i(new Uint8Array(pixels.buffer),1024,512)
  map.colorSpace = Ut
  map.minFilter = map.magFilter = dn
  map.needsUpdate = true
  return map
}
function rE(cpu){`)
  block('new Ar(119,40,24),new Pn(', 's.renderOrder=900', `new Ar(119,40,24),
  new Mt({side:Vt,depthWrite:false,fog:false,map:cpu?null:parkingSkyMap()}))
s.userData.parkingSky=true;
`)
  replace('ye=Y&&ne.isShaderMaterial', 'ye=Y&&N.userData.parkingSky')
  return finish()
}
