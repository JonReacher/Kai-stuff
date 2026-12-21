// CPU renderer for machines with a software WebGL backend. All buffers live
// inside this module. Distances use reciprocal depth, with larger values nearer.
typedef unsigned int U;
typedef unsigned short US;
typedef unsigned char B;
#define EX(fn) __attribute__((export_name(#fn))) fn
#define MIN(a,b) ((a)<(b)?(a):(b))
#define MAX(a,b) ((a)>(b)?(a):(b))
#define SQRT __builtin_sqrtf
#define ABS __builtin_fabsf
#define FLOOR __builtin_floorf
#define CEIL __builtin_ceilf
#define MAXPX 2304000
#define MIRPX 196608
#define MAXVERT 8192
#define MAXOBJ 15000
#define BOTH 1
#define TRANSLUCENT 2
#define ADD 4
#define UNLIT 8
#define TRIM 16
#define TILE 32
#define SKY 64
#define CUTOUT 128
#define REPEAT 256
typedef struct { float x,y,z; } Vec;
typedef struct { float x,y,z,u,v; U light; } Vertex;
typedef struct { float x,y,w,u,v; U mask; } Point;
typedef struct {float *pos,*norm,*uv,*colors;US *bones;float *weights;US *idx;int nv,ni;} Geo;
typedef struct {U *data;int w,h,levels;} Tex;
typedef struct {Geo *g;Vertex *verts;Tex *tex;int flags,alpha;Vec mid;float radius;int next;} Item;
static U color[MAXPX],mirror[MIRPX],blur[MIRPX],temp[MIRPX];
static U *savedColor;
static float *savedDepth,savedMatrix[16];
static int savedW,savedH,savedShine,stored;
static float depth[MAXPX],md[MIRPX],*zbuf;
static U *target;
static int W,H,MW,MH,mir,indoors,hasRef,hand,items;
static float *cam,near,prev[16],*sunmap,*sunm;
static Item objects[MAXOBJ];
static Point pts[MAXVERT];static Vertex dyn[MAXVERT];
static int heads[160];
static float horizontal,vertical;
static inline int sat(float f){return f>255?255:f<0?0:(int)f;}
static inline float clamp(float x){return x>1?1:x<0?0:x;}
static inline float frac(float x){return x-FLOOR(x);}
static inline float smooth(float x){x=clamp(x);return x*x*(3-2*x);}
static inline U rgb(float r,float g,float b){return 0xff000000u|sat(r)|(sat(g)<<8)|(sat(b)<<16);}
static inline U mix(U a,U b,U f){
 U x=0xff00ff,y=0xff00;
 return 0xff000000u|((((a&x)*(256-f)+(b&x)*f)>>8)&x)|((((a&y)*(256-f)+(b&y)*f)>>8)&y);
}
static inline U product(U a,U b){
 U red=((a&255)*(b&255))>>7,green=(((a>>8)&255)*((b>>8)&255))>>7,blue=(((a>>16)&255)*((b>>16)&255))>>7;
 return 0xff000000u|MIN(255,red)|(MIN(255,green)<<8)|(MIN(255,blue)<<16);
}
static inline float dot(const float*m,int n,float x,float y,float z){return m[n]*x+m[n+4]*y+m[n+8]*z+m[n+12];}
static inline float sunlight(float x,float y,float z){
 if(!sunmap)return .52f;
 int i=(int)(dot(sunm,0,x,y,z)*1024+1024),j=(int)(dot(sunm,1,x,y,z)*1536+1536);
 if((U)i>=2048||(U)j>=3072)return 0;
 float d=dot(sunm,2,x,y,z)*.5f+.49935f;
 return smooth((sunmap[i+j*2048]-d)*2272+.5f);
}
static inline U albedo(float r,float g,float b){
 return rgb(SQRT(MAX(r,0.f))*131,SQRT(MAX(g,0.f))*131,SQRT(MAX(b,0.f))*131);
}
static inline U lighting(Vec n,Vertex *p,int f,float r,float g,float b){
 if(f&UNLIT)return albedo(r,g,b);
 float l=1/SQRT(n.x*n.x+n.y*n.y+n.z*n.z+.00000000001f);
 float x=n.x*l,y=n.y*l,z=n.z*l;
 float t=clamp(y*.5f+.5f),lr,lg,lb;
 if(hand){
  float key=clamp(-.485f*x+.485f*y-.728f*z)*1.035f,fill=clamp(.854f*x+.299f*y+.427f*z)*.68f;
  lr=.24f+.38f*t+key+.63f*fill;lg=.24f+.31f*t+.7f*key+.77f*fill;lb=.25f+.24f*t+.45f*key+fill;
 }else if(indoors){
  float key=clamp(-.132f*x+.769f*y-.625f*z)*.685f,fill=clamp(.489f*x+.204f*y+.85f*z)*.302f;
  lr=.276f+.252f*t+key+.44f*fill;lg=.227f+.247f*t+.74f*key+.69f*fill;lb=.202f+.232f*t+.44f*key+fill;
  if(f&TRIM){
   float side=smooth((ABS(p->x)-9)/6),sun=sunlight(p->x,p->y,p->z);
   float trim=.75f+.25f*smooth(frac((p->y+.02f)/5.6f)*13.33f);
   float h=ABS(frac(p->z*.25f+.5f)-.5f)*4;
   float glow=side*smooth((frac(p->y/5.6f)*5.6f-4)*.59f)/(1+h*h*1.7f);
   lr=lr*(.46f+sun*1.09f)*trim+.17f*side+.85f*glow;
   lg=lg*(.52f+sun*.72f)*trim+.17f*side+.48f*glow;
   lb=lb*(.61f+sun*.23f)*trim+.17f*side+.19f*glow;
  }
 }else{
  float key=clamp(-.775f*x+.581f*y+.249f*z)*.93f;
  lr=.151f+.31f*t+key;lg=.115f+.29f*t+.64f*key;lb=.134f+.205f*t+.34f*key;
 }
 return albedo(lr*r,lg*g,lb*b);
}
static void transform(Vertex*dst,Geo *g,float*m,float*bones,int f,float red,float green,float blue,float rx,float ry){
 float sx=1/(m[0]*m[0]+m[1]*m[1]+m[2]*m[2]+1e-12f),sy=1/(m[4]*m[4]+m[5]*m[5]+m[6]*m[6]+1e-12f),sz=1/(m[8]*m[8]+m[9]*m[9]+m[10]*m[10]+1e-12f);
 for(int i=0;i<g->nv;i++){
  Vertex *p=dst+i;float *a=g->pos+i*3;float x=a[0],y=a[1],z=a[2];
  float nx=0,ny=1,nz=0;Vec n={0,0,0};
  if(g->norm){float*q=g->norm+3*i;nx=q[0];ny=q[1];nz=q[2];}
  if(bones){
   p->x=p->y=p->z=0;
   for(int k=4*i;k<4*i+4;k++){
    float w=g->weights[k];if(w<=0)continue;
    float *b=bones+g->bones[k]*16;
    p->x+=w*dot(b,0,x,y,z);p->y+=w*dot(b,1,x,y,z);p->z+=w*dot(b,2,x,y,z);
    n.x+=w*(b[0]*nx+b[4]*ny+b[8]*nz);n.y+=w*(b[1]*nx+b[5]*ny+b[9]*nz);n.z+=w*(b[2]*nx+b[6]*ny+b[10]*nz);
   }
  }else{
   p->x=dot(m,0,x,y,z);p->y=dot(m,1,x,y,z);p->z=dot(m,2,x,y,z);
   nx*=sx;ny*=sy;nz*=sz;
   n.x=m[0]*nx+m[4]*ny+m[8]*nz;n.y=m[1]*nx+m[5]*ny+m[9]*nz;n.z=m[2]*nx+m[6]*ny+m[10]*nz;
  }
  p->u=g->uv?g->uv[2*i]*rx:0;p->v=g->uv?g->uv[2*i+1]*ry:0;
  if(f&TILE){p->u=(p->x+24)/48;p->v=(p->z+60)/120;}
  float*c=g->colors?g->colors+3*i:0;
  p->light=lighting(n,p,f,red*(c?c[0]:1),green*(c?c[1]:1),blue*(c?c[2]:1));
 }
}
void EX(reset)(int inside,float *sun,float *matrix){
 savedColor=0;stored=savedW=savedH=0;items=0;indoors=inside;sunmap=sun;sunm=matrix;hand=mir=0;hasRef=0;
}
// Once static lighting is baked, reuse its temporary depth buffer for an
// opaque frame and its depth. The crowd, weapon and glass stay dynamic.
void EX(cache)(U*address){
 sunmap=0;savedColor=address;savedDepth=(float*)(address+MAXPX);
}
void EX(add)(Geo*g,Vertex*v,Tex*t,float*m,int f,float alpha,float r,float green,float b,float rx,float ry){
 if(g->nv>MAXVERT||items>=MAXOBJ)return;
 transform(v,g,m,0,f,r,green,b,rx,ry);
 if((f&TRIM)&&g->nv==24&&g->ni==36){
  for(int j=0;j<24;j+=4){
   U light=mix(mix(v[j].light,v[j+1].light,128),mix(v[j+2].light,v[j+3].light,128),128);
   for(int k=j;k<j+4;k++)v[k].light=light;
  }
 }
 Item *o=objects+items++;
 o->g=g;o->verts=v;o->tex=t;o->flags=f;o->alpha=(int)(alpha*256);
 Vec lo={1e8f,1e8f,1e8f},hi={-1e8f,-1e8f,-1e8f};
 for(int i=0;i<g->nv;i++){
  lo.x=MIN(lo.x,v[i].x);lo.y=MIN(lo.y,v[i].y);lo.z=MIN(lo.z,v[i].z);
  hi.x=MAX(hi.x,v[i].x);hi.y=MAX(hi.y,v[i].y);hi.z=MAX(hi.z,v[i].z);
 }
 o->mid=(Vec){(lo.x+hi.x)*.5f,(lo.y+hi.y)*.5f,(lo.z+hi.z)*.5f};
 float x=hi.x-lo.x,y=hi.y-lo.y,z=hi.z-lo.z;
 o->radius=SQRT(x*x+y*y+z*z)*.5f;
}
void EX(mip)(Tex*t){
 U *p=t->data;int w=t->w,h=t->h;
 for(int level=0;level<t->levels;level++){
  U*out=p+w*h;
  for(int j=0;j<h/2;j++)for(int i=0;i<w/2;i++){
   U*q=p+2*(i+j*w);
   U a=q[0],b=q[1],c=q[w],d=q[w+1],lo=0xff00ff;
   out[i+j*(w/2)]=((((a&lo)+(b&lo)+(c&lo)+(d&lo))>>2)&lo)|(((((a>>8)&lo)+((b>>8)&lo)+((c>>8)&lo)+((d>>8)&lo))<<6)&0xff00ff00);
  }
  p=out;w>>=1;h>>=1;
 }
}
static inline float lines(float x,float n){return smooth((ABS(frac(x-.5f)-.5f)-n)*55.f);}
void EX(tiles)(Tex*t,Tex*marble){
 for(int j=0;j<t->h;j++)for(int i=0;i<t->w;i++){
  float x=(i+.5f)*48/t->w-24,z=(j+.5f)*120/t->h-60;
  float edge=.71f+.29f*lines(x/1.6f,.002f)*lines(z/1.6f,.002f);
  int band=ABS(ABS(x)-8.6f)<.2f||ABS(ABS(x)-8.21f)<.037f;
  float sun=.18f+.82f*sunlight(x,0,z);
  sun*=.83f+.17f*lines(x*.43f+.3f,.022f)*lines(z*.32f+x*.1f,.027f);
  float sky=1-smooth((ABS(x)-5)/7);
  sun*=sky*(1-smooth((ABS(z)-43)/7))*smooth((ABS(z+2)-1)/5);
  U a=marble->data[(int)(frac(z*.31f)*marble->h)*marble->w+(int)(frac(x*.31f)*marble->w)];
  float stone=(a&255)/255.f;edge*=.70f+stone*stone*.45f;
  float r=(.095f+.084f*sky+sun*.76f)*edge,g=(.093f+.068f*sky+sun*.47f)*edge,b=(.089f+.053f*sky+sun*.214f)*edge;
  t->data[i+j*t->w]=rgb(255*SQRT(r*(band?.22f:1)),255*SQRT(g*(band?.26f:1)),255*SQRT(b*(band?.28f:1)));
 }
}
static inline Point point(Vertex p){
 float y=mir?-p.y:p.y;
 float x=dot(cam,0,p.x,y,p.z),b=dot(cam,1,p.x,y,p.z),w=dot(cam,3,p.x,y,p.z);
 U mask=(w<near)|((x<-w)<<1)|((x>w)<<2)|((b<-w)<<3)|((b>w)<<4);
 if(w<near)return (Point){x,b,w,p.u,p.v,mask};
 float q=1/w;
 return (Point){(.5f+.5f*x*q)*W-.5f,(.5f-.5f*b*q)*H-.5f,q,p.u*q,p.v*q,mask};
}
static inline U mirrorColor(U base,float u,float v,float iz){
 float x=u*48.f-24.f,z=v*120.f-60.f;
 float w=dot(prev,3,x,0,z);
 if(w<=.001f)return base;
 int i=(int)(MW*(.5f+.5f*dot(prev,0,x,0,z)/w));
 int j=(int)(MH*(.5f-.5f*dot(prev,1,x,0,z)/w));
 if((U)i>=(U)MW||(U)j>=(U)MH)return base;
 U reflection=blur[i+j*MW];
 return mix(base,reflection,(U)(32+95*clamp(1-3.f*iz)));
}
static inline U sample2(U*p,int w,int h,float u,float v,int flags){
 if(flags&REPEAT){u=frac(u);v=frac(v);}
 float a=u*w-.5f,b=v*h-.5f;
 int x=MIN(w-1,MAX(0,(int)a)),y=MIN(h-1,MAX(0,(int)b));
 U*q=p+x+y*w;
 if(w<3||h<3||x==w-1||y==h-1||a<0||b<0||mir||(flags&TRANSLUCENT))return q[0];
 U f=(int)((a-x)*256),g=(int)((b-y)*256);
 U val=mix(mix(q[0],q[1],f),mix(q[w],q[w+1],f),g);
 return (val&0xffffff)|(q[(f>=128)+(g>=128)*w]&0xff000000);
}
static void triangle(Point a,Point b,Point c,U light,Tex*t,int flags,int alpha){
 if(a.mask&b.mask&c.mask)return;
 float ar=(b.x-a.x)*(c.y-a.y)-(c.x-a.x)*(b.y-a.y);
 if(!(flags&BOTH)&&(mir?ar<0:ar>0))return;
 if(ABS(ar)<(mir?.18f:.045f))return;
 if(a.y>b.y){Point k=a;a=b;b=k;}
 if(b.y>c.y){Point k=b;b=c;c=k;}
 if(a.y>b.y){Point k=a;a=b;b=k;}
 int y0=MAX(0,(int)CEIL(a.y)),y2=MIN(H,(int)CEIL(c.y));
 if(y2<=y0)return;
 float ab=b.y-a.y,ac=c.y-a.y,bc=c.y-b.y;
 float x1=b.x-a.x,x2=c.x-a.x,area=ac*x1-ab*x2;
 if(ABS(area)<1e-6f)return;
 float inv=1/area;
 float zx=((b.w-a.w)*ac-(c.w-a.w)*ab)*inv,zy=((c.w-a.w)*x1-(b.w-a.w)*x2)*inv;
 float ux=0,uy=0,vx=0,vy=0;
 int tw=0,th=0;U *tex=0;
 float mean=(a.w+b.w+c.w)*.333333f;
 if(t){
  ux=((b.u-a.u)*ac-(c.u-a.u)*ab)*inv;uy=((c.u-a.u)*x1-(b.u-a.u)*x2)*inv;
  vx=((b.v-a.v)*ac-(c.v-a.v)*ab)*inv;vy=((c.v-a.v)*x1-(b.v-a.v)*x2)*inv;
  tex=t->data;tw=t->w;th=t->h;
  float su=(a.u+b.u+c.u)/3/mean,sv=(a.v+b.v+c.v)/3/mean;
  float dx=MAX(ABS(ux-zx*su)*tw,ABS(vx-zx*sv)*th);
  float dy=MAX(ABS(uy-zy*su)*tw,ABS(vy-zy*sv)*th);
  float rho=MAX(dx,dy)/mean;
  int level=t->levels;
  while(level-->0&&rho>1.85f){tex+=tw*th;tw>>=1;th>>=1;rho*=.5f;}
 }
 int fog=hand||(flags&SKY)?0:(int)(clamp((indoors?.000205f:.00011f)/(mean*mean+.000154f))*203);
 U mist=indoors?0xff9ec9e9:0xff8db4eb;
 U solid=rgb((light&255)*1.95f,((light>>8)&255)*1.95f,((light>>16)&255)*1.95f);
 if(fog)solid=mix(solid,mist,fog);
 float slope=x2/ac;
 for(int part=0;part<=1;part++){
  const int split=(int)CEIL(b.y);
  int top=part?MAX(y0,split):y0,bottom=part?y2:MIN(y2,split);
  if(top>=bottom)continue;
  float step=part?(c.x-b.x)/bc:x1/ab;
  for(int y=top;y<bottom;y++){
   float dy=y-a.y;
   float xL=a.x+dy*slope,xR=part?b.x+(y-b.y)*step:a.x+dy*step;
   int start=MAX(0,(int)CEIL(MIN(xL,xR))),end=MIN(W,(int)CEIL(MAX(xL,xR)));
   if(start>=end)continue;
   float dx=start-a.x,iz=a.w+zx*dx+zy*dy;
   float *z=zbuf+y*W;U*row=target+y*W;
   if(!tex&&!(flags&TRANSLUCENT)){
    for(int x=start;x<end;x++,iz+=zx)if(iz>z[x]){z[x]=iz;row[x]=solid;}
    continue;
   }
   float u=a.u+ux*dx+uy*dy,v=a.v+vx*dx+vy*dy;
   for(int x=start;x<end;x++,iz+=zx,u+=ux,v+=vx){
    if(iz<=z[x])continue;
    U col=solid;int opacity=alpha;
    if(tex){
     float k=1/iz,tu=u*k,tv=v*k;
     U sm=sample2(tex,tw,th,tu,tv,flags);
     if(flags&CUTOUT&&(sm>>24)<72)continue;
     if(flags&TRANSLUCENT)opacity=(opacity*(sm>>24))>>8;
     if(flags&TILE)col=hasRef?mirrorColor(sm,tu,tv,iz):sm;
     else col=product(sm,light);
     if(fog)col=mix(col,mist,fog);
    }
    if(flags&TRANSLUCENT){
     if(flags&ADD){
      U old=row[x];float d=opacity/256.f;
      row[x]=rgb((old&255)+d*(col&255),((old>>8)&255)+d*((col>>8)&255),((old>>16)&255)+d*((col>>16)&255));
     }else row[x]=mix(row[x],col,opacity);
    }else{z[x]=iz;row[x]=col;}
   }
  }
 }
}
// A long roof beam at the near plane can project tens of thousands of
// pixels off screen. Clip these faces to the view volume in homogeneous
// space to keep the scanline gradients accurate and stable while turning.
static inline float distanceToPlane(Point p,int plane){
 switch(plane){
  case 0:return p.w-near;
  case 1:return p.w+p.x;
  case 2:return p.w-p.x;
  case 3:return p.w+p.y;
  default:return p.w-p.y;
 }
}
static inline Point clipPoint(Vertex v){
 float y=mir?-v.y:v.y;
 return (Point){dot(cam,0,v.x,y,v.z),dot(cam,1,v.x,y,v.z),dot(cam,3,v.x,y,v.z),v.u,v.v,0};
}
static void clipped(Vertex a,Vertex b,Vertex c,U l,Tex*t,int flags,int alpha){
 Point ptsA[12]={clipPoint(a),clipPoint(b),clipPoint(c)},ptsB[12];
 Point *src=ptsA,*dst=ptsB;int count=3;
 for(int k=0;k<5;k++){
  int n=0;Point v=src[count-1];float d=distanceToPlane(v,k);
  for(int i=0;i<count;i++){
   Point p=src[i];float f=distanceToPlane(p,k);
   if((f<0)!=(d<0)){
    float q=d/(d-f);
    dst[n++]=(Point){v.x+q*(p.x-v.x),v.y+q*(p.y-v.y),v.w+q*(p.w-v.w),v.u+q*(p.u-v.u),v.v+q*(p.v-v.v),0};
   }
   if(f>=0)dst[n++]=p;
   v=p;d=f;
  }
  if(n<3)return;
  Point *swap=src;src=dst;dst=swap;count=n;
 }
 for(int i=0;i<count;i++){
  Point p=src[i];float q=1.f/p.w;
  src[i]=(Point){(.5f+.5f*p.x*q)*W-.5f,(.5f-.5f*p.y*q)*H-.5f,q,p.u*q,p.v*q,0};
 }
 for(int i=2;i<count;i++)triangle(src[0],src[i-1],src[i],l,t,flags,alpha);
}
static void draw(Geo*g,Vertex *v,Tex*tex,int flags,int alpha){
 U common=31;
 for(int i=0;i<g->nv;i++){pts[i]=point(v[i]);common&=pts[i].mask;}
 if(common)return;
 for(int i=0;i<g->ni;i+=3){
  int a=g->idx[i],b=g->idx[i+1],c=g->idx[i+2];
  Point x=pts[a],y=pts[b],z=pts[c];if(x.mask&y.mask&z.mask)continue;
  U l=v[a].light;
  if(l!=v[b].light||l!=v[c].light){
   U m=v[b].light,n=v[c].light;
   l=((l&255)+(m&255)+(n&255))/3+(((((l>>8)&255)+((m>>8)&255)+((n>>8)&255))/3)<<8)+(((((l>>16)&255)+((m>>16)&255)+((n>>16)&255))/3)<<16);
  }
  if((x.mask|y.mask|z.mask)&1)clipped(v[a],v[b],v[c],l,tex,flags,alpha);
  else triangle(x,y,z,l,tex,flags,alpha);
 }
}
void EX(model)(Geo*g,Tex*t,float*m,float*bones,int flags,float alpha,float r,float green,float b){
 if(g->nv>MAXVERT)return;
 transform(dyn,g,m,bones,flags,r,green,b,1,1);
 draw(g,dyn,t,flags,(int)(alpha*256));
}
// Only skip a mesh when the closest point of its entire bounding sphere
// is behind every pixel of opaque depth in its projected bounds.
int EX(visible)(float x,float y,float z,float r){
 float d=dot(cam,3,x,y,z);
 if(d<=r+near)return 1;
 float nearZ=1/(d-r),farZ=1/(d+r);
 float u=dot(cam,0,x,y,z),v=-dot(cam,1,x,y,z);
 float l=u-horizontal*r,h=u+horizontal*r,t=v-vertical*r,b=v+vertical*r;
 int x0=MAX(0,(int)((.5f+.5f*l*(l<0?nearZ:farZ))*W)-1);
 int x1=MIN(W,(int)((.5f+.5f*h*(h>0?nearZ:farZ))*W)+2);
 int y0=MAX(0,(int)((.5f+.5f*t*(t<0?nearZ:farZ))*H)-1);
 int y1=MIN(H,(int)((.5f+.5f*b*(b>0?nearZ:farZ))*H)+2);
 for(int j=y0;j<y1;j++){
  float *z=zbuf+j*W;
  for(int i=x0;i<x1;i++)if(z[i]<nearZ)return 1;
 }
 return 0;
}
void EX(begin)(int w,int h,float*matrix,int reflection,int shiny){
 W=w;H=h;cam=matrix;mir=reflection;hand=0;near=.035f;
 int same=0;
 if(mir){stored=0;MW=w;MH=h;target=mirror;zbuf=md;for(int i=0;i<16;i++)prev[i]=cam[i];}
 else{
  target=color;zbuf=depth;hasRef=shiny;
  same=savedColor&&savedW==w&&savedH==h&&savedShine==shiny;
  for(int i=0;i<16;i++){
   same&=cam[i]==savedMatrix[i];savedMatrix[i]=cam[i];
  }
  savedW=w;savedH=h;savedShine=shiny;
  if(same&&stored){
   __builtin_memcpy(color,savedColor,W*H*sizeof(U));
   __builtin_memcpy(depth,savedDepth,W*H*sizeof(float));
   return;
  }
  stored=0;
 }
 for(int i=0;i<W*H;i++){zbuf[i]=0;target[i]=indoors?0xffc7edff:0xffcfd8f7;}
 for(int i=0;i<160;i++)heads[i]=-1;
 // Spherical frustum test using the lengths of the left/top plane normals.
 horizontal=SQRT(cam[0]*cam[0]+cam[4]*cam[4]+cam[8]*cam[8]);
 vertical=SQRT(cam[1]*cam[1]+cam[5]*cam[5]+cam[9]*cam[9]);
 float side=SQRT(horizontal*horizontal+1.f),top=SQRT(vertical*vertical+1.f);
 for(int i=0;i<items;i++){
  Item*o=objects+i;
  if(mir&&(o->flags&(TILE|TRANSLUCENT)))continue;
  Vec p=o->mid;if(mir)p.y=-p.y;
  float r=o->radius,d=dot(cam,3,p.x,p.y,p.z);
  if(d+r<=near||d>155+r)continue;
  if(ABS(dot(cam,0,p.x,p.y,p.z))>d+side*r||ABS(dot(cam,1,p.x,p.y,p.z))>d+top*r)continue;
  if(d>0&&r*H/d<(mir?.62f:.28f))continue;
  int slot=(int)MAX(0.f,MIN(78.f,d*.66f));
  if(o->flags&TRANSLUCENT)slot=159-slot;
  if(o->flags&TILE)slot=78;
  if(o->flags&SKY)slot=79;
  o->next=heads[slot];heads[slot]=i;
 }
 for(int i=0;i<80;i++)for(int j=heads[i];j!=-1;j=objects[j].next){
  Item*o=objects+j;
  if(o->g->nv>28&&!visible(o->mid.x,mir?-o->mid.y:o->mid.y,o->mid.z,o->radius))continue;
  draw(o->g,o->verts,o->tex,o->flags,o->alpha);
 }
 if(same){
  __builtin_memcpy(savedColor,color,W*H*sizeof(U));
  __builtin_memcpy(savedDepth,depth,W*H*sizeof(float));
  stored=1;
 }
}
void EX(finish)(){
 if(mir){
  for(int y=0;y<MH;y++)for(int x=0;x<MW;x++){
   int i=y*MW+x;
   temp[i]=(x==0||x==MW-1)?mirror[i]:mix(mix(mirror[i-1],mirror[i+1],128),mirror[i],128);
  }
  for(int y=0;y<MH;y++)for(int x=0;x<MW;x++){
   int i=y*MW+x;
   blur[i]=(y==0||y==MH-1)?temp[i]:mix(mix(temp[i-MW],temp[i+MW],128),temp[i],128);
  }
 }else for(int i=80;i<160;i++)for(int j=heads[i];j!=-1;j=objects[j].next){
  Item*o=objects+j;
  if(o->g->nv>28&&!visible(o->mid.x,mir?-o->mid.y:o->mid.y,o->mid.z,o->radius))continue;
  draw(o->g,o->verts,o->tex,o->flags,o->alpha);
 }
}
void EX(weapon)(float *m){cam=m;near=.008f;hand=1;__builtin_memset(zbuf,0,W*H*sizeof(float));}
U* EX(pixels)(){return color;}
