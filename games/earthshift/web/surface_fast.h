#pragma once
// Opaque EVA geometry for Eco and Balanced. Keep separate programs for
// terrain and hardware so a regolith fragment never runs the optical model
// for the cabin. Cutout lettering, sky and flares use the original passes.
namespace fastSurface {
const char *const vertex = R"GLSL(#version 300 es
invariant gl_Position;
attribute vec3 position,normal,tint,coord;
uniform vec3 eye,fo,ri,up,offset,mx,my,mz,sun,east,north,ship,rover;
uniform vec2 scale;
uniform float lit,boost,time;
varying vec3 P,baseUV,shipUV,buggyUV;
varying vec4 normalGlow,paint,C;
flat out int m;
vec3 projectSun(vec3 p,float span) {
    return vec3(dot(p,east)/span,dot(p,north)/span,-dot(p,sun)/182.)*.5+.5;
}
void main() {
    mat3 frame=mat3(mx,my,mz);
    P=frame*position+offset;
    vec3 n=frame*normal;
    vec3 d=P-eye;
    float z=dot(d,fo);
    gl_Position=vec4(dot(d,ri)*scale.x,dot(d,up)*scale.y,z*1.00034-.168,z);
    m=int(coord.z+.5);
    baseUV=projectSun(P+vec3(0.,0.,14.),58.);
    shipUV=projectSun(P-ship,6.4);
    buggyUV=projectSun(P-rover,3.5);
    // The broad pool of light under the engines can be interpolated.
    normalGlow=vec4(n,0.);
    if(boost>.01) {
        vec2 a=P.xz-ship.xz;
        float glow=boost*(1.-smoothstep(1.,16.,ship.y))*(1.-smoothstep(2.,5.,P.y));
        normalGlow.w=glow*(1.-smoothstep(0.,24.,dot(a,a)))*(1.04+.115*cos(time*66.));
    }
    // The stationary panel and landing pad have dense terrain under them.
    // Reserve the alpha channel for their smooth contact darkening.
    C=vec4(tint,1.);
    if(m==19) {
        vec2 a=abs(P.xz-vec2(2.,-13.12))-vec2(.96,.28);
        C.w=.63+.37*smoothstep(0.,1.38,length(max(a,vec2(0.))));
        if(lit>.5)
            C.w*=1.-.64*(1.-smoothstep(1.6,4.55,length(P.xz-ship.xz)))*(1.-smoothstep(0.,6.,ship.y));
    }
    // Project the finish in local coordinates so dust on painted panels
    // follows the vehicle, including rotating wheels and descending struts.
    vec3 an=abs(normal);
    vec2 q=an.y>.7?position.xz:an.x>.7?position.zy:position.xy;
    paint=vec4(q*.77,coord.xy);
}
)GLSL";

// Concatenate at compile time. Each program has the same shadow, beam
// and camera response without runtime string construction.
#define EARTHSHIFT_SURFACE_FRAGMENT                                                                          \
    R"GLSL(#version 300 es
varying vec3 P,baseUV,shipUV,buggyUV;
varying vec4 normalGlow,paint,C;
flat in int m;
uniform vec3 eye,fo,sun,rover,heading;
uniform sampler2D noiseT;
uniform highp sampler2DShadow baseZ,farZ,shipZ,buggyZ;
uniform float rich,lit,driving,torch,stride;
// Share the near and far solar projections. Only the transition strip
// needs two field samples. Moving casters use their own translated maps.
float shadow(float cosine) {
    float bias=.000008+.000013*(1.-cosine);
    vec2 field=abs(baseUV.xy-.5);
    float edge=max(field.x,field.y);
    float shade=1.;
    if(edge<.5)
        shade=texture(baseZ,baseUV-vec3(0.,0.,bias));
    if(edge>.46) {
        vec3 farUV=vec3((baseUV.xy-.5)*(58./164.)+.5,baseUV.z);
        float distant=texture(farZ,farUV-vec3(0.,0.,bias*1.5));
        shade=mix(shade,distant,smoothstep(.46,.5,edge));
    }
    if(lit>.5 && all(lessThan(abs(shipUV.xy-.5),vec2(.5))))
        shade*=texture(shipZ,shipUV-vec3(0.,0.,bias*.42));
    if(all(lessThan(abs(buggyUV.xy-.5),vec2(.5))))
        shade*=texture(buggyZ,buggyUV-vec3(0.,0.,bias*.68));
    return shade;
}
// Keep the beam in the fragment shader. A torch spot can be smaller
// than the triangle it falls on, especially at the lock and controls.
vec3 illuminate(vec3 c,float facing,vec3 v,float range2) {
    if(driving>.5) {
        vec3 beam=P-rover-vec3(0.,.78,0.);
        float d=dot(heading,beam);
        if(d<=1.36) return vec3(0.);
        vec3 side=beam-d*heading;
        float gain=smoothstep(1.36,2.53,d)*(1.-smoothstep(.13,.41,length(side)/max(1.,d)));
        return max(.13,facing)*gain*c*vec3(1.24,1.44,1.68)/(1.+.018*d*d);
    }
    float gain=smoothstep(.859,.975,-dot(v,fo))/(.81+.16*range2);
    return gain*c*max(.08,facing)*vec3(1.05,1.21,1.34);
}
vec4 expose(vec3 response) {
    response+=vec3(.46,.37,.23)*normalGlow.w;
    vec3 over=max(response-.57,0.);
    return vec4(min(response,vec3(.57))+over/(1.+over*3.36),1.);
}
)GLSL"

const char *const ground = EARTHSHIFT_SURFACE_FRAGMENT R"GLSL(
float suitShadow(vec3 d) {
    vec2 axis=normalize(-sun.xz);
    float t=dot(d.xz,axis)/max(.1,-d.y*2.05);
    float x=dot(d.xz,vec2(axis.y,-axis.x));
    // Reject samples outside the padded bounds before evaluating the
    // moving silhouette of the helmet, oxygen pack, arms and boots.
    if(abs(x)>.46 || t<-.07 || t>1.13) return 1.;
    float torso=length(vec2(x,(t-clamp(t,.5,.836))*3.3))-.283;
    float helmet=length(vec2(x,(t-1.)*1.75))-.193;
    float arm=length(vec2(abs(x)-.332,(t-clamp(t,.52,.8))*1.94))-.101;
    float leg=length(vec2(abs(x+.059*stride*(1.-t))-.144,(t-clamp(t,0.,.49))*2.7))-.104;
    float silhouette=min(min(torso,helmet),min(arm,leg));
    return .03+.97*smoothstep(-.022,.019,silhouette);
}
void main() {
    bool soil=m==19;
    vec3 d=P-eye;
    vec3 n=normalize(normalGlow.xyz);
    if(!soil && dot(d,n)>0.) n=-n;
    float cosine=max(0.,dot(n,sun)), shade=shadow(cosine);
    vec2 q=soil?P.xz:P.xz+P.yy*vec2(.67,1.32);
    // Eco combines coarse albedo and grit from one packed noise sample.
    // Balanced uses the second scale for sand, relief and weathered paint.
    vec4 stone=texture(noiseT,q*.127);
    float dust=stone.r;
    float intensity=.692+dot(stone,vec4(.53,.136,-.111,.20));
    if(rich>.5) {
        vec4 sand=texture(noiseT,q*.68);
        intensity=.52+stone.r*.53+stone.a*.2+sand.g*.37+(.47-sand.b)*.31;
        intensity*=1.+(sand.a-.5)*.10+.39*(sand.r-.5);
        vec2 ripple=vec2(sand.g-.5,.35*sand.a+.5*sand.r-.425);
        n=normalize(n+.33*vec3(ripple.x,0.,ripple.y));
        cosine=max(0.,dot(n,sun));
        dust=sand.r;
    }
    vec3 c=C.rgb*clamp(intensity,.46,1.54);
    float occ=.83+.17*n.y;
    if(soil) {
        occ=C.w;
        // Outside the pad some triangles span the width of the rover.
        // Evaluate its contact patch per pixel even on coarse terrain.
        vec2 r=P.xz-rover.xz;
        if(dot(r,r)<11.) {
            vec2 b=vec2(dot(r,heading.zx*vec2(1.,-1.)),dot(r,heading.xz));
            occ*=.5+.5*smoothstep(0.,.87,length(max(vec2(0.),abs(b)-vec2(.87,1.28))));
        }
        vec2 p=P.xz-vec2(6.,-34.);
        float r2=dot(p,p);
        if(r2>29. && r2<38.) {
            float rim=sqrt(r2);
            float ring=1.-smoothstep(.07,.12,abs(rim-6.));
            float strip=1.-smoothstep(.095,.17,abs(rim-5.65));
            c=mix(c,vec3(.93,.86,.64),(.64*ring+.45*strip)*smoothstep(.21,.62,dust));
        }
        if(driving<.5 && dot(d.xz,d.xz)<24.) shade*=suitShadow(d);
    }
    vec3 bounce=vec3(.114,.152,.206)*(.95-.22*n.y);
    vec3 response=c*(bounce+shade*1.55*cosine*vec3(1.,.963,.918))*occ;
    if(torch>.5) {
        float r2=dot(d,d), inv=inversesqrt(max(.0001,r2));
        response+=illuminate(c,-dot(n,d)*inv,-d*inv,r2);
    }
    gl_FragColor=expose(response);
}
)GLSL";

// Keep the analytic visor reflection out of every ordinary hardware
// fragment. Only the landing crew, including portraits, use material 24.
#define EARTHSHIFT_HARDWARE                                                                                  \
    R"GLSL(
float sqr(float x) { return x*x; }
void main() {
    if(m==3 || m==4 || m==16) {
        gl_FragColor=vec4(C.rgb,1.);
        return;
    }
    vec3 d=P-eye;
    float range2=dot(d,d), inv=inversesqrt(max(.0001,range2));
    vec3 v=-d*inv;
    vec3 n=normalize(normalGlow.xyz);
    if(dot(v,n)<0.) n=-n;
    float cosine=max(0.,dot(n,sun)), shade=shadow(cosine);
#ifdef CREW_VISOR
    if(m==24) {
        gl_FragColor=vec4(visor(n,v,range2,shade,paint.zw),1.);
        return;
    }
#endif
    float facing=min(1.,dot(n,v));
    vec4 finish=texture(noiseT,paint.xy);
    float grit=finish.r-.5;
    vec3 c=C.rgb*(.94+.17*finish.g+.44*grit);
    if(rich>.5) {
        n=normalize(n+.092*(finish.rgb-.5));
        cosine=max(0.,dot(n,sun));
        facing=abs(dot(n,v));
        c*=vec3(.989,.977,.968)+.044*(finish.b-.5);
    }
    // Hazard stripes and the woven tire pattern use the model UVs.
    if(m==5) c*=mix(.161,1.,step(.46,fract(9.*(paint.z+.27*paint.w))));
    if(m==23) {
        vec2 st=paint.zw*vec2(16.,105.);
        float grid=min(abs(fract(st.x+st.y)-.5),abs(fract(st.x-st.y)-.5));
        float detail=(1.-smoothstep(.29,.8,fwidth(st.y)))*(1.-smoothstep(35.,45.,range2));
        c*=mix(1.,.53+.69*(1.-smoothstep(.1,.33,grid)),detail);
    }
    float edge=1.-facing;
    float spec=clamp(dot(normalize(sun+v),n),0.,1.);
    float s8=sqr(sqr(sqr(spec)));
    float shine=sqr(sqr(s8));
    vec3 glint=vec3(.076,.106,.15)*sqr(edge);
    // Crinkled thermal foil and sealed glass have distinct highlights.
    if(m==17) {
        c*=.58+.55*finish.b+.4*finish.a;
        spec=clamp(spec+.37*(finish.a-.5)+grit,0.,1.);
        shine=1.41*sqr(sqr(sqr(spec)));
        glint=vec3(.26,.139,.035)*sqr(edge);
    } else if(m==18) {
        float reflected=reflect(-v,n).y;
        vec3 glass=mix(vec3(.14,.25,.31),vec3(.016,.061,.11),smoothstep(-.13,.04,reflected));
        c*=.44;
        glint=glass+edge*vec3(.17,.27,.34);
        shine+=s8*.6;
    }
    vec3 bounce=vec3(.32,.385,.47)*(.95-.22*n.y);
    float occ=.62+.38*smoothstep(-.08,.51,P.y);
    float diffuse=1.24*cosine;
    // Tread and boot impressions share the dynamic hardware batch.
    if(m==20) {
        occ=.83+.17*n.y;
        bounce=vec3(.114,.152,.206)*(.95-.22*n.y);
        diffuse=1.55*cosine;
        glint=vec3(0.);
        shine=0.;
    }
    vec3 response=c*(bounce+shade*diffuse*vec3(1.,.963,.918))*occ;
    response+=glint+vec3(1.,.954,.871)*shade*shine*.95;
    if(torch>.5) response+=illuminate(c,facing,v,range2);
    gl_FragColor=expose(response);
}
)GLSL"

const char *const hull = EARTHSHIFT_SURFACE_FRAGMENT EARTHSHIFT_HARDWARE;
const char *const crew = EARTHSHIFT_SURFACE_FRAGMENT "#define CREW_VISOR\n" LRS_VISOR EARTHSHIFT_HARDWARE;
#undef EARTHSHIFT_HARDWARE
#undef EARTHSHIFT_SURFACE_FRAGMENT
#undef LRS_VISOR
} // namespace fastSurface
