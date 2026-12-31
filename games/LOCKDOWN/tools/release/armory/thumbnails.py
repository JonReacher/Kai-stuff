"""Regenerate the inspection layers in art/ after editing the player models.

Run from games/LOCKDOWN with Playwright and Chromium. The release build reads
the checked-in WebPs, so opening the menu never needs a second 3D renderer.
"""
from base64 import b64decode
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os

from playwright.sync_api import sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.path == '/':
            self.send_response(200)
            self.send_header('Content-Type', 'text/html')
            self.end_headers()
            self.wfile.write(b'''<script type="importmap">{"imports":{
              "three":"/node_modules/three/build/three.module.js",
              "three/":"/node_modules/three/",
              "fflate":"/node_modules/fflate/esm/browser.js"
            }}</script>''')
            return
        if self.path == '/mall.bin':
            self.path = '/public/mall.bin'
        return super().do_GET()


output = Path(__file__).parent / 'art'
output.mkdir(exist_ok=True)
web = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
Thread(target=web.serve_forever, daemon=True).start()
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'),
                                args=['--enable-unsafe-swiftshader', '--enable-webgl', '--use-angle=swiftshader'])
    page = browser.new_page()
    page.goto('http://127.0.0.1:%s/' % web.server_port)
    layers = page.evaluate("""async ()=>{
      const T=await import('three')
      const {model}=await import('./src/equipment.js')
      const {loadPack,swapTextures}=await import('./src/assets.js')
      const {mergeGeometries}=await import('three/examples/jsm/utils/BufferGeometryUtils.js')
      const {playerModel,prepareGear,disposePlayerModel}=await import('./tools/release/armory/view.mjs')
      const {catalog}=await import('./tools/release/armory/catalog.mjs')
      await loadPack({staged:true})
      await swapTextures(null,'lot')
      const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
      renderer.setSize(1200,780)
      const scene=new T.Scene(),cam=new T.PerspectiveCamera(13,1200/780,.01,2)
      scene.add(new T.HemisphereLight(0xe0efff,0xbab1ac,2.3))
      for(const [pos,color,energy] of [[[-2,4,-3],0xfffff8,3.8],[[3,.9,1.4],0x98caff,6.1],[[-3,-1,2],0x9acfff,1.35]]){
        const key=new T.DirectionalLight(color,energy)
        key.position.set(...pos)
        scene.add(key)
      }
      const dir=new T.Vector3(-1,.25,-.43).normalize()
      const center=new T.Vector3(0,-.015,-.057)
      cam.position.copy(center).addScaledVector(dir,1.1)
      cam.lookAt(center)
      window.render=async(id,part)=>{
        const layers=part.split('-')
        part=layers.pop()
        const rail=layers[0]==='lower'?'shroud':layers[0]
        const kit={gun:catalog.guns.find(g=>g.id===id),mods:[rail,part].filter(Boolean)}
        const gear=await prepareGear(kit,T)
        const gun=playerModel(kit,T,model,mergeGeometries,gear)
        scene.add(gun)
        if(id==='custom9'){
          // The longest suppressor also has to fit this fixed camera. Every
          // transparent layer shares the same projection as the stock gun.
          const target=new T.Vector3(0,-.001,-.121)
          cam.position.copy(target).addScaledVector(dir,1.27)
          cam.lookAt(target)
        }else if(kit.gun.long&&!part){
          cam.far=12
          cam.updateProjectionMatrix()
          const bounds=new T.Box3().setFromObject(gun)
          const target=bounds.getCenter(new T.Vector3())
          cam.position.copy(target).addScaledVector(dir,bounds.getSize(new T.Vector3()).z*2.92)
          cam.lookAt(target)
        }else if(!kit.gun.long){
          cam.position.copy(center).addScaledVector(dir,1.1)
          cam.lookAt(center)
        }
        // For accessories, the gun participates only in the depth pass.
        if(part)gun.traverse(m=>{
          if(!m.isMesh)return
          let root=m
          while(root&&root.name!==part)root=root.parent
          if(!root){
            m.material=m.material.clone()
            m.material.colorWrite=false
            m.renderOrder=-1
          }
        })
        renderer.render(scene,cam)
        scene.remove(gun)
        disposePlayerModel(gun)
        return renderer.domElement.toDataURL('image/webp',.96)
      }
      return catalog.guns.flatMap(g=>['',...(g.compatible||catalog.attachments.map(p=>p.id)),
        ...(g.compatible?.includes('shroud')?['lower-compact','lower-flood','bridge-compact','bridge-flood']:[])].map(part=>[g.id,part]))
    }""")
    for gun, part in layers:
        if os.getenv('ONLY') and gun not in os.environ['ONLY'].split():
            continue
        name = gun + part
        path = output / (name + '.webp')
        data = page.evaluate('args=>render(...args)', [gun, part])
        image = b64decode(data.split(',')[1])
        assert len(image) > 1000, f'Empty layer {name}'
        path.write_bytes(image)
        print(name, len(image))
    browser.close()
web.shutdown()
web.server_close()
