#pragma once
// A world-space orthographic sun projection shared by both passes.
const char *vert = R"(#version 330
in vec3 vertexPosition;
in vec3 vertexNormal;
in vec2 vertexTexCoord;
in vec4 vertexColor;
uniform mat4 mvp;
uniform vec3 sun;
uniform vec3 focus;
uniform int depthPass;
out vec3 P;
out vec3 N;
out vec3 L;
out vec2 mat;
out vec4 color;
void main(){
 P=vertexPosition; N=vertexNormal; mat=vertexTexCoord; color=vertexColor;
 vec3 a=normalize(cross(vec3(0,1,0),sun)), b=cross(sun,a);
 vec3 v=P-focus;
 L=vec3(dot(v,a)/158.,dot(v,b)/158.,-dot(v,sun)/245.);
 gl_Position=depthPass==1?vec4(L,1):mvp*vec4(P,1);
})";
const char *frag = R"(#version 330
in vec3 P;
in vec3 N;
in vec3 L;
in vec2 mat;
in vec4 color;
uniform int depthPass;
uniform int quality;
uniform int props;
uniform sampler2D shadowMap;
uniform vec3 eye;
uniform vec3 sun;
uniform vec3 mist;
uniform float day;
uniform float farPlane;
uniform float tick;
uniform vec3 flame;
out vec4 finalColor;
float hash(vec3 p){
 p=fract(p*.1031);p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
float testShadow(vec2 uv,float d){
 vec2 sampleZ=texture(shadowMap,uv).rg;
 return step(d,sampleZ.x+sampleZ.y/255.);
}
void main(){
 if(depthPass==1){
  float z=gl_FragCoord.z;
  finalColor=vec4(floor(z*255.)/255.,fract(z*255.),0,1);return;
 }
 vec3 n=normalize(N),v=eye-P;
 if(props==2){
  vec3 light=normalize(vec3(-.55,.91,.42));
  float diffuse=max(dot(n,light),0.);
  float bevel=pow(max(0.,dot(reflect(-light,n),normalize(-P))),12.);
  vec3 surface=color.rgb*(.64+.4*day)*(.79+.36*diffuse+.06*hash(floor(P*120.)));
  finalColor=vec4(surface+.13*bevel,1.);return;
 }
 float dist=length(v);v/=max(dist,.001);
 float diffuse=max(0.,dot(n,sun));
 float vis=1.;
 if(quality>0 && max(abs(L.x),abs(L.y))<.999 && diffuse>.001){
  vec3 t=L*.5+.5;
  float bias=.00095+.00145*(1.-diffuse);
  vis=testShadow(t.xy,t.z-bias);
  if(quality>1){
   vec2 o=vec2(.00049,0);
   vis=(vis+testShadow(t.xy+o.xy,t.z-bias)+testShadow(t.xy-o.xy,t.z-bias)
    +testShadow(t.xy+o.yx,t.z-bias)+testShadow(t.xy-o.yx,t.z-bias))*.2;
  }
 }
 vec3 c=color.rgb;
 float shine=0.,glow=0.;
 vec3 q=P-n*.014;
 float r=hash(floor(q));
 if(props==0){
  int m=int(mat.x+.5);
  int id=int(mat.y+.5);
  vec2 st=abs(n.y)>.8?P.xz:vec2(P.x+P.z,P.y);
  c*=.935+.112*r;
  float grain=hash(floor(q*4.));
  if(m==3){
   vec2 brick=vec2(st.x/2.+floor(st.y)*.5,st.y);
   vec2 edge=fract(brick);
   c*=.84+hash(vec3(floor(brick),1))*.3;
   if(min(edge.x*2.,edge.y)<.074)c=mix(c,vec3(.83,.76,.67),.47);
  }else if(m==1){
   c*=.89+.13*hash(vec3(floor(st*vec2(.26,5)),2.))+.09*grain;
   if(fract(st.y)<.068)c*=.79;
   if(id==15||id==18)c*=.92+.14*step(.55,fract(st.x));
  }else if(m==4){
   c=mix(vec3(.10,.23,.28),mist,.23+.24*max(0.,reflect(-v,n).y)+.08*step(.84,fract((st.x-st.y)*.105)));
   shine=.45;
  }else if(m==5)shine=.26;
  else if(m==2||m==8)c*=.93+.13*grain;
  if(id==22)glow=1.6;
 }
 vec3 amb=mix(vec3(.13,.20,.32),vec3(.50,.59,.68),day)*(.86+.22*n.y);
 vec3 direct=vec3(.78,.64,.46)*day*diffuse*vis;
 vec3 lit=c*(amb+direct)+shine*pow(max(0.,dot(reflect(-sun,n),v)),30.)*vis;
 lit+=vec3(.99,.52,.14)*glow;
 float fd=length(P-flame);
 lit+=c*vec3(1.,.38,.075)*max(0.,1.-fd/21.)*(1.2+.28*sin(tick*21.));
 lit+=c*vec3(1.,.91,.77)*(1.-day)*max(0.,1.-dist/53.)*1.3;
 float fog=smoothstep(0.,farPlane*1.28,dist)*.72;
 float air=pow(max(0.,dot(-v,sun)),6.)*.38;
 lit=mix(lit,mist+day*air,fog);
 finalColor=vec4(lit,color.a);
})";
const char *skyFrag = R"(#version 330
uniform vec3 eye,look,side,top,sun,mist;
uniform vec2 size;
uniform float day,tick;
out vec4 finalColor;
float hash(vec2 a){return fract(sin(dot(a,vec2(41.7,91.2)))*14375.52);}
void main(){
 vec2 uv=gl_FragCoord.xy/size*2.-1.;
 vec3 r=normalize(look+uv.x*side+uv.y*top);
 float a=atan(r.x,-r.z);
 vec3 c=mix(mist,mix(vec3(.018,.04,.11),vec3(.16,.49,.69),day),smoothstep(.0,.77,r.y));
 float gl=max(dot(r,sun),0.);
 c+=vec3(1.,.74,.39)*(pow(gl,12.)*.39+pow(gl,100.)*.5+smoothstep(.998,.999,gl))*day;
 if(r.y>0.){
  vec2 q=floor((r.xz/r.y+tick*.001)*26.)/26.;
  float cloud=sin(q.x*2.+sin(q.y*3.3))+sin(q.y*4.+q.x)+.28*sin(q.x*12.);
  c=mix(c,vec3(.99,.98,.94),day*smoothstep(1.,1.6,cloud)*.36*smoothstep(0.,.26,r.y));
  c+=step(.998,hash(floor(q*14.)))*(1.-day)*.48;
 }
 for(int i=0;i<3;i++){
  float x=floor(a*155.)/155.+float(i);
  float ridge=.135-.042*float(i)+.026*sin(x*17.)+.028*cos(x*10.)+.01*sin(x*31.);
  if(r.y<ridge)c=mist*(.92-.125*float(i))*vec3(.84,.96,1.);
 }
 if(r.y<0.){
  vec2 water=floor((eye.xz+r.xz*(eye.y-4.)/(-r.y))*vec2(.3,1.1)+tick*.46);
  c=mix(mist*.65,vec3(.052,.28,.34)*(.24+.76*day),smoothstep(0.,.24,-r.y));
  c+=day*(step(.935,hash(water))*.105+pow(max(0.,dot(reflect(r,vec3(0,1,0)),sun)),40.)*.5);
 }
 finalColor=vec4(c,1.);
})";
