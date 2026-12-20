// Local-space ellipsoids. +z is forward. Dimensions match the standing rig.
// The values below are fictional game balance, not a medical model.
export const structures = [],
  zones = []
function part(list, name, x, y, z, w, h, d, type, trauma, loss) {
  list.push({ name, x, y, z, w, h, d, type, trauma, loss })
}
const zone = (name, ...p) => part(zones, name, ...p.slice(0, 6), 'zone', p[6], p[7])
const organ = (name, ...p) => part(structures, name, ...p.slice(0, 6), 'organ', p[6], p[7])
const bone = (name, ...p) => part(structures, name, ...p, 'bone', 0.18, 0.35)
const vessel = (name, ...p) => part(structures, name, ...p, 'vessel', 0.34, 4.2)
zone('Head', 0, 1.65, 0.022, 0.13, 0.16, 0.15, 1.26, 1.5)
zone('Neck', 0, 1.49, 0, 0.092, 0.094, 0.1, 1.12, 2.1)
zone('Chest', 0, 1.292, 0, 0.246, 0.234, 0.168, 0.78, 1.12)
zone('Abdomen', 0, 1.075, 0, 0.191, 0.198, 0.142, 0.73, 1.36)
zone('Pelvis', 0, 0.91, 0, 0.203, 0.144, 0.148, 0.64, 0.88)
bone('Skull', 0, 1.683, 0.01, 0.12, 0.124, 0.135)
bone('Mandible', 0, 1.558, 0.097, 0.095, 0.041, 0.057)
bone('Sternum', 0, 1.32, 0.129, 0.038, 0.12, 0.02)
bone('Pelvic ring', 0, 0.925, -0.038, 0.167, 0.083, 0.09)
organ('Brain', 0, 1.697, 0.006, 0.109, 0.098, 0.122, 3.6, 2.2)
organ('Brainstem', 0, 1.606, -0.042, 0.033, 0.055, 0.033, 4, 2)
organ('Trachea', 0, 1.49, 0.042, 0.024, 0.089, 0.025, 0.52, 1.3)
organ('Thyroid', 0, 1.473, 0.071, 0.034, 0.022, 0.012, 0.15, 0.48)
organ('Heart', 0.037, 1.279, 0.047, 0.063, 0.086, 0.074, 2.3, 9)
vessel('Aorta', 0.012, 1.208, -0.041, 0.021, 0.195, 0.019)
vessel('Vena cava', -0.025, 1.178, -0.033, 0.017, 0.167, 0.021)
organ('Liver', -0.072, 1.131, 0.046, 0.107, 0.071, 0.078, 0.54, 3)
organ('Gallbladder', -0.076, 1.081, 0.09, 0.024, 0.032, 0.018, 0.13, 0.42)
organ('Stomach', 0.069, 1.122, 0.053, 0.069, 0.065, 0.073, 0.35, 1.05)
organ('Spleen', 0.137, 1.137, -0.026, 0.033, 0.066, 0.059, 0.46, 2.5)
organ('Pancreas', 0.036, 1.093, -0.002, 0.092, 0.021, 0.035, 0.31, 0.83)
organ('Small intestine', 0, 1.012, 0.042, 0.117, 0.083, 0.079, 0.24, 1)
organ('Colon', 0, 1.066, 0.083, 0.152, 0.029, 0.044, 0.29, 1.5)
organ('Bladder', 0, 0.921, 0.052, 0.055, 0.044, 0.052, 0.13, 0.65)
for (let i = 0; i < 24; i++)
  bone(
    i < 7
      ? 'C' + (i + 1) + ' vertebra'
      : i < 19
        ? 'T' + (i - 6) + ' vertebra'
        : 'L' + (i - 18) + ' vertebra',
    0,
    1.556 - 0.026 * i,
    -(i < 7 ? 0.049 : 0.093),
    0.034,
    0.015,
    0.029,
  )
for (const s of [-1, 1]) {
  const side = s === 1 ? 'L ' : 'R '
  zone(side + 'upper arm', s * 0.249, 1.301, 0.014, 0.086, 0.183, 0.092, 0.45, 0.68)
  zone(side + 'forearm', s * 0.23, 1.175, 0.149, 0.08, 0.104, 0.194, 0.38, 0.52)
  zone(side + 'hand', s * 0.16, 1.194, 0.33, 0.087, 0.078, 0.095, 0.33, 0.51)
  zone(side + 'thigh', s * 0.109, 0.664, 0, 0.105, 0.263, 0.117, 0.55, 1.05)
  zone(side + 'shin', s * 0.12, 0.264, 0.005, 0.082, 0.25, 0.091, 0.42, 0.69)
  zone(side + 'foot', s * 0.122, 0.071, 0.061, 0.093, 0.078, 0.151, 0.3, 0.41)
  bone(side + 'clavicle', s * 0.119, 1.424, 0.056, 0.121, 0.026, 0.03)
  bone(side + 'scapula', s * 0.138, 1.345, -0.087, 0.075, 0.092, 0.033)
  for (let i = 1; i <= 12; i++)
    bone(side + 'rib ' + i, s * (0.095 + i * 0.002), 1.438 - i * 0.024, 0, 0.09, 0.009, 0.138)
  bone(side + 'humerus', s * 0.251, 1.299, 0.006, 0.035, 0.167, 0.034)
  bone(side + 'radius', s * 0.224, 1.195, 0.184, 0.02, 0.03, 0.141)
  bone(side + 'ulna', s * 0.251, 1.167, 0.18, 0.02, 0.029, 0.127)
  bone(side + 'femur', s * 0.106, 0.67, 0, 0.042, 0.224, 0.046)
  bone(side + 'patella', s * 0.12, 0.473, 0.067, 0.054, 0.048, 0.025)
  bone(side + 'fibula', s * 0.157, 0.263, -0.014, 0.017, 0.202, 0.021)
  bone(side + 'tibia', s * 0.109, 0.269, 0.027, 0.029, 0.205, 0.032)
  bone(side + 'talus', s * 0.124, 0.087, 0, 0.048, 0.048, 0.068)
  organ(side + 'eye', s * 0.048, 1.659, 0.148, 0.02, 0.019, 0.017, 0.23, 0.3)
  organ(side + 'lung', s * 0.112, 1.303, -0.012, 0.086, 0.143, 0.111, 0.53, 2.1)
  organ(side + 'kidney', s * 0.099, 1.079, -0.077, 0.043, 0.06, 0.033, 0.44, 1.83)
  organ(side + 'adrenal gland', s * 0.097, 1.145, -0.071, 0.026, 0.02, 0.021, 0.16, 0.35)
  vessel(side + 'carotid', s * 0.052, 1.497, 0.013, 0.014, 0.072, 0.021)
  vessel(side + 'brachial artery', s * 0.212, 1.292, 0, 0.015, 0.12, 0.014)
  vessel(side + 'femoral artery', s * 0.061, 0.716, 0.045, 0.017, 0.186, 0.018)
}
export function body(armor = 0, helmet = 0) {
  return {
    hp: 100,
    blood: 100,
    pain: 0,
    bleed: 0,
    armor,
    helmet,
    leg: 0,
    arm: 0,
    lung: 0,
    wounds: new Map(),
    log: [],
    hits: 0,
  }
}
function intersection(e, x, y, z, u, v, w) {
  const a = (x - e.x) / e.w,
    b = (y - e.y) / e.h,
    c = (z - e.z) / e.d
  u /= e.w
  v /= e.h
  w /= e.d
  const A = u * u + v * v + w * w,
    B = a * u + b * v + c * w,
    disc = B * B - A * (a * a + b * b + c * c - 1)
  if (disc < 0 || B > Math.sqrt(disc)) return Infinity
  return Math.max(0, (-B - Math.sqrt(disc)) / A)
}
export function trace(actor, origin, dir, limit) {
  const sin = Math.sin(actor.angle),
    cos = Math.cos(actor.angle),
    k = actor.height || 1
  const X = origin.x - actor.x,
    Z = origin.z - actor.z
  const params = [
    X * cos - Z * sin,
    origin.y / k,
    Z * cos + X * sin,
    dir.x * cos - dir.z * sin,
    dir.y / k,
    dir.z * cos + dir.x * sin,
  ]
  let region
  for (const e of zones) {
    const d = intersection(e, ...params)
    if (d < limit) {
      limit = d
      region = e
    }
  }
  if (!region) return null
  const layers = []
  for (const e of structures) {
    const t = intersection(e, ...params)
    if (t < limit + 0.41) layers.push({ e, t })
  }
  layers.sort((a, b) => a.t - b.t)
  return { distance: limit, region, layers }
}
const clamp = (n) => Math.min(1, Math.max(0, n))
export function wound(b, hit, power, penetration) {
  const { region, layers, distance } = hit,
    zone = region.name
  const plate = zone === 'Chest' ? 'armor' : zone === 'Head' ? 'helmet' : null
  let absorbed = 0
  if (plate && b[plate] > 0) {
    const resistance = (plate === 'armor' ? 1.6 : 1.04) * (0.55 + (0.45 * b[plate]) / 100)
    absorbed = Math.min(b[plate] * 0.94, power * 0.86 * clamp(resistance / penetration - 0.32))
    b[plate] = Math.max(0, b[plate] - power * 0.81)
    power -= absorbed
    penetration *= 1 - absorbed / (power + absorbed)
  }
  const force = Math.min(1.6, power / 37)
  let damage = region.trauma * power,
    bleed = region.loss * force,
    depth = penetration * 0.36
  const affected = []
  for (const { e, t } of layers) {
    if (t - distance > depth || force < 0.155) break
    const fracture = e.type === 'bone'
    depth -= fracture ? 0.074 : 0.025
    const integrity = b.wounds.get(e.name)?.integrity ?? 100
    const left = Math.max(0, integrity - force * (fracture ? 77 : 104))
    const broken = fracture && left < 40
    const status = fracture
      ? broken
        ? 'Fractured'
        : 'Bruised'
      : e.type === 'vessel'
        ? 'Bleeding'
        : left < 30
          ? 'Critical'
          : 'Wounded'
    b.wounds.set(e.name, { name: e.name, type: e.type, status, integrity: left })
    affected.push(e.name)
    damage += Math.min(58, power) * e.trauma
    bleed += e.loss * force
    if (e.name.includes('lung') || e.name === 'Trachea') b.lung = clamp(b.lung + force * 0.61)
    if (broken && e.name.includes('vertebra')) b.leg = 1
    if (broken && /femur|tibia|patella|fibula|Pelvic/.test(e.name)) b.leg = clamp(b.leg + 0.61)
    if (broken && /humerus|ulna|radius|clavicle/.test(e.name)) b.arm = clamp(b.arm + 0.54)
  }
  if (/thigh|shin|foot|Pelvis/.test(zone)) b.leg = clamp(b.leg + force * 0.27)
  if (/arm|hand/.test(zone)) b.arm = clamp(b.arm + force * 0.31)
  b.pain = clamp(b.pain + damage * 0.012)
  b.hp = Math.max(0, b.hp - damage)
  b.bleed += bleed
  b.hits++
  const entry = { zone, affected, damage: Math.round(damage), absorbed: Math.round(absorbed) }
  b.log.unshift(entry)
  if (b.log.length > 15) b.log.pop()
  return entry
}
export function vitals(b, dt) {
  b.blood = Math.max(0, b.blood - b.bleed * dt)
  b.pain = Math.max(0, b.pain - 0.047 * dt)
  b.hp = Math.max(0, b.hp - dt * (b.bleed * 0.19 + Math.max(0, 50 - b.blood) * 0.12))
  if (b.blood <= 22) b.hp = 0
}
export function treat(b) {
  b.hp = Math.min(100, b.hp + 39)
  b.bleed = b.pain = 0
  b.arm *= 0.5
  b.leg *= 0.5
  b.lung *= 0.65
  for (const w of b.wounds.values()) w.status = w.status === 'Fractured' ? 'Splinted' : 'Stabilized'
}
