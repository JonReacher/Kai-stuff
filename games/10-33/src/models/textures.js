import * as THREE from 'three'

// Match diffuse sheets by their exported material names. Only explicitly
// selected files are decoded. They stay in this tab and never leave the device.
const sheets = new Map()
const key = name => name.toLowerCase().replace(/\.001$/, '').replace(/[^a-z0-9]/g,'')

export function bindSheet(name, mesh, uv) {
  const id = key(name)
  if (!sheets.has(id)) sheets.set(id, { targets: [] })
  sheets.get(id).targets.push({ geometry:mesh.geometry, material:mesh.material, uv })
}

export function enableSheets(button, picker) {
  if (!sheets.size) return
  button.hidden = false
  button.onclick = () => picker.click()
  picker.onchange = async () => {
    const label = button.querySelector('span')
    const files = Array.from(picker.files)
    picker.value = ''
    let loaded = 0
    for (const file of files) {
      const id = key(file.name.replace(/\.(png|jpe?g|webp)$/i,''))
      const entry = sheets.get(id)
      if (!entry) continue
      const url = URL.createObjectURL(file)
      try {
        const map = await new THREE.TextureLoader().loadAsync(url)
        map.colorSpace = THREE.SRGBColorSpace
        map.wrapS = map.wrapT = THREE.RepeatWrapping
        map.anisotropy = 4
        for (const { geometry, material, uv } of entry.targets) {
          geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
          if (material.userData.plaster) material.userData.plaster.value = 0
          material.map = map
          material.color.set(0xffffff)
          material.vertexColors = material.userData.bakedLight === true
          material.alphaTest = .4
          material.needsUpdate = true
        }
        entry.map?.dispose()
        entry.map = map
        loaded++
      } catch (error) {
        console.warn('Could not decode texture',file.name,error)
      } finally {
        URL.revokeObjectURL(url)
      }
    }
    label.textContent = loaded ? loaded + ' applied' : 'No matches'
  }
}
