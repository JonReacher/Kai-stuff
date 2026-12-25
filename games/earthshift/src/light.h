#pragma once
#include "game.h"
const char *worldVS = R"GLSL(#version 120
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
uniform sampler2D noiseT,fontT,skyT;
uniform float time,rich,torch,branch,powerDip;
uniform vec4 power;
vec3 diffuse,gloss,n,v;
float shine;
void lamp(vec3 d,vec3 color,float width){
 float r=dot(d,d);vec3 l=d*inversesqrt(r+.0001);
 float f=max(dot(n,l),0.);
 diffuse+=color*f/(1.+r*.57);
 float sp=max(0.,dot(n,normalize(l+v)));
 gloss+=color*(pow(sp,shine)*.7+pow(sp,9.)*.09)*width/(1.+r*.24);
}
// Integrate a small pool of haze along the visible segment to each work light.
float haze(vec3 source){
 vec3 d=source-eye;
 vec3 gap=d+v*clamp(-dot(d,v),0.,length(eye-P));
 return .077*exp(-dot(gap,gap)*1.46);
}
void main(){
 vec2 uv=T.xy;
 float m=floor(T.z+.5);
 v=normalize(eye-P);
 n=normalize(N);if(dot(n,v)<0.)n=-n;
 float dist=length(eye-P);
 vec3 albedo=C;
 if(m==12.){gl_FragColor=vec4(C*(.93+.07*cos(uv.y*560.)),1.);return;}
 if(m==8.){
  vec2 sky=(uv-.5)*vec2(1.,abs(n.z)>.5?.63:.79)+.5;
  sky+=vec2(dot(v,vec3(n.z,0.,-n.x)),v.y)*.062;
  vec3 env=texture2D(skyT,clamp(sky,.001,.999)).rgb;
  gl_FragColor=vec4(env*vec3(.92,1.02,1.16)+vec3(.009,.018,.028),1);return;
 }
 if(m==4.||m==9.){
  float a=texture2D(fontT,uv).r;if(a<.30)discard;
  albedo*=.4+.6*a;
 }
 if(m==3.||m==4.||m==10.){
  if(m==10.)albedo*=.8+.16*sin(uv.y*320.)+.04*sin(time*69.);
  gl_FragColor=vec4(albedo,1);return;
 }
 vec3 an=abs(n);
 vec2 surface=an.y>.7?P.xz:an.x>.7?P.zy:P.xy;
 vec4 grain=texture2D(noiseT,surface*.69);
 float grime=grain.x-.5;
 float fine=grain.g-.5;
 float scuff=grain.z-.5;
 float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
 float oc=1.;
 if(m==6.){
  vec2 t=(uv-.5)*2.;
  float d=length(t)+grime*.87+.16*fine;
  if(d>.87)discard;
  albedo*=.52+fine*.65+grime*.39+abs(d-.4)*.85;
 }
 if(m==5.)albedo*=mix(1.,.11,step(.5,fract((surface.x+surface.y)*6.)));
 if(m==2.){
  float l=fract(uv.y*19.);
  albedo*=.18+.82*smoothstep(.35,.55,l);
 }
 if(m==1.||m==0.){
  float seam=1.-smoothstep(.0,.025,edge);
  oc-=seam*.38;
  albedo+=vec3(.08)*smoothstep(.009,.012,edge)*(1.-smoothstep(.013,.016,edge));
  vec2 g=abs(uv-.5)-.457;
  if(dot(g,g)<.00008)albedo*=.24;
 }
 if(m==1.){
  vec2 gr=abs(fract(uv*vec2(19.,31.))-.5);
  if(abs(uv.x-.5)>.39)albedo*=.4+.6*step(.24,gr.y);
  if(abs(uv.y-.5)>.45)albedo*=.6;
  n=normalize(n+vec3(.08*scuff+.1*grime,.0,.07*fine+.06*grime));
 }
 if(m!=9.)albedo*=max(.1,1.+.5*grime+.19*fine+.22*scuff);
 float room=floor(P.z/8.);
 float z=mod(P.z,8.);
 float fixedUp=room<1.?power.x:room<2.?power.y:room<3.?power.z:power.w;
 vec3 lampTint=vec3(.53,.78,1.);
 if(room==1.)lampTint=vec3(.46,.95,.92);
 if(room==2.)lampTint=vec3(.58,.75,1.);
 if(room>2.)lampTint=branch<1.5?vec3(.94,1.,.66):vec3(.52,.78,1.);
 vec3 key=lampTint*(.68+.58*fixedUp)*powerDip;
 diffuse=vec3(.041,.062,.087)+lampTint*.046*max(n.y,0.);
 gloss=vec3(0);
 shine=m==1.?76.:36.;
 vec3 p=vec3(P.xy,z);
 lamp(vec3(0.,3.08,2.)-p,key,.95);
 lamp(vec3(0.,3.08,6.)-p,key,1.);
 vec3 amber=vec3(.55,.53,.46);
 vec3 blue=vec3(.14,.51,.94);
 lamp(vec3(-2.35,2.19,4.75)-p,room==1.?blue:amber,.87);
 lamp(vec3(2.56,2.30,3.23)-p,room==1.?amber:blue,.83);
 lamp(vec3(0.,2.5,7.43)-p,mix(amber,vec3(.12,1.,.62),fixedUp)*.64,.54);
 if(room>2.){
  lamp(vec3(0.,2.44,7.2)-p,vec3(.56,.84,1.5)*1.63,1.6);
  lamp(vec3(sign(p.x)*2.52,2.35,clamp(p.z,2.,6.))-p,(branch<1.5?vec3(1.52,1.4,.67):vec3(.21,.73,1.35))*fixedUp,.54);
 }
 if(room==0.||room==2.)lamp(vec3(3.,1.81,3.4)-p,vec3(.28,.45,.72),.35);
 if(torch>0.){
  float r=dot(-v,fo);
  lamp(eye-P,vec3(2.35,2.19,1.92)*smoothstep(.835,.973,r)*(.93+.07*sin(r*330.)),.25);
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
   float bar=1.-.82*exp(-pow(abs(proj-4.75)*11.,2.));
   diffuse+=pool*bar*vec3(.12,.24,.39)*smoothstep(-2.5,2.6,p.x);
  }
 }
 vec3 lit=albedo*diffuse*oc+gloss*(.13+.28*float(m==1.))*(.93+scuff)*oc;
 lit=mix(lit,lampTint*.24,1.-exp(-.012*dist));
 if(rich>.5){
  float z0=8.*floor(eye.z/8.);
  lit+=lampTint*(haze(vec3(0.,3.08,z0+2.))+haze(vec3(0.,3.08,z0+6.)));
  lit+=vec3(.21,.56,.74)*haze(vec3(-2.56,2.32,z0+4.83));
 }
 gl_FragColor=vec4(lit,1.);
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
const char *gradeFS = R"GLSL(#version 120
uniform sampler2D scene,blur,noiseT;
uniform float time,rich,dim;
uniform vec2 px,turn;
uniform float still;
varying vec3 T;
void main(){
 vec2 q=T.xy-.5;
 float r=dot(q,q);
 vec2 uv=.5+q*(.982+.067*r);
 vec2 row=gl_FragCoord.xy;
 vec2 grit=texture2D(noiseT,row/512.+fract(time*vec2(3.2,2.1))).ga-.5;
 // A slightly soft beam. During a turn the virtual shutter follows angular velocity.
 vec2 d=px*vec2(.69,.17);
 vec2 sweep=turn*(1.-.48*still);
 vec3 c=texture2D(scene,uv).rgb*.44;
 c+=.28*(texture2D(scene,uv+d+sweep*.41).rgb+texture2D(scene,uv-d-sweep*.41).rgb);
 if(rich>.5){
  vec2 fringe=px*q*(1.8+2.2*r);
  c.r=mix(c.r,texture2D(scene,uv-fringe).r,.5);
  c.b=mix(c.b,texture2D(scene,uv+fringe).b,.5);
  if(dot(sweep,sweep)>.0000001){
   c=c*.40+.15*(texture2D(scene,uv-sweep).rgb+texture2D(scene,uv+sweep).rgb+
    texture2D(scene,uv-sweep*.65).rgb+texture2D(scene,uv+sweep*.65).rgb);
  }
  vec3 glow=texture2D(blur,uv).rgb*.25;
  for(int j=0;j<6;j++){
   float a=float(j)*1.0472;
   vec2 dir=vec2(cos(a),sin(a))*px;
   glow+=texture2D(blur,uv+dir*9.).rgb*.085;
   glow+=texture2D(blur,uv+dir*26.).rgb*.058;
   glow+=texture2D(blur,uv+dir*51.).rgb*.026;
  }
  c+=glow*.81;
 }
 float y=dot(c,vec3(.26,.65,.09));
 c=mix(c,vec3(y),.23);
 c=pow(max(c,vec3(0.)),vec3(.88))*vec3(.83,1.055,1.145);
 c=c*(1.13-r*.99)+vec3(-.018,.001,.014);
 float raster=cos(row.y*3.14159265-1.5708);
 vec3 mask=cos(row.x*2.0944+vec3(0.,2.0944,4.1888));
 float band=exp(-180.*pow(abs(fract(uv.y-time*.054)-.5),2.));
 float gain=1.-still*.54;
 c*=1.+gain*(.058*raster+.026*mask+.032*band);
 c+=gain*(grit.x*.071+grit.y*.027);
 if(dim>0.)c*=mix(1.,.12+.75*smoothstep(.15,.82,uv.x),dim);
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
uniform sampler2D fontT;
varying vec3 C,T;
varying float alpha;
void main(){
 float a=alpha;
 if(T.z>3.5)a*=texture2D(fontT,T.xy).r;
 else if(T.z>1.5)a*=max(0.,1.-length(T.xy*2.-1.));
 else if(T.z>.5)a*=1.-T.x;
 gl_FragColor=vec4(C,a);
}
)GLSL";
U worldP, bloomP, gradeP, hudP, sceneT, bloomT;
int rw, rh;
void allocate(U &t, int w, int h) {
    if (!t)
        t = texture(w, h, RGB, 0);
    else {
        bind(0, t);
        glTexImage2D(TEX, 0, RGB, w, h, 0, RGB, 5121, 0);
    }
}
void initRenderer() {
    glInit();
    verts = (Vertex *)malloc(MAXV * sizeof(Vertex));
    if (!verts)
        fail("Not enough memory");
    loadAssets();
    worldP = program(worldVS, worldFS);
    bloomP = program(screenVS, bloomFS);
    gradeP = program(screenVS, gradeFS);
    hudP = program(hudVS, hudFS);
    glClearColor(.008, .012, .019, 1);
}
void beginWorld(float *power, bool torch, int branch) {
    aspect = float(W) / H;
    int h = int(lo(float(H), quality == 0   ? 480.f
                             : quality == 1 ? 720.f
                                            : 1080.f)),
        w = int(h * aspect + .5f);
    if (rw != w || rh != h) {
        rw = w;
        rh = h;
        allocate(sceneT, rw, rh);
        allocate(bloomT, rw / 6, rh / 6);
    }
    glViewport(0, 0, rw, rh);
    glEnable(DEPTH);
    glDisable(BLEND);
    glClear(0x4100);
    use(worldP);
    bind(0, noiseT);
    bind(1, fontT);
    bind(2, skyT);
    glUniform1i(loc("noiseT"), 0);
    glUniform1i(loc("fontT"), 1);
    glUniform1i(loc("skyT"), 2);
    uniform("eye", eye);
    uniform("fo", forward);
    uniform("ri", right);
    uniform("up", up);
    glUniform2f(loc("scale"), focal / aspect, focal);
    glUniform4f(loc("power"), power[0], power[1], power[2], power[3]);
    float brownout = sinf(clamp(g.lampDip / 1.24f) * PI);
    uni("powerDip", 1.f - (reduced ? .12f : .67f) * brownout * brownout);
    uni("branch", float(branch));
    uni("torch", torch);
    uni("time", clockS);
    uni("rich", quality > 0);
}
void screen() {
    quad({-1, 1, 0}, {1, 1, 0}, {1, -1, 0}, {-1, -1, 0}, Z, X, 0, 0, 1, 1, 0);
    flush();
}
void post(float dim) {
    flush();
    glDisable(DEPTH);
    bind(0, sceneT);
    glCopyTexSubImage2D(TEX, 0, 0, 0, 0, 0, rw, rh);
    if (quality) {
        glViewport(0, 0, rw / 6, rh / 6);
        use(bloomP);
        glUniform2f(loc("stepUV"), 2.f / rw, 2.f / rh);
        screen();
        bind(1, bloomT);
        glCopyTexSubImage2D(TEX, 0, 0, 0, 0, 0, rw / 6, rh / 6);
    }
    glViewport(0, 0, W, H);
    use(gradeP);
    bind(1, bloomT);
    bind(2, noiseT);
    glUniform1i(loc("blur"), 1);
    glUniform1i(loc("noiseT"), 2);
    uni("rich", quality > 0);
    uni("time", clockS);
    float blur = mode == PLAY && !reduced ? .0037f * (1.f - .8f * g.focus) * (1.f - kit.lift) : 0;
    glUniform2f(loc("turn"), g.turnSpeed * blur / aspect, g.tiltSpeed * blur);
    uni("still", hi(kit.lift, g.focus));
    uni("dim", dim);
    glUniform2f(loc("px"), 1.f / rw, 1.f / rh);
    screen();
    glEnable(BLEND);
    glBlendFunc(770, 771);
    use(hudP);
    bind(0, fontT);
    uni("span", 720 * aspect);
}
