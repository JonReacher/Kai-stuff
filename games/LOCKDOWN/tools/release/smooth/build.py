from pathlib import Path
import base64,hashlib,re
src=Path('.release')
opt=Path('tools/release/smooth')
orig=(src/'before.html').read_bytes()
assert hashlib.sha256(orig).hexdigest()=='fb9f0f489474ddb1921fcb37e758b95206193556a47bd02302ac373442e8e79a'
original=orig.decode()
i=original.index('ray(e,t,n,i,s,r,o=160,l=!1)')
head,html=original[:i],original[i:]
def change(a,b):
 global html
 assert html.count(a)==1,(a[:90],html.count(a))
 html=html.replace(a,b)
def block(a,b,repl):
 change(html[html.index(a):html.index(b,html.index(a))],repl)
def read(file):return (opt/file).read_text(encoding='utf-8')
wasm=re.search('application/wasm;base64,([a-zA-Z0-9+/=]+)',html)[1]
assert base64.b64decode(wasm)==(src/'bands.wasm').read_bytes()
change(wasm,base64.b64encode((src/'smooth.wasm').read_bytes()).decode())
change((opt.parent/'parallel.js').read_text(encoding='utf-8').strip(),read('bounds.js')+read('parallel.js').strip())
change(')}r.width=r.height=1}function se(O)',')}bakeBounds();stream=b(floats.byteLength);r.width=r.height=1}function se(O)')
# Use original sphere tests when running on just one thread or in the mirror.
change('t.band(0,ne);if(t.begin','t.boxes(0);t.band(0,ne);if(t.begin')
# GL
# Preserve instance order. Consecutive pieces of the same fixture often leave
# the frustum as a unit on turns. Reject these groups with one bounds check.
change('  matrix.setUsage(35048)', '''  const groups=[]
  if(items.length>=32){
   for(let i=0;i<items.length;i+=16){
    const extent=items[i].b.slice()
    for(let j=i+1;j<Math.min(i+16,items.length);j++){
     const b=items[j].b
     for(let axis=0;axis<3;axis++){
      extent[axis]=Math.min(extent[axis],b[axis])
      extent[axis+3]=Math.max(extent[axis+3],b[axis+3])
     }
    }
    groups.push(extent)
   }
  }
  matrix.setUsage(35048)''')
change('colors,items,shape:null,previous:', 'colors,items,groups,shape:null,previous:')
change('colors,items,shape,previous} of batches)', 'colors,items,groups,shape,previous} of batches)')
change('  }else attr.addUpdateRange(first*stride,(end-first)*stride)', '''  }else{
   const range=attr._range||(attr._range={start:0,count:0})
   range.start=first*stride;range.count=(end-first)*stride
   attr.updateRanges.push(range)
  }''')
# Cap visibility is governed by the visible instances in a batch.
block('   if(shape){\n    const {geometry,lowest,highest,bottom,sides,total}=shape','   let count=0,first=items.length','   let low=Infinity,high=-Infinity\n')
change('    const {b,candidates}=items[i]', '''    if(groups.length&&(i&15)===0){
     const box=groups[i>>4]
     if(!seen(box,1)&&(!mirror||!seen(box,-1))){i+=15;continue}
    }
    const {b,candidates}=items[i]''')
change('     const x=eye[0]-matrices[k+12]', '''     low=Math.min(low,matrices[k+13]+matrices[k+5]*.5)
     high=Math.max(high,matrices[k+13]-matrices[k+5]*.5)
     const x=eye[0]-matrices[k+12]''')
change('   m.count=count;m.visible=count>0','''   if(shape&&count){
    const {geometry,bottom,sides,total}=shape
    const from=!mirror&&eye[1]>high+.01?bottom:0
    geometry.setDrawRange(from,(eye[1]<low-.01?sides:total)-from)
   }
   m.count=count;m.visible=count>0''')
change('  let lowest=Infinity,highest=-Infinity\n','')
change('   lowest=Math.min(lowest,matrices[i+13]+matrices[i+5]*.5)\n   highest=Math.max(highest,matrices[i+13]-matrices[i+5]*.5)\n','')
change('return {geometry,lowest,highest,bottom,sides,total:out.length}', 'return {geometry,bottom,sides,total:out.length}')
change('     if(colors&&(previous[count]>>2)!==i){','''     if(colors&&(previous[count]>>2)!==i&&
        (color.array[3*count]!==colors[3*i]||color.array[3*count+1]!==colors[3*i+1]||
         color.array[3*count+2]!==colors[3*i+2])){''')
block('ray(e,t,n,i,s,r,o=160,l=!1)','clear(e,t,n=1.4,i=1.4)',read('ray.js'))
change('const f=new Yt(new c(i),1).setUsage(Zi);l.setIndex(f);','l.setIndex(new Yt(h,1));')
change('update.call(this);pose=frame','if(this._fillVisible)this._fillVisible();else update.call(this);pose=frame')
change(' function frustum(e){',' if(floor)scene._behindSolid=(box,p)=>hidden(box,walls,p)\n function frustum(e){')
block('function C(E){m.setFromProjectionMatrix(p.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse));','function I(){g.removeFromParent()',read('crowd.js'))
# Routes have at most 8 outgoing edges. Retain the exact traversal order.
change('n=this.links=new Array(2*Wn);this.spawns=', 'n=this.links=new Uint16Array(t.length*8),degree=this.degree=new Uint8Array(t.length);this.spawns=')
change('y:f,z:o,ramp:h},n[s]=[])','y:f,z:o,ramp:h})')
change('o>=0&&n[s].push(o)','o>=0&&(n[8*s+degree[s]++]=o)')
change('!t[s].ramp&&n[s].push(l)','!t[s].ramp&&(n[8*s+degree[s]++]=l)')
change('this.prev[s.i]!==-1&&n[s.i].length>=6','this.prev[s.i]!==-1&&degree[s.i]>=6')
block('flood(e,t,n=1e6){','trace(e,t){',read('paths.js'))
block('cover(e,t,n){const i=e.role===','assign(e,t){e.path=',read('cover.js'))
# Avoid recalculating the weapon camera when its projection inputs did not change.
change('function m(p,u,C){e.aspect=C,e.updateProjectionMatrix();const I=p.ads','function m(p,u,C){if(e.aspect!==C){e.aspect=C;e.updateProjectionMatrix()}const I=p.ads')
change('async function Qh(A,e){',read('prepare.js')+'async function Qh(A,e){')
change('if(kt!==t||(dr(),await oa(),kt!==t))return;', 'if(kt!==t||(await prepareFrames(),kt!==t)||(dr(),await oa(),kt!==t))return;')
change('vn.activate(),De.enter(),De.fade=1,dr(),Ye("threshold")','vn.activate(),De.enter(),De.fade=1;await prepareFrames();if(A!==kt)return;dr(),Ye("threshold")')
# Three already clears the framebuffer for a colored scene background.
change('et.clear(),et.render(De.activeScene,uA)','De.activeScene.background?.isColor||et.clear(),et.render(De.activeScene,uA)')
out=head+html
needle='else if(V.isInstancedMesh)ft.renderInstances(nt,Ct,V.count)'
assert out.count(needle)==1
out=out.replace(needle,'''else if(V._crowdRuns){
 const {starts,counts,bytes,length}=V._crowdRuns
 if(length>1&&fe.has("WEBGL_multi_draw"))ft.renderMultiDraw(starts,counts,length)
 else for(let i=0;i<length;i++)ft.render(starts[i]/bytes,counts[i])
}'''+needle)

assert out[out.rindex('</script>'):]==original[original.rindex('</script>'):]
assert 'window.testView' not in out
(src/'after.html').write_bytes(out.encode())
print(len(out.encode()),hashlib.sha256(out.encode()).hexdigest())
