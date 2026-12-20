import { T, group, box, cyl, link, oval, mesh, batch, painted } from './mesh.js'
const black = 0x171b1c,
  metal = 0x373d40,
  edge = 0x585f60,
  rubber = 0x101418,
  rail = 0x25282b,
  leather = 0x383934
const finishes = {
  slate: 0x49535a,
  wood: 0x884326,
  sand: 0xab8d61,
  olive: 0x56583d,
  steel: 0x94989a,
  black: 0x303538,
}
let metalTexture
function finishSurface(root) {
  if (typeof document === 'undefined') return
  if (!metalTexture)
    metalTexture = painted(256, 256, (c) => {
      const pixels = c.createImageData(256, 256)
      for (let i = 0; i < pixels.data.length; i += 4) {
        const v = 216 + Math.random() * 39
        pixels.data.set([v, v, v, 255], i)
      }
      c.putImageData(pixels, 0, 0)
      c.fillStyle = '#201c1866'
      for (let i = 0; i < 120; i++)
        c.fillRect(Math.random() * 256, Math.random() * 256, Math.random() * 22, 0.55)
    })
  root.traverse((o) => {
    if (!o.isMesh) return
    const geo = o.geometry,
      a = geo.attributes.position,
      n = geo.attributes.normal
    const uv = new Float32Array(a.count * 2)
    for (let i = 0; i < a.count; i++) {
      uv[2 * i] = a.getZ(i) * 1.4 + 0.58
      uv[2 * i + 1] = (Math.abs(n.getY(i)) > 0.63 ? a.getX(i) : a.getY(i)) * 3.18 + 0.55
    }
    geo.setAttribute('uv', new T.BufferAttribute(uv, 2))
    o.material.map = metalTexture
    o.material.roughness = 0.47
    o.material.color.multiplyScalar(1.37)
  })
}
function ring(p, c, x, y, z, r, h) {
  const o = mesh(p, new T.TorusGeometry(r, h, 8, 24), c, x, y, z)
  return o
}
export function buildGun(g, fps = false) {
  const root = new T.Group(),
    body = group(root),
    slide = group(root),
    mag = group(root),
    fore = group(root)
  const tint = finishes[g.finish],
    style = g.design,
    handgun = g.pistol,
    wood = g.finish === 'wood'
  const main = wood ? metal : tint,
    ak = style === 'ak',
    bull = style === 'bull',
    bolt = g.cat === 4,
    long = g.cat === 3 || bolt
  const short = ['pdw', 'p90', 'vector'].includes(style),
    belt = style === 'belt',
    wheel = style === 'wheel'
  const len = g.len * 0.01,
    back = handgun ? 0.068 : bull ? 0.227 : short ? 0.16 : Math.min(0.395, len * 0.42)
  const tip = back - len,
    tube = Math.min(-0.116, tip * (long ? 0.54 : ak || g.shells ? 0.65 : 0.81))
  const top = handgun ? 0.026 : 0.045
  const mz = g.muzzle === 2 ? tip - 0.155 : tip - 0.028
  const magz =
    handgun || style === 'pdw' ? 0.012 : bull ? 0.109 : ak ? -0.077 : style === 'vector' ? -0.05 : -0.064
  const gripZ = handgun ? 0.014 : bull ? -0.085 : short ? 0.017 : 0.052
  const grab = handgun ? -0.054 : Math.min(-0.135, tube * 0.78)
  const sightY = top + (g.optic === 0 ? 0.037 : g.optic === 1 ? 0.066 : 0.071)
  const add = (...a) => box(body, ...a)
  if (!fps && !handgun) {
    if (['tube', 'pdw'].includes(style)) {
      for (const y of [0.018, -0.042]) cyl(body, metal, 0, y, (back + 0.06) / 2, 0.009, back - 0.06, 'z')
    } else {
      cyl(body, metal, 0, 0, (back + 0.07) / 2, 0.024, back - 0.07, 'z')
      add(wood || bull ? tint : rail, 0, -0.012, back - 0.082, 0.064, 0.072, 0.166, 0.009)
      add(wood || bull ? tint : rail, 0, -0.052, back - 0.051, 0.054, 0.08, 0.102, 0.008).rotation.x = -0.3
      for (let i = 0; i < 4; i++) add(black, 0, -0.045, back - 0.05 + 0.012 * i, 0.058, 0.041, 0.005)
    }
    add(rubber, 0, -0.037, back, 0.067, 0.15, 0.021, 0.007)
  }
  // Grip, trigger guard and trigger.
  add(wood ? tint : rail, 0, -0.085, gripZ, 0.039, 0.131, 0.055, 0.007).rotation.x = -0.217
  for (let i = 0; i < 9; i++)
    add(rubber, 0, -0.06 - i * 0.009, gripZ + i * 0.00191, 0.041, 0.003, 0.053).rotation.x = -0.217
  add(black, 0, -0.067, gripZ - 0.051, 0.014, 0.008, 0.059, 0.003)
  add(black, 0, -0.044, gripZ - 0.077, 0.014, 0.042, 0.009).rotation.x = -0.21
  add(edge, 0, -0.046, gripZ - 0.047, 0.009, 0.03, 0.007).rotation.x = 0.31
  if (handgun) {
    const length = back - tip
    box(slide, main, 0, 0.006, (back + tip) / 2, 0.041, 0.045, length, 0.006)
    add(rail, 0, -0.024, (back + tip) / 2 + 0.015, 0.039, 0.026, length - 0.031, 0.004)
    for (let i = 0; i < 8; i++)
      box(slide, black, 0, 0.008, 0.016 + i * 0.006, 0.042, 0.027, 0.0023).rotation.x = -0.25
    box(slide, black, 0, 0.01, 0.069, 0.03, 0.027, 0.004, 0.002)
    if (wheel) {
      cyl(body, main, 0, -0.009, -0.033, 0.039, 0.074, 'z')
      for (let i = 0; i < 6; i++)
        cyl(
          body,
          black,
          0.036 * Math.cos(i * 1.047),
          -0.009 + 0.036 * Math.sin(i * 1.047),
          -0.042,
          0.006,
          0.044,
          'z',
        )
      add(metal, 0, 0.025, 0.067, 0.015, 0.029, 0.012).rotation.x = 0.45
    } else box(mag, rubber, 0, -0.154, 0.032, 0.042, 0.013, 0.058, 0.004)
  } else {
    add(main, 0, 0.002, 0, belt ? 0.09 : 0.064, 0.082, bull ? 0.429 : 0.247, 0.009)
    add(black, 0, -0.025, -0.01, 0.069, 0.023, 0.229, 0.004)
    add(main, 0, -0.048, magz, 0.067, 0.053, 0.092, 0.006)
    if (style === 'tube' || ak || bolt) cyl(body, metal, 0, 0.027, 0, 0.033, 0.248, 'z')
    if (style === 'scar' || style === 'vector') add(tint, 0, 0.009, -0.04, 0.069, 0.075, 0.284, 0.008)
    add(rail, 0, 0.011, 0.126, 0.049, 0.05, 0.013, 0.004)
    add(edge, 0, 0.016, 0.135, 0.032, 0.027, 0.006, 0.003)
    for (const s of [-1, 1]) {
      add(black, 0.033 * s, 0.012, -0.014, 0.006, 0.024, 0.125, 0.002)
      box(slide, edge, 0.034 * s, 0.012, -0.015, 0.007, 0.015, 0.086, 0.002)
      box(slide, rail, 0.047 * s, 0.011, 0.026, 0.034, 0.013, 0.014, 0.002)
      for (let j = 0; j < 3; j++) {
        cyl(body, rubber, 0.033 * s, -0.015, 0.07 - j * 0.055, 0.007, 0.006, 'x')
        cyl(body, edge, 0.035 * s, -0.015, 0.07 - j * 0.055, 0.0035, 0.006, 'x', 6)
      }
      add(0xb6ad92, 0.0332 * s, 0.023, 0.071, 0.002, 0.002, 0.043)
      add(0xd65030, 0.0334 * s, -0.012, 0.099, 0.002, 0.009, 0.012)
    }
    box(slide, black, 0, 0.036, 0.129, 0.085, 0.013, 0.018, 0.004)
    if (bolt) {
      link(slide, edge, [0.02, 0.014, 0.04], [0.077, -0.026, 0.067], 0.007)
      oval(slide, black, 0.077, -0.026, 0.067, 0.032, 0.032, 0.032)
    }
    const L = Math.abs(tube + 0.102),
      center = (tube - 0.102) / 2
    if (style === 'tube' || style === 'helical' || g.shells || bolt)
      cyl(fore, tint, 0, 0, center, 0.037, L, 'z')
    else box(fore, tint, 0, 0.001, center, 0.069, 0.074, L, 0.008)
    const n = Math.floor(L / 0.026)
    for (let i = 0; i < n; i++) {
      const z = -0.127 - i * 0.026
      if (wood) box(fore, 0x65331e, 0, 0, z, 0.07, 0.056, 0.002)
      else
        for (const s of [-1, 1]) {
          box(fore, rubber, s * 0.034, 0.012, z, 0.004, 0.011, 0.019, 0.001)
          box(fore, black, s * 0.034, -0.013, z, 0.004, 0.009, 0.018, 0.001)
        }
    }
    if (g.shells || style === 'helical') {
      cyl(body, black, 0, -0.027, (tip - 0.06) / 2, 0.018, -tip - 0.081, 'z')
      for (let j = 0; j < 13; j++)
        box(fore, wood ? 0x69321d : rail, 0, -0.018, grab + 0.07 - j * 0.011, 0.078, 0.052, 0.006, 0.002)
    } else if (style === 'p90') {
      box(mag, 0x453e2e, 0, 0.047, -0.032, 0.071, 0.029, 0.259, 0.005)
    } else if (belt || style === 'drum') {
      if (belt) box(mag, 0x5c6246, 0, -0.119, -0.057, 0.119, 0.128, 0.139, 0.013)
      else cyl(mag, metal, 0, -0.149, -0.074, 0.083, 0.085, 'z', 22)
      for (let j = 0; j < 7 && belt; j++)
        cyl(mag, 0xad8550, -0.047 - j * 0.007, 0.023 - j * j * 0.0017, -0.046, 0.005, 0.071, 'z')
    } else {
      const w = g.cat === 1 ? 0.034 : 0.047,
        d = g.cat === 1 ? 0.044 : 0.072,
        ml = bolt ? 0.06 : 0.104 + g.cap * 0.0013
      const curve = ak ? 0.28 : 0.091
      for (let j = 0; j < 3; j++) {
        const y = -0.061 - (ml * (j + 0.5)) / 3,
          z = magz - curve * j * j * 0.009
        box(mag, rail, 0, y, z, w, ml / 3 + 0.01, d, 0.004).rotation.x = curve * j
        for (let i = -1; i < 2; i++)
          box(mag, metal, 0, y, z + i * d * 0.26, w + 0.004, ml / 3, 0.005).rotation.x = curve * j
      }
    }
    if (g.grip) {
      box(fore, rail, 0, -0.074, grab, 0.036, 0.114, 0.038, 0.006).rotation.x = g.grip === 2 ? 0.79 : 0
    }
    const end = wood || g.shells ? -0.108 : tube
    add(black, 0, 0.047, (end + 0.117) / 2, 0.041, 0.012, 0.117 - end)
    for (let z = 0.111; z > end; z -= 0.013) add(metal, 0, 0.054, z, 0.046, 0.007, 0.008)
  }
  cyl(body, rail, 0, 0.005, (tip - 0.063) / 2, handgun ? 0.013 : 0.014, -tip - 0.034, 'z', 18)
  for (let i = 0; i < 3; i++) cyl(body, metal, 0, 0.005, tip + 0.036 + i * 0.011, 0.019, 0.006, 'z')
  cyl(body, black, 0, 0.005, (mz + tip) / 2, g.muzzle === 2 ? 0.028 : 0.02, tip - mz + 0.03, 'z', 18)
  cyl(body, edge, 0, 0.005, mz, 0.02, 0.004, 'z')
  cyl(body, 0x070708, 0, 0.005, mz - 0.003, 0.011, 0.005, 'z')
  if (g.muzzle === 1) for (let i = 0; i < 4; i++) add(edge, 0, 0.005, mz + 0.011 * i, 0.049, 0.035, 0.004)
  const z = handgun ? 0.033 : 0.049
  if (!g.optic) {
    for (const s of [-1, 1]) {
      add(black, 0.014 * s, sightY - 0.011, z, 0.013, 0.027, 0.018)
      add(white, 0.012 * s, sightY - 0.004, z + 0.01, 0.003, 0.003, 0.001)
    }
    add(black, 0, sightY - 0.018, tube + 0.009, 0.006, 0.034, 0.009)
    add(0xff7336, 0, sightY - 0.003, tube + 0.015, 0.004, 0.005, 0.003)
  } else {
    add(rail, 0, top + 0.023, z, 0.055, 0.031, 0.075, 0.004)
    for (const s of [-1, 1]) cyl(body, edge, s * 0.029, top + 0.019, z, 0.008, 0.009, 'x', 8)
    if (g.optic === 1) {
      for (const s of [-1, 1]) add(black, s * 0.035, sightY, z, 0.009, 0.067, 0.022, 0.003)
      add(black, 0, sightY + 0.034, z, 0.073, 0.009, 0.022, 0.004)
      add(metal, 0, sightY - 0.035, z + 0.015, 0.072, 0.015, 0.055, 0.004)
      for (let i = -1; i < 2; i++) add(black, i * 0.016, sightY - 0.04, z + 0.044, 0.012, 0.008, 0.004)
      add(0xb46230, 0, sightY - 0.04, z + 0.047, 0.005, 0.003, 0.001)
    } else {
      const length = g.optic === 3 ? 0.18 : 0.083
      for (const dz of [0, 0.007, 0.032, -length * 0.52, -length, -length - 0.01])
        ring(body, dz === 0.007 ? edge : black, 0, sightY, z + dz, 0.043, 0.008)
      const tubeGeo = new T.CylinderGeometry(0.043, 0.043, length + 0.03, 32, 1, true)
      mesh(body, tubeGeo, black, 0, sightY, z - length * 0.5 + 0.015).rotation.x = 1.571
      cyl(body, rail, 0, sightY + 0.049, z - 0.04, 0.019, 0.026)
      cyl(body, metal, 0.05, sightY, z - 0.04, 0.017, 0.027, 'x')
    }
  }
  batch(body)
  batch(mag)
  batch(fore)
  batch(slide)
  let support
  if (fps) {
    const hand = (parent, x, y, z, s) => {
      const p = group(parent, x, y, z)
      oval(p, leather, s * 0.033, 0, 0, 0.086, 0.091, 0.115)
      for (let i = 0; i < 4; i++) {
        const dz = i * 0.021 - 0.035
        oval(p, black, s * 0.042, 0.012, dz, 0.041, 0.069, 0.024)
        oval(p, leather, 0, -0.016, dz, 0.096, 0.035, 0.024)
      }
      oval(p, leather, s * 0.045, 0.036, 0.017, 0.043, 0.049, 0.104).rotation.x = 0.39
      for (let j = 0; j < 4; j++) {
        const joint = box(p, 0x292b25, s * 0.058, 0.041, 0.012 + j * 0.009, 0.022, 0.036, 0.005, 0.002)
        joint.rotation.x = 0.42
      }
      for (let j = 0; j < 3; j++)
        box(p, rubber, s * 0.072, 0.016, j * 0.019 - 0.023, 0.015, 0.031, 0.013, 0.005)
      return p
    }
    const right = hand(root, 0.014, -0.101, gripZ, 1)
    link(right, 0x3e4137, [0.041, -0.029, 0.04], [0.15, -0.23, 0.31], 0.055, 1.53)
    batch(right)
    support = hand(root, -0.012, handgun ? -0.094 : g.grip ? -0.093 : -0.051, handgun ? -0.016 : grab, -1)
    const end = handgun ? 0.192 : 0.28
    link(support, rubber, [-0.046, -0.026, 0.019], [-0.108, -0.079, 0.107], 0.046, 1.13)
    link(support, 0x494c42, [-0.09, -0.057, 0.09], [-0.276, -0.188, end], 0.062, 1.46)
    link(support, rail, [-0.087, -0.052, 0.081], [-0.122, -0.08, 0.117], 0.067, 1.03)
    box(support, rubber, -0.119, -0.023, 0.101, 0.065, 0.043, 0.062, 0.01).rotation.z = 0.24
    for (let i = 0; i < 5; i++)
      box(support, 0x434740, -0.119, -0.001, 0.081 + i * 0.009, 0.046, 0.004, 0.004).rotation.z = 0.24
    batch(support)
  }
  finishSurface(root)
  return { root, slide, fore, mag, body, support, tip: mz, sightY, hold: handgun ? -0.016 : grab }
}
const white = 0xecece2
export const teams = { Friendly: '#5cdbce', Neutral: '#e7c574', Hostile: '#ff7754' }
export function buildNPC(team) {
  const root = new T.Group(),
    torso = group(root),
    legs = []
  const civil = team === 'Neutral',
    ally = team === 'Friendly'
  const cloth = civil ? 0x9b7142 : ally ? 0x485e53 : 0x414549,
    vest = ally ? 0x333f36 : 0x272a2c,
    band = civil ? 0xd9a964 : ally ? 0x45cfc1 : 0xbb4122
  const b = (...a) => box(torso, ...a)
  oval(torso, cloth, 0, 1.218, 0, 0.488, 0.593, 0.318)
  b(cloth, 0, 0.983, 0, 0.363, 0.252, 0.264, 0.065)
  cyl(torso, black, 0, 1.495, 0.017, 0.093, 0.18)
  oval(torso, civil ? 0xb28364 : 0x24252a, 0, 1.647, 0.018, 0.239, 0.317, 0.253)
  oval(torso, civil ? 0x493828 : 0x987058, 0, 1.667, 0.113, 0.207, 0.073, 0.079)
  b(black, 0, 1.674, 0.144, 0.201, 0.047, 0.045, 0.018)
  b(0x464b4c, 0, 1.682, 0.17, 0.16, 0.009, 0.005)
  oval(torso, civil ? 0x232a33 : vest, 0, 1.746, 0, 0.289, 0.185, 0.318)
  b(vest, 0, 1.715, 0.108, 0.244, 0.024, civil ? 0.232 : 0.118, 0.01)
  if (!civil) {
    b(vest, 0, 1.26, 0, 0.443, 0.399, 0.342, 0.049)
    b(0x333636, 0, 1.321, 0.176, 0.359, 0.103, 0.023, 0.01)
    b(band, 0, 1.331, 0.192, 0.21, 0.052, 0.008)
    b(vest, 0, 1.256, -0.19, 0.34, 0.39, 0.147, 0.044)
    for (let j = -1; j <= 1; j++) {
      b(black, j * 0.117, 1.144, 0.173, 0.105, 0.163, 0.067, 0.015)
      b(cloth, j * 0.117, 1.192, 0.21, 0.099, 0.059, 0.019, 0.008)
      b(black, 0, 1.21 + j * 0.067, -0.266, 0.316, 0.021, 0.01)
    }
    b(black, 0, 1.749, 0.14, 0.085, 0.066, 0.049, 0.008)
  }
  b(black, 0, 0.969, 0, 0.423, 0.072, 0.308, 0.025)
  b(metal, 0, 0.964, 0.162, 0.093, 0.057, 0.019)
  for (const s of [-1, 1]) {
    cyl(torso, vest, s * 0.126, 1.654, 0.009, 0.071, 0.039, 'x')
    oval(torso, cloth, s * 0.246, 1.344, 0, 0.179, 0.24, 0.203)
    const hand = civil ? [s * 0.257, 0.917, 0.083] : [s * 0.049, 1.27, s === 1 ? 0.274 : 0.466]
    const elbow = civil ? [s * 0.284, 1.173, 0] : [s * 0.303, 1.164, 0.138]
    link(torso, cloth, [s * 0.253, 1.354, 0], elbow, 0.096, 0.82)
    cyl(torso, band, s * 0.261, 1.32, civil ? 0 : 0.024, 0.099, 0.064)
    link(torso, cloth, elbow, hand, 0.077, 0.79)
    oval(torso, black, ...hand, 0.132, 0.13, 0.139)
    const p = group(root, s * 0.112, 0.87, 0)
    legs.push(p)
    oval(p, cloth, 0, -0.186, 0, 0.208, 0.584, 0.246)
    box(p, vest, s * 0.079, -0.229, 0, 0.104, 0.147, 0.172, 0.029)
    cyl(p, cloth, 0, -0.574, -0.005, 0.076, 0.486, 'y', 10, 1.2)
    box(p, vest, 0, -0.416, 0.064, 0.136, 0.154, 0.087, 0.034)
    box(p, black, 0, -0.791, 0.043, 0.174, 0.158, 0.295, 0.033)
    cyl(p, black, 0, -0.699, 0, 0.084, 0.124)
    batch(p)
  }
  if (!civil) {
    b(black, 0, 1.335, 0.372, 0.074, 0.097, 0.546, 0.01)
    b(metal, 0, 1.4, 0.346, 0.064, 0.084, 0.093)
    b(black, 0, 1.208, 0.37, 0.042, 0.18, 0.078)
    cyl(torso, black, 0, 1.341, 0.686, 0.024, 0.297, 'z')
  }
  batch(torso)
  return { root, torso, legs }
}
