#pragma once
namespace eva {
// The surface and the vehicle use the same hard, low solar source, aligned
// to the direction used by the station windows. Both occlusion maps are
// rendered just once. Translate the vehicle's map with the descent.
const V sun = V{.82f, .43f, -.35f}.unit();
const V east = Y.cross(sun).unit(), north = sun.cross(east);
const V site = {0, 0, -14};
const char *shadowVS = R"GLSL(#version 300 es
attribute vec3 position;
uniform vec3 sun,east,north,origin;
uniform vec3 mx,my,mz,offset;
uniform float span;
void main() {
    vec3 p=mat3(mx,my,mz)*position+offset-origin;
    gl_Position=vec4(dot(p,east)/span,dot(p,north)/span,-dot(p,sun)/182.,1.);
}
)GLSL";
const char *shadowFS = R"GLSL(#version 300 es
void main() {}
)GLSL";
const char *spaceVS = R"GLSL(#version 300 es
attribute vec3 position;
uniform vec3 fo,ri,up;
uniform vec2 scale;
varying vec3 ray;
void main() {
    ray=fo+ri*(position.x/scale.x)+up*(position.y/scale.y);
    gl_Position=vec4(position.xy,1.,1.);
}
)GLSL";
const char *spaceFS = R"GLSL(#version 300 es
varying vec3 ray;
uniform vec3 sun;
uniform sampler2D skyT,noiseT;
uniform float viewHeight;
void main() {
    vec3 d=normalize(ray);
    vec3 c=vec3(.002,.005,.012);
    if(d.y<-.14) { gl_FragColor=vec4(c,1.); return; }
    // The far rim is beyond the walkable, shadowed crater field.
    if (d.y<.145) {
        float turn=atan(-d.x,-d.z);
        float u=fract(.5+turn*.4774648);
        vec2 uv=vec2(.14+.86*u,clamp(.724-2.29*d.y-.009*cos(3.*turn),.48,.774));
        vec3 peaks=textureLod(skyT,uv,.47).rgb;
        if(u>.87)
            peaks=mix(peaks,textureLod(skyT,uv-vec2(.86,0.),.47).rgb,smoothstep(.87,1.,u));
        c+=peaks*vec3(.79,.84,.91)*(1.-smoothstep(.088,.107,d.y));
    }
    // Project the relay's original Earth photograph into the sky in
    // spherical coordinates. It stays fixed as the viewpoint moves.
    vec3 earth=normalize(vec3(-.333,.343,-1.));
    vec3 r=normalize(cross(vec3(0.,1.,0.),earth));
    vec3 u=cross(earth,r);
    float dist=dot(d,earth);
    if(dist>.972) {
        vec2 disk=vec2(dot(d,r),-dot(d,u))/.093;
        float h=length(disk);
        vec3 earthlight=textureLod(skyT,vec2(.572,.309)+disk*vec2(.072,.108),0.).rgb;
        c+=earthlight*vec3(1.,1.05,1.1)*(1.-smoothstep(1.05,1.26,h));
        c+=vec3(.006,.025,.062)*exp(-4.7*abs(h-.98));
    }
    if(d.y>.088 && dist<.993) {
        // A sparse fixed star dome. No randomized pixels between frames.
        vec2 uv=(d.xz/(1.04+d.y))*211.;
        vec4 item=texelFetch(noiseT,ivec2(floor(uv)) & ivec2(511),0);
        vec2 delta=fract(uv)-mix(vec2(.16),vec2(.84),item.gb);
        float size=clamp(189./viewHeight,.06,.41);
        float point=(1.-smoothstep(.0,size,length(delta)))*smoothstep(.983,1.,item.a);
        c+=mix(vec3(.37,.52,.73),vec3(.91,.79,.67),item.r)*point;
    }
    float angle=length(sun-d);
    float corona=.0018/(.0027+angle*angle)+.23*exp(-angle*19.)+1.-smoothstep(.009,.015,angle);
    c+=vec3(1.,.951,.861)*corona;
    gl_FragColor=vec4(c,1.);
}
)GLSL";
const char *surfaceVS = R"GLSL(#version 300 es
invariant gl_Position;
attribute vec3 position,normal,tint,coord;
uniform vec3 eye,fo,ri,up,offset,sun,east,north,ship;
uniform vec3 mx,my,mz,rover;
uniform vec2 scale;
varying vec3 P,N,C,T,baseUV,shipUV,buggyUV;
varying vec2 paint;
vec3 projectSun(vec3 p, float span) {
    return vec3(dot(p,east)/span,dot(p,north)/span,-dot(p,sun)/182.)*.5+.5;
}
void main() {
    mat3 frame=mat3(mx,my,mz);
    P=frame*position+offset; N=frame*normal; C=tint; T=coord;
    // Keep the finish fixed to moving hardware, including rotating wheels.
    vec3 an=abs(normal);
    paint=an.y>.7?position.xz:an.x>.7?position.zy:position.xy;
    buggyUV=projectSun(P-rover,3.5);
    baseUV=projectSun(P+vec3(0.,0.,14.),58.);
    shipUV=projectSun(P-ship,6.4);
    vec3 d=P-eye;
    float z=dot(d,fo);
    gl_Position=vec4(dot(d,ri)*scale.x,dot(d,up)*scale.y,z*1.00034-.168,z);
}
)GLSL";
// A convex gold visor reflects a band of regolith, the bright horizon
// and a compressed outline of the observer. Share it at all settings.
#define LRS_VISOR                                                                                            \
    R"GLSL(
vec3 visor(vec3 n, vec3 view, float range2, float shade, vec2 uv) {
    vec3 r=reflect(-view,n);
    float rim=1.-max(0.,dot(n,view));
    float hills=.072+.028*sin(r.x*17.+r.z*12.)+.019*sin(31.*r.z);
    float ground=1.-smoothstep(-.017,.015,r.y-hills);
    vec3 gold=mix(vec3(.054,.025,.012),vec3(.232,.147,.046),rim);
    float ripples=.7+.14*sin(r.x*78.+r.y*52.)+.16*sin(r.z*96.);
    gold+=vec3(.51,.31,.119)*ground*(.28+.72*shade)*(.75+.25*ripples);
    gold+=vec3(.33,.21,.13)*exp(-19.*abs(r.y-hills));
    vec3 delta=(r-view)*sqrt(range2);
    float x=dot(delta,normalize(vec3(view.z,.0001,-view.x)));
    float head=length(vec2(x,delta.y))-.20;
    float body=length(vec2(x,delta.y-clamp(delta.y,-1.12,-.51)))-.34;
    gold*=.31+.69*smoothstep(-.04,.05,min(head,body));
    float spec=max(0.,dot(r,sun));
    gold+=shade*vec3(.93,.77,.41)*(pow(spec,246.)+1.6*pow(spec,850.));
    gold+=vec3(.15,.119,.073)*pow(max(0.,1.-abs(uv.y-.126)),42.);
    return gold;
}
)GLSL"
const char *surfaceFS = R"GLSL(#version 300 es
varying vec3 P,N,C,T,baseUV,shipUV,buggyUV;
varying vec2 paint;
uniform vec3 eye,fo,sun,ship,rover,heading;
uniform sampler2D noiseT,materialT,fontT,skyT;
uniform highp sampler2DShadow baseZ,shipZ,buggyZ,farZ;
uniform float rich,torch,lit,boost,time,stride,driving;
float sqr(float x){return x*x;}
)GLSL" LRS_VISOR R"GLSL(
float shadow(float cosine){
    float bias=.000008+.000013*(1.-cosine);
    vec2 dist=abs(baseUV.xy-.5);
    float shade=1.;
    if(max(dist.x,dist.y)<.5){
        shade=texture(baseZ,baseUV-vec3(0.,0.,bias));
    }
    if(max(dist.x,dist.y)>.46){
        vec3 farUV=vec3((baseUV.xy-.5)*(58./164.)+.5,baseUV.z);
        float visibility=texture(farZ,farUV-vec3(0.,0.,bias*1.5));
        shade=mix(shade,visibility,smoothstep(.46,.5,max(dist.x,dist.y)));
    }
    if(lit>.5 && all(lessThan(abs(shipUV.xy-.5),vec2(.5))))
        shade*=texture(shipZ,shipUV-vec3(0.,0.,bias*.42));
    if(all(lessThan(abs(buggyUV.xy-.5),vec2(.5))))
        shade*=texture(buggyZ,buggyUV-vec3(0.,0.,bias*.68));
    return shade;
}
void main(){
    vec3 ray=eye-P;
    float range2=dot(ray,ray);
    vec3 v=ray*inversesqrt(max(.0001,range2));
    vec3 n=normalize(N);
    float m=floor(T.z+.5);
    vec3 c=C;
#ifndef OPAQUE
    if(m==4.||m==9.) {
        float a=texture(fontT,T.xy).r;
        if(a<.26)discard;
        c*=.46+.54*a;
    }
#endif
    if(m==3.||m==4.||m==16.){
        gl_FragColor=vec4(c,1.);
        return;
    }
    if(dot(v,n)<0. && m!=19.) n=-n;
    bool soil=(m==19.||m==20.);
    float cosine=max(0.,dot(n,sun));
    float shade=shadow(cosine);
    if(m==24.) {
        gl_FragColor=vec4(visor(n,v,range2,shade,T.xy),1.);
        return;
    }
    float occ=1.,shine=0.;
    vec3 glint=vec3(0.);
    if(soil) {
        vec2 surface=P.xz;
        if(m==20.) surface+=P.yy*vec2(.67,1.32);
        vec4 aggregate=texture(noiseT,surface*.127);
        vec4 sand=texture(noiseT,surface*.68);
        // Superimpose regolith at three scales, all tied to world position.
        c*=clamp(.52+aggregate.r*.53+aggregate.a*.2+sand.g*.37+(.47-sand.b)*.31,.46,1.54);
        if(rich>0.) {
            vec2 grain=texture(noiseT,surface*2.16).ga-.5;
            c*=1.+grain.x*.31+.39*(sand.r-.5);
            n=normalize(n+vec3(grain.x+.6*sand.g-.3,0.,grain.y+.5*sand.r-.25)*.33);
        }
        if(m==19.) {
            float rim=length(P.xz-vec2(6.,-34.));
            float paint=1.-smoothstep(.07,.12,abs(rim-6.));
            float strip=1.-smoothstep(.095,.17,abs(rim-5.65));
            c=mix(c,vec3(.93,.86,.64),(.64*paint+.45*strip)*smoothstep(.21,.62,sand.r));
            // The player and oxygen pack cast a long contact shadow.
            vec2 a=P.xz-eye.xz;
            if(driving<.5 && dot(a,a)<24.){
                vec2 axis=normalize(-sun.xz);
                float t=dot(a,axis)/max(.1,(eye.y-P.y)*2.05);
                float x=dot(a,vec2(axis.y,-axis.x));
                float torso=length(vec2(x,(t-clamp(t,.5,.836))*3.3))-.283;
                float helmet=length(vec2(x,(t-1.)*1.75))-.193;
                float suitArm=length(vec2(abs(x)-.332,(t-clamp(t,.52,.8))*1.94))-.101;
                float leg=length(vec2(abs(x+.059*stride*(1.-t))-.144,(t-clamp(t,0.,.49))*2.7))-.104;
                float silhouette=min(min(torso,helmet),min(suitArm,leg));
                shade*=.03+.97*smoothstep(-.022,.019,silhouette);
            }
            occ*=.63+.37*smoothstep(.0,1.38,length(max(vec2(0.),abs(P.xz-vec2(2.,-13.12))-vec2(.96,.28))));
            vec2 distanceToCar=P.xz-rover.xz;
            vec2 box=vec2(dot(distanceToCar,heading.zx*vec2(1.,-1.)),dot(distanceToCar,heading.xz));
            occ*=.5+.5*smoothstep(0.,.87,length(max(vec2(0.),abs(box)-vec2(.87,1.28))));
            if(lit>.5) {
                float d=length(P.xz-ship.xz);
                occ*=1.-.64*(1.-smoothstep(1.6,4.55,d))*(1.-smoothstep(0.,6.,ship.y));
            }
        } else {
            occ*=.83+.17*n.y;
        }
    } else {
        vec2 q=paint;
        vec4 finish=texture(noiseT,q*.77);
        float grit=finish.r-.5;
        c*=.94+.17*finish.g+.44*grit;
        if(rich>0.) {
            vec3 plate=texture(materialT,q*.43).rgb;
            c*=.77+.52*plate;
            n=normalize(n+.092*(finish.rgb-.5));
        }
        if(m==5.) c*=mix(.161,1.,step(.46,fract(9.*(T.x+.27*T.y))));
        if(m==23. && range2<45.){
            vec2 st=T.xy*vec2(16.,105.);
            float grid=min(abs(fract(st.x+st.y)-.5),abs(fract(st.x-st.y)-.5));
            c*=mix(1.,.53+.69*(1.-smoothstep(.1,.33,grid)),1.-smoothstep(.29,.8,fwidth(st.y)));
        }
        float edge=1.-abs(dot(n,v));
        float spec=clamp(dot(normalize(sun+v),n),0.,1.);
        float s2=spec*spec,s8=s2*s2*s2*s2;
        shine=s8*s8*s8*s8;
        if(m==17.) {
            c*=.58+.55*finish.b+.4*finish.a;
            spec=clamp(spec+.37*(finish.a-.5)+grit,0.,1.);
            shine=1.41*sqr(sqr(sqr(spec)));
            glint+=vec3(.26,.139,.035)*sqr(edge);
        } else if(m==18.) {
            float reflected=reflect(-v,n).y;
            vec3 glass=mix(vec3(.14,.25,.31),vec3(.016,.061,.11),smoothstep(-.13,.04,reflected));
            c=.44*c;
            glint+=glass+edge*vec3(.17,.27,.34);
            shine+=s8*.6;
        } else {
            glint+=vec3(.076,.106,.15)*sqr(edge);
        }
        occ*=.62+.38*smoothstep(-.08,.51,P.y);
    }
    float facing=max(0.,dot(n,sun));
    vec3 bounce=soil?vec3(.114,.152,.206):vec3(.32,.385,.47);
    bounce*=.95-.22*n.y;
    float diffuse=soil?1.55*facing:1.24*facing;
    vec3 response=c*(bounce+shade*diffuse*vec3(1.,.963,.918))*occ;
    response+=glint+vec3(1.,.954,.871)*shade*shine*.95;
    if(torch>.5 && driving>.5) {
        vec3 beam=P-rover-vec3(0.,.78,0.);
        float d=dot(heading,beam);
        vec3 side=beam-d*heading;
        float gain=smoothstep(1.36,2.53,d)*(1.-smoothstep(.13,.41,length(side)/max(1.,d)));
        response+=max(.13,dot(n,v))*gain*c*vec3(1.24,1.44,1.68)/(1.+.018*d*d);
    }else if(torch>.5){
        float light=smoothstep(.859,.975,-dot(v,fo))/(.81+.16*range2);
        response+=light*c*max(.08,dot(n,v))*vec3(1.05,1.21,1.34);
    }
    if(boost>.01) {
        float r2=dot(P.xz-ship.xz,P.xz-ship.xz);
        float radiance=boost*(1.-smoothstep(1.,16.,ship.y))*(1.-smoothstep(2.,5.,P.y));
        response+=vec3(.46,.37,.23)*radiance*(1.-smoothstep(.0,24.,r2))*(1.04+.115*cos(time*66.));
    }
    // Shoulder response for the brightest panels, in the camera's range.
    vec3 over=max(response-.57,0.);
    response=min(response,vec3(.57))+over/(1.+over*3.36);
    gl_FragColor=vec4(response,1.);
}
)GLSL";

const char *spriteFS = R"GLSL(#version 300 es
varying vec3 C,T;
uniform sampler2D noiseT;
void main(){
    vec2 p=T.xy*2.-1.;
    float r2=dot(p,p);
    if(r2>1.)discard;
    float f=1.-r2;
    vec3 ink=C;
    if(T.z<21.5){
        // LED diffraction, additive.
        f=f*f*f*.36+max(0.,1.-r2*27.);
    }else if(T.z<22.5){
        // Small plumes in vacuum flare closest to the engine bell.
        f=f*f*(.23+.55*(1.-smoothstep(.1,1.,T.y)));
    }else{
        vec3 grit=texture(noiseT,T.xy*.34+C.xy).rgb;
        f=f*f*(.43+.7*grit.x+.57*grit.y);
    }
    gl_FragColor=vec4(ink,f);
}
)GLSL";
} // namespace eva
