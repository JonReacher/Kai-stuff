// The atrium is a horizontal rectangle 32 by 124 metres. Reuse the outdoor
// noise field but sample a plane, with soft haze towards the warm horizon.
// The resulting canvas is uploaded just once by either renderer.
function paintAtrium(rgba,width,height,noise,smooth,mix){
  for(let j=0;j<height;j++){
    const v=(j+.5)/height
    for(let i=0;i<width;i++){
      const u=(i+.5)/width
      const x=u*4.2+v*2.7+8, z=v*11.8+4
      const n=.48*noise(x,z)+.26*noise(2*x,2*z)+.14*noise(4*x,4*z)+
        .08*noise(8*x,8*z)+.04*noise(16*x,16*z)
      const cloud=smooth((n-.39)*3.74)
      const high=smooth((n-.56)*4)
      const warm=smooth(v*1.4-.32)
      const sun=1/(1+8*(u-.24)**2+32*(v-.71)**2)
      const p=(j*width+i)*4
      rgba[p]=mix(84+60*warm+88*sun,224+24*warm-43*high,cloud)
      rgba[p+1]=mix(128+34*warm+33*sun,229-13*warm-42*high,cloud)
      rgba[p+2]=mix(166+10*warm-7*sun,232-35*warm-24*high,cloud)
      rgba[p+3]=255
    }
  }
}

function mallGlass(glass){
  // Hint at the bright ceiling on grazing angles. Keep it possible to
  // identify a person or a hand through either side of a shop window.
  glass.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 glassEye=normalize(vViewPosition);
      float graze=1.-clamp(dot(normal,glassEye),0.,1.);
      float edge=graze*graze;
      float sky=smoothstep(-.3,.85,reflect(-glassEye,normal).y);
      outgoingLight=mix(outgoingLight,vec3(.085,.18,.26),.38);
      outgoingLight+=(.23+edge)*mix(vec3(.07,.09,.14),vec3(.75,.86,1.),sky);
      diffuseColor.a+=.14*edge;
      #include <opaque_fragment>
    `)
  }
}

export function patchMall({replace,block}){
  const sky='function paintParkingSky(rgba, width, height) {'
  replace(sky,[paintAtrium,mallGlass,'function paintParkingSky(rgba, width, height, overhead) {'].join('\n'))
  replace('const xs = new Float32Array(width), zs = new Float32Array(width)',
    'if(overhead)return paintAtrium(rgba,width,height,noise,smooth,mix)\n  const xs = new Float32Array(width), zs = new Float32Array(width)')
  block('const we=FA(512,512,D=>{let U=D.createLinearGradient', 'S(h,Je,16777215,0,16.6', `
    const we=FA(512,512,(ctx,w,h)=>{
      // Advance the same seed as the previous 360 four-value cloud stamps.
      for(let stamp=0;stamp<1440;stamp++)n()
      const pixels=ctx.createImageData(w,h)
      paintParkingSky(pixels.data,w,h,true)
      ctx.putImageData(pixels,0,0)
    }),Je=new Mt({map:we,side:Ft,color:new Ke(1.05,1.09,1.12)});
    Je.userData.sky=true;
    mallGlass(c);
  `)
  replace('opacity:.26,depthWrite:false,side:qn,shininess:65',
    'opacity:.20,depthWrite:false,side:qn,shininess:76')

  // The store alcoves are repeated every ten metres. Light the rear product
  // shelves and metal frames from the strips built into the shopfronts.
  replace('outgoingLight+=diffuseColor.rgb*(side*vec3(.095,.09,.085)+glow*vec3(.97,.51,.20));',`
  float shop=smoothstep(14.8,16.1,abs(wp.x));
  float cove=max(0.,1.-abs(h-3.52)*1.7)*max(0.,1.-abs(abs(wp.x)-15.65)*.88);
  float inset=abs(mod(wp.z+5.,10.)-5.);
  float shelf=shop*(.32+.68*smoothstep(.0,1.45,h))*(1.-smoothstep(3.4,4.94,h));
  float pool=max(0.,1.-abs(inset-2.1)*.56)*max(0.,1.-abs(abs(wp.x)-20.7)*.32);
  outgoingLight+=diffuseColor.rgb*(side*vec3(.078,.087,.104)+glow*vec3(1.05,.54,.21)
    +shelf*(.42+pool)*vec3(.31,.178,.077)+cove*cove*vec3(.62,.38,.18));
  outgoingLight+=vec3(.036,.022,.012)*cove*cove;
  `)
  // A prefiltered impression of roof members on the polished floor. Fade
  // out subpixel ribs by distance, including when dynamic resolution changes.
  replace('base+=vec3(.27,.38,.52)*panel*sheen*sky;',`
 vec2 lattice=roof/vec2(1.82,3.);
 vec2 footprint=fwidth(lattice);
 vec2 truss=abs(fract(lattice+.5)-.5);
 vec2 frame=1.-smoothstep(vec2(.015),vec2(.095)+footprint,truss);
 frame*=1.-smoothstep(vec2(.035),vec2(.48),footprint);
 float glass=1.-.36*max(frame.x,frame.y);
 base+=vec3(.30,.43,.60)*panel*sheen*sky*glass;
 base+=vec3(.022,.033,.051)*sky*sheen;
  `)
  replace('outgoingLight+=vec3(.061,.041,.023)*stripe*pool;',`
      float horizon=1.-clamp(normalize(cameraPosition-lotPos).y,0.,1.);
      float trail=1.-smoothstep(.0,4.5,abs(p.x+.52*p.y+9.5));
      outgoingLight+=vec3(.061,.041,.023)*stripe*pool;
      outgoingLight+=vec3(.075,.039,.021)*trail*trail*horizon*horizon*(.27+.73*diffuseColor.r);
  `)
}
