#pragma once
// Browser presets for integrated GPUs and software WebGL. Keep the position
// transform identical to worldVS so both passes agree on the depth of a face.
namespace fastLight {

// Eco computes illumination and atlas coordinates at the vertices. Only
// materials that need a texture (deck, panel, intake, window, ink and dust)
// sample one. The integer tag is constant across the whole primitive.
const char *const ecoVS = R"GLSL(#version 300 es
invariant gl_Position;
attribute vec3 position,normal,tint,coord;
uniform vec3 eye,fo,ri,up;
uniform vec2 scale;
uniform float torch,closeUp,powerDip,outside;
uniform vec4 power;
varying vec3 lightColor;
varying vec2 uv;
flat out int kind;
void main(){
    vec3 d=position-eye; float z=dot(d,fo);
    gl_Position=vec4(dot(d,ri)*scale.x,dot(d,up)*scale.y,z*1.0018-.18,z);
    int m=int(coord.z+.5);
    int bay=int(floor(position.z*.125));
    float live=bay<1?power.x:bay==1?power.y:bay==2?power.z:power.w;
    kind=0;
    uv=coord.xy;
    lightColor=tint;
    if(m==3||m==10||m==12)return;
    if(m==16){
        lightColor=mix(vec3(.27,.414,.53)*(.55+.27*step(0.,position.x)),tint,live)*powerDip;
        return;
    }
    if(m==4){kind=5;return;}
    vec3 v=normalize(-d);
    vec3 n=dot(v,normal)<0.?-normal:normal;
    if(m==8){
        uv=(coord.xy-.5)*vec2(1.,abs(n.z)>.5?.63:.79)+.5;
        uv+=vec2(dot(v,vec3(n.z,0.,-n.x)),v.y)*.062;
        kind=3;return;
    }
    // Two ceiling fixtures in each bay. Add a little reflected skylight
    // under the window and a rim to the polished hardware and suit.
    float line=1.-.5*abs(mod(position.z,4.)-2.);
    float gain=.397+.23*n.y+.092*abs(n.z)+.3*line;
    gain*=.74+.26*clamp(position.y*2.5,0.,1.);
    vec3 light=mix(vec3(.6,.71,.83),vec3(1.025,1.17,1.26),live)*(powerDip*gain);
    if(bay==1)light*=vec3(.86,1.09,1.12);
    float fres=1.-max(0.,dot(n,v));
    if(torch>0.)light+=smoothstep(.76,.97,dot(-v,fo));
    if(closeUp>.5)light=light*.42+vec3(.2,.214,.23)*(1.25-.5*fres)+vec3(.095)*max(0.,n.y);
    if((bay==0||bay==2)&&(m==1||m==6||m==11)){
        float stripe=1.-smoothstep(1.,1.75,abs(mod(position.z,8.)+.4*position.x-4.5));
        light+=vec3(.27,.39,.57)*stripe;
    }
    if(outside>.5){
        vec3 sun=normalize(vec3(.82,.43,-.35));
        light=vec3(.4,.46,.54)*(1.21-.39*fres)+vec3(1.,.97,.91)*max(0.,dot(sun,n));
    }else if(m==21||m==22){
        float canopy=smoothstep(.91,2.26,position.y);
        light=mix(vec3(.28,.38,.44),vec3(1.04,1.055,.83)*(1.+.48*canopy),live);
        light*=(.75+.29*abs(n.y))*(.71+.39*canopy);
    }
    lightColor=tint*light+.048*fres*fres;
    if(m==0){
        kind=1;
    } else if(m==1||m==2||m==13) {
        kind=2;
        uv=vec2(m==13?.005:.505,m==1?.005:.505)+.49*coord.xy;
        lightColor*=m==1?2.12:m==2?2.45:1.47;
    } else if(m==5){
        kind=4;
        uv=abs(n.y)>.7?position.xz:abs(n.x)>.7?position.zy:position.xy;
    } else if(m==9)kind=5;
    else if(m==6)kind=6;
}
)GLSL";
const char *const ecoFS = R"GLSL(#version 300 es
varying vec3 lightColor;
varying vec2 uv;
flat in int kind;
uniform sampler2D materialT,skyT,fontT,noiseT;
void main(){
    vec3 c=lightColor;
    if(kind==1){
        vec2 edge=min(uv,1.-uv);
        c*=.68+min(.32,13.*min(edge.x,edge.y));
    } else if(kind==2) c*=texture(materialT,uv).rgb;
    else if(kind==3) c=texture(skyT,uv).rgb;
    else if(kind==4) c*=1.-.89*step(.5,fract((uv.x+uv.y)*6.));
#ifndef OPAQUE
    else if(kind==5) {
        float a=texture(fontT,uv).r;
        if(a<.292)discard;
        c*=.34+.66*a;
    } else if(kind==6){
        float r=length(uv-.5)+(texture(noiseT,uv*.66).x-.5)*.435;
        if(r>.435)discard;
        c*=.63+r*.73;
    }
#endif
    gl_FragColor=vec4(c,1.);
}
)GLSL";

// Balanced resolves the station lights, local visibility, reflections and
// low haze per vertex. Preserve per-pixel coverage for seams and lettering.
const char *const balancedVS = R"GLSL(#version 300 es
invariant gl_Position;
attribute vec3 position,normal,tint,coord;
uniform vec3 eye,fo,ri,up;
uniform vec2 scale;
uniform float closeUp,torch,branch,powerDip,outside;
uniform vec4 power;
uniform highp sampler3D volumeT;
varying vec3 baseLight,reflection;
varying vec4 uvFx;
flat out int mode;

vec3 light,gloss,n,v;
float nv;
void lamp(vec3 delta,vec3 color,float focus) {
    float d2=dot(delta,delta);
    vec3 l=delta*inversesqrt(d2+.002);
    float nl=dot(l,n);
    light+=color*(max(0.,nl)/(1.+.57*d2));
    float h=max(0.,nl+nv);
    float a=min(1.,h*h/(2.001+2.*dot(v,l)));
    a*=a; a*=a;
    float a4=a*a;
    gloss+=color*((a*.11+a4*a4)*focus/(1.+.225*d2));
}
float haze(vec3 source,float dist){
    vec3 d=source-eye;
    vec3 delta=d+v*clamp(-dot(d,v),0.,dist);
    float k=1.+dot(delta,delta)*.97;
    return .067/(k*k);
}
void main(){
    vec3 d=position-eye; float z=dot(d,fo);
    gl_Position=vec4(dot(d,ri)*scale.x,dot(d,up)*scale.y,z*1.0018-.18,z);
    int m=int(coord.z+.5);
    mode=m;
    uvFx=vec4(coord.xy,position.xz);
    baseLight=tint;
    reflection=vec3(0.);
    float local=mod(position.z,8.);
    vec3 p=vec3(position.xy,local);
    int room=int(floor(position.z*.125));
    float live=room<1?power.x:room==1?power.y:room==2?power.z:power.w;
    if(m==16){
        baseLight=mix(vec3(.27,.414,.53)*(.55+.27*step(0.,p.x)),tint,live)*powerDip;
        return;
    }
    if(m==3||m==4||m==10||m==12)return;

    float inv=inversesqrt(dot(d,d)+.00001);
    v=-d*inv;
    n=normalize(normal);
    if(dot(n,v)<0.)n=-n;
    nv=clamp(dot(n,v),0.,1.);
    if(m==8){
        uvFx.xy=(coord.xy-.5)*vec2(1.,abs(n.z)>.5?.63:.79)+.5;
        uvFx.xy+=vec2(dot(v,vec3(n.z,0.,-n.x)),v.y)*.062;
        return;
    }
    if(m==5)uvFx.zw=abs(n.y)>.7?position.xz:abs(n.x)>.7?position.zy:position.xy;
    float rim=(1.-nv)*(1.-nv);
    if(outside>.5){
        vec3 sun=normalize(vec3(.82,.43,-.35));
        baseLight*=vec3(.4,.46,.54)*(.82+.39*nv)+vec3(1.,.97,.91)*max(0.,dot(sun,n));
        reflection=vec3(.12,.16,.2)*rim;
        return;
    }
    float focus=torch*smoothstep(.79,.97,dot(-v,fo))/(.69+.28*dot(d,d));
    if(m==21||m==22){
        float canopy=smoothstep(.91,2.26,p.y);
        float wrap=.75+.29*abs(n.y)+.17*max(0.,dot(n,vec3(.3,.36,-.7)));
        vec3 grow=mix(vec3(.28,.38,.44),vec3(1.04,1.055,.83)*(1.+.48*canopy),live);
        baseLight*=wrap*grow*(.71+.39*canopy)+focus;
        reflection=vec3(.14,.195,.059)*rim*rim*(.2+.79*live);
        return;
    }

    // Sample the baked light field once per corner. The window light and
    // seal respond to the bay's actual state, including partial restoration.
    vec4 field=textureLod(volumeT,(position+.185*n+vec3(3.5,.25,0.))/vec3(7.,4.,32.),0.);
    if(closeUp>.5)field=mix(field,vec4(1.,1.,.15,.22),.76);
    vec3 tone=room<1?vec3(.8,.92,1.):room==1?vec3(.625,.985,.925):room==2?vec3(.795,.871,1.):
        branch<1.5?vec3(.867,1.,.85):vec3(.48,.719,1.);
    vec3 hot=mix(mix(tone,vec3(.56,.765,1.),.56)*.82,tone*1.91,live)*powerDip;
    light=vec3(.103,.117,.14)+tone*.063*max(n.y,0.);
    gloss=vec3(0.);
    vec3 key=hot*(.64+.36*field.g);
    lamp(vec3(0.,3.08,2.)-p,key,.92);
    lamp(vec3(0.,3.08,6.)-p,key,1.);
    float side=step(0.,p.x);
    vec3 fill=mix(vec3(.69,.85,1.),vec3(.39,.647,.969),room==1?1.-side:side);
    lamp(mix(vec3(-2.39,2.19,4.75),vec3(2.56,2.30,3.23),side)-p,
         fill*(.57+.52*smoothstep(0.,1.2,abs(p.x))),.85);
    light+=fill*(.064+.39*field.a);
    if(room==0||room==2)light+=vec3(.104,.218,.394)*field.b;
    if(room<3){
        vec3 seal=mix(vec3(.95,.6,.26),vec3(.44,1.,.81),live);
        lamp(vec3(.76,2.51,7.31)-p,seal*.82,.66);
        vec3 delta=p-vec3(1.55,1.45,7.45);
        light+=seal*.26/(.49+dot(delta,delta));
    }else{
        vec3 grow=branch<1.5?vec3(.621,1.04,.717):vec3(.232,.647,1.32);
        lamp(vec3(0.,2.44,7.2)-p,vec3(.6,.86,1.48)*1.52,1.17);
        lamp(vec3(sign(p.x)*2.11,2.36,clamp(p.z,2.,6.))-p,grow*live,.49);
        light+=grow*live*.216*smoothstep(1.,2.65,abs(p.x));
    }
    float prior=room<1?0.:room==1?power.x:room==2?power.y:power.z;
    light+=vec3(.372,.53,.69)*prior*(1.-smoothstep(0.,2.68,local))*(1.-smoothstep(.89,1.7,abs(p.x)));
    light+=vec3(1.82,1.96,2.21)*focus*(.7+.3*nv);

    float oc=.68+.32*smoothstep(.06,.78,field.x);
    if(abs(n.x)<.75)oc*=.66+.34*smoothstep(0.,.86,3.28-abs(p.x));
    if(abs(n.y)<.75)oc*=.71+.29*smoothstep(0.,.61,min(p.y,3.45-p.y));
    if(abs(n.z)<.74)oc*=.84+.16*smoothstep(.14,.7,min(local,8.-local));
    float spec=m==14?.29:m==6?0.:.17;
    if(closeUp>.5){
        light+=vec3(.302,.324,.341)*(.36+.64*nv);
        gloss+=vec3(.51,.56,.6)*rim;
        oc=mix(oc,1.,.71);
    }
    if(m==15){
        light=light*.56+vec3(.22,.23,.251)*(.25+.75*nv)+vec3(.302,.317,.334)*max(0.,dot(n,vec3(-.44,.849,-.21)));
        light/=1.+light*.527;
        spec=.048;
    }
    if(m==1){
        spec=abs(p.x)<.68?.08:.31;
        oc*=1.-.57*smoothstep(1.69,2.34,abs(p.x))*smoothstep(.78,1.5,min(local,8.-local));
        vec3 refl=reflect(-v,n);
        vec2 q=p.xz+refl.xz*(3./max(refl.y,.08));
        float bar=exp(-2.*q.x*q.x)*max(0.,1.-.36*abs(mod(q.y,4.)-2.));
        gloss+=bar*.32*hot;
    }
    float fog=1./(85.*inv+1.);
    baseLight=tint*light*oc*(1.-fog);
    float z0=8.*floor(eye.z/8.);
    float mist=haze(vec3(0.,3.08,z0+2.),1./inv)+haze(vec3(0.,3.08,z0+6.),1./inv);
    reflection=(gloss*spec+tone*rim*.039)*oc+tone*(fog*.231+mist);
}
)GLSL";
const char *const balancedFS = R"GLSL(#version 300 es
flat in int mode;
varying vec3 baseLight,reflection;
varying vec4 uvFx;
uniform sampler2D noiseT,fontT,skyT,materialT;
uniform float tape,time;

// Keep the hard edge of the sun and the window rails in the pixel stage.
// Interpolating this mask across a whole floor panel loses the thin shadows.
float castLight(vec2 p){
    float z=mod(p.y,8.);
    float travel=3.-p.x;
    vec2 glass=vec2(z-.39*travel-3.23,travel*.47-1.69);
    bool endWall=p.y>=24.;
    if(endWall){
        travel=7.76-z;
        glass=vec2(p.x+.4*travel,travel*.47-1.86);
    }
    vec2 frame=abs(glass)/(endWall?vec2(2.78,1.12):vec2(1.51,.74));
    float rail=smoothstep(.042,.087,abs(abs(glass.x)-(endWall?1.92:.61)));
    return (p.y>=8.&&p.y<16.)?0.:rail*(1.-smoothstep(.937,1.,max(frame.x,frame.y)));
}
void main(){
    vec2 uv=uvFx.xy;
    vec3 c=baseLight;
    int m=mode;
    if(m==0||m==14){
        vec3 paint=texture(materialT,.005+.49*(uv*.87+.065)).rgb;
        c*=clamp((paint-.59)*1.73+1.,.43,1.42);
        if(m==0){
            vec2 edge=min(uv,1.-uv);
            float seam=1.-smoothstep(.001,.024,min(edge.x,edge.y));
            c=mix(c,c*.57+vec3(.033,.037,.041)*paint.g,seam);
        }
    }else if(m==1||m==6||m==11){
        vec2 deck=uvFx.zw;
        float sun=castLight(deck);
        vec3 grain=texture(noiseT,deck*.69).rgb-.5;
        if(m==1){
            vec3 paint=texture(materialT,vec2(.505,.005)+.49*uv).rgb;
            c*=paint*2.22;
            if(abs(deck.x)<.68){
                vec2 stud=fract(uv*vec2(16.,17.))-.5;
                c*=.64+.22*(1.-smoothstep(.29,.38,length(stud)));
            }
            c+=sun*(vec3(.077,.097,.11)+c*.71);
            // Contact below the lever pedestal and the last bay's console.
            if(deck.y>=16.){
                vec2 center=deck.y>=24.?vec2(0.,29.83):vec2(1.87,22.1);
                vec2 halfSize=deck.y>=24.?vec2(.89,.41):vec2(.64,.66);
                vec2 gap=max(abs(deck-center)-halfSize,vec2(0.));
                c*=.32+.68*smoothstep(0.,.45,length(gap));
            }
        }
#ifndef OPAQUE
        else if(m==6){
            float r=length((uv-.5)*2.)+.92*grain.x+.18*grain.g;
            if(r>.88)discard;
            c=(c+sun*vec3(.103,.124,.14))*(.66+grain.g*.69+grain.x*.51+abs(r-.38)*.94);
        }
#endif
        else c+=sun*(vec3(.069,.084,.115)+c*.73);
        c*=1.+dot(grain,vec3(.52,.19,.22));
    }else if(m==2||m==13){
        c*=texture(materialT,vec2(m==2?.505:.005,.505)+.49*uv).rgb*(m==2?2.09:1.46);
    }else if(m==5){
        c*=1.-.89*step(.5,fract((uvFx.z+uvFx.w)*6.));
    }else if(m==8){
        c=texture(skyT,clamp(uv,.001,.999)).rgb*vec3(.95,1.,1.03)+vec3(.014,.022,.027);
    }else if(m==10||m==12){
        vec2 q=2.*uv-1.;
        c*=1.17-.31*dot(q,q)+tape*.15*sin(uv.y*518.+time*11.);
    }else if(m==15){
        vec2 w=abs(fract(uv*vec2(20.,12.))-.5)*4.-1.;
        c*=.969+.11*w.x*w.y;
    }else if(m==21){
        float span=abs(uv.x-.5)*2.;
        float vein=abs(fract(uv.y*6.4-span*.91)-.5);
        c*=1.02-.16*span+.13*(1.-smoothstep(0.,.093,vein))+.16*(1.-smoothstep(0.,.085,span));
    }else if(m==22){
        vec2 p=uv*vec2(9.,7.);
        p.x+=.5*mod(floor(p.y),2.);
        float seed=length((fract(p)-.5)*vec2(1.3,.87));
        c=mix(c,vec3(.86,.58,.2),1.-smoothstep(.076,.16,seed));
    }
#ifndef OPAQUE
    else if(m==4||m==9){
        float a=texture(fontT,uv).r;
        if(a<.292)discard;
        c*=.34+.66*a;
    }
#endif
    c+=reflection;
    vec3 over=max(c-.54,0.);
    if(m!=3&&m!=4&&m!=8&&m!=16)c=min(c,vec3(.54))+over/(1.+over*2.55);
    gl_FragColor=vec4(c,1.);
}
)GLSL";

// One full-resolution scene sample on Eco. Balanced adds one offset sample
// for chroma and movement, plus the existing one-sixth resolution bloom.
const char *const gradeFS = R"GLSL(#version 300 es
uniform sampler2D scene,blur;
uniform float tape,exposure,rich,still,disturbance,time,bloomStrength;
uniform vec2 px,turn;
varying vec3 T;
void main(){
    vec2 p=T.xy-.5;
    float r=dot(p,p);
    vec2 row=gl_FragCoord.xy;
    float gain=tape*(1.-.74*still);
    float field=floor(time*30.);
    float grain=fract(52.982*fract(dot(row,vec2(.06711056,.00583715))+.01127*field))-.5;
    float scan=fract(row.y*.5)-.5;
    float track=clamp(1.-32.*abs(fract(T.y+.131*time)-.5),0.,1.);
    vec2 uv=T.xy;
    if(rich<.5){
        uv.x+=px.x*gain*(track*2.2+disturbance*3.)*scan;
        vec3 c=texture(scene,uv).rgb;
        c*=exposure*(1.16-r*.74+gain*.44*scan);
        gl_FragColor=vec4(c+grain*(.163*gain),1.);
        return;
    }
    uv=.5+p*(1.+tape*(-.024+.083*r));
    uv.x+=px.x*gain*(track*2.2+disturbance)*scan;
    vec2 offset=px*gain*(p*(3.4+2.7*r)+vec2(.72+track*3.8,.07))+turn*.64;
    vec3 c=texture(scene,uv).rgb;
    c=mix(c,texture(scene,uv-offset).rgb,vec3(.35,.13,.047));
    c+=texture(blur,uv).rgb*bloomStrength;
    c=mix(c,vec3(dot(c,vec3(.26,.65,.09))),.138)*exposure;
    c=mix(c,sqrt(max(c,vec3(0.))),.235)*vec3(1.01,1.012,1.026);
    c=c*(1.086-.86*r)-vec3(.032,.024,.015);
    c*=1.+gain*(.498*scan+.16*track);
    c+=gain*(.148+.14*track)*grain;
    gl_FragColor=vec4(c,1.);
}
)GLSL";
} // namespace fastLight
