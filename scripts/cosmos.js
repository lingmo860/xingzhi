'use strict';

// Orthographic ray/sphere and ray/plane intersections, in units of planet radii.
// All surface maps are synthesized locally on the GPU. No WebGL image uploads,
// remote resources, or float render-target extensions are required.
const Cosmos=(()=>{
  const quad=`#version 300 es
  out vec2 uv;
  void main(){
    uv=vec2((gl_VertexID << 1)&2,gl_VertexID&2);
    gl_Position=vec4(uv*2.-1.,0.,1.);
  }`;
  const constants=`
  precision highp float;
  precision highp int;
  precision highp sampler3D;
  const float PI=3.14159265359;
  const float TAU=2.*PI;
  const vec3 glacial=vec3(.42,.66,1.);
  const vec3 pearl=vec3(.929,.958,1.);
  float sat(float f){return clamp(f,0.,1.);}
  mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
  float sq(float x){return x*x;}
  float hash(vec2 p){
    vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
    p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);
  }
  vec3 spherical(vec2 a){
    float lat=(a.y-.5)*PI,lon=(a.x-.5)*TAU;
    return vec3(sin(lon)*cos(lat),sin(lat),cos(lon)*cos(lat));
  }
  `;
  const noise=`
  uniform sampler3D field;
  float n3(vec3 p){return texture(field,p/64.).r*2.-1.;}
  const mat3 twist=mat3(.0,.80,.60,-.80,.36,-.48,-.60,-.48,.64);
  float fb(vec3 p){
    float f=0.,a=.62;
    for(int i=0;i<7;i++){f+=a*n3(p);p=2.057*(twist*p)+6.73;a*=.54;}
    return f;
  }
  float cloud(vec3 p){
    float f=n3(p);p=twist*p*2.17;
    f+=.52*n3(p);p=twist*p*2.03;
    f+=.24*n3(p);return f;
  }
  `;
  // Cache equirectangular material channels: relief, condensation, emission.
  const terrain=`#version 300 es
  ${constants}
  ${noise}
  in vec2 uv;
  uniform int kind;
  out vec4 frag;
  float crater(vec3 p){
    vec3 cell=floor(p);
    vec3 c=fract(p)-.5-.15*vec3(n3(cell+.5),n3(cell+13.5),n3(cell+41.5));
    float r=length(c)*3.07;
    return .32*exp(-sq((r-.81)*11.))-.48*(1.-smoothstep(.45,.80,r))+.12*exp(-30.*r);
  }
  vec2 eddy(vec2 p,vec2 center,float size,float amount){
    vec2 v=p-center;
    v.x=fract(v.x+.5)-.5;
    v*=vec2(1.18,1.);
    float d=length(v)/size;
    float a=amount*exp(-d*d*1.72);
    return p+((rot(a)*v)-v)/vec2(1.18,1.);
  }
  void main(){
    vec2 u=uv;
    if(kind==6){
      u=eddy(u,vec2(.404,.521),.056,4.4);
      u=eddy(u,vec2(.607,.645),.036,-2.9);
      u=eddy(u,vec2(.17,.42),.068,5.6);
      u=eddy(u,vec2(.827,.632),.083,6.2);
      u=eddy(u,vec2(.736,.386),.046,-4.);
    }else if(kind==4){
      u=eddy(u,vec2(.531,.436),.064,4.6);
      u=eddy(u,vec2(.378,.651),.042,-2.8);
      u=eddy(u,vec2(.78,.6),.046,3.4);
    }else if(kind==2){
      u=eddy(u,vec2(.441,.376),.047,2.7);
    }
    vec3 v=spherical(u),p=v+float(kind)*2.45;
    float detail=fb(p*26.);
    float grain=n3(p*226.);
    float a=0.,m=0.,e=0.;
    if(kind==0||kind==1||kind==3){
      vec3 w=vec3(fb(p*4.1),fb(p*5.4+17.),fb(p*5.1+3.17));
      float rock=fb(p*3.9+1.29*w);
      float ridge=abs(rock+.053*detail);
      a=.54+.31*rock+.19*detail+.087*grain;
      if(kind==0){
        a+=.88*crater(v*3.2+5.4)+.55*crater(v*9.6+13.6)+.33*crater(v*22.+15.3);
        m=.19+.15*w.x;
      }else if(kind==1){
        a+=.12*abs(w.y)-.28*exp(-ridge*24.);
        m=.4+.52*smoothstep(-.23,.3,w.z+.51*detail);
        e=.22*pow(sat(1.-ridge),26.)+.39*step(.38,detail)*smoothstep(.1,.7,w.y);
      }else{
        float line=exp(-ridge*45.);
        float plates=exp(-ridge*8.);
        a=.33+.16*rock+.19*detail+.072*grain-.25*plates;
        m=sat(.63*plates+.24*detail);
        e=(line*1.05+plates*.34)*(.33+smoothstep(-.33,.48,w.y+.21*detail));
      }
    }else{
      // Jet streams stretched along lines of latitude; vortices live in surface space.
      float broad=fb(v*2.7+11.);
      float curl=fb(p*8.4+broad);
      float y=v.y+(.04*broad+.023*curl+.007*detail)*(kind==5?.23:kind==2?.5:1.);
      vec3 t=vec3(p.x*2.93,y*(kind==5?19.2:12.8),p.z*2.93);
      float flow=fb(t+.31*curl);
      float thin=fb(t*3.28+vec3(.7,.89*flow,.3));
      float seam=thin+.46*flow+.23*curl;
      float ribbon=sin(y*42.+1.5*broad+flow*4.5);
      float strata=.59*flow+.26*thin+.13*curl+.12*ribbon+.09*detail;
      a=.49+strata+.033*grain;
      m=.52+.37*sin(y*26.+flow*2.4)+.42*thin;
      if(kind==6){
        float jet=smoothstep(.08,.58,flow-.31*curl+.25*broad);
        float rift=exp(-abs(seam-.08)*16.);
        float edge=pow(sat(.42+strata),3.);
        e=(.64*rift+.19*edge+.12*abs(ribbon))*(.018+.92*jet);
        m=.04+.27*jet+.49*edge+.35*thin;
        a+=.16*sin(y*17.+.7*broad);
      }else if(kind==2){
        a=.72+.65*strata;m=.21+.16*ribbon;
      }else if(kind==5){
        a=.72+.47*strata+.08*ribbon;m=.34+.3*flow;
      }else{
        e=.26*smoothstep(.22,.55,strata)+.04*thin;
      }
    }
    frag=vec4(a,m,e,1.);
  }`;
  const objectUniforms=`
  uniform vec3 body;
  uniform int kind;
  uniform sampler2D stone;
  uniform vec3 angles;
  uniform vec2 cursor;
  uniform float clock;
  uniform float opacity;
  uniform float focus;
  uniform float pixel;
  uniform float exposure;
  vec3 keyLight(){
    vec3 light=kind==6?vec3(-.66,.78,.14):vec3(-.74,.55,.41);
    return normalize(light+vec3(cursor*.17,.07*focus));
  }
  vec3 toLocal(vec3 v){v.xy=rot(-angles.z)*v.xy;v.yz=rot(-angles.y)*v.yz;return v;}
  vec3 toView(vec3 v){v.yz=rot(angles.y)*v.yz;v.xy=rot(angles.z)*v.xy;return v;}
  `;
  const planet=`#version 300 es
  ${constants}
  ${objectUniforms}
  out vec4 frag;
  // Two distinct, porous particle discs. Trace the sightline to the tilted
  // equatorial plane and compare its depth against the near hemisphere.
  float rings(float d,float phi,float dt){
    float r=(d-1.11)/(kind==6?.73:.54);
    float edge=smoothstep(0.,.23,r)*(1.-smoothstep(.83,1.,r));
    float fine=sin(163.*r+.48*sin(phi*4.-dt*2.5))*.5+.5;
    float bands=.28+.19*cos(41.*r)+.10*cos(83.*r)+.22*fine;
    float opacityBand=smoothstep(.11,.17,r)*(1.-smoothstep(.42,.54,r));
    float gap=smoothstep(.013,.038,abs(r-.59));
    float weave=sin(315.*r+.53*sin(phi*5.-dt)+.38*sin(phi*9.-dt*1.4));
    float ringlets=.33*exp(-abs(r-.085)*126.)+.61*exp(-abs(r-.175)*150.)+
                   .53*exp(-abs(r-.641)*132.)+.49*exp(-abs(r-.864)*150.);
    float stream=.84+.16*sin(103.*r+phi*6.-dt*3.);
    return sat(edge*(bands+.36*opacityBand+.115*weave)*gap+ringlets)*stream;
  }
  // A low sun, soft diffuse regolith and aerial perspective. The wide field
  // and the close orreries use the same source of light and the same geology.
  // Use the actual surface gradient (including small-scale terrain in the
  // terminator) rather than a view-dependent glossy specular highlight.
  vec3 deposit(vec3 n,vec3 sun){
    vec3 q=toLocal(n);
    vec2 uv=vec2((atan(q.x,q.z)-angles.x)/TAU,asin(clamp(q.y,-1.,1.))/PI)+.5;
    vec2 dx=1./vec2(textureSize(stone,0));
    float lod=max(0.,log2(1./(dx.x*TAU*body.z*max(.14,n.z)))-.52);
    vec3 sub=textureLod(stone,uv,lod).rgb;
    vec3 broad=textureLod(stone,uv,lod+2.35).rgb;
    vec2 stepUV=dx*exp2(lod);
    float east=textureLod(stone,uv+vec2(stepUV.x,0.),lod).r-sub.r;
    float north=textureLod(stone,uv+vec2(0.,stepUV.y),lod).r-sub.r;
    vec3 tangent=normalize(vec3(q.z,0.,-q.x)+vec3(1e-6));
    float rough=kind==0?3.25:kind==1?2.2:kind==3?1.54:.18;
    vec3 normal=normalize(n-toView(east*tangent+north*cross(q,tangent))*rough);
    float day=dot(n,sun),slope=dot(normal,sun);
    float detail=sub.r-broad.r;
    float height=sat(.74*sub.r+.24*sub.g+.088*sub.b+.23*detail);
    vec3 low,high;
    if(kind==0){low=vec3(.31,.37,.46);high=vec3(1.,.98,.88);height=sat(1.29*sub.r-.09+.23*detail);}
    else if(kind==1){low=vec3(.34,.155,.14);high=vec3(1.083,.734,.558);height=sat(.78*sub.g+.56*sub.r-.18+.21*detail);}
    else if(kind==2){low=vec3(.156,.285,.42);high=vec3(.815,.943,1.);height=smoothstep(.13,.94,height);}
    else if(kind==3){low=vec3(.095,.27,.34);high=vec3(.79,.99,.88);height=sat(sub.r+.65*sub.b+.2*sub.g);}
    else if(kind==4){low=vec3(.44,.227,.134);high=vec3(1.06,.90,.66);}
    else if(kind==5){low=vec3(.305,.186,.295);high=vec3(1.,.81,.824);height=smoothstep(.228,.98,height);}
    else {low=vec3(.144,.235,.36);high=vec3(.92,.915,.865);height=sat(.06+.82*height);}
    vec3 albedo=mix(low,high,height);
    vec3 warm=vec3(1.,.81,.63);
    float earth=sat(dot(n,normalize(vec3(.63,-.77,.04))));
    vec3 ambient=vec3(.033,.063,.111)+albedo*vec3(.039,.059,.10)*(.81+.27*day);
    ambient+=pow(earth,2.6)*vec3(.057,.065,.086)*(.6+height*.38);
    // A narrow diffuse terminator with a much broader band of cool twilight.
    float shadow=smoothstep(-.16,.09,day+.28*detail);
    float bounce=smoothstep(-.48,.59,day+.165*detail);
    float light=pow(sat(slope+.024),.77)*shadow;
    vec3 plume=kind==1||kind==4?vec3(.65,.477,.37):vec3(.31,.53,.76);
    if(kind==6||kind==5){
      vec3 incoming=toLocal(sun);
      float t=-q.y/max(.06,incoming.y);
      vec3 cut=q+t*incoming;
      if(t>0.)light*=1.-.48*rings(length(cut.xz),atan(cut.z,cut.x),clock);
    }
    vec3 color=ambient+albedo*(bounce*.18+light*.77)*mix(vec3(.879,.949,1.),vec3(1.03,.97,.88),sat(day+.1));
    float rim=pow(1.-n.z,2.);
    float facing=smoothstep(-.42,.9,day);
    color+=plume*(.05+.76*facing)*rim*.77;
    color+=plume*.125*bounce*(.78+.52*height);
    if(kind==3)color+=vec3(.052,.145,.13)*sub.b*(.155+shadow*.55);
    if(kind==6){
      color+=pow(sat(.62-.52*n.x-.39*n.y),5.)*vec3(.139,.063,.055)*(.81+.25*height);
      color+=pow(sat(-n.y*.78-n.x*.7),6.)*vec3(.38,.157,.078)*(.152+rim);
    }
    color+=albedo*.087*focus;
    vec3 excess=max(vec3(0.),color-.65);
    return min(color,vec3(.65))+excess/(1.+2.3*excess);
  }
  vec4 atlas(vec2 p,float d,float z,float aa,float solid,bool seeDisc,float discZ,float radial,float equator){
    bool mainBody=kind==6;
    vec3 sun=normalize((mainBody?vec3(-.87,.50,-.285):vec3(-.81,.56,.013))+vec3(cursor*.105,.04*focus));
    float facing=sat(dot(sun.xy,p/max(.001,d))*.55+.45);
    float reach=max(0.,d-1.);
    float air=pow(facing,2.);
    float bloom=exp(-reach*8.)*(.005+.144*air+.046*focus);
    float edge=exp(-abs(d-1.)/(.006+.415*aa))*(.016+.426*air);
    float point=length(p-normalize(sun.xy));
    vec3 shade=mix(vec3(.27,.44,.67),vec3(.92,.904,.86),air);
    if(kind==1||kind==4)shade=mix(shade,vec3(1.,.68,.44),.68);
    vec3 color=bloom*shade*(1.-solid);
    float alpha=solid;
    if(solid>0.)color+=solid*deposit(normalize(vec3(p,z)),sun);
    color+=edge*shade;
    if(mainBody){
      // The key is just out of sight behind the horizon. Light falls off
      // naturally from that tangent point without a starburst sprite.
      color+=(.24*exp(-point*5.)+.46*exp(-point*22.))*vec3(1.,.721,.49);
      color+=.043*vec3(.52,.65,.81)*exp(-reach*3.75)*air;
    }
    if(seeDisc){
      float phase=atan(discZ,equator);
      float footprint=.55*mix(1.,1./sin(angles.y),abs(sin(phase)))/body.z;
      float dust=.45*rings(radial,phase,clock)+.275*(rings(radial-.59*footprint,phase,clock)+rings(radial+.59*footprint,phase,clock));
      vec3 node=toView(vec3(equator,0.,discZ));
      float penumbra=smoothstep(.93,1.19,length(node+sun*max(0.,dot(-node,sun))));
      float angle=.49+.49*sat(-node.x*.38+.48);
      float scatter=(.44+.56*penumbra)*angle;
      float disk=smoothstep(1.09,1.34,radial)*(1.-smoothstep(mainBody?1.44:1.34,mainBody?1.87:1.67,radial));
      vec3 sand=mix(vec3(.51,.61,.738),vec3(1.,.815,.629),sat(-node.x*.39+.27));
      float grain=.87+.22*hash(floor(gl_FragCoord.xy));
      float amount=sat(.12*disk+.66*dust)*(discZ>0.?1.:1.-solid)*grain;
      color=mix(color,sand*((.76+.28*dust)*scatter+.091),amount);
      color+=sand*disk*.062*scatter;
      alpha+=amount*(1.-alpha);
    }
    return vec4(color,alpha);
  }
  vec3 surface(vec3 n, vec3 key, vec2 p){
    vec3 local=toLocal(n);
    vec2 uv=vec2((atan(local.x,local.z)-angles.x)/TAU,asin(clamp(local.y,-1.,1.))/PI)+.5;
    vec2 texel=1./vec2(textureSize(stone,0));
    float lod=max(0.,log2(1./(texel.x*TAU*body.z*max(.16,n.z)))-.47);
    vec3 material=textureLod(stone,uv,lod).rgb;
    float a=material.r,m=material.g,e=material.b;
    vec2 stepUV=texel*exp2(lod);
    float dx=textureLod(stone,uv+vec2(stepUV.x,0.),lod).r-a;
    float dy=textureLod(stone,uv+vec2(0.,stepUV.y),lod).r-a;
    vec3 tangent=normalize(vec3(local.z,0.,-local.x)+vec3(.00001));
    vec3 normal=normalize(n-toView(dx*tangent+dy*cross(local,tangent))*(
      kind==0?2.4:kind==1?2.05:kind==3?1.9:kind==6?.38:.19));
    float direct=dot(n,key),nd=dot(normal,key);
    float l=sat(nd*.98+.08);
    float shine=pow(sat(dot(normal,normalize(key+vec3(0.,0.,1.)))),kind==3?42.:22.);
    float lit=pow(l,.78)*smoothstep(-.35,.18,direct);
    float fres=pow(1.-n.z,3.85);
    float rimLight=pow(sat(.54+.51*direct),2.);
    vec3 color;
    if(kind==6){
      // Layers of high cirrus, indigo bands and warm stratospheric haze.
      float height=sat(.73*a+.26*m+.072);
      vec3 deep=vec3(.041,.124,.38);
      vec3 blue=mix(deep,vec3(.19,.47,.86),smoothstep(.02,.61,height));
      vec3 cloud=mix(vec3(.50,.72,.97),vec3(.97,.96,.99),smoothstep(.46,1.,height));
      float ice=smoothstep(.46,.85,height+.18*m);
      vec3 tone=mix(blue,cloud,ice);
      float aurora=smoothstep(.47,.85,m+.21*a)*smoothstep(-.22,.68,-local.y+.19*a);
      tone=mix(tone,vec3(1.06,.57,.58)+ice*vec3(.03,.29,.22),aurora*.93);
      float halfLight=pow(sat(.31+.81*direct),1.28);
      float atmosphere=pow(1.-n.z,2.);
      vec3 cool=vec3(.024,.055,.157)*(.76+.43*a);
      color=cool+tone*(.075+.42*lit+.5*halfLight)*vec3(.96,.99,1.);
      color+=vec3(.25,.51,.95)*e*(.28+lit*.47);
      color+=vec3(.38,.55,.95)*shine*(.128+.094*m);
      color+=vec3(.29,.37,.82)*atmosphere*.23;
      float dusk=sat(dot(n,normalize(vec3(.82,-.64,.14))));
      color+=pow(dusk,3.2)*vec3(.85,.33,.3)*(.045+.55*atmosphere)*(.61+.44*height);
    }else{
      vec3 rock,flame=vec3(.41,.68,1.);
      if(kind==0)rock=mix(vec3(.39,.65,.96),vec3(1.19,1.22,1.24),a);
      if(kind==1){
        rock=mix(vec3(.81,.31,.32),vec3(1.32,.94,.85),m);
        flame=vec3(1.,.45,.32);
      }
      if(kind==2)rock=mix(vec3(.34,.17,.83),vec3(1.,.86,1.28),a);
      if(kind==3){
        rock=mix(vec3(.05,.42,.48),vec3(.52,1.19,.92),a);
        flame=vec3(.29,1.,.86);
      }
      if(kind==4){
        rock=mix(vec3(.92,.26,.11),vec3(1.35,.94,.68),a);
        flame=vec3(1.,.47,.25);
      }
      if(kind==5)rock=mix(vec3(.48,.13,.61),vec3(1.26,.84,1.12),sat(a*.77+m*.4));
      color=rock*(.43+.77*a)*(.14+.87*lit);
      color+=pearl*shine*(.083+.27*m);
      color+=flame*e*(kind==3?1.32:.73);
      color+=vec3(.03,.034,.095);
    }
    if(kind==6||kind==5){
      // Ring shadow on the sun-facing side.
      vec3 sun=toLocal(key);
      float t=-local.y/sun.y;
      vec3 q=local+t*sun;
      if(t>0.)color*=1.-.37*rings(length(q.xz),atan(q.z,q.x),clock)*smoothstep(.0,.21,direct);
    }
    color+=mix(glacial,pearl,rimLight)*(fres*(.15+.87*rimLight)+pow(1.-n.z,1.6)*.22*rimLight);
    color+=pearl*focus*.066;
    vec3 excess=max(vec3(.0),color-.69);
    return min(color,vec3(.69))+excess/(1.+2.9*excess);
  }
  void main(){
    vec2 p=(gl_FragCoord.xy-body.xy)/body.z;
    float d=length(p),aa=.87/body.z;
    float z=sqrt(max(.0,1.-dot(p,p)));
    vec3 key=keyLight();
    bool core=kind==6;
    bool disc=core||kind==5;
    vec2 q=rot(-angles.z)*p;
    float discZ=-q.y/sin(angles.y);
    float radial=length(vec2(q.x,discZ));
    bool seeDisc=disc&&radial>1.08&&radial<1.89&&(discZ>0.||d>1.-aa);
    if(!core&&d>1.48&&!seeDisc)discard;
    float day=pow(sat(.5+.5*dot(key.xy,p/max(d,.001))),2.);
    float beyond=max(0.,d-1.);
    float aura=exp(-beyond*9.4)*(.033+.154*day+.08*focus);
    if(core)aura+=.065*exp(-beyond*4.6);
    vec3 color=mix(glacial,pearl,day)*aura;
    float alpha=0.;
    float solid=1.-smoothstep(1.-aa,1.+aa,d);
    if(exposure<1.){
    if(solid>0.){
      color=mix(color,surface(normalize(vec3(p,z)),key,p),solid);
      alpha=solid;
    }
    // Grazing light and airglow above the horizon.
    color+=pearl*(.092+.68*day)*exp(-abs(d-1.)/(.008+.36*aa));
    if(seeDisc){
      float a=atan(discZ,q.x);
      float footprint=.6*mix(1.,1./sin(angles.y),abs(sin(a)))/body.z;
      float density=.4*rings(radial,a,clock)+.3*rings(radial-footprint*.5,a,clock)+.3*rings(radial+footprint*.5,a,clock);
      vec3 point=toView(vec3(q.x,0.,discZ));
      float u=max(0.,dot(-point,key));
      float shadow=smoothstep(.91,1.08,length(point+key*u));
      float phaseLight=.35+.65*shadow;
      float glint=.62+.46*pow(sat(-q.x/radial),3.)+.083*abs(discZ);
      float dust=hash(floor(gl_FragCoord.xy));
      vec3 rimColor=core?mix(vec3(.46,.64,1.),vec3(1.,.62,.61),smoothstep(.2,.57,radial-1.05)):vec3(.72,.44,.88);
      vec3 albedo=mix(rimColor,pearl,density*.96);
      vec3 ring=albedo*(.86+.36*density)*(.89+.27*dust)*phaseLight*glint;
      float amount=sat(density*.92)*(discZ>0.?1.:1.-solid);
      color=mix(color,ring,amount);
      color+=glacial*(.064+.06*density)*smoothstep(1.1,1.41,radial)*(1.-smoothstep(1.42,1.88,radial))*phaseLight;
      alpha+=amount*(1.-alpha);
    }
    if(core){
      vec2 delta=p-normalize(key.xy)*1.008;
      float r=length(delta);
      float rays=atan(delta.y,delta.x);
      float glow=(.68+.025*sin(clock*1.8))*pow(.096/(r+.074),1.62);
      glow+=exp(-r*10.5)*.46*(.55+.25*sin(27.*rays+1.)+.16*cos(rays*48.)+.14*sin(rays*111.));
      glow+=exp(-abs(delta.y)*186.-abs(delta.x)*4.4)*.52;
      glow+=exp(-abs(delta.x)*119.-abs(delta.y)*6.)*.25;
      color+=glow*vec3(.24,.345,.45);
    }
    // Grade the atlas with the same blue-hour scatter as the close view.
    vec3 frost=vec3(.072,.142,.243);
    vec3 diffuse=mix(color,vec3(dot(color,vec3(.22,.65,.13))),.16);
    color=(frost*alpha+diffuse*.87)/(vec3(1.)+.21*max(vec3(.0),diffuse-.42));
    if(kind==0&&exposure<1.){
      float incidence=dot(vec3(p,z),normalize(vec3(.37,-.94,-.34)));
      vec3 moon=vec3(.095,.174,.32)+color*.153;
      moon+=pow(sat(incidence+.055),1.26)*vec3(.61,.468,.394);
      moon+=vec3(.23,.11,.059)*exp(-abs(d-.96)*21.)*sat(incidence);
      float cover=1.-smoothstep(.93,1.08,d);
      color=mix(moon*cover,color,exposure);alpha=mix(cover,alpha,exposure);
    }
    if(core&&exposure<1.){
      // The wide atmospheric penumbra scatters light before the camera pulls
      // clear. Only the narrow arc facing the distant star is illuminated.
      vec2 delta=p-vec2(-.854,-.522);
      float dist=length(delta);
      vec3 n=normalize(vec3(p,z));
      vec3 axis=normalize(vec3(-.854,-.522,-.51));
      float facing=dot(n,axis);
      float rim=pow(sat(1.-z),2.7);
      float spill=exp(-dist*dist*1.72);
      vec3 point=toLocal(n);
      vec2 globe=vec2((atan(point.x,point.z)-angles.x)/TAU,asin(clamp(point.y,-1.,1.))/PI)+.5;
      vec3 terrain=textureLod(stone,globe,1.76).rgb;
      float cloud=(terrain.x-.51)+.17*(terrain.y-.39);
      vec3 air=vec3(.058,.117,.22)+smoothstep(-.28,1.25,p.y)*vec3(.042,.112,.167);
      air+=vec3(.084,.11,.163)*pow(sat(.63-.43*p.x),3.);
      air+=vec3(.086,.119,.176)*cloud*(.23+.77*sat(.54+.59*facing));
      air+=vec3(.12,.205,.265)*rim*sat(.36-.75*p.x+.26*p.y);
      air+=vec3(.35,.088,.033)*spill*pow(sat(.15+.92*facing),3.);
      air+=vec3(.39,.187,.044)*spill*rim;
      float solidAir=1.-smoothstep(.995,1.009,d);
      vec3 graded=air*solidAir;
      graded+=vec3(.294,.152,.07)*exp(-6.*dist);
      graded+=vec3(.34,.242,.117)*exp(-25.*dist);
      graded+=vec3(.446,.285,.119)*exp(-abs(d-1.)*83.)*spill;
      float a=solidAir;
      if(seeDisc){
        float phase=atan(discZ,q.x);
        float band=rings(radial,phase,clock);
        float sheen=(.066+.065*band+.118*spill)*smoothstep(1.09,1.22,radial)*(1.-smoothstep(1.51,1.86,radial));
        sheen*=.63+.34*cos(52.*radial);
        sheen+=.11*exp(-abs(radial-1.61)*95.);
        vec3 ice=mix(vec3(.53,.68,.85),vec3(.92,.54,.37),spill);
        graded=mix(graded,ice,sheen*1.27+.083*band);
        a+=sheen*(1.-a);
      }
      color=mix(graded,color,.080+.92*exposure);
      alpha=mix(a,alpha,exposure);
    }
    // Premultiplied black inside the sphere, additive glow outside it.
    }
    vec4 result=vec4(color,alpha);
    if(exposure>0.)result=mix(result,atlas(p,d,z,aa,solid,seeDisc,discZ,radial,q.x),exposure);
    frag=result*opacity;
  }`;
  const seedVertex=`#version 300 es
  ${constants}
  ${objectUniforms}
  uniform vec2 viewportPx;
  uniform int surfaceCount;
  out vec4 tint;
  void main(){
    float i=float(gl_VertexID);
    float a=hash(vec2(i+3.,17.)),b=hash(vec2(i,5.26)),c=hash(vec2(71.9,i)),k=hash(vec2(13.,i));
    vec3 p;
    float radiance,breadth;
    if(gl_VertexID<surfaceCount){
      // Fine mineral clusters are fixed to the rotating body, with a few
      // higher flecks drifting in the atmosphere on the same axis.
      float latitude=asin(2.*b-1.)/PI+.5;
      vec3 matl=textureLod(stone,vec2(a,latitude),0.).rgb;
      vec3 norm=toView(spherical(vec2(a+angles.x/TAU,latitude)));
      float lift=sq(sq(c))*(.042+.015*focus)*(.5+.5*sin(clock*.89+a*24.));
      p=norm*(1.+lift);
      float sun=sat(dot(norm,keyLight())*.74+.45);
      float weight=smoothstep(.45,.88,matl.g*.57+matl.r*.46+matl.b*.93);
      radiance=(.09+.94*weight)*(.12+.88*sun)*smoothstep(-.06,.035,norm.z);
      radiance*=kind==6?.27:.36;
      if(p.z<.0&&length(p.xy)<1.)radiance=0.;
      breadth=.75+1.64*c;
    }else{
      float radius=1.11+(.73*b)*(kind==6?1.:.74);
      float theta=a*TAU+clock*.51/pow(radius,1.5);
      p=toView(vec3(cos(theta)*radius,(c-.5)*.062,sin(theta)*radius));
      radiance=(.048+.335*k)*(.32+.68*sat(-p.x+.5));
      if(p.z<.0&&length(p.xy)<1.)radiance=0.;
      breadth=.66+1.35*c;
    }
    radiance*=.18*(.29+.71*sq(sin(5.2*a+1.7*clock+c*24.)));
    tint=vec4(mix(glacial,vec3(1.,.895,.855),k)*radiance*opacity,0.);
    gl_Position=vec4((p.xy*body.z+body.xy)*2./viewportPx-1.,0.,1.);
    gl_PointSize=max(1.,pixel*breadth*clamp(body.z/(128.*pixel),.64,1.52));
  }`;
  const seedFragment=`#version 300 es
  precision mediump float;
  in vec4 tint;
  out vec4 frag;
  void main(){vec2 d=gl_PointCoord-.5;frag=tint*max(0.,1.-4.*dot(d,d));}`;
  // Incident glow, high weather, and the lower shelf of dust on opposite
  // sides of the planet. The low-frequency field is sampled in moving slices.
  const weather=`#version 300 es
  ${constants}
  ${noise}
  in vec2 uv;
  uniform vec2 cursor;
  uniform float clock;
  uniform float aspect;
  uniform vec3 disc;
  uniform bool nearField;
  out vec4 frag;
  float soft(vec2 where,vec2 scale){
    vec2 d=where/scale;return exp(-dot(d,d));
  }
  void main(){
    vec2 xy=vec2(uv.x,1.-uv.y);
    vec2 plane=vec2(xy.x*aspect,xy.y);
    vec2 dp=(plane-disc.xy)/disc.z;
    vec2 edge=dp+vec2(.854,-.522);
    float nearGlow=soft(edge,vec2(1.46,.72));
    float t=clock*.016;
    vec2 samplePos=plane+.023*cursor;
    float warp=cloud(vec3(samplePos*vec2(1.45,2.34),6.73+t));
    if(!nearField){
      vec3 top=vec3(.122,.278,.458),middle=vec3(.099,.227,.416);
      vec3 ink=mix(top,middle,smoothstep(.01,.35,xy.y));
      ink=mix(ink,vec3(.085,.145,.265),smoothstep(.35,.84,xy.y));
      float height=samplePos.y-.04*samplePos.x+.029*warp;
      float ceiling=fb(vec3(samplePos.x*1.94-.31*t,height*12.,5.+t*.68));
      float veil=exp(-sq((height-.025+.026*ceiling)/.074));
      ink+=vec3(.285,.304,.316)*veil*sat(1.18-xy.x*1.13)*(.62+ceiling*.31+.26*warp);
      ink+=vec3(.038,.066,.073)*warp;
      ink+=vec3(.023,.037,.053)*smoothstep(-.5,.95,ceiling);
      ink+=vec3(.048,.085,.142)*soft(dp-vec2(-.22,-.5),vec2(1.44,1.06));
      ink+=vec3(.17,.064,.095)*nearGlow;
      ink+=vec3(.39,.122,.051)*soft(edge,vec2(.91,.396));
      ink+=vec3(.75,.38,.22)*soft(edge,vec2(.448,.208));
      float halo=exp(-abs(length(dp)-.978)*10.9);
      ink+=halo*(vec3(.23,.3,.37)*(1.-smoothstep(-.98,.56,dp.y))+vec3(.7,.39,.19)*nearGlow);
      // Sparse points of light, softened by the distant veil.
      vec2 lattice=plane*20.;
      vec2 cell=floor(lattice);
      float k=hash(cell);
      float star=1.-smoothstep(.008,.074,length(fract(lattice)-.21-.57*vec2(k,hash(cell+1.3))));
      ink+=star*pow(k,11.)*(.164+.062*cos(clock*.46+cell.y*4.));
      frag=vec4(ink,1.);
      return;
    }
    float y=dp.y;
    // Keep the low sun clear of the fog on a tall phone screen.
    float lower=aspect<=1.?.128:0.;
    vec2 stretched=vec2(samplePos.x*1.55+t*.63,samplePos.y*7.7+.62*warp);
    float roll=fb(vec3(stretched,18.-t*.58));
    float base=y+.085*warp-.056*roll;
    float crest=cloud(vec3(stretched*vec2(2.63,3.75)+.53*roll,22.6+t*.31));
    float drift=base+.15*dp.x+.028*crest;
    float slope=xy.y-lower+(.09+.026*roll)*xy.x+.024*warp+.012*crest;
    float distant=smoothstep(-.4,.56,base)*.57;
    float middle=smoothstep(.26,.80,drift)*.92;
    float bottom=smoothstep(.665,.91,slope);
    float front=smoothstep(.762,1.07,slope+.066*sin(xy.x*4.)+lower*.65);
    vec3 haze=mix(vec3(.132,.253,.43),vec3(.17,.22,.36),smoothstep(-.38,.49,base));
    haze+=vec3(.17,.068,.083)*nearGlow;
    haze+=vec3(.046,.042,.068)*(roll+.3*crest);
    float glow=soft(vec2(edge.x,edge.y+.23*edge.x),vec2(.76,.17));
    haze+=vec3(.45,.129,.034)*glow;
    haze+=vec3(.36,.18,.083)*soft(edge,vec2(.28,.137));
    haze=mix(haze,vec3(.081,.133,.236)+vec3(.029,.028,.037)*roll+.066*nearGlow,bottom);
    // Thin filaments of occulting dust in front of the lower limb.
    float fold=xy.y-lower-.079*sin(3.9*xy.x-.95)+.016*warp-.012*roll;
    float first=smoothstep(.536,.649,fold+.028*crest);
    float shadow=smoothstep(.583,.658,fold+.01*crest);
    float bank=smoothstep(.627,.722,fold+.025*sin(8.*xy.x+warp));
    haze=mix(haze,vec3(.091,.135,.227)+vec3(.12,.036,.016)*nearGlow,.23*first);
    haze=mix(haze,vec3(.078,.108,.188)+vec3(.038,.025,.016)*nearGlow,.32*shadow);
    haze=mix(haze,vec3(.061,.081,.14),bank*.46);
    haze=mix(haze,vec3(.035,.048,.076),front);
    float ribbon=exp(-abs(drift-.21+.12*dp.x)*10.)*sat(roll+.58)*.28;
    float amount=1.-(1.-distant)*(1.-middle)*(1.-bottom)*(1.-ribbon);
    amount=max(amount,max(first*.72,smoothstep(.78,1.,slope)));
    frag=vec4(haze*amount,amount);
  }`;
  const compositeWeather=`#version 300 es
  precision highp float;
  in vec2 uv;
  uniform sampler2D image;
  uniform float weight;
  out vec4 frag;
  void main(){frag=texture(image,uv)*weight;}
  `;
  // Integrate self-luminous dust along a ray through a turbulent ribbon in 3D.
  // Cache the soft volume at a lower resolution than the hard silhouettes.
  const mist=`#version 300 es
  ${constants}
  ${noise}
  in vec2 uv;
  uniform vec2 cursor;
  uniform float clock;
  uniform float aspect;
  uniform vec4 climate;
  out vec4 frag;
  void main(){
    vec2 xy=uv-.5;
    float loop=clock/39.;
    vec2 film=vec2(xy.x*aspect,xy.y);
    vec3 origin=vec3(cursor*.18,-2.6);
    vec3 ray=vec3(film-.06*cursor,1.3);
    float light=0.,smoke=0.,tau=1.;
    float stepZ=.107;
    float jitter=(hash(gl_FragCoord.xy)-.5)*stepZ*.097;
    for(int i=0;i<14;i++){
      float z=(float(i)-6.5)*stepZ+jitter;
      vec3 p=origin+ray*(2.+z);
      p.xy=rot(-.451+climate.x)*p.xy;
      p.y+=climate.y;
      vec3 flow=p+vec3(loop*.46,0.,loop*.18);
      float warp=cloud(flow*1.9+7.+climate.z);
      float lane=p.y+.12*warp+.12*sin(p.x*3.+loop*.67)-.21*z;
      float falloff=exp(-abs(lane)*6.3-z*z*4.4);
      vec3 strand=vec3(flow.x*2.7,lane*6.6,flow.z*4.);
      float curl=cloud(strand+.19*warp);
      float eddies=cloud(strand*3.5+.76*curl+.2*warp);
      float density=smoothstep(-.26,.99,curl+.31*eddies+.17*warp)*falloff;
      float wisps=pow(sat(1.-abs(curl-.3+.27*eddies)),6.)*falloff;
      light+=tau*(density*(.8+.8*eddies)+.31*wisps);
      smoke+=tau*density;
      tau*=1.-.49*density;
    }
    float mask=smoothstep(.03,.45,length(film));
    vec3 ink=mix(vec3(.044,.068,.101),vec3(.128,.108,.097),sat(light-.55));
    float veil=sat(.29+.51*cloud(vec3(2.65*film+cursor*.09,4.8+loop*.41))+.3*xy.y);
    vec3 col=(ink*light+.01*smoke)*(.8+.22*mask);
    col+=vec3(.055,.088,.139)*veil;
    col+=vec3(.11,.072,.055)*exp(-length((film+vec2(.28,.132))*vec2(1.18,2.1))*5.);
    col=mix(col,col.bgr,climate.w);
    frag=vec4(col,0.);
  }`;
  const compose=`#version 300 es
  precision highp float;
  in vec2 uv;
  uniform sampler2D image;
  out vec4 frag;
  void main(){frag=vec4(texture(image,uv).rgb,0.);}
  `;
  // Independent grains pass through the volume at different projected speeds.
  const sparkVertex=`#version 300 es
  ${constants}
  uniform vec2 cursor;
  uniform float aspect,clock,pixel;
  out vec4 tint;
  void main(){
    float i=float(gl_VertexID),a=hash(vec2(i,7.4)),b=hash(vec2(5.8,i)),c=hash(vec2(i,93.9)),k=hash(vec2(i,71.3));
    float z=fract(c+.006*clock);
    float x=(a-.5)*max(aspect,1.)*3.93+.08*cos(clock*.09+c*6.);
    float y=.1*sin(3.*x+clock*.021)+.145*(z-.5)+.32*(2.*b-1.)*sq(k)+.11*sin(a*28.+k+clock*.025);
    vec2 q=rot(.451)*vec2(x,y);
    q+=cursor*(z-.5)*.15;
    q/=vec2(aspect,1.)*(1.31-.58*z);
    gl_Position=vec4(q,0.,1.);
    float f=hash(vec2(i,11.23));
    gl_PointSize=pixel*(.61+1.52*sq(f))*(.73+.41*z);
    float l=sin(z*PI)*(.09+.39*pow(f,5.))*(.54+.46*sin(b*6.+clock*(.44+k)));
    tint=vec4(pearl*l,0.);
  }`;

  function create(canvas,small=false,closeup=false){
    let gl;
    const started=performance.now();
    try{gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false})}
    catch{return null}
    if(!gl)return null;
    const screen=[0,0];
    let ready=false,cloudWidth=0,cloudHeight=0,scale=1,lastMist=-1;
    let level=performance.now()-started>270?2:0,overruns=0,headroom=0,pending=0;
    // Adapt using delivered frame intervals, without querying hardware identity.
    // Hysteresis prevents a single resize or late frame from changing quality.
    function budget(ms){
      const target=small?62:40;
      if(ms>target){overruns++;headroom=0}
      else {overruns=Math.max(0,overruns-1);headroom=ms<target*.83?headroom+1:0}
      const before=level;
      if(overruns>=5&&level<2){level++;overruns=headroom=0}
      if(headroom>=350&&level>0){level--;overruns=headroom=0}
      return before!==level;
    }
    let target,materials,bake,world,grains,volume,copy,ambient,cloudTarget,random,air,composite,layers;
    function program(vs,fs){
      const p=gl.createProgram();
      for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
        const sh=gl.createShader(type);
        gl.shaderSource(sh,source);gl.compileShader(sh);
        gl.attachShader(p,sh);gl.deleteShader(sh);
      }
      gl.linkProgram(p);
      return {p,uniforms:null};
    }
    function link(obj){
      if(!gl.getProgramParameter(obj.p,gl.LINK_STATUS)){
        const log=gl.getAttachedShaders(obj.p).map(sh=>gl.getShaderInfoLog(sh)).join('\n');
        throw new Error('Unable to link 3D shader. '+log+' '+gl.getProgramInfoLog(obj.p));
      }
      const u={};
      for(let i=gl.getProgramParameter(obj.p,gl.ACTIVE_UNIFORMS)-1;i>=0;i--){
        const name=gl.getActiveUniform(obj.p,i).name;
        u[name]=gl.getUniformLocation(obj.p,name);
      }
      obj.uniforms=u;
    }
    function use(shader){
      gl.useProgram(shader.p);
      return shader.uniforms;
    }
    function surfaceTexture(w,h,wrap=false){
      const tex=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap?gl.REPEAT:gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      return tex;
    }
    function attach(tex,w,h){
      gl.bindFramebuffer(gl.FRAMEBUFFER,target);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
      gl.viewport(0,0,w,h);
    }
    function paintMaterial(i){
      const w=small||level===2?(i===6?768:384):(i===6?(scale>1.4?2048:1536):closeup?1536:512);
      const tex=surfaceTexture(w,w/2,true);
      attach(tex,w,w/2);
      gl.disable(gl.BLEND);
      const u=use(bake);
      gl.uniform1i(u.field,1);gl.uniform1i(u.kind,i);
      gl.drawArrays(gl.TRIANGLES,0,3);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      materials[i]=tex;
    }
    function build(){
      const asyncLink=gl.getExtension('KHR_parallel_shader_compile');
      bake=program(quad,terrain);world=program(quad,planet);
      grains=program(seedVertex,seedFragment);
      air=program(quad,weather);composite=program(quad,compositeWeather);layers=[{},{}];
      volume=program(quad,mist);copy=program(quad,compose);
      ambient=program(sparkVertex,seedFragment);
      target=gl.createFramebuffer();materials=[];
      random=gl.createTexture();
      gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_3D,random);
      const data=new Uint8Array(64**3);
      let seed=0x517a21;
      for(let i=0;i<data.length;i++){
        seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;data[i]=seed&255;
      }
      gl.texImage3D(gl.TEXTURE_3D,0,gl.R8,64,64,64,0,gl.RED,gl.UNSIGNED_BYTE,data);
      gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.activeTexture(gl.TEXTURE0);
      const shaders=[bake,world,grains,volume,copy,ambient,air,composite];
      function finish(){
        if(gl.isContextLost())return;
        if(asyncLink&&shaders.some(s=>!gl.getProgramParameter(s.p,asyncLink.COMPLETION_STATUS_KHR))){
          pending=requestAnimationFrame(finish);
          return;
        }
        const notify=!!pending;
        pending=0;
        try{
          for(const shader of shaders)link(shader);
          cloudWidth=cloudHeight=0;cloudTarget=null;lastMist=-1;
          ready=true;
        }catch(error){ready=false;console.warn(error.message)}
        if(notify)api.change?.(ready);
      }
      finish();
    }
    function size(w,h,dpr){
      scale=dpr;
      const width=Math.round(w*scale),height=Math.round(h*scale);
      if(canvas.width!==width)canvas.width=width;
      if(canvas.height!==height)canvas.height=height;
      screen[0]=width;screen[1]=height;
    }
    function start(ids){
      if(!ready||gl.isContextLost())return false;
      for(const i of ids)if(!materials[i])paintMaterial(i);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.BLEND);
      return true;
    }
    function haze(clock,mx,my,x,y,r,front,weight){
      const [w,h]=screen,part=layers[+front];
      const ratio=Math.min(.69,Math.sqrt([208000,105000,57000][level]/(w*h)));
      const width=Math.max(1,Math.round(w*ratio)),height=Math.max(1,Math.round(h*ratio));
      if(width!==part.w||height!==part.h){
        if(part.tex)gl.deleteTexture(part.tex);
        part.tex=surfaceTexture(width,height);
        part.w=width;part.h=height;part.time=null;
      }
      const changed=part.x!==x||part.y!==y||part.radius!==r;
      if(changed||part.time===null||clock-part.time>=1/[22,15,9][level]||clock<part.time){
        part.time=clock;part.x=x;part.y=y;part.radius=r;
        gl.disable(gl.BLEND);attach(part.tex,width,height);
        const u=use(air);
        gl.uniform1i(u.field,1);gl.uniform2f(u.cursor,mx,my);
        gl.uniform1f(u.clock,clock);gl.uniform1f(u.aspect,w/h);
        gl.uniform3f(u.disc,x*scale/h,y*scale/h,r*scale/h);
        gl.uniform1i(u.nearField,+front);
        gl.drawArrays(gl.TRIANGLES,0,3);
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.enable(gl.BLEND);
      }
      gl.viewport(0,0,w,h);
      gl.bindTexture(gl.TEXTURE_2D,part.tex);
      const u=use(composite);
      gl.uniform1i(u.image,0);gl.uniform1f(u.weight,weight);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
    let climate=null;
    function nebula(clock,mx,my,intensity=1,zone=null){
      if(zone!==climate){lastMist=-1;climate=zone}
      const [w,h]=screen,pixels=(small?[27000,14500,8500]:[228000,71000,28000])[level];
      const ratio=Math.min(.59,Math.sqrt(pixels/(w*h)));
      const cw=Math.max(1,Math.round(w*ratio)),ch=Math.max(1,Math.round(h*ratio));
      if(cw!==cloudWidth||ch!==cloudHeight){
        if(cloudTarget)gl.deleteTexture(cloudTarget);
        cloudTarget=surfaceTexture(cw,ch);
        cloudWidth=cw;cloudHeight=ch;lastMist=-1;
      }
      if(lastMist<0||clock-lastMist>=1/[20,12,7][level]||clock<lastMist){
        lastMist=clock;
        gl.disable(gl.BLEND);attach(cloudTarget,cw,ch);
        const u=use(volume);
        gl.uniform4fv(u.climate,zone||[0,0,0,0]);
        gl.uniform1i(u.field,1);gl.uniform2f(u.cursor,mx,my);
        gl.uniform1f(u.clock,clock);gl.uniform1f(u.aspect,w/h);
        gl.drawArrays(gl.TRIANGLES,0,3);
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
        gl.enable(gl.BLEND);
      }
      gl.viewport(0,0,w,h);
      gl.blendColor(0,0,0,intensity);
      gl.blendFunc(gl.CONSTANT_ALPHA,gl.ONE);
      gl.bindTexture(gl.TEXTURE_2D,cloudTarget);
      gl.uniform1i(use(copy).image,0);gl.drawArrays(gl.TRIANGLES,0,3);
      const u=use(ambient);
      gl.uniform2f(u.cursor,mx,my);gl.uniform1f(u.clock,clock);
      gl.uniform1f(u.aspect,w/h);gl.uniform1f(u.pixel,scale);
      gl.drawArrays(gl.POINTS,0,Math.min(7700,Math.ceil(w*h/(scale*scale*144))));
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    }
    const tilt=[-.35,.44,.27,-.51,-.135,-.35,.436];
    const speed=[.118,-.099,.09,.086,-.082,.076,.048];
    function orb(i,x,y,r,clock,mx=0,my=0,focus=0,opacity=1,turn=0,exposure=1){
      const [w,h]=screen;
      const ring=i===5||i===6,main=i===6;
      const n=Math.round((small?620:main?25000:2600)*[1,.76,.54][level]);
      const cx=x*scale,cy=h-y*scale,radius=r*scale;
      const pad=radius*(main?2.06:ring?1.9:1.5);
      if(radius<=0||cx+pad<0||cx-pad>w||cy+pad<0||cy-pad>h)return;
      const yaw=speed[i]*clock+.23*mx+turn;
      const pitch=(main?.221:i===5?.256:.25)+my*(ring?.074:.19)+Math.sin(clock*.23+i)*.013;
      const roll=tilt[i]+.041*mx+.025*my;
      function common(shader){
        const u=use(shader);
        gl.uniform1i(u.kind,i);gl.uniform1i(u.stone,0);gl.uniform1f(u.exposure,exposure);
        gl.uniform3f(u.body,cx,cy,radius);gl.uniform3f(u.angles,yaw,pitch,roll);
        gl.uniform2f(u.cursor,mx,my);gl.uniform1f(u.focus,focus);
        gl.uniform1f(u.clock,clock);gl.uniform1f(u.opacity,opacity);gl.uniform1f(u.pixel,scale);
        return u;
      }
      gl.bindTexture(gl.TEXTURE_2D,materials[i]);
      const reach=ring?pad*.73:pad;
      gl.viewport(Math.floor(cx-pad),Math.floor(cy-reach),Math.ceil(pad*2)+1,Math.ceil(reach*2)+1);
      common(world);gl.drawArrays(gl.TRIANGLES,0,3);
      gl.viewport(0,0,w,h);
      if(!exposure)return;
      const u=common(grains);gl.uniform1f(u.opacity,opacity*exposure);gl.uniform2f(u.viewportPx,w,h);gl.uniform1i(u.surfaceCount,n);
      gl.drawArrays(gl.POINTS,0,n+(ring?(small?340:main?10600:1400):0));
    }
    function rebuild(){
      try{build()}
      catch(error){ready=false;console.warn(error.message)}
    }
    canvas.addEventListener('webglcontextlost',e=>{
      e.preventDefault();cancelAnimationFrame(pending);pending=0;ready=false;api.change?.(false);
    });
    canvas.addEventListener('webglcontextrestored',()=>{rebuild();if(!pending)api.change?.(ready)});
    const api={size,start,haze,nebula,orb,budget,change:null,get ready(){return ready},get pending(){return !!pending},get level(){return level}};
    rebuild();
    return ready||pending?api:null;
  }
  return {create};
})();
