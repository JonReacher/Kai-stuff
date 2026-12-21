import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js'
import { localModel } from './models/local.js'
import { modelURLs } from './config.js'

export function applyPSXStyle(object, smooth = false) {
  const seen = new Set()
  object.traverse(mesh => {
    if (!mesh.isMesh) return
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    for (const material of materials) {
      for (const texture of Object.values(material ?? {})) {
        if (!texture?.isTexture || seen.has(texture)) continue
        texture.magFilter = smooth ? THREE.LinearFilter : THREE.NearestFilter
        texture.minFilter = smooth ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter
        texture.generateMipmaps = smooth
        texture.needsUpdate = true
        seen.add(texture)
      }
    }
  })
  return object
}

export function describe(root, clips) {
  const meshes = []
  root.traverse(obj => {
    if (obj.isMesh) meshes.push(obj.name || '(unnamed mesh)')
  })
  return { meshes, clips: clips.map(clip => clip.name || '(unnamed clip)') }
}

export async function loadModel(id, report) {
  const url = modelURLs[id]
  const fbx = url.endsWith('.fbx')
  const failed = error => {
    console.warn(`[${id}] Using built-in model for ${url}.`, error.message)
    report(id, null)
  }
  try {
    const loader = fbx ? new FBXLoader() : new GLTFLoader()
    let data, root
    try {
      data = await loader.loadAsync(url)
      root = fbx ? data : data.scene
    } catch (error) {
      root = await localModel(id)
      if (!root) throw error
      data = { animations: [], localFile: root.name + '.json' }
    }
    const clips = data.animations ?? []
    const info = describe(root, clips)
    if (data.localFile) info.source = data.localFile
    if (!info.meshes.length) throw new Error('No renderable meshes')
    applyPSXStyle(root,!!data.localFile)
    console.info(`[${id}] mesh names`, info.meshes)
    console.info(`[${id}] animation clips`, info.clips)
    report(id, info)
    return { root, clips, failed }
  } catch (error) {
    failed(error)
    return null
  }
}

// An asset can parse correctly yet have no usable geometry after selecting a
// variant. Isolate setup failures so other loaded assets stay in the game.
export function prepareModel(model, prepare) {
  if (!model) return null
  try {
    return prepare(model)
  } catch (error) {
    if (!model.failed) throw error
    model.failed(error)
    return null
  }
}

export function findClip(clips, pattern) {
  return clips.find(clip => pattern.test(clip.name))
}

// Wrap instead of changing the root scale/position targeted by animation clips.
export function fitModel(root, { rotation = [0, 0, 0], size, byHeight = false }) {
  const wrapper = new THREE.Group()
  const pivot = new THREE.Group()
  wrapper.add(pivot)
  pivot.add(root)
  pivot.rotation.set(...rotation)
  pivot.updateWorldMatrix(true, true)
  const bounds = new THREE.Box3()
  const meshBounds = new THREE.Box3()
  pivot.traverseVisible(mesh => {
    if (!mesh.isMesh) return
    const source = mesh.isSkinnedMesh || mesh.isInstancedMesh ? mesh : mesh.geometry
    if (!source.boundingBox) source.computeBoundingBox()
    bounds.union(meshBounds.copy(source.boundingBox).applyMatrix4(mesh.matrixWorld))
  })
  const extent = bounds.getSize(new THREE.Vector3())
  const length = byHeight ? extent.y : Math.max(extent.x, extent.y, extent.z)
  if (!Number.isFinite(length) || length <= 0) throw new Error('Invalid model bounds')
  const scale = size / length
  const center = bounds.getCenter(new THREE.Vector3())
  if (byHeight) center.y = bounds.min.y
  pivot.scale.setScalar(scale)
  pivot.position.copy(center).multiplyScalar(-scale)
  return wrapper
}
