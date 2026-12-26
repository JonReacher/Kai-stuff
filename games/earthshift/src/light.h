#pragma once
#include "game.h"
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
uniform float closeUp;
uniform float time,rich,torch,branch,powerDip;
uniform vec4 power;
vec3 diffuse,gloss,n,v;
float shine,nv;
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
 if(closeUp>0.)surface=uv*.43;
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
        albedo=mix(albedo,vec3(.65,.62,.56),chip*.58);
    }
 }
 if(m==15.){
    vec2 weave=sin(uv*vec2(130.,78.));
    albedo*=.965+weave.x*weave.y*.097+grime*.12;
    n=normalize(n+vec3(fine,grime,scuff)*.09);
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
 vec3 lampTint=vec3(.53,.78,1.);
 if(room==1.)lampTint=vec3(.46,.95,.92);
 if(room==2.)lampTint=vec3(.58,.75,1.);
 if(room>2.)lampTint=branch<1.5?vec3(.94,1.,.66):vec3(.52,.78,1.);
 vec3 key=lampTint*(.68+.58*fixedUp)*powerDip;
 diffuse=vec3(.041,.062,.087)+lampTint*.046*max(n.y,0.);
 gloss=vec3(0);
 shine=m==1.?.96:.39;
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
 float fresnel=1.-nv;fresnel*=fresnel;
 float wet=m==1.?.35:m==14.?.25:.15;
 float spec=wet*clamp(metal*2.2+scuff,.25,1.72);
 if(closeUp>.5){
    // Local fill from the suit instrument light.
    diffuse+=vec3(.33,.30,.25)*(.36+.64*nv);
    gloss+=vec3(.47,.52,.53)*fresnel;
    oc=mix(oc,1.,.67);
 }
 if(m==2.)oc*=.84;
 if(m==15.){
    // Diffuse white multi-layer insulation picks up the local bay lights.
    diffuse=diffuse*.58+vec3(.192,.175,.156)*(.25+.75*nv)
        +vec3(.327,.28,.24)*max(0.,dot(n,normalize(vec3(-.42,.84,-.19))));
    diffuse=diffuse/(1.+diffuse*.267);
    float fold=cos(uv.y*74.+1.26*sin(uv.x*15.));
    oc*=.985-.10*pow(max(0.,fold),4.);
    spec=.035;
 }
 if(m==6.)spec=0.;
 vec3 lit=(albedo*diffuse+gloss*spec+lampTint*fresnel*(.014+.045*metal))*oc;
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
uniform sampler2D scene,blur,noiseT;
uniform float time,rich,still,disturbance;
uniform vec2 px,turn;
varying vec3 T;
void main(){
 vec2 q=T.xy-.5;
 float r=dot(q,q);
 vec2 uv=.5+q*(.976+.083*r);
 vec2 row=gl_FragCoord.xy;
 float field=floor(time*30.);
 vec2 jitter=fract(field*vec2(.23457,.39783));
 vec2 grit=texture2D(noiseT,row/512.+jitter).ga-.5;
 float band=abs(fract(uv.y+.131*time)-.5);
 float tracking=1.-smoothstep(.003,.037,band);
 float gain=1.-.76*still;
 // Independent, raster-locked line noise and vertical sync drift.
 vec2 line=texture2D(noiseT,vec2(jitter.x,(floor(row.y*.5)+.5)/512.)).ga-.5;
 float streak=1.-smoothstep(.0002,.006,abs(fract(uv.y-time*.071+line.y*.004)-.09));
 // Tracking loss sweeps down the frame. Horizontal tape scars and
 // two-pixel snow stay locked to the output raster at every scene scale.
 vec2 snow=texture2D(noiseT,(floor(row*.5)+.5)/512.-jitter).ga-.5;
 float scar=step(.452,line.x)*smoothstep(.03,.41,snow.y);
 float head=smoothstep(.935,1.,1.-uv.y)*(.61+.39*sin(field*.31));
 float drift=line.x*(1.21+tracking*5.46+disturbance*3.15+head*7.8)
         +streak*(2.1+line.y*2.)+scar*2.2;
 drift+=.24*sin(uv.y*115.+field*.51);

 uv.x+=px.x*gain*drift;
 vec2 sweep=turn*(1.-.58*still);
 vec2 d=px*vec2(.72,.14)+sweep*.44;
 vec3 center=texture2D(scene,uv).rgb;
 vec3 a=texture2D(scene,uv-d).rgb,b=texture2D(scene,uv+d).rgb;
 vec3 c=center*.48+.26*(a+b);
 if(rich>.5){
   vec2 fringe=px*(q*(4.12+3.9*r)+vec2(.96+tracking*4.11,0.))*(1.-still*.48);
   c.r=mix(c.r,texture2D(scene,uv-fringe).r,.49);
   c.b=mix(c.b,texture2D(scene,uv+fringe).b,.56);
   if(dot(sweep,sweep)>.0000001){
     c=c*.57+.215*(texture2D(scene,uv-sweep).rgb+texture2D(scene,uv+sweep).rgb);
   }
   c+=texture2D(blur,uv).rgb*.81;
 }
 float y=dot(c,vec3(.26,.65,.09));
 c=mix(c,vec3(y),.20);
 c=pow(max(c,vec3(0.)),vec3(.89))*vec3(.84,1.04,1.135);
 c=c*(1.14-r*1.02)+vec3(-.022,.0,.011);
 float raster=step(.5,fract(row.y*.5))*2.-1.;
 vec3 mask=vec3(1.)-step(vec3(.33334),fract((row.x+vec3(0.,1.,2.))/3.));
 float drop=step(.454,line.y)*smoothstep(.21,.47,grit.y);
 c*=1.+gain*(.178*raster+.112*(mask-.333)+.182*tracking+.107*line.y);
 c+=gain*(grit.x*.273+grit.y*.128+line.x*.047+snow.x*(.099+.23*tracking+.32*head)
       +drop*(.47+tracking*.5)+scar*.166+streak*(.07+.25*grit.y));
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
U depthP, worldP, bloomP, softP, gradeP, hudP, copyP, sceneT, bloomT, tempT, outputT;
int outputW, outputH;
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
    depthP = program(worldVS, depthFS);
    bloomP = program(screenVS, bloomFS);
    softP = program(screenVS, softFS);
    gradeP = program(screenVS, gradeFS);
    hudP = program(hudVS, hudFS);
    copyP = program(screenVS, copyFS);
    glClearColor(.008, .012, .019, 1);
}
// Fine starts at native resolution up to 1080p. Use completed frame times,
// including GPU back-pressure, with hysteresis to avoid reallocating every frame.
struct Resolution {
    int step = 0, slow = 0, fast = 0, settle = 8;
    int height(int target) const {
        static const int percent[] = {100, 85, 72, 60, 50, 44};
        return int(lo(target, hi(480, roundf(target * percent[step] / 100.f))));
    }
    void sample(float ms) {
        if (quality != 2) {
            step = slow = fast = 0;
            settle = 8;
            return;
        }
        if (mode != PLAY || ms < 1)
            return;
        if (settle) {
            --settle;
            return;
        }
        if (ms > 29) {
            slow += ms > 48 ? 3 : 1;
            fast = 0;
        } else if (ms < 19.5f) {
            fast++;
            if (slow > 0)
                slow--;
        } else {
            if (slow > 0)
                slow--;
            fast = 0;
        }
        if (slow >= 11 || fast >= 150) {
            int next = step + (slow >= 11 ? 1 : -1);
            if (next >= 0 && next <= 5 && (next < step || height(int(lo(H, 1080))) > 480))
                step = next;
            slow = fast = 0;
            settle = 12;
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
void beginWorld(float *power, bool torch, int branch) {
    aspect = float(W) / H;
    int target = int(lo(H, quality == 0 ? 480 : quality == 1 ? 720 : 1080));
    int h = quality == 2 ? resolution.height(target) : target;
    int w = int(lo(W, h * aspect + .5f));
    if (rw != w || rh != h) {
        rw = w;
        rh = h;
        allocate(sceneT, rw, rh);
        allocate(bloomT, rw / 6, rh / 6);
        allocate(tempT, rw / 6, rh / 6);
    }
    glViewport(0, 0, rw, rh);
    glEnable(DEPTH);
    glDisable(BLEND);
    glClear(0x4100);
    use(worldP);
    bind(0, noiseT);
    bind(1, fontT);
    bind(2, skyT);
    bind(3, materialT);
    glUniform1i(loc("materialT"), 3);
    uni("closeUp", 0);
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
void screen() {
    quad({-1, 1, 0}, {1, 1, 0}, {1, -1, 0}, {-1, -1, 0}, Z, X, 0, 0, 1, 1, 0);
    flush();
}
void post() {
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
        use(softP);
        glUniform1i(loc("source"), 1);
        for (int pass = 0; pass < 2; pass++) {
            glUniform2f(loc("strideUV"), pass ? 0.f : 6.f / rw, pass ? 6.f / rh : 0.f);
            screen();
            bind(1, pass ? bloomT : tempT);
            glCopyTexSubImage2D(TEX, 0, 0, 0, 0, 0, rw / 6, rh / 6);
        }
    }
    // On large laptop or external displays, scale the final composite instead
    // of paying the VHS shader cost at 4K for a much smaller 3D image.
    int outH = int(lo(H, hi(720, rh * 1.3f)));
    int outW = int(lo(W, aspect * outH + .5f));
    if (outH < H && (outputW != outW || outputH != outH)) {
        outputW = outW;
        outputH = outH;
        allocate(outputT, outW, outH);
    }
    glViewport(0, 0, outW, outH);
    use(gradeP);
    bind(0, sceneT);
    bind(1, bloomT);
    bind(2, noiseT);
    glUniform1i(loc("blur"), 1);
    glUniform1i(loc("noiseT"), 2);
    uni("rich", quality > 0);
    uni("time", clockS);
    float blur = mode == PLAY && !reduced ? .0037f * (1.f - .8f * g.focus) * (1.f - kit.lift) : 0;
    glUniform2f(loc("turn"), g.turnSpeed * blur / aspect, g.tiltSpeed * blur);
    uni("still", hi(kit.lift, g.focus));
    uni("disturbance", reduced ? 0 : clamp(g.lampDip));
    glUniform2f(loc("px"), 1.f / rw, 1.f / rh);
    screen();
    if (outH < H) {
        bind(0, outputT);
        glCopyTexSubImage2D(TEX, 0, 0, 0, 0, 0, outW, outH);
        glViewport(0, 0, W, H);
        use(copyP);
        glUniform1i(loc("src"), 0);
        screen();
    }
}
