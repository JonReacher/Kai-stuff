import { T, box, oval, cyl, group, mesh, batch, painted, glowTexture } from './mesh.js'
import { solid, blocks, prepare } from './navigation.js'
let seed = 1451
const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
function texture(kind, tile) {
  const tex = painted(512, 512, (c, w, h) => {
    c.fillStyle = kind === 'grass' ? '#717363' : '#cdcdcb'
    c.fillRect(0, 0, w, h)
    if (kind === 'oak' || kind === 'walnut') {
      c.fillStyle = '#3a2d28'
      c.fillRect(0, 0, w, h)
      for (let j = 0; j < 16; j++) {
        const x = Math.floor(rand() * 512)
        for (const x0 of [x - 512, x]) {
          c.fillStyle = 'hsl(30 30% ' + (48 + rand() * 17) + '%)'
          c.fillRect(x0, j * 32, 511, 31)
        }
        for (let i = 0; i < 168; i++) {
          c.fillStyle = rand() < 0.7 ? '#22170c17' : '#ffe2c620'
          c.fillRect(rand() * 512, j * 32 + rand() * 31, rand() * 130, rand() * 1.6)
        }
      }
    } else if (kind === 'stone') {
      for (let j = 0; j < 14; j++)
        for (let i = 0; i < 6; i++) {
          c.fillStyle = 'hsl(26 6% ' + (40 + rand() * 25) + '%)'
          c.fillRect((i - 0.5 * (j % 2)) * 112, j * 37, 110, 35)
        }
    } else if (kind === 'grass') {
      for (let i = 0; i < 15000; i++) {
        const x = rand() * w,
          y = rand() * h
        if (i % 100 === 0) {
          c.beginPath()
          c.strokeStyle = rand() < 0.6 ? '#292d298c' : '#bab78770'
        }
        c.moveTo(x, y)
        c.lineTo(x + rand() * 7 - 3, y - rand() * 11)
        if (i % 100 === 99) c.stroke()
      }
    }
    const img = c.getImageData(0, 0, w, h),
      a = img.data
    for (let i = 0; i < a.length; i += 4) {
      const n = (rand() - 0.5) * (kind === 'oak' ? 17 : kind === 'grass' ? 90 : 43)
      a[i] += n
      a[i + 1] += n
      a[i + 2] += n
    }
    c.putImageData(img, 0, 0)
  })
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.anisotropy = 4
  tex.userData.tile = tile
  return (color) => new T.MeshLambertMaterial({ map: tex, color })
}
function forest(scene, world) {
  const sky = new T.Mesh(
    new T.SphereGeometry(90, 40, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 v;
   void main(){
    vec3 d=normalize(v);float h=smoothstep(-.08,.57,d.y);
    float a=max(0.,dot(d,normalize(vec3(-.42,.13,-1.))));
    vec3 c=mix(vec3(.54,.65,.74),vec3(.08,.19,.32),h)+vec3(.68,.26,.05)*pow(a,9.)+vec3(.87,.61,.27)*pow(a,260.);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`,
    }),
  )
  sky.renderOrder = -5
  scene.add(sky)
  const forest = group(scene)
  const treeMap = painted(256, 640, (c) => {
    c.fillStyle = '#878580'
    c.fillRect(125, 32, 6, 610)
    const paths = Array.from({ length: 4 }, () => new Path2D())
    function branch(x, y, l, a, d) {
      const X = x + l * Math.cos(a),
        Y = y + l * Math.sin(a)
      paths[d].moveTo(x, y)
      paths[d].lineTo(X, Y)
      if (!d) return
      for (let j = 0; j < 7; j++) {
        const t = 0.14 + j * 0.125
        branch(
          x + (X - x) * t,
          y + (Y - y) * t,
          l * (0.35 + rand() * 0.34) * (1 - 0.75 * t),
          a + (j % 2 ? 1 : -1) * (0.37 + rand() * 0.72),
          d - 1,
        )
      }
    }
    for (let i = 0; i < 188; i++) {
      const y = 19 + rand() * 541
      branch(
        128,
        y,
        (8 + y * 0.18) * (0.33 + rand() * 0.72),
        i % 2 ? 0.16 + rand() * 0.51 : Math.PI - 0.14 - rand() * 0.51,
        3,
      )
    }
    paths.forEach((v, d) => {
      c.strokeStyle = d > 1 ? '#abaeaa' : '#dddfd9'
      c.lineWidth = d + 0.95
      c.stroke(v)
    })
  })
  const treeMat = new T.MeshLambertMaterial({ map: treeMap, alphaTest: 0.43, side: T.DoubleSide })
  const plane = new T.PlaneGeometry()
  for (let i = 0; i < 142; i++) {
    const a = rand() * 6.283,
      r = 25 + rand() * 29,
      h = 9 + rand() * 19,
      x = Math.sin(a) * r,
      z = Math.cos(a) * r
    treeMat.color.setHex([0x243d41, 0x192d34, 0x3d504e][i % 3])
    const o = mesh(forest, plane, treeMat.clone(), x, h * 0.48, z)
    o.rotation.y = a
    o.scale.set(h * 0.49, h, 1)
  }
  batch(forest, () => {})
  for (let i = 0; i < 36; i++) {
    const a = i * 0.175,
      h = 13 + rand() * 22
    cyl(world, 0x526277, Math.sin(a) * 66, -3, Math.cos(a) * 66, 18, h * 1.7, 'y', 7, 0.04)
  }
}
export function makeWorld(scene) {
  blocks.length = 0
  seed = 1451
  scene.background = new T.Color(0xb0c3ca)
  scene.fog = new T.FogExp2(0x91a7b8, 0.021)
  scene.add(new T.HemisphereLight(0xfff6ef, 0x9099b1, 1.36))
  const sun = new T.DirectionalLight(0xffdeb3, 1.53)
  sun.position.set(-6, 11, -7)
  scene.add(sun)
  const fill = new T.DirectionalLight(0xa2c5da, 0.84)
  fill.position.set(6, 4, 5)
  scene.add(fill)
  const world = group(scene)
  world.userData.foliage = true
  const oak = texture('oak', 3.7),
    concrete = texture('concrete', 2.8),
    rock = texture('stone', 3.8)
  const wall = concrete(0xe4dfcf),
    slate = concrete(0x727574),
    white = 0xd9d6ca,
    walnut = oak(0x976342),
    cedar = oak(0xdba16b),
    stone = rock(0xc3b9a4),
    steel = 0x202628
  const lamp = new T.MeshBasicMaterial({ color: 0xffdc94 })
  const lights = [],
    soft = glowTexture(),
    glass = group(scene),
    shade = group(scene),
    lit = group(scene),
    halo = group(scene)
  const disk = new T.PlaneGeometry()
  function glow(x, y, z, size) {
    const o = mesh(halo, disk, new T.MeshBasicMaterial({ color: 0xff9c44, map: soft }), x, y, z)
    o.scale.set(size, size, 1)
    o.rotation.y = Math.atan2(-x, -z)
  }
  function pool(x, y, z, size, color, opacity, bright = false) {
    const m = new T.MeshBasicMaterial({
      color,
      map: soft,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: bright ? T.AdditiveBlending : T.NormalBlending,
    })
    const o = mesh(bright ? lit : shade, disk, m, x, y, z)
    o.scale.set(size, size, 1)
    o.rotation.x = -Math.PI / 2
    if (bright) lights.push([x, z])
    return o
  }
  const art = (...args) => box(world, ...args)
  function prop(c, x, y, z, w, h, d, cost = 1.45) {
    solid(x, y, z, w, h, d, cost)
    return art(c, x, y, z, w, h, d)
  }
  function floor(c, x, y, z, w, d, n = 1) {
    const a = mesh(world, new T.PlaneGeometry(w, d, n, n), c, x, y, z)
    a.rotation.x = -Math.PI / 2
  }
  floor(texture('grass', 3)(0xb5bd94), 0, -0.045, 0, 130, 130, 8)
  floor(concrete(0x83888b), 0, -0.028, -17, 8, 20)
  floor(slate, 0, -0.02, 0, 23, 16, 12)
  floor(oak(0xe7bc92), 0, 0, 0, 20, 14, 36)
  solid(0, -0.1, 0, 42, 0.2, 42)
  art(walnut, 0, 3.34, 0, 22, 0.25, 16)
  solid(0, 3.34, 0, 22, 0.25, 16)
  art(steel, 0, 3.52, 0, 22.3, 0.18, 16.3)
  for (let x = -9; x <= 9; x += 3) art(steel, x, 3.11, 0, 0.13, 0.2, 14)
  for (const x of [-7.5, -4.5, -1.5, 1.5, 4.5, 7.5])
    for (const z of [-5, 0, 4.8]) {
      cyl(world, steel, x, 3.146, z, 0.155, 0.125)
      cyl(world, lamp, x, 3.08, z, 0.13, 0.025)
      pool(x, 0.014, z, 5.4, 0xff9845, 0.26, true)
      glow(x, 3.06, z, 1.15)
    }
  // Structural shell, open front, back and side entrances.
  for (const z of [-7, 7]) {
    for (const s of [-1, 1]) {
      prop(stone, s * 9, 1.61, z, 2, 3.22, 0.28, Infinity)
      prop(walnut, s * 1.64, 1.61, z, 1, 3.22, 0.24, 2.4)
      for (let j = 0; j < 4; j++) prop(steel, s * (2.13 + j * 1.96), 1.61, z, 0.085, 3.22, 0.16, 4)
      prop(steel, s * 5.06, 0.09, z, 5.86, 0.18, 0.22, 4)
      const pane = solid(s * 5.06, 1.53, z, 5.78, 2.78, 0.025, 0.07)
      pane.glass = true
      box(
        glass,
        new T.MeshBasicMaterial({ color: 0x91bcd6, opacity: 0.095, transparent: true, depthWrite: false }),
        s * 5.06,
        1.53,
        z,
        5.78,
        2.78,
        0.025,
      )
    }
    prop(steel, 0, 3.052, z, 20, 0.31, 0.28, 4)
    art(steel, 0, 2.71, z, 2.35, 0.48, 0.19)
    art(lamp, 0, 2.459, z, 1.99, 0.029, 0.196)
    art(steel, 0, 0.018, z, 2.4, 0.03, 0.21)
    for (const s of [-1, 1]) art(steel, s * 1.12, 1.26, z, 0.079, 2.52, 0.29)
  }
  for (const x of [-10, 10]) {
    prop(stone, x, 1.61, -4, 0.28, 3.22, 6, Infinity)
    prop(wall, x, 1.61, 4, 0.28, 3.22, 6, Infinity)
    prop(walnut, x, 2.82, 0, 0.28, 0.8, 2)
    for (const z of [-1, 1]) art(steel, x, 1.28, z, 0.34, 2.56, 0.12)
    art(lamp, x, 2.413, 0, 0.25, 0.023, 1.94)
  }
  for (const s of [-1, 1]) {
    prop(wall, s * 7.4, 1.61, 2.1, 5.1, 3.22, 0.18, 2.1)
    prop(walnut, s * 2.35, 1.61, 2.1, 1.25, 3.22, 0.18, 1.65)
    prop(wall, s * 1.72, 1.61, 4.54, 0.18, 3.22, 4.94, 2.1)
    art(steel, s * 3.91, 2.86, 2.1, 1.91, 0.7, 0.18)
    solid(s * 3.91, 2.86, 2.1, 1.91, 0.7, 0.18)
    for (const x of [2.95, 4.85]) art(steel, s * x, 1.26, 2.1, 0.1, 2.52, 0.24)
    for (let j = 0; j < 12; j++) art(cedar, s * (1.78 + 0.095 * j), 1.61, 1.993, 0.053, 3.22, 0.06)
  }
  // Lounge, rug, sectional, table and fireplace.
  floor(concrete(0x536263), -5.35, 0.012, -2.79, 5, 4.8)
  for (const x of [-7.7, -3]) art(0xb6aa94, x, 0.016, -2.79, 0.037, 0.01, 4.62)
  function sofa(x, z, rotation) {
    const p = group(world, x, 0, z)
    p.rotation.y = rotation
    const fabric = concrete(0xb0a693),
      dark = 0x353538
    box(p, dark, 0, 0.159, 0, 3.14, 0.23, 0.88)
    for (let i = -1; i < 2; i++) {
      box(p, fabric, i * 0.963, 0.371, 0, 0.96, 0.227, 0.94, 0.058)
      box(p, fabric, i * 0.963, 0.702, -0.38, 0.96, 0.65, 0.24, 0.069).rotation.x = -0.11
    }
    for (const s of [-1, 1]) {
      box(p, fabric, 1.536 * s, 0.51, 0, 0.207, 0.41, 0.97, 0.047)
      box(p, s < 0 ? 0x864e2a : 0x334346, 1.204 * s, 0.706, -0.041, 0.48, 0.46, 0.224, 0.048).rotation.z =
        s * 0.21
    }
    solid(x, 0.52, z, rotation ? 1 : 3.2, 1.04, rotation ? 3.2 : 1, 0.86)
    pool(x, 0.025, z, 4, 0x140e08, 0.66).scale.set(rotation ? 2.4 : 5.6, rotation ? 6 : 2.4, 1)
  }
  sofa(-5.62, -5.05, 0)
  sofa(-3.18, -2.52, -Math.PI / 2)
  prop(walnut, -5.49, 0.27, -2.81, 1.56, 0.46, 1.19, 1)
  art(slate, -5.49, 0.519, -2.81, 1.72, 0.054, 1.3)
  art(white, -5.12, 0.57, -2.93, 0.37, 0.05, 0.24)
  art(0x272932, -5.06, 0.608, -2.82, 0.31, 0.036, 0.21).rotation.y = 0.2
  cyl(world, 0xa68960, -5.8, 0.68, -2.73, 0.086, 0.3)
  prop(steel, -9.61, 1.33, -3.81, 0.64, 2.66, 2.67, 5)
  art(0x0c1016, -9.25, 1.7, -3.81, 0.1, 1.25, 2.32)
  art(0x332215, -9.25, 0.58, -3.81, 0.13, 0.62, 2.1)
  art(lamp, -9.16, 0.35, -3.81, 0.039, 0.049, 1.91)
  for (let i = 0; i < 25; i++)
    cyl(world, lamp, -9.17, 0.445, -4.69 + i * 0.072, 0.046, 0.14 + rand() * 0.21, 'y', 5, 0.01)
  pool(-8.92, 0.031, -3.81, 4, 0xff7633, 0.63, true)
  function plant(x, z, y = 0, scale = 1) {
    const p = group(world, x, y, z)
    p.userData.foliage = true
    p.scale.setScalar(scale)
    cyl(p, 0x403f39, 0, 0.27, 0, 0.21, 0.54, 'y', 12, 1.31)
    cyl(p, 0x261a13, 0, 0.54, 0, 0.242, 0.02)
    for (let i = 0; i < 22; i++) {
      const a = rand() * 6.28,
        l = rand() * 0.38
      const leaf = oval(
        p,
        i % 2 ? 0x364e2c : 0x526640,
        Math.cos(a) * l,
        0.72 + rand() * 0.57,
        Math.sin(a) * l,
        0.13,
        0.67,
        0.12,
      )
      leaf.rotation.z = -Math.cos(a) * l * 2
      leaf.rotation.x = Math.sin(a) * l * 2
    }
  }
  plant(-8.75, -6)
  plant(-2.48, 1.27, 0, 1.14)
  plant(8.7, 1.39)
  plant(2.43, -6.35)
  // Island and full-height kitchen cabinetry.
  prop(walnut, 5.11, 0.493, -2.57, 1.46, 0.986, 4.4)
  art(wall, 5.11, 1.015, -2.57, 1.62, 0.088, 4.56)
  for (let j = 0; j < 3; j++) {
    const z = -4 + j * 1.42
    cyl(world, steel, 5.1, 2.85, z, 0.015, 0.69)
    cyl(world, steel, 5.1, 2.43, z, 0.235, 0.234, 'y', 16, 0.39)
    cyl(world, lamp, 5.1, 2.307, z, 0.209, 0.028)
    glow(5.1, 2.28, z, 1.42)
    cyl(world, steel, 3.77, 0.37, z, 0.046, 0.74)
    cyl(world, steel, 3.77, 0.04, z, 0.28, 0.08)
    cyl(world, cedar, 3.77, 0.759, z, 0.287, 0.098)
  }
  plant(5, -1, 1.06, 0.42)
  cyl(world, 0x3a4847, 5.14, 1.13, -3.44, 0.33, 0.15, 'y', 16, 1.25)
  for (let j = 0; j < 5; j++)
    oval(
      world,
      j % 2 ? 0xb8401b : 0xcf812c,
      5 + rand() * 0.27,
      1.224,
      -3.57 + rand() * 0.3,
      0.17,
      0.16,
      0.17,
    )
  prop(slate, 9.32, 1.17, -5.76, 1, 2.34, 1.39, 4)
  art(steel, 8.797, 1.24, -5.76, 0.049, 2, 0.037)
  for (let j = 0; j < 4; j++) {
    const z = -4.52 + j * 0.88
    prop(walnut, 9.4, 0.49, z, 0.96, 0.98, 0.86)
    art(steel, 8.904, 0.77, z, 0.03, 0.032, 0.47)
    art(cedar, 9.57, 2.37, z, 0.59, 1.16, 0.86)
    art(lamp, 9.55, 1.78, z, 0.29, 0.032, 0.85)
  }
  art(wall, 9.4, 1.01, -3.2, 1.06, 0.08, 3.59)
  // Bedroom and study.
  prop(walnut, -8.26, 0.231, 4.68, 2.86, 0.43, 2.33)
  art(white, -8.26, 0.552, 4.68, 2.84, 0.29, 2.29, 0.06)
  art(0x405259, -7.83, 0.694, 4.68, 2.04, 0.162, 2.38, 0.07)
  for (const z of [4.1, 5.24]) art(white, -9.32, 0.779, z, 0.58, 0.23, 0.96, 0.065)
  prop(cedar, 7.19, 0.394, 3.1, 3.8, 0.78, 1.03)
  art(steel, 7.19, 1.26, 3.02, 1.51, 0.77, 0.099)
  art(steel, 7.19, 0.84, 3.02, 0.22, 0.32, 0.11)
  art(steel, 7.19, 0.8, 3.41, 0.77, 0.042, 0.25)
  for (const s of [-1, 1]) {
    const x = s * 7.31
    art(steel, x, 1.73, 1.97, 2.61, 1.47, 0.086)
    art(0xb2bab3, x, 1.73, 1.91, 2.54, 1.4, 0.04)
    for (let j = 0; j < 19; j++) {
      const t = 0.22 + rand() * 0.72
      art(j % 2 ? 0x3c575d : 0x466f71, x - 1.17 + j * 0.13, 1.044 + t / 2, 1.871, 0.13, t, 0.028)
    }
    art(0xf2a252, x + 0.59, 2.05, 1.843, 0.35, 0.35, 0.021, 0.01)
  }
  forest(scene, world)
  for (const s of [-1, 1]) {
    for (let i = -20; i <= 20; i += 4) {
      for (const [x, z] of [
        [i, 21 * s],
        [21 * s, i],
      ]) {
        const along = Math.abs(x) === 21
        prop(walnut, x, 1.08, z, along ? 0.16 : 4, 2.22, along ? 4 : 0.16, 2.4)
        art(steel, x + s * 0.02, 1.108, z, 0.24, 2.34, 0.24)
        art(0x303639, x, 2.18, z, along ? 0.21 : 4, 0.1, along ? 4 : 0.21)
        if (!along)
          for (let j = 0; j < 9; j++) {
            const h = rand() * 0.72 + 0.3
            oval(
              world,
              j % 2 ? 0x455531 : 0x314832,
              x + (rand() - 0.5) * 4,
              h * 0.48,
              z - s * 0.64,
              0.94,
              h,
              0.82,
            )
          }
      }
    }
    for (let i = 0; i < 17; i++) {
      const x = s * (11.95 + rand() * 8.2),
        z = -19 + rand() * 38
      const h = 5 + rand() * 6
      prop(0x403831, x, h * 0.5, z, 0.4, h, 0.4, 3)
      for (let j = 0; j < 4; j++)
        cyl(
          world,
          j % 2 ? 0x2e443d : 0x374b42,
          x,
          h * 0.81 + j * 1.37,
          z,
          2.5 - j * 0.39,
          4.45,
          'y',
          9,
          0.06,
        )
      for (let j = 0; j < 6; j++)
        oval(world, 0x46523a, x + rand() - 0.5, 0.22, z + rand() - 0.5, 0.91, 0.4 + rand() * 0.44, 0.73)
      pool(x, 0.003, z, 5, 0x0c141b, 0.6)
    }
    for (const z of [-16, -11, 11, 16]) {
      for (const x of [4.6, 9.1]) {
        art(steel, s * x, 0.485, z, 0.15, 0.97, 0.15)
        art(lamp, s * x, 0.974, z, 0.158, 0.14, 0.158)
        pool(s * x, -0.01, z, 3.6, 0xff9e52, 0.58, true)
        glow(s * x, 1, z, 1.92)
      }
      const x = s * (5.9 + rand() * 2)
      prop(rock(0x888985), x, 0.51, z, 2.37, 1.1, 1.42, Infinity)
      for (let j = 0; j < 8; j++)
        oval(
          world,
          j % 2 ? 0x364736 : 0x526042,
          x + rand() * 1.84 - 0.92,
          1.07,
          z + rand() * 0.76 - 0.38,
          0.93,
          0.5 + rand() * 0.51,
          0.83,
        )
    }
  }
  const blade = new T.BufferGeometry()
  blade.setAttribute('position', new T.Float32BufferAttribute([-0.035, 0, 0, 0.035, 0, 0, 0.1, 0.36, 0], 3))
  blade.computeVertexNormals()
  for (let i = 0; i < 110; i++) {
    const x = rand() * 40 - 20,
      z = (i % 2 ? 1 : -1) * (8.3 + rand() * 12)
    if (Math.abs(x) < 4) continue
    for (let j = 0; j < 9; j++) {
      const grass = mesh(world, blade, 0x626848, x + rand() * 0.3 - 0.15, 0, z + rand() * 0.3 - 0.15)
      grass.rotation.y = rand() * 6.28
      grass.scale.y = 0.6 + rand() * 0.9
    }
  }
  // Pack the soft shadows, downlights and lens glows into three draw calls.
  for (const b of blocks) {
    if (b.min.y > 0.15 || b.max.y < 0.18 || b.glass || Math.abs(b.min.z) > 20.5 || Math.abs(b.min.x) > 20.5)
      continue
    const p = b.getCenter(new T.Vector3()),
      d = b.getSize(new T.Vector3())
    const shadow = pool(p.x, 0.024, p.z, 1, 0x050809, 0.87)
    shadow.scale.set(d.x * 1.5 + 1.42, d.z * 1.5 + 1.42, 1)
  }
  for (const [layer, opacity] of [
    [shade, 0.79],
    [lit, 0.26],
    [halo, 0.45],
  ]) {
    batch(layer)
    for (const o of layer.children)
      Object.assign(o.material, {
        opacity,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: layer === shade ? T.NormalBlending : T.AdditiveBlending,
      })
  }
  batch(world, (p, n, c) => {
    if (Math.abs(p.x) < 10.5 && Math.abs(p.z) < 7.5 && p.y < 3.36) {
      const ao = 0.71 + 0.29 * Math.min(1, Math.max(0, p.y))
      c.r *= ao
      c.g *= ao * 0.91
      c.b *= ao * 0.82
      if (p.y < 0.1 && n.y > 0.9) {
        let strength = 0
        for (const [x, z] of lights) strength += Math.exp(-((x - p.x) ** 2 + (z - p.z) ** 2) * 0.74)
        c.multiplyScalar(0.8 + strength)
      }
    } else {
      c.r *= 0.48
      c.g *= 0.6
      c.b *= 0.84
    }
  })
  prepare()
  return soft
}
