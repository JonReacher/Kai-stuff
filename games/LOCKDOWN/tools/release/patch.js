// Replace only the renderer's scenery function. Vite may rename its binding
// between builds, so locate it by the mall call site and verify its contents.
function replaceVisibility(html,source){
 const start=html.indexOf('<script type="module">')
 const end=html.indexOf('</'+'script>',start)
 if(start<0||end<0)throw Error('The game module is missing.')
 const js=html.slice(start,end)
 const call=/\.cpu\|\|([\w$]+)\(([\w$]+),[\w$]+\),[\w$]+\.finalize\(\),\2\.updateMatrixWorld\(!0\),\2\.matrixWorldAutoUpdate=!1/.exec(js)
 const marker=js.indexOf('.instanceMatrix.array.slice()')
 const at=call?js.indexOf('function '+call[1]+'('):js.lastIndexOf('function ',marker)
 const header=/^function ([\w$]+)\([\w$]+,[\w$]+\)\{/.exec(js.slice(at,at+128))
 if(at<0||!header||call&&call[1]!==header[1])throw Error('Could not identify the WebGL visibility function.')
 // The original helper is a single function without strings containing braces.
 let pos=at+header[0].length,depth=1
 while(depth&&pos<js.length&&pos-at<16000){
  const c=js[pos++]
  if(c==='{')depth++
  if(c==='}')depth--
 }
 const body=js.slice(at,pos)
 if(depth||!['.instanceMatrix','.onBeforeRender','.uniforms.shine.value','.boundingBox'].every(x=>body.includes(x)))
  throw Error('The renderer layout differs from the handoff. No output was created.')
 const fn=source.slice(source.indexOf('export function visibility')).replace('export function visibility',()=> 'function '+header[1])
 if(!fn.startsWith('function ')||!fn.trim().endsWith('}'))throw Error('The optimizer source is incomplete.')
 return html.slice(0,start+at)+fn+'\n'+html.slice(start+pos)
}
