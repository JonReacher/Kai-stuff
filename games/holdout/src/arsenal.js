// Tuned game values. Impulse, armor resistance and spread are simulation units.
export const classes = ['Rifles', 'SMGs', 'Shotguns', 'Marksman', 'Bolt action', 'LMGs', 'Sidearms']
export const optics = ['Iron', 'Reflex', '2× prism', '4× scope']
export const muzzles = ['Standard', 'Brake', 'Suppressor']
export const grips = ['Standard', 'Vertical', 'Angled']
const cartridges = {
  '5.56 NATO': [37, 880, 1.28],
  '5.45×39': [35, 890, 1.32],
  '7.62×39': [46, 730, 1.42],
  '7.62 NATO': [58, 820, 1.72],
  '.300 BLK': [44, 620, 1.19],
  '6.8 SPC': [49, 775, 1.58],
  '9×19': [27, 375, 0.72],
  '.45 ACP': [36, 275, 0.69],
  '10 mm': [39, 390, 0.89],
  '5.7×28': [26, 715, 1.24],
  '4.6×30': [24, 710, 1.19],
  '9×39': [42, 300, 1.21],
  '12 gauge': [16, 400, 0.48],
  '20 gauge': [13, 385, 0.43],
  '7.62×54R': [67, 835, 1.87],
  '.338 Lapua': [95, 910, 2.4],
  '.308 Win': [71, 830, 1.83],
  '6.5 CM': [60, 845, 1.79],
  '.50 BMG': [130, 895, 3.1],
  '.357 Mag': [54, 427, 1.04],
  '.44 Mag': [68, 440, 1.11],
  '.50 AE': [66, 455, 1.28],
  '.380 ACP': [24, 302, 0.56],
}
// Name, cartridge, capacity, cyclic rate, climb, dispersion, reload, length, design, finish, selector.
const groups = [
  [
    ['M4A1', '5.56 NATO', 30, 800, 1.22, 0.14, 2.12, 84, 'ar'],
    ['AK-47', '7.62×39', 30, 600, 1.93, 0.22, 2.55, 89, 'ak', 'wood'],
    ['HK416 A5', '5.56 NATO', 30, 850, 1.28, 0.13, 2.22, 81, 'ar', 'sand'],
    ['SCAR-H', '7.62 NATO', 20, 625, 2.17, 0.13, 2.52, 96, 'scar', 'sand'],
    ['AK-74M', '5.45×39', 30, 650, 1.24, 0.18, 2.44, 94, 'ak'],
    ['MCX Rattler', '.300 BLK', 30, 800, 1.62, 0.29, 1.98, 64, 'ar', 'slate'],
    ['AUG A3', '5.56 NATO', 30, 725, 1.16, 0.13, 2.62, 79, 'bull', 'olive'],
    ['FAMAS F1', '5.56 NATO', 25, 1000, 1.35, 0.23, 2.77, 76, 'bull', 'slate', 'Burst'],
    ['G36C', '5.56 NATO', 30, 750, 1.43, 0.22, 2.35, 72, 'scar'],
    ['M16A4', '5.56 NATO', 30, 900, 1.12, 0.095, 2.27, 100, 'ar', 'olive', 'Burst'],
    ['AS VAL', '9×39', 20, 900, 1.25, 0.26, 2.42, 88, 'ak', 'slate'],
    ['AKS-74U', '5.45×39', 30, 700, 1.6, 0.32, 2.14, 69, 'ak', 'wood'],
    ['FAL', '7.62 NATO', 20, 680, 2.36, 0.16, 2.87, 109, 'classic', 'wood'],
    ['ACR 6.8', '6.8 SPC', 30, 690, 1.67, 0.14, 2.25, 88, 'scar', 'olive'],
    ['Tavor X95', '5.56 NATO', 30, 815, 1.23, 0.17, 2.57, 67, 'bull', 'sand'],
    ['SIG 553', '5.56 NATO', 30, 700, 1.51, 0.2, 2.18, 77, 'ak', 'olive'],
  ],
  [
    ['MP5A3', '9×19', 30, 800, 0.76, 0.24, 2.1, 66, 'tube'],
    ['MP7A2', '4.6×30', 40, 950, 0.59, 0.22, 1.92, 58, 'pdw', 'sand'],
    ['UMP45', '.45 ACP', 25, 600, 1.06, 0.3, 2, 69, 'scar'],
    ['P90', '5.7×28', 50, 900, 0.64, 0.26, 2.75, 51, 'p90', 'olive'],
    ['Vector', '.45 ACP', 25, 1200, 0.82, 0.32, 2.21, 62, 'vector', 'sand'],
    ['MPX K', '9×19', 30, 850, 0.7, 0.28, 1.87, 57, 'ar', 'slate'],
    ['Uzi', '9×19', 32, 600, 0.94, 0.39, 2.06, 55, 'pdw', 'olive'],
    ['PP-19 Bizon', '9×19', 53, 700, 0.81, 0.29, 2.73, 72, 'helical'],
    ['M3A1', '.45 ACP', 30, 450, 1.21, 0.44, 2.14, 74, 'tube', 'olive'],
    ['MAC-10', '.45 ACP', 30, 1090, 1.23, 0.5, 1.79, 47, 'pdw'],
    ['Thompson M1A1', '.45 ACP', 30, 725, 1.04, 0.31, 2.46, 81, 'classic', 'wood'],
    ['MP5K', '9×19', 15, 900, 0.95, 0.41, 1.75, 42, 'tube', 'slate'],
  ],
  [
    ['M870', '12 gauge', 6, 82, 3.86, 2.55, 0.54, 99, 'pump', 'wood'],
    ['M1014', '12 gauge', 7, 245, 3.43, 2.38, 0.52, 101, 'semi'],
    ['Mossberg 590', '12 gauge', 8, 76, 3.71, 2.32, 0.58, 105, 'pump', 'sand'],
    ['Saiga-12', '12 gauge', 10, 310, 3.32, 2.92, 2.91, 92, 'ak'],
    ['AA-12', '12 gauge', 20, 300, 2.76, 3.12, 3.76, 96, 'drum', 'olive', 'Auto'],
    ['KSG', '12 gauge', 14, 91, 4.01, 3, 0.6, 66, 'bull', 'slate'],
    ['M500 Youth', '20 gauge', 5, 94, 2.63, 2.65, 0.46, 91, 'pump', 'wood'],
    ['SPAS-12', '12 gauge', 8, 185, 3.74, 2.7, 0.64, 104, 'semi', 'slate'],
  ],
  [
    ['SR-25', '7.62 NATO', 20, 325, 1.96, 0.06, 2.62, 106, 'ar', 'sand'],
    ['SVD', '7.62×54R', 10, 240, 2.37, 0.085, 2.71, 122, 'ak', 'wood'],
    ['M14 EBR', '7.62 NATO', 20, 350, 2.04, 0.11, 2.64, 112, 'classic', 'slate'],
    ['G3A3', '7.62 NATO', 20, 475, 2.3, 0.135, 2.87, 102, 'tube', 'olive'],
    ['MK 12 SPR', '5.56 NATO', 20, 420, 1.11, 0.059, 2.18, 96, 'ar'],
    ['VSS', '9×39', 10, 490, 1.39, 0.17, 2.22, 90, 'ak', 'wood'],
    ['SCAR 20S', '6.5 CM', 20, 300, 1.94, 0.056, 2.73, 113, 'scar', 'sand'],
    ['M82A1', '.50 BMG', 10, 110, 5.62, 0.088, 3.75, 145, 'scar'],
  ],
  [
    ['M700', '.308 Win', 5, 54, 2.92, 0.039, 2.76, 111, 'bolt', 'wood'],
    ['AWM', '.338 Lapua', 5, 43, 4.32, 0.031, 3.23, 124, 'bolt', 'olive'],
    ['M24', '7.62 NATO', 5, 48, 2.63, 0.034, 2.86, 109, 'bolt'],
    ['AXMC', '.338 Lapua', 10, 41, 4.07, 0.033, 3.47, 125, 'scar', 'sand'],
    ['Scout', '.308 Win', 10, 67, 3.11, 0.061, 2.43, 98, 'bolt', 'slate'],
    ['TAC-50', '.50 BMG', 5, 33, 5.94, 0.028, 4.21, 144, 'bolt', 'sand'],
  ],
  [
    ['M249', '5.56 NATO', 100, 790, 1.19, 0.31, 5.47, 104, 'belt', 'sand'],
    ['RPK-74', '5.45×39', 45, 590, 1.14, 0.23, 3.14, 106, 'ak', 'wood'],
    ['PKM', '7.62×54R', 100, 650, 2.12, 0.34, 6.45, 117, 'belt', 'wood'],
    ['M240B', '7.62 NATO', 100, 735, 1.89, 0.32, 6.17, 123, 'belt'],
    ['MG3', '7.62 NATO', 80, 1175, 1.98, 0.43, 5.81, 122, 'belt', 'slate'],
    ['Ultimax 100', '5.56 NATO', 100, 530, 0.94, 0.25, 4.48, 102, 'drum', 'olive'],
  ],
  [
    ['G17', '9×19', 17, 435, 1.16, 0.32, 1.45, 20, 'pistol'],
    ['M1911', '.45 ACP', 8, 400, 1.68, 0.26, 1.64, 22, 'pistol', 'wood'],
    ['P226', '9×19', 15, 450, 1.19, 0.3, 1.51, 20, 'pistol', 'slate'],
    ['Desert Eagle', '.50 AE', 7, 235, 3.16, 0.23, 1.92, 27, 'pistol', 'steel'],
    ['Five-seveN', '5.7×28', 20, 510, 0.79, 0.23, 1.6, 21, 'pistol', 'sand'],
    ['G18C', '9×19', 33, 1100, 1.26, 0.51, 1.71, 19, 'pistol', 'slate', 'Auto'],
    ['USP Tactical', '.45 ACP', 12, 420, 1.47, 0.255, 1.69, 22, 'pistol', 'sand'],
    ['P320', '9×19', 17, 470, 1.1, 0.31, 1.44, 20, 'pistol', 'olive'],
    ['Model 686', '.357 Mag', 6, 270, 2.24, 0.245, 2.47, 29, 'wheel', 'steel'],
    ['Model 29', '.44 Mag', 6, 228, 2.93, 0.22, 2.87, 30, 'wheel', 'wood'],
    ['G20', '10 mm', 15, 415, 1.77, 0.29, 1.55, 21, 'pistol'],
    ['PPK', '.380 ACP', 7, 390, 1.05, 0.42, 1.41, 16, 'pistol', 'steel'],
  ],
]
export const guns = groups.flatMap((group, cat) =>
  group.map(([name, ammo, cap, rpm, kick, spread, reload, len, design, finish = 'black', action]) => {
    const [power, speed, pen] = cartridges[ammo],
      shells = cat === 2 && reload < 1,
      pistol = cat === 6
    const closed =
      !shells && design !== 'wheel' && design !== 'belt' && design !== 'drum' && design !== 'helical'
    const mode =
      action ||
      ['Auto', 'Auto', shells && design !== 'semi' ? 'Pump' : 'Semi', 'Semi', 'Bolt', 'Auto', 'Semi'][cat]
    return {
      cat,
      name,
      ammo,
      cap,
      rpm,
      kick,
      spread,
      reload,
      len,
      design,
      finish,
      power,
      speed,
      pen,
      pistol,
      shells,
      closed,
      mode,
      modes: ['Burst', 'Auto'].includes(mode) ? [mode, 'Semi'] : [mode],
      ads: 0.09 + len * 0.00185 + (cat === 5 ? 0.06 : 0),
    }
  }),
)
export function defaults(g) {
  return {
    optic: g.cat === 4 ? 3 : g.cat === 3 ? 2 : g.pistol || g.shells ? 0 : 1,
    muzzle: ['AS VAL', 'VSS'].includes(g.name) ? 2 : 0,
    grip: 0,
  }
}
export function tune(g, parts, slug = false) {
  const { optic, muzzle, grip } = parts
  return {
    ...g,
    ...parts,
    kick: g.kick * [1, 0.76, 0.92][muzzle] * [1, 0.81, 0.95][grip],
    side: g.kick * (g.cat === 1 ? 0.4 : 0.32) * [1, 0.8, 0.93][muzzle] * [1, 0.97, 0.68][grip],
    ads: g.ads + [0, 0.007, 0.046, 0.092][optic] + [0, 0, 0.026][muzzle] + [0, 0.016, -0.022][grip],
    power: slug ? 76 : g.power,
    pellets: g.cat === 2 && !slug ? 9 : 1,
    pen: slug ? 1.04 : g.pen,
    spread: slug ? 0.33 : g.spread,
    speed: (slug ? 485 : g.speed) * (muzzle === 2 ? 0.96 : 1),
    zoom: [1.18, 1.3, 2, 4][optic],
  }
}
export function weapon(id, parts) {
  const g = guns[id]
  return {
    id,
    parts,
    mode: g.mode,
    mag: g.cap,
    reserve: g.cap * (g.cat === 5 ? 2 : g.pistol ? 6 : 5),
    reload: 0,
    cooldown: 0,
    actionTime: 0,
    heat: 0,
    burst: 0,
    chain: 0,
    slug: false,
    delay: 0,
    cycle: 0,
    flash: 0,
  }
}
export function reload(w) {
  const g = guns[w.id]
  if (w.reload || w.mag >= g.cap || !w.reserve) return false
  // A tactical magazine change retains a live round in a closed action.
  w.loadLimit = g.cap + (g.closed && w.mag > 0 ? 1 : 0)
  w.burst = 0
  w.reload = w.duration = g.reload + (!g.shells && !w.mag ? 0.32 : 0)
  return true
}
export function advance(w, dt, infinite) {
  w.heat = Math.max(0, w.heat - dt * 0.29)
  w.cooldown = w.cooldown > 0 ? w.cooldown - dt : 0
  w.delay = Math.max(0, w.delay - dt)
  w.flash = Math.max(0, w.flash - dt)
  w.cycle = Math.max(0, w.cycle - dt)
  if (w.cooldown <= 0 && w.heat < 0.15) w.chain = 0
  if (!w.reload) return
  w.reload = Math.max(0, w.reload - dt)
  if (!w.reload) {
    const g = guns[w.id],
      n = Math.min(g.shells ? 1 : w.loadLimit - w.mag, w.reserve)
    w.mag += n
    if (!infinite) w.reserve -= n
    if (g.shells) reload(w)
    return true
  }
}
export function consume(w, g) {
  if (w.reload && g.shells && w.mag) w.reload = 0
  if (w.reload || !w.mag || w.cooldown > 0 || w.delay > 0) return false
  w.mag--
  if (w.mode === 'Burst') w.burst = w.burst ? w.burst - 1 : 2
  if (!w.mag) w.burst = 0
  const period = 60 / g.rpm
  w.cooldown = period + Math.max(-0.015, w.cooldown) + (w.mode === 'Burst' && !w.burst ? 0.12 : 0)
  w.cycle = period
  w.flash = 0.046
  w.heat = Math.min(1, w.heat + (g.cat === 5 ? 0.04 : 0.084))
  w.chain++
  return true
}
