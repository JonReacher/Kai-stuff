// Vite serves public/models/ as /models/. Units are meters, Y points up.
export const modelURLs = {
  map: '/models/map.glb',
  arms: '/models/arms.glb',
  rifle: '/models/ak2.fbx',
  ammo: '/models/ammo.glb',
  hazmat: '/models/hazmat.glb',
}

// Optional overrides for the imported map, in world coordinates [x, y, z].
// Leave null for automatic placement. The fallback scene has its own layout.
export const mapSettings = {
  scale: 1,
  yaw: 0,
  spawn: null,
  storeCenter: null,
  people: null,
  pickups: null,
  ignoreCollision: /^(sky|skybox|decal|particle|trigger|fx)([._ -]|$)/i,
}

// Viewmodel coordinates relative to the camera. Forward is negative Z.
// Size sets the largest dimension after rotation. Offsets locate the center.
export const mount = {
  arms: { offset: [.09, -.235, -.405], rotation: [0, 0, 0], size: .84 },
  rifle: { offset: [.16, -.17, -.55], rotation: [0, -Math.PI / 2, 0], size: .83 },
  // Use exact names here if the pack uses numbered or non-English parts.
  alwaysHide: [],
  alwaysShow: [],
  // Select one part of a multi-item ammo pack. null enables name detection.
  ammoMesh: null,
  // Set to a named character group if the pack displays multiple outfits.
  npcVariant: null,
}
