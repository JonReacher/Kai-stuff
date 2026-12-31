// Conservative screen-space bounds of a rigid viewmodel batch. Splitting
// rows among CPU workers should not require transforming the entire gun in
// every worker. Skinned hands and anything crossing the near plane opt out.
export function weaponBounds(out,at,geometry,matrix,halfH,focal){
  if(!geometry.boundingBox)geometry.computeBoundingBox()
  const {min,max}=geometry.boundingBox
  const cx=(min.x+max.x)*.5,cy=(min.y+max.y)*.5,cz=(min.z+max.z)*.5
  const rx=max.x-cx,ry=max.y-cy,rz=max.z-cz
  const m=matrix.elements
  const y=m[1]*cx+m[5]*cy+m[9]*cz+m[13]
  const z=-(m[2]*cx+m[6]*cy+m[10]*cz+m[14])
  const dy=Math.abs(m[1])*rx+Math.abs(m[5])*ry+Math.abs(m[9])*rz
  const dz=Math.abs(m[2])*rx+Math.abs(m[6])*ry+Math.abs(m[10])*rz
  const near=z-dz,far=z+dz
  if(near<=.008)return
  // A negative radius signals a row interval instead of a world sphere.
  out[at+8]=-1
  out[at+9]=halfH-focal*(y+dy)/(y+dy>0?near:far)-2
  out[at+10]=halfH-focal*(y-dy)/(y-dy<0?near:far)+2
}
