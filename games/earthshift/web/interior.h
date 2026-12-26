#pragma once
// The browser's full material pass. The static light field supplies local
// occlusion, so the lights below need no loops, depth reads or shadow passes.
const char *interiorFS = R"GLSL(#version 300 es
varying vec3 P,N,C,T;
uniform vec3 eye,fo;
uniform sampler2D noiseT,fontT,skyT,materialT;
uniform highp sampler3D volumeT;
uniform float closeUp,tape,outside,time,rich,torch,branch,powerDip;
uniform vec4 power;
vec3 n,v,light,specular;
float nv;
float sq(float a){return a*a;}
float pow4(float a){a*=a; return a*a;}
float sqLen(vec2 d){return dot(d,d);}
void lamp(vec3 d,vec3 color,float shine){
    float r=dot(d,d);
    vec3 l=d*inversesqrt(r+.002);
    float nl=dot(n,l);
    light+=color*(max(0.,nl)/(1.+r*.57));
    float h2=clamp(sq(max(0.,nl+nv))/(2.001+2.*dot(l,v)),0.,1.);
    float h8=pow4(h2);
    specular+=color*((h8*.11+pow4(h8))*shine/(1.+r*.225));
}
float haze(vec3 source,float dist){
    vec3 d=source-eye;
    vec3 gap=d+v*clamp(-dot(d,v),0.,dist);
    float k=1.+dot(gap,gap)*.97;
    return .067/(k*k);
}
vec3 shoulder(vec3 c) {
    vec3 over=max(c-.54,0.);
    return min(c,vec3(.54))+over/(1.+over*2.55);
}
vec3 crop(float m,vec2 uv,float growLevel,float focus) {
    vec3 c=C;
    vec2 q=uv-.5;
    vec3 shine=vec3(0.);
    if(m==21.){
        float center=abs(q.x)*2.;
        float vein=abs(fract(uv.y*6.4-center*.91)-.5);
        float ridge=1.-smoothstep(.0,.093,vein);
        c*=.86+.16*(1.-center)+.13*ridge+.16*(1.-smoothstep(.0,.085,center));
        float grain=texture(noiseT,uv*.35).g;
        c*=.93+.16*grain;
        shine=vec3(.14,.195,.059)*pow4(1.-nv);
    } else {
        vec2 p=uv*vec2(9.,7.);
        p.x+=.5*mod(floor(p.y),2.);
        vec2 d=fract(p)-.5;
        float radius=length(d*vec2(1.3,.87));
        float falloff=1.-smoothstep(.16,.24,radius);
        c*=1.-.5*falloff;
        c=mix(c,vec3(1.,.73,.27),1.-smoothstep(.076,.16,radius));
        shine=vec3(.23)*pow4(pow4(max(.0,dot(n,normalize(vec3(-.29,1.,.1)+v)))));
    }
    float canopy=smoothstep(.91,2.26,P.y);
    float wrap=.75+.29*abs(n.y)+.17*max(0.,dot(n,vec3(.3,.36,-.7)));
    vec3 grow=mix(vec3(.28,.38,.44),vec3(1.04,1.055,.83)*(1.+.48*canopy),growLevel);
    return shoulder((c*wrap*grow+shine*(.2+.79*growLevel))*(.71+.39*canopy)+c*focus);
}
void main(){
    float m=floor(T.z+.5);
    vec2 uv=T.xy;
    vec3 c=C;
    float room=clamp(floor(P.z*.125),0.,3.);
    float live=room<1.?power.x:room<2.?power.y:room<3.?power.z:power.w;
    if(m==10.||m==12.){
        vec2 q=2.*uv-1.;
        float edge=max(abs(q.x),abs(q.y));
        float roll=1.-smoothstep(.008,.087,abs(fract(uv.y+.32*time)-.5));
        float beam=tape*(.43*roll+.15*sin(uv.y*518.+time*11.));
        float glass=(1.-smoothstep(.02,.48,abs(q.x+.37*q.y+.57)))*smoothstep(.11,.94,-q.y);
        gl_FragColor=vec4((c*(1.17-.31*dot(q,q)+beam)+.067*glass)*(1.-.88*smoothstep(.82,1.,edge)),1.);
        return;
    }
#ifndef OPAQUE
    if(m==4.||m==9.){
        float coverage=texture(fontT,uv).r;
        if(coverage<.292) discard;
        c*=.34+.66*coverage;
        if(m==4.) c*=1.-tape*(.049+.059*sin(gl_FragCoord.y*3.14159+time*8.));
    }
#endif
    if(m==3.||m==4.||m==16.){
        if(m==16.) c=mix(vec3(.27,.414,.53)*(.55+.27*step(.0,P.x)),c,live)*powerDip;
        gl_FragColor=vec4(c,1.);
        return;
    }
    vec3 ray=eye-P;
    float inv=inversesqrt(dot(ray,ray)+.00001);
    float dist=1./inv;
    v=ray*inv;
    n=normalize(N);
    if(dot(n,v)<0.)n=-n;
    nv=clamp(dot(n,v),0.,1.);
    vec3 an=abs(n);
    if(m==8.){
        vec2 sky=(uv-.5)*vec2(1.,an.z>.5?.63:.79)+.5;
        sky+=vec2(dot(v,vec3(n.z,0.,-n.x)),v.y)*.062;
        vec3 env=texture(skyT,clamp(sky,.001,.999)).rgb;
        vec3 film=texture(noiseT,uv*vec2(2.,1.)).rgb;
        float rim=max(abs(uv.x-.5),abs(uv.y-.5))*2.;
        float scratches=.18*(1.-smoothstep(.012,.109,film.b));
        float frost=.17*pow4(rim)*rim;
        float streak=.11*pow4(1.-nv)*smoothstep(.16,.58,film.r);
        gl_FragColor=vec4(env*vec3(.95,1.,1.03)+vec3(.003,.008,.015)+
             vec3(.58,.73,.88)*(scratches+frost*film.r+.021*film.r+streak),1.);
        return;
    }
    float focus=torch*smoothstep(.844,.974,dot(-v,fo))/(.69+.28*dist*dist);
    if(m==21.||m==22.){
        gl_FragColor=vec4(crop(m,uv,live,focus),1.);
        return;
    }
    vec2 st=an.y>.7?P.xz:an.x>.7?P.zy:P.xy;
    if(closeUp>.5)st=uv*.46;
    vec3 grain=texture(noiseT,st*.69).rgb-.5;
    float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
    float oc=1.;
#ifndef OPAQUE
    if(m==6.){
        float r=length((uv-.5)*2.)+.92*grain.x+.18*grain.g;
        if(r>.88)discard;
        c*=.66+grain.g*.69+grain.x*.51+abs(r-.38)*.94;
    }
#endif
    if(m==5.)c*=mix(1.,.11,step(.5,fract((st.x+st.y)*6.)));
    vec2 region=m==1.?vec2(.5,0.):m==2.?vec2(.5):m==13.?vec2(0.,.5):vec2(0.);
    vec2 at=uv;
    if(m==1.){
        if(fract(floor(P.z)*.37+floor(P.x+.5)*.67)<.5)at.x=1.-at.x;
        if(mod(floor(P.z),2.)<.5)at.y=1.-at.y;
    }
    if(m==0.||m==14.) at=uv*.87+.065;
    vec3 paint=texture(materialT,region+.005+.49*at).rgb;
    if(m==1.||m==2.||m==13.){
        c*=paint*(m==1.?2.22:m==2.?2.43:1.46);
        oc*=.72+.28*smoothstep(0.,.023,edge);
    } else if(m==0.||m==14.) {
        c*=clamp((paint-.59)*1.73+1.,.43,1.42);
        if(m==0.){
            float chamfer=1.-smoothstep(.001,.024,edge);
            oc-=chamfer*.29;
            float chip=(1.-smoothstep(.001,.017,edge))*(.65+grain.x+grain.g*.61);
            c=mix(c,vec3(.64,.67,.69),chip*.48);
        }
    }
    if(m==15.){
        vec2 weave=sin(uv*vec2(130.,78.));
        c*=.98+weave.x*weave.y*.098+grain.x*.14;
    }
    if(m==1.&&abs(P.x)<.68){
        vec2 stud=fract(uv*vec2(16.,17.))-.5;
        float tread=1.-smoothstep(.29,.38,length(stud));
        c=mix(c,vec3(.135,.145,.14)*(.85+.28*tread),.675);
        n=normalize(n+vec3(stud.x,0.,stud.y)*tread*.37);
    }
    if(m!=9.&&m!=15.)c*=max(.12,1.+dot(grain,vec3(.52,.19,.22)));
    if(m==1.)n=normalize(n+vec3(.13*grain.z+.065*grain.x,0.,.085*grain.y+.068*grain.x));
    else if(m==0.||m==14.||m==13.||m==15.)n=normalize(n+grain.zyx*.059);
    nv=clamp(dot(n,v),0.,1.);
    float rim=sq(1.-nv);
    if(outside>.5) {
        // Suit work light and direct sun outdoors. No artificial bay lamps.
        vec3 sun=normalize(vec3(.82,.43,-.35));
        vec3 light=vec3(.4,.46,.54)*(.82+.39*nv)+vec3(1.,.97,.91)*max(.0,dot(sun,n));
        gl_FragColor=vec4(shoulder(c*light*oc+vec3(.12,.16,.2)*rim),1.);
        return;
    }
    vec3 p=vec3(P.xy,mod(P.z,8.));
    vec4 field=texture(volumeT,(P+.185*n+vec3(3.5,.25,0.))/vec3(7.,4.,32.));
    if(closeUp>.5)field=mix(field,vec4(1.,1.,.15,.22),.76);
    vec3 tint=room==1.?vec3(.625,.985,.925):room==2.?vec3(.795,.871,1.):
              room<3.?vec3(.8,.92,1.):branch<1.5?vec3(.867,1.,.85):vec3(.48,.719,1.);
    vec3 ceiling=mix(mix(tint,vec3(.56,.765,1.),.56)*.82,tint*1.91,live)*powerDip;
    float spill=smoothstep(.06,.78,field.x);
    oc*=.59+.41*spill;
    float wall=max(0.,3.25-abs(p.x));
    if(an.x<.73)oc*=.61+.39*smoothstep(0.,.66,wall);
    if(an.y<.76)oc*=.51+.49*smoothstep(.0,.54,min(p.y,3.455-p.y));
    if(an.z<.74)oc*=.76+.24*smoothstep(.14,.7,min(p.z,8.-p.z));
    light=vec3(.098,.113,.136)+tint*.063*max(n.y,0.);
    specular=vec3(0.);
    vec3 source=ceiling*(.64+.36*field.g);
    lamp(vec3(0.,3.08,2.)-p,source,.92);
    lamp(vec3(0.,3.08,6.)-p,source,1.);
    float side=step(.0,p.x);
    vec3 nearLamp=mix(vec3(-2.39,2.19,4.75),vec3(2.56,2.3,3.23),side);
    vec3 sideTint=mix(vec3(.69,.85,1.),vec3(.39,.647,.969),room==1.?1.-side:side);
    lamp(nearLamp-p,sideTint*(.57+.52*smoothstep(.0,1.2,abs(p.x))),.85);
    light+=sideTint*(.064+.39*field.a);
    if(room==0.||room==2.)light+=vec3(.104,.218,.394)*field.b;
    // Switch reflected colour from tungsten standby to the seal's green.
    vec3 seal=mix(vec3(.95,.60,.26),vec3(.44,1.,.81),live);
    if(room<3.) {
        lamp(vec3(.76,2.51,7.31)-p,seal*.82,.66);
        light+=seal*.26/(.49+sqLen(p.xy-vec2(1.55,1.45))+sq(p.z-7.45));
    } else {
        vec3 instrument=branch<1.5?vec3(.621,1.04,.717):vec3(.232,.647,1.32);
        lamp(vec3(0.,2.44,7.2)-p,vec3(.6,.86,1.48)*1.52,1.17);
        lamp(vec3(sign(p.x)*2.11,2.36,clamp(p.z,2.,6.))-p,instrument*live,.49);
        light+=instrument*(live*.216)*smoothstep(1.,2.65,abs(p.x));
    }
    float prior=room<1.?0.:room<2.?power.x:room<3.?power.y:power.z;
    light+=vec3(.372,.53,.69)*prior*(1.-smoothstep(0.,2.68,p.z))*(1.-smoothstep(.89,1.7,abs(p.x)));
    if(room!=1.) {
        bool endWall=room>2.;
        float travel=endWall?7.76-p.z:3.0-p.x;
        float pane=endWall?p.x+.4*travel:p.z-.39*travel-3.23;
        float sill=p.y+travel*.47-(endWall?1.86:1.69);
        float aperture=1.-smoothstep(.937,1.,max(abs(pane)/(endWall?2.78:1.51),abs(sill)/(endWall?1.12:.74)));
        if (endWall && abs(p.x)>2.05 && p.z<6.77) aperture*=.08;
        float strut=smoothstep(.042,.087,abs(abs(pane)-(endWall?1.92:.61)));
        vec3 sun=endWall?vec3(.36,.42,.83):vec3(.83,.42,-.36);
        light+=vec3(2.15,2.187,2.24)*max(0.,dot(n,sun))*aperture*strut;
    }
    light+=vec3(1.82,1.96,2.21)*focus*(.7+.3*nv);
    if(m==1.){
        vec3 refl=reflect(-v,n);
        vec2 q=p.xz+refl.xz*(3./max(refl.y,.08));
        float strip=exp(-2.*q.x*q.x)*max(0.,1.-.36*abs(mod(q.y,4.)-2.));
        specular+=strip*(.32+grain.z*.29)*ceiling;
        float foot=1.-smoothstep(0.,.654,2.34-abs(p.x));
        oc*=1.-.57*foot*smoothstep(.78,1.5,min(p.z,8.-p.z));
        if(room==2.)oc*=.37+.63*smoothstep(.0,.45,length(max(abs(p.xz-vec2(1.87,6.1))-vec2(.64,.66),vec2(.0))));
        if(room>2.)oc*=.29+.71*smoothstep(.0,.44,length(max(abs(p.xz-vec2(0.,5.83))-vec2(.89,.41),vec2(.0))));
        if(room==0.||room==2.){
            float proj=p.z+.45*p.x;
            float pool=smoothstep(2.72,3.02,proj)*(1.-smoothstep(5.96,6.24,proj));
            float bar=.18+.82*smoothstep(.0,.17,abs(proj-4.75));
            light+=pool*bar*vec3(.13,.254,.418)*smoothstep(-2.5,2.6,p.x);
        }
    }
    float wet=m==1.?(abs(P.x)<.68?.08:.31):m==14.?.295:.17;
    float spec=wet*clamp(paint.g*2.12+grain.z,.27,1.69);
    if(closeUp>.5){
        light+=vec3(.302,.324,.341)*(.36+.64*nv);
        specular+=vec3(.51,.56,.6)*rim;
        oc=mix(oc,1.,.71);
    }
    if(m==2.)oc*=.86;
    if(m==15.){
        light=light*.56+vec3(.22,.23,.251)*(.25+.75*nv)+vec3(.302,.317,.334)*max(0.,dot(n,vec3(-.44,.849,-.21)));
        light=light/(1.+light*.527);
        float fold=max(0.,cos(uv.y*74.+1.26*sin(uv.x*15.)));
        oc*=.985-.107*pow4(fold);
        spec=.048;
    }
    if(m==6.)spec=0.;
    vec3 color=shoulder((c*light+specular*spec+tint*rim*(.014+.041*paint.g))*oc);
    float z0=8.*floor(eye.z/8.);
    color=mix(color,tint*.231,dist/(85.+dist));
    color+=tint*(haze(vec3(0.,3.08,z0+2.),dist)+haze(vec3(0.,3.08,z0+6.),dist));
    color+=vec3(.24,.49,.749)*haze(vec3(-2.56,2.32,z0+4.83),dist);
    gl_FragColor=vec4(color,1.);
}
)GLSL";
