import {edit} from '../laptop/edit.mjs'

// Limit flexion with unilateral distance constraints. Unlike a link scaled
// from the sampled pose, the allowed bend is based on actual limb lengths.
// At the stop the normal mass-weighted solver transfers load to the torso.
// The legs remain independent and free to rotate, slide and hit obstacles.
export function limitFlexion(body){
  const points=body.points
  const length=(a,b)=>a.initial.distanceTo(b.initial)
  function minimum(a,b,distance){
    // A suspect may already be crouched beyond the limit when struck.
    // Take up that slack as the joint opens, without an artificial kick.
    const rest=length(a,b)
    const limit={a,b,min:Math.min(distance,rest),max:Infinity,w:a.inv/(a.inv+b.inv)}
    body.links.push(limit)
    if(rest<distance)limit.stop=distance
  }
  for(const side of ['Left','Right']){
    const hip=points[side+'UpLeg'],knee=points[side+'Leg'],foot=points[side+'Foot']
    const thigh=length(hip,knee),shin=length(knee,foot)
    const back=length(hip,points.Neck)
    // Cosine rule for the neck–hip–knee triangle, 65 degrees from straight.
    minimum(points.Neck,knee,Math.sqrt(back*back+thigh*thigh+2*back*thigh*Math.cos(65*Math.PI/180)))
    minimum(hip,foot,.77*(thigh+shin))
    minimum(points.Neck,foot,.76*(back+thigh+shin))
  }
}

export function patchRagdoll(source){
  const {replace,finish}=edit(source)
  replace('class W0{',limitFlexion+'\nclass W0{')
  replace('this.parts=Object.values(this.points),this.original=',
    'if(this.actor.role==="subject")limitFlexion(this);this.parts=Object.values(this.points),this.original=')
  replace('for(const{a:t,b:n,min:i,max:s,w:r}of this.links){Qt.subVectors(n.p,t.p);const o=Qt.length();',
    `for(const link of this.links){
      const {a:t,b:n,min:i,max:s,w:r}=link
      Qt.subVectors(n.p,t.p)
      const o=Qt.length()
      if(link.stop>i&&o>i)link.min=Math.min(o,link.stop)
      `)
  return finish()
}
