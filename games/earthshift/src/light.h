#pragma once
#include "game.h"
#ifdef __wasm__
#include "../web/illumination.h"
#include "../web/interior.h"
#include "../web/fast.h"
#endif
const char *worldVS = R"GLSL(#version 120
invariant gl_Position;
attribute vec3 position, normal, tint, coord;
uniform vec3 eye,fo,ri,up;
uniform vec2 scale;
varying vec3 P,N,C,T;
void main(){
 P=position; N=normal; C=tint; T=coord;
 vec3 d=P-eye; float z=dot(d,fo);
 gl_Position=vec4(dot(d,ri)*scale.x,dot(d,up)*scale.y,z*1.0018-.18,z);
}
)GLSL";
const char *worldFS = R"GLSL(#version 120
varying vec3 P,N,C,T;
uniform vec3 eye,fo;
uniform sampler2D noiseT,fontT,skyT,materialT;
uniform float closeUp,tape;
uniform float time,rich,torch,branch,powerDip;
uniform vec4 power;
vec3 diffuse,gloss,n,v;
float shine,nv,dist;
void lamp(vec3 d,vec3 color,float width){
 float r=dot(d,d);vec3 l=d*inversesqrt(r+.0001);
 float f=max(dot(n,l),0.);
 diffuse+=color*f/(1.+r*.57);
 // Half-vector squared without a second normalisation or general powers.
 float h=max(0.,dot(n,l)+nv);
 float s2=min(1.,h*h/max(.0001,2.+2.*dot(l,v)));
 float s4=s2*s2,s8=s4*s4,s16=s8*s8,s32=s16*s16;
 gloss+=color*(mix(s32,s32*s32,shine)*.82+s8*.088)*width/(1.+r*.24);
}
// Integrate a small pool of haze along the visible segment to each work light.
float haze(vec3 source){
 vec3 d=source-eye;
 vec3 gap=d+v*clamp(-dot(d,v),0.,dist);
 float k=1.+dot(gap,gap)*.89;
 return .077/(k*k);
}
void main(){
 vec2 uv=T.xy;
 float m=floor(T.z+.5);
 vec3 ray=eye-P;
 float inv=inversesqrt(dot(ray,ray));
 v=ray*inv;dist=1./inv;
 n=normalize(N);if(dot(n,v)<0.)n=-n;
 vec3 albedo=C;
 if(m==12.||m==10.){
  vec2 q=2.*uv-1.;
  float curve=dot(q,q);
  float scan=.16*cos(uv.y*(1.+.037*curve)*530.+time*12.);
  float flyback=1.-smoothstep(.005,.083,abs(fract(uv.y+.36*time)-.5));
  float sheen=smoothstep(.45,1.,1.-abs(q.x+q.y*.31+.62))*smoothstep(.06,.96,-q.y);
  float bevel=smoothstep(.8,1.,max(abs(q.x),abs(q.y))+.047*curve);
  vec3 cathode=C*(1.12-.3*curve+tape*(scan+.42*flyback))+.064*sheen;
  gl_FragColor=vec4(mix(cathode,vec3(.008,.013,.014),bevel),1.);return;
 }
 if(m==8.){
  vec2 sky=(uv-.5)*vec2(1.,abs(n.z)>.5?.63:.79)+.5;
  sky+=vec2(dot(v,vec3(n.z,0.,-n.x)),v.y)*.062;
  vec3 env=texture2D(skyT,clamp(sky,.001,.999)).rgb;
  vec3 film=texture2D(noiseT,uv*vec2(2.,1.)).rgb;
  float scratches=(1.-smoothstep(.015,.12,film.b))*.21;
  float rim=max(abs(uv.x-.5),abs(uv.y-.5))*2.;
  float frost=.14*rim*rim*rim*rim*rim;
  gl_FragColor=vec4(env*vec3(.97,1.01,1.05)+vec3(.006,.013,.017)+
       vec3(.62,.73,.79)*(scratches+frost*film.r+.033*film.r),1);return;
 }
#ifndef OPAQUE
 if(m==4.||m==9.){
  float a=texture2D(fontT,uv).r;if(a<.30)discard;
  albedo*=.4+.6*a;
 }
#endif

 if(m==3.||m==4.||m==16.){
  if(m==4.)albedo*=1.-tape*(.055+.07*sin(gl_FragCoord.y*3.14+time*8.));
  if(m==16.){
    float hot=P.z<8.?power.x:P.z<16.?power.y:P.z<24.?power.z:power.w;
    albedo=mix(vec3(.31,.475,.59)*(.52+.3*step(.0,P.x)),C,hot)*powerDip;
  }
  gl_FragColor=vec4(albedo,1);return;
 }
 vec3 an=abs(n);
 vec2 surface=an.y>.7?P.xz:an.x>.7?P.zy:P.xy;
 if(closeUp>0.)surface=uv*.43;
 vec4 grain=texture2D(noiseT,surface*.69);
 float grime=grain.x-.5;
 float fine=grain.g-.5;
 float scuff=grain.z-.5;
 float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
 float oc=1.;
#ifndef OPAQUE
 if(m==6.){
  vec2 t=(uv-.5)*2.;
  float d=length(t)+grime*.87+.16*fine;
  if(d>.87)discard;
  albedo*=.52+fine*.65+grime*.39+abs(d-.4)*.85;
 }
#endif

 if(m==5.)albedo*=mix(1.,.11,step(.5,fract((surface.x+surface.y)*6.)));
 // The four padded regions are enamel, deck plate, access hatch and intake.
 // A single material lookup supplies diffuse detail and variations in polish.
 vec2 atlas=vec2(0.);
 vec2 uvMat=uv;
 if(m==1.){
    atlas.x=.5;
    if(fract(floor(P.z)*.37+floor(P.x+.5)*.67)<.5)uvMat.x=1.-uvMat.x;
    if(mod(floor(P.z),2.)<.5)uvMat.y=1.-uvMat.y;
 }else if(m==2.)atlas=vec2(.5);
 else if(m==13.)atlas.y=.5;
 else uvMat=uv*.87+.065;
 vec3 paint=texture2D(materialT,atlas+.005+.49*uvMat).rgb;
 float metal=paint.g;
 if(m==1.||m==2.||m==13.){
    float gain=m==1.?2.12:m==2.?2.45:1.47;
    albedo*=paint*gain;
    oc*=.67+.33*smoothstep(0.,.025,edge);
 }else if(m==0.||m==14.){
    albedo*=clamp((paint-.59)*1.95+1.,.38,1.46);
    if(m==0.){
        float seam=1.-smoothstep(.0,.029,edge);
        oc-=seam*.36;
        float chip=(1.-smoothstep(.004,.018,edge))*(.58+grime+fine*.62);
        albedo=mix(albedo,vec3(.594,.623,.637),chip*.58);
    }
 }
 if(m==15.){
    vec2 weave=sin(uv*vec2(130.,78.));
    albedo*=.965+weave.x*weave.y*.097+grime*.12;
    n=normalize(n+vec3(fine,grime,scuff)*.09);
 }
 if(m==1.&&abs(P.x)<.68){
    vec2 stud=fract(uv*vec2(16.,17.))-.5;
    float dotR=length(stud);
    float tread=1.-smoothstep(.29,.38,dotR);
    albedo=mix(albedo,vec3(.135,.145,.14)*(.85+.28*tread),.74);
    n=normalize(n+vec3(stud.x,0.,stud.y)*tread*.36);
 }
 if(m==1.){
    n=normalize(n+vec3(.12*scuff+.065*grime,.0,.085*fine+.07*grime));
 }else if(m==0.||m==13.||m==14.){
    n=normalize(n+vec3(scuff,fine,grime)*.058);
 }
 if(m!=9.&&m!=15.)albedo*=max(.12,1.+.55*grime+.19*fine+.22*scuff);
 nv=clamp(dot(n,v),0.,1.);
 float room=floor(P.z/8.);
 float z=mod(P.z,8.);
 float fixedUp=room<1.?power.x:room<2.?power.y:room<3.?power.z:power.w;
 vec3 lampTint=vec3(.79,.91,1.);
 if(room==1.)lampTint=vec3(.64,.935,.92);
 if(room==2.)lampTint=vec3(.72,.84,.98);
 if(room>2.)lampTint=branch<1.5?vec3(.74,1.,.95):vec3(.52,.78,1.);
 vec3 key=mix(mix(lampTint,vec3(.5,.775,1.),.36)*.78,lampTint*1.79,fixedUp)*powerDip;
 diffuse=vec3(.080,.093,.107)+lampTint*.046*max(n.y,0.);
 gloss=vec3(0);
 shine=m==1.?.96:.39;
 vec3 p=vec3(P.xy,z);
 lamp(vec3(0.,3.08,2.)-p,key,.95);
 lamp(vec3(0.,3.08,6.)-p,key,1.);
 vec3 fillLight=vec3(.65,.82,.99);
 vec3 blue=vec3(.36,.628,.94);
 // The opposite strip contributes diffuse bounce at this distance.
 // Only the near strip needs a resolved specular lobe.
 float side=step(.0,p.x);
 vec3 nearLamp=mix(vec3(-2.35,2.19,4.75),vec3(2.56,2.30,3.23),side);
 vec3 sideTint=mix(fillLight,blue,room==1.?1.-side:side);
 float edgeMix=smoothstep(.0,1.2,abs(p.x));
 lamp(nearLamp-p,sideTint*(.45+.55*edgeMix),.85);
 diffuse+=vec3(.03,.055,.077)*(1.-.5*edgeMix);
 lamp(vec3(0.,2.5,7.43)-p,mix(fillLight,vec3(.48,1.,.7),fixedUp)*.85,.54);
 float prior=room<1.?0.:room<2.?power.x:room<3.?power.y:power.z;
 diffuse+=vec3(.372,.53,.69)*prior*(1.-smoothstep(0.,2.68,z))*(1.-smoothstep(.89,1.7,abs(P.x)));
 if(room==0.||room==2.||room>2.){
    // Project the aperture and mullions along a single hard solar direction.
    bool endWall=room>2.;
    float travel=endWall?7.76-z:3.0-p.x;
    float pane=endWall?p.x+.4*travel:z-.39*travel-3.23;
    float sill=p.y+travel*.47-(endWall?1.86:1.69);
    float aperture=(1.-smoothstep(.95,1.,max(abs(pane)/(endWall?2.78:1.51),abs(sill)/(endWall?1.12:.74))));
    float strut=smoothstep(.038,.09,abs(abs(pane)-(endWall?1.92:.61)));
    vec3 sun=endWall?vec3(.36,.42,.83):vec3(.83,.42,-.36);
    diffuse+=vec3(1.78,1.87,2.03)*max(0.,dot(n,sun))*aperture*strut;
 }
 if(room>2.){
  lamp(vec3(0.,2.44,7.2)-p,vec3(.56,.84,1.5)*1.63,1.6);
  lamp(vec3(sign(p.x)*2.52,2.35,clamp(p.z,2.,6.))-p,(branch<1.5?vec3(.86,1.52,1.37):vec3(.21,.73,1.35))*fixedUp,.54);
 }
 if(room==0.||room==2.)lamp(vec3(3.,1.81,3.4)-p,vec3(.28,.45,.72),.35);
 if(torch>0.){
  float r=dot(-v,fo);
  lamp(eye-P,vec3(2.05,2.23,2.39)*smoothstep(.835,.973,r)*(.93+.07*sin(r*330.)),.25);
 }
 // Soft contact at the sill, deck perimeter, bulkhead posts and roof ribs.
 float wall=3.28-abs(P.x);
 if(an.x<.75)oc*=.53+.47*smoothstep(0.,.86,wall);
 if(an.y<.75)oc*=.42+.58*smoothstep(.0,.61,min(P.y,3.45-P.y));
 float arch=abs(mod(z+1.,2.)-1.);
 oc*=1.-.38*(1.-smoothstep(0.,.22,arch))*(1.-smoothstep(0.,.6,min(wall,3.4-P.y)));
 if(an.z<.6)oc*=.6+.4*smoothstep(.07,.85,min(z,8.-z));
 if(m==6.)gloss=vec3(0.);
 // Vertical reflections break up in the brushed metal floor finish.
 if(m==1.&&rich>0.){
  vec3 refl=reflect(-v,n);
  vec2 q=p.xz+refl.xz*(3./max(refl.y,.08));
  float strip=exp(-2.*q.x*q.x)*max(0.,1.-.36*abs(mod(q.y,4.)-2.));
  gloss+=strip*(.28+scuff*.25)*key;
 }
 if(m==1.){
  float w=abs(P.x);
  float foot=1.-smoothstep(0.,.64,2.34-w);
  oc*=1.-.62*foot*smoothstep(.78,1.5,min(z,8.-z));
  if(room==2.)oc*=.34+.66*smoothstep(.0,.44,length(max(abs(p.xz-vec2(1.87,6.1))-vec2(.64,.66),vec2(.0))));
  if(room>2.)oc*=.31+.69*smoothstep(.0,.45,length(max(abs(p.xz-vec2(0.,5.83))-vec2(.89,.41),vec2(.0))));
  // Raking earthlight across the deck through recessed lateral windows.
  if(room==0.||room==2.){
   float proj=z+.45*p.x;
   float pool=smoothstep(2.72,3.02,proj)*(1.-smoothstep(5.96,6.24,proj));
   float bar=.18+.82*smoothstep(.0,.17,abs(proj-4.75));
   diffuse+=pool*bar*vec3(.12,.24,.39)*smoothstep(-2.5,2.6,p.x);
  }
 }
 float fresnel=1.-nv;fresnel*=fresnel;
 float wet=m==1.?(abs(P.x)<.68?.068:.26):m==14.?.25:.15;
 float spec=wet*clamp(metal*2.2+scuff,.25,1.72);
 if(closeUp>.5){
    // Local fill from the suit instrument light.
    diffuse+=vec3(.28,.299,.313)*(.36+.64*nv);
    gloss+=vec3(.47,.52,.53)*fresnel;
    oc=mix(oc,1.,.67);
 }
 if(m==2.)oc*=.84;
 if(m==15.){
    // Diffuse white multi-layer insulation picks up the local bay lights.
    diffuse=diffuse*.58+vec3(.174,.183,.19)*(.25+.75*nv)
        +vec3(.295,.3,.31)*max(0.,dot(n,normalize(vec3(-.42,.84,-.19))));
    diffuse=diffuse/(1.+diffuse*.601);
    float fold=cos(uv.y*74.+1.26*sin(uv.x*15.));
    fold=max(0.,fold);
    oc*=.985-.10*fold*fold*fold*fold;
    spec=.035;
 }
 if(m==6.)spec=0.;
 vec3 lit=(albedo*diffuse+gloss*spec+lampTint*fresnel*(.014+.045*metal))*oc;
 lit=mix(lit,lampTint*.24,dist/(83.+dist));
 if(rich>.5){
  float z0=8.*floor(eye.z/8.);
  lit+=lampTint*(haze(vec3(0.,3.08,z0+2.))+haze(vec3(0.,3.08,z0+6.)));
  lit+=vec3(.21,.56,.74)*haze(vec3(-2.56,2.32,z0+4.83));
 }
 gl_FragColor=vec4(lit,1.);
}
)GLSL";
// Eco retains the same surfaces and hot/cold light cues with no per-pixel
// lamp loop, haze, history sample, bloom or reflection reconstruction.
const char *ecoFS = R"GLSL(#version 120
varying vec3 P,N,C,T;
uniform vec3 eye,fo;
uniform sampler2D noiseT,fontT,skyT,materialT;
uniform float closeUp,torch,powerDip,time,tape;
uniform vec4 power;
void main(){
 float m=floor(T.z+.5);
 vec2 uv=T.xy;
 vec3 c=C;
 float room=floor(P.z*.125), z=mod(P.z,8.);
 float live=room<1.?power.x:room<2.?power.y:room<3.?power.z:power.w;
#ifndef OPAQUE
 if(m==4.||m==9.){
   float a=texture2D(fontT,uv).r;if(a<.3)discard;
   c*=.4+.6*a;
 }
#endif

 if(m==3.||m==4.||m==10.||m==12.||m==16.){
   if(m==16.)c=mix(vec3(.22,.33,.425),c,live)*powerDip;
   if(m==10.||m==12.)c*=1.+tape*.16*sin(uv.y*450.+time*7.);
   gl_FragColor=vec4(c,1.);return;
 }
 vec3 v=normalize(eye-P);
 vec3 n=normalize(N);if(dot(n,v)<0.)n=-n;
 if(m==8.){
   vec2 st=(uv-.5)*vec2(1.,abs(n.z)>.5?.63:.79)+.5;
   gl_FragColor=vec4(texture2D(skyT,st+vec2(dot(v,vec3(n.z,0.,-n.x)),v.y)*.062).rgb,1.);return;
 }
 vec2 surf=abs(n.y)>.7?P.xz:abs(n.x)>.7?P.zy:P.xy;
#ifndef OPAQUE
 if(m==6.){
   float r=length(uv-.5)+(texture2D(noiseT,surf*.69).x-.5)*.435;
   if(r>.435)discard;
   c*=.63+r*.73;
 }
#endif
 if(m==5.) c*=mix(1.,.11,step(.5,fract((surf.x+surf.y)*6.)));
 else if(m!=6.&&m!=9.&&m!=15.){
   vec2 at=m==1.?vec2(.5,0.):m==2.?vec2(.5):m==13.?vec2(0.,.5):vec2(0.);
   vec3 paint=texture2D(materialT,at+.005+.49*uv).rgb;
   c*=paint*(m==1.?1.96:m==2.?2.45:1.47);
 }
 float nz=abs(n.z);
 float gain=.59+.25*n.y+.075*nz;
 gain*=.64+.36*clamp(P.y*2.5,0.,1.);
 float stripe=1.-smoothstep(0.,1.94,abs(mod(z,4.)-2.));
 vec3 light=mix(vec3(.6,.71,.83),vec3(1.025,1.17,1.26),live)*powerDip;
 light*=gain+.23*stripe;
 if(room==1.)light*=vec3(.86,1.09,1.12);
 if(room!=1.)light+=vec3(.25,.32,.41)*max(.0,n.y)*stripe;
 if(torch>0.)light+=smoothstep(.85,.97,dot(-v,fo));
 if(closeUp>.5)light=light*.57+vec3(.3,.32,.343);
 float edge=1.-max(0.,dot(n,v));
 gl_FragColor=vec4(c*light+.044*edge*edge,1.);
}
)GLSL";
const char *screenVS = R"GLSL(#version 120
attribute vec3 position,tint,coord;
varying vec3 C,T;
void main(){gl_Position=vec4(position.xy,0.,1.);T=coord;C=tint;}
)GLSL";
const char *bloomFS = R"GLSL(#version 120
uniform sampler2D scene;
uniform vec2 stepUV;
varying vec3 T;
void main(){
 vec3 a=vec3(0.);
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
  vec3 c=texture2D(scene,T.xy+stepUV*vec2(i,j)).rgb;
  a+=c*smoothstep(.42,.84,max(c.r,max(c.g,c.b)));
 }
 gl_FragColor=vec4(a/9.,1.);
}
)GLSL";
// Dual axis blur runs only on the one-sixth size target. No wide
// full-resolution bloom kernel, even when the window is maximised.
const char *softFS = R"GLSL(#version 120
uniform sampler2D source;
uniform vec2 strideUV;
varying vec3 T;
void main(){
 vec2 d=strideUV;
 vec3 a=texture2D(source,T.xy).rgb*.232;
 a+=.266*(texture2D(source,T.xy+d*1.41).rgb+texture2D(source,T.xy-d*1.41).rgb);
 a+=.088*(texture2D(source,T.xy+d*3.32).rgb+texture2D(source,T.xy-d*3.32).rgb);
 a+=.03*(texture2D(source,T.xy+d*6.25).rgb+texture2D(source,T.xy-d*6.25).rgb);
 gl_FragColor=vec4(a,1.);
}
)GLSL";
const char *gradeFS = R"GLSL(#version 120
uniform sampler2D scene,blur,noiseT,history;
uniform float tape,exposure,persist,bloomStrength;
uniform float time,rich,still,disturbance;
uniform vec2 px,turn;
varying vec3 T;
void main(){
 vec2 q=T.xy-.5;
 float r=dot(q,q);
 vec2 uv=.5+q*(1.+tape*(-.024+.083*r));
 vec2 row=gl_FragCoord.xy;
 float field=floor(time*30.);
 vec2 jitter=fract(field*vec2(.23457,.39783));
 vec2 grit=texture2D(noiseT,row/512.+jitter).ga-.5;
 float band=abs(fract(uv.y+.131*time)-.5);
 float tracking=1.-smoothstep(.003,.037,band);
 float gain=tape*(1.-.74*still);
 if(rich<.5){
    vec2 wave=texture2D(noiseT,vec2(jitter.x,(floor(row.y*.5)+.5)/512.)).ga-.5;
    uv.x+=px.x*gain*(wave.x*(.83+6.*tracking+disturbance*4.));
    vec3 src=texture2D(scene,uv).rgb;
    src.r=mix(src.r,texture2D(scene,uv-px*vec2(1.,0.)).r,.33*gain);
    src*=exposure*(1.13-.74*r)*(1.+gain*(.115*(step(.5,fract(row.y*.5))*2.-1.)+.13*tracking));
    src+=gain*(grit.x*(.15+.16*tracking)+grit.y*.05+wave.x*.034);
    gl_FragColor=vec4(src,1.);return;
 }
 // Independent, raster-locked line noise and vertical sync drift.
 vec2 line=texture2D(noiseT,vec2(jitter.x,(floor(row.y*.5)+.5)/512.)).ga-.5;
 float streak=1.-smoothstep(.0002,.006,abs(fract(uv.y-time*.071+line.y*.004)-.09));
 // Tracking loss sweeps through raster-locked tape scars.

 float scar=step(.452,line.x)*smoothstep(.03,.41,grit.x);
 float head=smoothstep(.935,1.,1.-uv.y)*(.61+.39*sin(field*.31));
 float drift=line.x*(1.21+tracking*5.46+disturbance*3.15+head*7.8)
         +streak*(2.1+line.y*2.)+scar*2.2;
 drift+=.24*sin(uv.y*115.+field*.51);

 float tear=step(.925,fract(field*.137))*tracking;
 uv.x+=px.x*gain*(drift+tear*(4.+disturbance*7.));
 vec2 sweep=turn*(1.-.58*still);
 // Two side taps serve the chroma bleed, motion and soft focus.
 vec2 fringe=px*gain*(q*(3.4+2.7*r)+vec2(.72+tracking*3.8,.07))*(1.-still*.5)+sweep*.64;
 vec3 center=texture2D(scene,uv).rgb;
 vec3 a=texture2D(scene,uv-fringe).rgb;
 vec3 b=texture2D(scene,uv+fringe).rgb;
 vec3 c=center*vec3(.57,.72,.54)+a*vec3(.36,.16,.07)+b*vec3(.07,.12,.39);
 c+=texture2D(blur,uv).rgb*bloomStrength;
 vec3 old=texture2D(history,uv-px*vec2(2.,0.)).rgb;
 c+=max(old-c,vec3(0.))*vec3(.093,.17,.107)*persist*gain;
 float y=dot(c,vec3(.26,.65,.09));
 c=mix(c,vec3(y),.138)*exposure;
 c=mix(c,sqrt(max(c,vec3(0.))),.235)*vec3(1.01,1.012,1.026);
 c=c*(1.086-r*.86)+vec3(-.032,-.024,-.015);
 float raster=step(.5,fract(row.y*.5))*2.-1.;
 vec3 mask=vec3(1.)-step(vec3(.33334),fract((row.x+vec3(0.,1.,2.))/3.));
 float drop=step(.454,line.y)*smoothstep(.21,.47,grit.y);
 c*=1.+gain*(.128*raster+.074*(mask-.333)+.186*tracking+.05*line.y);
 c+=gain*(grit.x*(.119+disturbance*.15)+grit.y*.026+line.x*.039+grit.y*(.053+.26*tracking+.32*head)
       +drop*(.31+tracking*.5)+scar*.126+streak*(.07+.25*grit.y));
 gl_FragColor=vec4(c,1.);
}
)GLSL";
const char *hudVS = R"GLSL(#version 120
attribute vec3 position,tint,coord;
uniform float span;
varying vec3 C,T;
varying float alpha;
void main(){
 gl_Position=vec4(position.x*2./span-1.,1.-position.y/360.,0.,1.);
 C=tint;T=coord;alpha=position.z;
}
)GLSL";
const char *hudFS = R"GLSL(#version 120
uniform sampler2D fontT,backdrop;
uniform vec2 crop;
varying vec3 C,T;
varying float alpha;
void main(){
 if(T.z>11.){
   vec2 st=(T.xy-.5)*crop+.5;
   vec3 photo=texture2D(backdrop,st).rgb;
   photo=mix(photo,vec3(dot(photo,vec3(.24,.64,.12))),.38)*vec3(.91,1.,1.05);
   gl_FragColor=vec4(photo*vec3(.84,.86,.94)*(.51+.49*smoothstep(.34,.61,T.x))+vec3(.014,.012,.023),1.);
   return;
 }
 float a=alpha;
 if(T.z>3.5)a*=texture2D(fontT,T.xy).r;
 else if(T.z>1.5)a*=max(0.,1.-length(T.xy*2.-1.));
 else if(T.z>.5)a*=1.-T.x;
 gl_FragColor=vec4(C,a);
}
)GLSL";
const char *depthFS = R"GLSL(#version 120
void main(){gl_FragColor=vec4(0.);}
)GLSL";
const char *copyFS = R"GLSL(#version 120
uniform sampler2D src;
varying vec3 T;
void main(){gl_FragColor=texture2D(src,T.xy);}
)GLSL";
#include "targets.h"
#ifdef __wasm__
struct MaterialPasses { U solid, cutout; };
MaterialPasses fineMaterials, balancedMaterials;
U fastGradeP;
#endif
U solidP, solidEcoP;
U depthP, worldP, ecoP, bloomP, softP, gradeP, hudP, copyP, sceneT, bloomT, tempT, outputT;
U historyT;
bool validHistory;
int outputW, outputH;
const int limits[] = {0, 360, 480, 540, 720, 900, 1080};
int rw, rh;
void allocate(U &t, int w, int h) {
    if (!t)
        t = texture(w, h, RGBA, 0);
    else {
        bind(0, t);
        glTexImage2D(TEX, 0, RGBA, w, h, 0, RGBA, 5121, 0);
    }
}
void initRenderer() {
    glInit();
    targets.init();
    verts = (Vertex *)malloc(MAXV * sizeof(Vertex));
    if (!verts)
        fail("Not enough memory");
    loadAssets();
#ifdef __wasm__
    fineMaterials = {program(worldVS, interiorFS, true), program(worldVS, interiorFS)};
    balancedMaterials = {program(fastLight::balancedVS, fastLight::balancedFS, true),
                         program(fastLight::balancedVS, fastLight::balancedFS)};
    ecoP = program(fastLight::ecoVS, fastLight::ecoFS);
    solidEcoP = program(fastLight::ecoVS, fastLight::ecoFS, true);
    fastGradeP = program(screenVS, fastLight::gradeFS);
#else
    worldP = program(worldVS, worldFS);
    solidP = program(worldVS, worldFS, true);
    ecoP = program(worldVS, ecoFS);
    solidEcoP = program(worldVS, ecoFS, true);
#endif
    depthP = program(worldVS, depthFS);
    bloomP = program(screenVS, bloomFS);
    softP = program(screenVS, softFS);
    gradeP = program(screenVS, gradeFS);
    hudP = program(hudVS, hudFS);
    copyP = program(screenVS, copyFS);
    glClearColor(.008, .012, .019, 1);
}
// Fine keeps the same light, material and signal passes at every scale.
// 720p gives a new shift a practical starting point on an integrated GPU.
// Allow two refresh intervals at 60 Hz, with a little scheduling tolerance.
struct Resolution {
    int cap = 720, samples = 0, fast = 0, settle = 6, blocked = 0;
    float total = 0;
    static constexpr int sizes[] = {480, 540, 612, 720, 810, 900, 1080};
    int height(int target) const { return int(lo(target, cap)); }
    void sample(float ms) {
        if (quality != 2) {
            *this = {};
            return;
        }
        if (mode != PLAY || ms <= 0)
            return;
        if (settle > 0) {
            --settle;
            return;
        }
        int limit = int(lo(H, renderLimit ? limits[renderLimit] : 1080));
        int now = height(limit);
        total += lo(ms, 100.f);
        if (++samples < 12)
            return;
        float mean = total / samples;
        samples = 0;
        total = 0;
        if (blocked)
            --blocked;
        if (mean < 21.f)
            ++fast;
        else
            fast = 0;
        int next = now;
        if (mean > 34.1f && now > 480) {
            // React promptly to a sustained miss, including a busy corridor.
            float goal = mean > 48.f ? now * .8f : float(now - 1);
            next = 480;
            for (int v : sizes)
                if (v <= goal)
                    next = v;
            blocked = 60;
        } else if (fast >= 10 && !blocked && now < limit) {
            for (int v : sizes)
                if (v > now) {
                    next = v;
                    break;
                }
        }
        if (now != next) {
            cap = next;
            settle = 6;
            fast = 0;
        }
    }
} resolution;
void viewUniforms() {
    uniform("eye", eye);
    uniform("fo", forward);
    uniform("ri", right);
    uniform("up", up);
    glUniform2f(loc("scale"), focal / aspect, focal);
}
void beginWorld() {
#ifdef __wasm__
    // Shared by room batches, moving instruments and the suit on both sides of the airlock.
    const auto &materials = quality == 1 ? balancedMaterials : fineMaterials;
    worldP = materials.cutout;
    solidP = materials.solid;
#endif
    aspect = float(W) / H;
    int target = int(lo(H, quality == 0 ? 480 : quality == 1 ? 720 : 1080));
    if (renderLimit)
        target = int(lo(H, limits[renderLimit]));
    int h = quality == 2 ? resolution.height(target) : target;
    int w = int(lo(W, h * aspect + .5f));
    int bw = int(hi(1, w / 6)), bh = int(hi(1, h / 6));
    if (rw != w || rh != h) {
        rw = w;
        rh = h;
        allocate(sceneT, rw, rh);
        allocate(historyT, rw, rh);
        validHistory = false;
        allocate(bloomT, bw, bh);
        allocate(tempT, bw, bh);
        targets.resize(rw, rh, sceneT, bloomT);
    }
    targets.target(targets.scene, sceneT);
    glViewport(0, 0, rw, rh);
    glEnable(DEPTH);
    glDisable(BLEND);
    glClear(0x4100);
}
void worldUniforms(U pass, float *power, bool torch, int branch) {
    use(pass);
#ifdef __wasm__
    glUniform1i(loc("volumeT"), 6);
    uni("outside", eva::outside);
#endif
    bind(0, noiseT);
    bind(1, fontT);
    bind(2, skyT);
    bind(3, materialT);
    glUniform1i(loc("materialT"), 3);
    uni("closeUp", 0);
    uni("tape", analog);
    glUniform1i(loc("noiseT"), 0);
    glUniform1i(loc("fontT"), 1);
    glUniform1i(loc("skyT"), 2);
    viewUniforms();
    glUniform4f(loc("power"), power[0], power[1], power[2], power[3]);
    float brownout = sinf(clamp(g.lampDip / 1.24f) * PI);
    uni("powerDip", 1.f - (reduced ? .12f : .67f) * brownout * brownout);
    uni("branch", float(branch));
    uni("torch", torch);
    uni("time", clockS);
    uni("rich", quality > 0);
}
// Alpha-tested glyphs and dust are a small fraction of the suit and
// equipment. Keep the expensive discard shader off their solid housings.
void flushWorld(bool foreground) {
    if (!count)
        return;
    upload(scratch, true, true);
    use(quality ? solidP : solidEcoP);
    uni("closeUp", foreground ? 1 : 0);
    draw(scratch, true);
    use(quality ? worldP : ecoP);
    draw(scratch, false, scratch.solid);
}
void screen() {
#ifdef __wasm__
    static Batch fullscreen;
    if (!fullscreen.buf) {
        quad({-1, 1, 0}, {1, 1, 0}, {1, -1, 0}, {-1, -1, 0}, Z, X, 0, 0, 1, 1, 0);
        upload(fullscreen, true);
    }
    draw(fullscreen);
#else
    quad({-1, 1, 0}, {1, 1, 0}, {1, -1, 0}, {-1, -1, 0}, Z, X, 0, 0, 1, 1, 0);
    flush();
#endif
}
void post() {
    flush();
    glDisable(DEPTH);
    targets.source(0, sceneT, rw, rh);
    if (quality) {
        int bw = int(hi(1, rw / 6)), bh = int(hi(1, rh / 6));
        glViewport(0, 0, bw, bh);
        targets.target(targets.effects, bloomT);
        use(bloomP);
        glUniform2f(loc("stepUV"), 2.f / rw, 2.f / rh);
        screen();
        targets.source(1, bloomT, bw, bh);
        use(softP);
        glUniform1i(loc("source"), 1);
        for (int pass = 0; pass < 2; pass++) {
            U dest = pass ? bloomT : tempT;
            targets.target(targets.effects, dest);
            glUniform2f(loc("strideUV"), pass ? 0.f : 6.f / rw, pass ? 6.f / rh : 0.f);
            screen();
            targets.source(1, dest, bw, bh);
        }
    }
    // Keep the VHS pass on the same raster as the scene. Scaling the
    // grade separately was expensive on high-DPI integrated graphics.
    int outW = rw, outH = rh;
    if (outH < H && (outputW != outW || outputH != outH)) {
        outputW = outW;
        outputH = outH;
        allocate(outputT, outW, outH);
    }
    targets.target(outH < H ? targets.effects : 0, outputT);
    glViewport(0, 0, outW, outH);
#ifdef __wasm__
    use(quality == 2 ? gradeP : fastGradeP);
#else
    use(gradeP);
#endif
    bind(0, sceneT);
    bind(1, bloomT);
    bind(2, noiseT);
    bind(3, validHistory ? historyT : sceneT);
    glUniform1i(loc("history"), 3);
    static float lastFrame;
    uni("persist", validHistory ? clamp(1.3f - 7.5f * (clockS - lastFrame)) : 0);
    lastFrame = clockS;
    uni("tape", analog);
    uni("exposure", g.exposure);
#ifdef __wasm__
    uni("bloomStrength", eva::outside ? .19f : .57f);
#else
    uni("bloomStrength", .57f);
#endif
    glUniform1i(loc("blur"), 1);
    glUniform1i(loc("noiseT"), 2);
    uni("rich", quality > 0);
    uni("time", clockS);
    float blur = mode == PLAY && !reduced ? .00155f * analog * (1.f - .8f * g.focus) * (1.f - kit.lift) : 0;
    glUniform2f(loc("turn"), g.turnSpeed * blur / aspect, g.tiltSpeed * blur);
    uni("still", hi(kit.lift, g.focus));
    uni("disturbance", reduced ? 0 : clamp(g.lampDip));
    glUniform2f(loc("px"), 1.f / rw, 1.f / rh);
    screen();
    U old = historyT;
    historyT = sceneT;
    sceneT = old;
    validHistory = true;
    if (outH < H) {
        targets.source(0, outputT, outW, outH);
        targets.target(0, 0);
        glViewport(0, 0, W, H);
        use(copyP);
        glUniform1i(loc("src"), 0);
        screen();
    }
}
