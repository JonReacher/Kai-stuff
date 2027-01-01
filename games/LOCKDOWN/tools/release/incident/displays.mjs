import {edit} from '../laptop/edit.mjs'

// The display decks are low enough for a normal step. Use the same
// placements for the floor, pathfinding and the two rendered cars.
function displayHeight(x,z) {
  for(const [cx,cz] of carDisplays){
    if((x-cx)**2+(z-cz)**2<=3.13**2)return .24
  }
  return 0
}

// Resolve a step against a rotated car in both axes together. Trying X
// and Z independently makes a diagonal door panel feel like a corner.
function slidePastCar(space,actor,dx,dz,radius) {
  const x=actor.x+dx,z=actor.z+dz
  const nearby=space.grid.get(Math.floor(x/4)+128*Math.floor(z/4))
  for(const block of nearby||[]){
    if(block.type!=='car')continue
    const delta=block.display.separation(x,block.y,z)
    const distance=delta.length()
    if(distance>=radius||distance<1e-6)continue
    delta.multiplyScalar((radius+.00001-distance)/distance)
    const u=x+delta.x,v=z+delta.z,y=space.surface(u,v,actor.y)
    if(space.blocked(u,v,y,radius))return false
    actor.x=u
    actor.z=v
    actor.y=y
    return true
  }
  return false
}

// Keep the existing grid and ray tree as broad phases. The actual prop
// transform comes from the mall's instance builder, including car yaw.
function displayColliders(space) {
  const caster=new Su(),delta=Te()
  return function add(geometry,matrix,type) {
    if(!geometry.boundingBox)geometry.computeBoundingBox()
    const bounds=geometry.boundingBox
    const {min,max}=bounds.clone().applyMatrix4(matrix)
    const mesh=new pt(geometry,{side:Ft})
    mesh.matrixWorld.copy(matrix)
    const inverse=matrix.clone().invert()
    const centerY=(min.y+max.y)/2
    space.add((min.x+max.x)/2,centerY,(min.z+max.z)/2,
      max.x-min.x,max.y-min.y,max.z-min.z,type)

    // Closest point on the oriented footprint for movers and falling bodies.
    function separation(x,y,z,out=delta) {
      out.set(x,y,z).applyMatrix4(inverse)
      if(type==='floor'){
        const k=1/Math.max(1,Math.hypot(out.x,out.z))
        out.x*=k
        out.z*=k
      }
      out.clamp(bounds.min,bounds.max).applyMatrix4(mesh.matrixWorld)
      return out.set(x-out.x,y-out.y,z-out.z)
    }
    space.blocks.at(-1).display={
      separation,
      blocks(x,z,r) {
        return type!=='floor'&&separation(x,centerY,z).lengthSq()<=r*r+1e-12
      },
      // Cover follows the triangles, so rays clear the hood, pass between
      // the appliances and stop on the visible face of a rotated model.
      ray(x,y,z,dx,dy,dz,limit) {
        const length=Math.hypot(dx,dy,dz)
        if(!length)return limit
        caster.ray.origin.set(x,y,z)
        caster.ray.direction.set(dx,dy,dz).divideScalar(length)
        caster.far=limit*length
        const hit=caster.intersectObject(mesh,false)[0]
        return hit?hit.distance/length:limit
      }
    }
  }
}

export function patchDisplays(source) {
  const {replace,finish}=edit(source)
  const cars='[[-2.7,-25,"Car02",1.1],[3.8,-31,"Car01",-.58]]'
  replace('of'+cars,'of carDisplays')
  const ground='function Aa(A,e,t){'
  replace(ground,['const carDisplays='+cars+';',displayHeight,slidePastCar,displayColliders,ground].join('\n'))
  replace('n>=9)?Oe:0}class ya','n>=9)?Oe:displayHeight(A,e)}class ya')
  replace('const f=l?Oe:h?(15-c)*Oe/12:0;', 'const f=l?Oe:h?(15-c)*Oe/12:displayHeight(r,o);')
  replace('Math.abs(Aa(r,o,l)-l)>.18', 'Math.abs(Aa(r,o,l)-l)>(e.y===.24||t.y===.24 ? .24 : .18)')
  replace('t>a.t-i&&t<a.f+i)return!0', 't>a.t-i&&t<a.f+i&&(!a.display||a.display.blocks(e,t,i)))return!0')
  replace('move(e,t,n,i=.31){let s=this.surface(',
    'move(e,t,n,i=.31){if(e.y===.24&&slidePastCar(this,e,t,n,i))return;let s=this.surface(')
  replace('((s>=0?f.b:f.a)-t)*c)>u)o=u', '((s>=0?f.b:f.a)-t)*c)>u)o=f.display?f.display.ray(e,t,n,i,s,r,o):u')
  replace('Qt.set(t.x-dt(t.x,r.l,r.r)', 'r.display?r.display.separation(t.x,t.y,t.z,Qt):Qt.set(t.x-dt(t.x,r.l,r.r)')

  // x and b submit a prop and a cylinder respectively. E still holds
  // the instance matrix immediately after each submission.
  const shop='function at(D,U,F,Ae){'
  replace(shop,`
    const addDisplay=displayColliders(i)
    function displayProp(id,...args){
      x(id,...args)
      addDisplay(Jt[id],E.matrix,id.startsWith('Car')?'car':'wall')
    }
    function deck(...args){b(...args);addDisplay(g,E.matrix,'floor')}
  `+shop)
  replace('b(D,.12,U,3.13,.24,K),b(D,.18,U,3.15,.06,se,l),x(F,D,.245,U,.79,Ae),i.add(D,.85,U,5.1,1.72,4.2)',
    'deck(D,.12,U,3.13,.24,K),deck(D,.18,U,3.15,.06,se,l),displayProp(F,D,.245,U,.79,Ae)')

  // Use the visible counter lips, uprights and individual display items
  // instead of a single invisible slab across each kiosk opening.
  for(const box of ['D,1.15,U,4.69','D,.18,U,4.56','D+Ae*2.1,2.04,U','D,2.84,U,4.52',
    'Re,F+.97,U+te*2.8','Re+Ze*.72,F+1.16,U+te*2.8'])replace('v('+box,'y('+box)
  for(const prop of ['["Checker","Candy"','"Trash",D-2.9','"Boxs_001",D+2.73',
    'te===1?"Coffee_machine"','"Candy",Re+.83'])replace('x('+prop,'displayProp('+prop)
  replace('i.add(D,1.66,U+.24,4.18,.95,.78),','')
  replace('i.add(D+2.73,.46,U,.9,.9,.9),','')

  // The range boards already collide. Include their posts and feet.
  replace('n.add(m,p,u),t.add(d,1.48,g,',
    'n.add(m,p,u),t.add(p.position.x,.76,p.position.z,.065,1.52,.055),t.add(d,.032,g,.57,.065,.4),t.add(d,1.48,g,')
  return finish()
}
