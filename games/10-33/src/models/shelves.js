import * as THREE from 'three'

// Distant packets project to a handful of pixels. Keep the same positions,
// silhouettes and label cells with two crossed faces and a lid. Full geometry
// remains in the collision tree, and custom sheets always use their own UVs.
export function distantStock() {
  const xyz=[], uv=[], rgb=[], indices=[]
  const limits = new THREE.Box3(), v = new THREE.Vector3()
  function quad(a,b,c,d,cell,shade) {
    const base = xyz.length/3
    const left = (cell%4+.01)/4, bottom = (1-(cell>>2)%2+.01)/2
    xyz.push(...a,...b,...c,...d)
    uv.push(left,bottom,left+.245,bottom,left+.245,bottom+.49,left,bottom+.49)
    for(let j=0;j<4;j++) rgb.push(shade,shade,shade)
    indices.push(base,base+1,base+2,base,base+2,base+3)
  }
  return {
    add(points,cell) {
      limits.makeEmpty()
      for(let p=0;p<points.length;p+=5) limits.expandByPoint(v.fromArray(points,p))
      const {x,y,z}=limits.min, {x:r,y:t,z:b}=limits.max
      const midX=(x+r)*.5, midZ=(z+b)*.5
      quad([x,y,midZ],[r,y,midZ],[r,t,midZ],[x,t,midZ],cell,1)
      quad([midX,y,b],[midX,y,z],[midX,t,z],[midX,t,b],cell,.81)
      quad([x,t,z],[x,t,b],[r,t,b],[r,t,z],cell,.76)
    },
    finish(mesh) {
      const far = new THREE.BufferGeometry()
      far.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3))
      far.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3))
      far.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
      far.setIndex(indices)
      const detail = mesh.geometry
      detail.computeBoundingBox()
      const labels = mesh.material
      labels.userData.bakedLight = true
      const simple = new THREE.MeshBasicMaterial({map:labels.map, vertexColors:true, side:THREE.DoubleSide})
      const bounds = detail.boundingBox
      const shade = new THREE.Color()
      const color = far.attributes.color
      for (let i=0;i<color.count;i++) {
        v.fromBufferAttribute(far.attributes.position,i)
        stockLight(v,shade).multiplyScalar(color.getX(i))
        color.setXYZ(i,shade.r,shade.g,shade.b)
      }
      return (camera,full) => {
        const range = (mesh.geometry===far ? 4.5 : 5.2)*70/camera.fov
        const low = !full && labels.map===simple.map && bounds.distanceToPoint(camera.position)>range
        mesh.geometry = low ? far : detail
        mesh.material = low ? simple : labels
      }
    },
  }
}

// Static lighting for the shelf labels, sampled from the same fluorescent
// pools as the surroundings. No per-pixel wall or floor calculations.
export function stockLight({x,y,z},out) {
  const mod = THREE.MathUtils.euclideanModulo
  const u = (mod(x-.04,2.57)-1.285)*.64
  const v = (mod(z+19.5,4.25)-2.125)*.41
  const tube = Math.max(0,1-Math.hypot(u,v))
  const wall = Math.min(x+1.33,10.42-x,-14.34-z,z+24.72)
  const shadow = .32+.68*THREE.MathUtils.smoothstep(wall,-.1,1.4)
  const falloff = shadow*(.54+.46*THREE.MathUtils.smoothstep(y,.1,1.8))
  const mix = THREE.MathUtils.smoothstep(x,1.5,8)
  return out.setRGB(.5+.5*mix,.75+.07*mix,.84-.17*mix).multiplyScalar(.12+falloff*(.6+tube*1.04))
}
