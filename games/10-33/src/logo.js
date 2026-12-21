// Ink wear is seeded so the same printed lettering stays fixed between frames.
import { randomStream } from './scenery/paint.js'

export function drawLogo() {
  const canvas = document.getElementById('logo')
  const ctx = canvas.getContext('2d')
  const random = randomStream(913)
  ctx.clearRect(0,0,1040,354)
  ctx.save()
  ctx.font = '900 490px "Barlow Condensed", Impact, sans-serif'
  const str = '10-33'
  const rect = ctx.measureText(str)
  const width = rect.actualBoundingBoxLeft + rect.actualBoundingBoxRight
  ctx.scale(1036/width,348/(rect.actualBoundingBoxAscent+rect.actualBoundingBoxDescent))
  ctx.fillStyle = '#ede8d9'
  ctx.fillText(str,rect.actualBoundingBoxLeft+1,rect.actualBoundingBoxAscent+2)
  ctx.restore()
  ctx.globalCompositeOperation = 'destination-out'
  for (let i=0;i<17000;i++) {
    ctx.fillStyle = 'rgba(0,0,0,' + random()*.65 + ')'
    const w = .5 + 5*random()**6
    ctx.fillRect(random()*1040,random()*354,w,.5+w*random())
  }
  ctx.globalCompositeOperation = 'source-over'
}
