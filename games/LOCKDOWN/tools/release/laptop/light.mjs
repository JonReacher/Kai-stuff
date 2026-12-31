// One texel per 12.5 cm. R/G hold ground and gallery contact shadows, B the
// pools of light below the existing shop and gallery fixtures. Computed once
// from the original collision footprints, without a shadow pass per frame.
export function mallLight(blocks) {
  const width = 384, height = 960
  const data = new Uint8Array(width * height * 4)
  function stamp(channel, x, z, halfW, halfD, radius, strength) {
    const cx = (x + 24) * 8 - .5, cz = (z + 60) * 8 - .5
    const w = halfW * 8, d = halfD * 8, r = radius * 8
    const x0 = Math.max(0, Math.ceil(cx - w - r)), x1 = Math.min(width - 1, cx + w + r)
    const z0 = Math.max(0, Math.ceil(cz - d - r)), z1 = Math.min(height - 1, cz + d + r)
    for (let j = z0; j <= z1; j++) {
      const dy = Math.max(0, Math.abs(j - cz) - d)
      for (let i = x0; i <= x1; i++) {
        const dx = Math.max(0, Math.abs(i - cx) - w)
        const falloff = Math.max(0, 1 - (dx * dx + dy * dy) / (r * r))
        const index = (j * width + i) * 4 + channel
        data[index] = Math.max(data[index], strength * falloff * falloff)
      }
    }
  }
  for (const b of blocks) {
    if (b.type === 'floor' || b.type === 'glass' || b.type === 'ramp') continue
    for (let level = 0; level < 2; level++) {
      const y = level * 5.6
      if (b.a > y + .14 || b.b < y + .15) continue
      const width = Math.max(0, b.w * .5 - .08), depth = Math.max(0, b.d * .5 - .08)
      stamp(level, b.x, b.z, width, depth, .44, 240)
      stamp(level, b.x, b.z, width, depth, 1.28, 110)
    }
  }
  for (const side of [-1, 1]) {
    for (let z = -58; z < 60; z += 4) {
      stamp(2, side * 10.15, z, 0, 0, 2.15, 174)
      stamp(2, side * 14.3, z, 0, .12, 2.45, 246)
    }
    for (let z = -55; z < 60; z += 10) stamp(2, side * 21, z, 1, .4, 3.5, 230)
  }
  return {width, height, data}
}

// CPU tiles are already lit in sRGB. Fold in the same masks once, before
// generating their mip chain. One mask texel covers a 3x3 block of stone.
export function shadeTiles(buffer, descriptor, light) {
  const [ptr, w, h] = new Uint32Array(buffer, descriptor, 3)
  if (w !== light.width * 3 || h !== light.height * 3) throw Error('Unexpected floor texture size')
  const pixels = new Uint8ClampedArray(buffer, ptr, w * h * 4)
  const data = light.data
  for (let z = 0; z < h; z++) {
    let p = z * w * 4
    let mask = Math.floor(z / 3) * light.width * 4
    for (let x = 0; x < w; x += 3, mask += 4) {
      const light = data[mask+2] / 255
      const shade = 1 - .4 * data[mask] / 255
      for (let i = 0; i < 3; i++, p += 4) {
        const r = pixels[p], g = pixels[p+1], b = pixels[p+2]
        pixels[p] = (1.13 * r - 27 + light * 59) * shade
        pixels[p+1] = (1.11 * g - 12 + light * 42) * shade
        pixels[p+2] = (1.15 * b + 3 + light * 23) * shade
      }
    }
  }
}
