'use strict';
// Mathematical models for the card plates. Each plate is an independent
// surface in world coordinates. One depth-buffered renderer is shared between
// neighboring prints and the live model in the viewfinder.
const Specimens=(()=>{
  const {sin,cos,PI,pow,sqrt,abs}=Math,TAU=PI*2;
  const palettes=[
    ['#abdafa','#deaf89','#1d354b'],['#e6bc96','#93c9dc','#342b2a'],
    ['#bcb9ee','#9acccc','#252c44'],['#99decd','#e5c294','#143839'],
    ['#f0cf94','#e7a09e','#352a24'],['#d9b8e4','#91c2e1','#352944'],
    ['#8ec8ef','#f6c8a7','#1c3049'],['#d7dfed','#8dbccd','#283541'],
    ['#efa6a3','#e0c589','#43292e'],['#abd6c4','#8aafe0','#1b343c'],
    ['#a0b8ed','#eec0cc','#262c47'],['#e0dcc3','#e5866e','#333030']
  ];
  const vec=hex=>[1,3,5].map(j=>parseInt(hex.slice(j,j+2),16)/255);
  function plan(lesson){
    // IDs seed small variations. Course order distributes the major silhouettes
    // and pigments even if IDs come from an external/nonsequential catalogue.
    const s=lesson.order,batch=Math.floor(s/12),slot=s%42;
    const model=slot>=36?slot-24:slot%12;
    const rnd=Observatory.noise(Math.imul(lesson.id,1597334677)^93127);
    const [paper,metal,ground]=palettes[(slot+batch*5)%palettes.length];
    return {id:lesson.id,model,variant:batch%3,phase:rnd()*TAU,direction:rnd()>.5?1:-1,
      pitch:.42+rnd()*.38,yaw:-.42+rnd()*.76,roll:(rnd()-.5)*1.31,
      paper,metal,ground,primary:vec(paper),accent:vec(metal)};
  }
  function rotate([x,y,z],ax,ay,az){
    const p=y*cos(ax)-z*sin(ax),q=z*cos(ax)+y*sin(ax);
    const u=x*cos(ay)+q*sin(ay),v=q*cos(ay)-x*sin(ay);
    return [u*cos(az)-p*sin(az),p*cos(az)+u*sin(az),v];
  }
  function shape(spec){
    const {model:f,variant:v,phase:s,direction:sign}=spec;
    const vertices=[],indices=[],surfaces=[];
    let extent=0;
    function grid(n,m,ticks,point){
      const start=vertices.length/9,base=n+1;
      for(let j=0;j<=m;j++){
        for(let i=0;i<=n;i++){
          const u=i/n,t=j/m;
          const [x,y,z,mix=.1,occlusion=1]=point(u,t);
          if(!Number.isFinite(x+y+z))throw Error('Invalid geometry');
          extent=Math.max(extent,x*x+y*y+z*z);
          vertices.push(x,y,z,0,0,0,t*ticks,mix,occlusion);
          if(i<n&&j<m){
            const a=start+j*base+i,b=a+base;
            indices.push(a,b,a+1,a+1,b,b+1);
          }
        }
      }
      // A shared, smooth normal for each point. The edge conditions also work
      // on open ribbons, rolled sheets and non-orientable bands.
      for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
        const a=(start+j*base+i)*9;
        const L=i===0?a:a-9,R=i===n?a:a+9,U=j===0?a:a-base*9,D=j===m?a:a+base*9;
        const x=vertices[R]-vertices[L],y=vertices[R+1]-vertices[L+1],z=vertices[R+2]-vertices[L+2];
        const p=vertices[D]-vertices[U],q=vertices[D+1]-vertices[U+1],r=vertices[D+2]-vertices[U+2];
        const nx=y*r-z*q,ny=z*p-x*r,nz=x*q-y*p;
        const length=Math.sqrt(nx*nx+ny*ny+nz*nz)||1;
        vertices[a+3]=nx/length;vertices[a+4]=ny/length;vertices[a+5]=nz/length;
      }
      surfaces.push({start,n,m});
    }
    // A tube swept along a space curve in its moving frame.
    function spindle(fn,radius,color,turns=1){
      const unit=([x,y,z])=>{const k=1/Math.sqrt(x*x+y*y+z*z);return [x*k,y*k,z*k]};
      const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
      const n=256,m=38,frames=[];
      for(let j=0;j<=n;j++){
        const t=j/n*TAU,center=fn(t),next=fn(t+.001),prev=fn(t-.001);
        const axis=unit(next.map((v,k)=>v-prev[k]));
        const right=unit(cross(axis,[0,0,1])),up=cross(axis,right);
        frames.push({center,right,up,t});
      }
      grid(n,m,42,(u,h)=>{
        const {center,right,up,t}=frames[Math.round(u*n)];
        const a=TAU*h+turns*t,rad=radius*(.97+.05*sin(3*t+s)+.04*sin(8*a+t));
        const xyz=center.map((k,i)=>k+rad*(right[i]*cos(a)+up[i]*sin(a)));
        return [...xyz,color??(.23+.26*cos(2*t+s)),.94+.06*cos(a)];
      });
    }
    if(f===12){
      // Alternating interfaces of two linked, fluted pipes.
      for(let k=0;k<2;k++)spindle(t=>{
        const a=t+k*PI,r=.735+.08*cos(4*t);
        return rotate([r*cos(a)+.285*sign,.87*r*sin(a),.212*sin(2*t+s)],k*PI*.46,0,k*PI);
      },.162,k*.87,2);
    }else if(f===13){
      // Rounded rectangular frames, suspended about the same axis.
      const curve=q=>Math.sign(q)*pow(abs(q),.41);
      for(let k=0;k<10;k++)grid(100,10,5,(u,h)=>{
        const a=u*TAU,r=.898+.109*h,t=k/9;
        return [...rotate([r*curve(cos(a)),r*curve(sin(a)),1.35*(t-.5)+.053*h],0,.29,(t-.5)*.86*sign),.08+.83*t,.76+.24*h];
      });
    }else if(f===14){
      // Resonator. Its folded shell opens around a smaller rotating core.
      for(let k=0;k<2;k++)grid(180,48,34,(u,h)=>{
        const a=u*TAU,b=PI*(k*.56+.44*h),r=1+.1*cos(8*a)*sin(b)**2;
        return [r*sin(b)*cos(a),r*sin(b)*sin(a),r*cos(b),k?.04:.84,.84+.14*cos(a*8)];
      });
      grid(82,30,22,(u,h)=>[.612*cos(TAU*u)*sin(h*PI),.612*sin(TAU*u)*sin(h*PI),.612*cos(h*PI),.43,1]);
    }else if(f===15){
      // A sheaf of slanted lenses.
      for(let k=0;k<16;k++)grid(72,7,4,(u,h)=>{
        const a=u*TAU,b=k/15,scale=.35+.59*sin(PI*(.085+b*.83));
        const r=scale*(.75+h*.26);
        return [...rotate([r*cos(a),r*sin(a),1.65*(b-.5)+.09*cos(3*a+s)],.38*sin(PI*b),.24*sin(TAU*b),.76*b),.17+.65*sin(PI*b)**2,.77+.23*h];
      });
    }else if(f===16){
      // Fine radial flutes, with highlights carried around a double fold.
      grid(256,48,44,(u,h)=>{
        const a=u*TAU,b=TAU*h+3*a;
        const fold=.27+.089*sin(7*a+3*b+s),r=.73+fold*cos(b);
        return [r*cos(a),r*sin(a),fold*sin(b)+.23*sin(3*a),.12+.59*cos(b*.5)**2,.86+.14*cos(b)];
      });
    }else if(f===17){
      // Aperture with an inner opening and twelve folded vanes.
      for(let k=0;k<12;k++)grid(56,14,12,(u,h)=>{
        const theta=TAU*k/12+u*.92+h*.39,r=.31+u*.72+.038*h;
        const z=.36*sin(u*PI+.42*h)+.27*(h-.5)+.21*cos(3*theta+s);
        return [r*cos(theta),r*sin(theta),z,k%3===0?.72:.077,.58+.42*h];
      });
    }else if(f===0){
      // Pair of complementary, fluted bands.
      for(let k=0;k<2;k++)grid(196,32,26,(u,h)=>{
        const a=u*TAU,fold=(v+1.)*a+k*PI;
        const span=.047+h*.493,ruffle=1+.06*sin((9+v)*a)*h*h;
        const r=.835+cos(fold)*span*ruffle+.086*sin(3*a);
        return [r*cos(a),r*sin(a),span*sin(fold)+.285*sin(a*3+.43),k?.95:.025,.66+.34*sqrt(h)];
      });
    }else if(f===1){
      const p=[2,2,3][v],q=[3,5,4][v];
      spindle(t=>[(.87+.347*cos(q*t))*cos(p*t),(.87+.347*cos(q*t))*sin(p*t),.434*sin(q*t)],v?.163:.217,null,2);
    }else if(f===2){
      const count=12+v*4;
      for(let k=0;k<count;k++)grid(64,9,4,(u,h)=>{
        const b=k/(count-1),a=u*TAU;
        const r=(.62+.24*sin(b*PI)+.122*sin(3*a+v*b*6))*(.78+h*.22);
        const z=1.36*(b-.5)+.23*cos((2+v)*a+b*4+s);
        return [r*cos(a),r*sin(a),z,b*b,.75+.25*h];
      });
    }else if(f===3){
      grid(216,46,44,(u,h)=>{
        const a=u*TAU,b=sin(a*(5+v)+s),t=.15+h*.82;
        const r=t*(.91+.164*b*h)+.14*sin(t*PI);
        return [r*cos(a),r*sin(a),.5*cos(t*5.+.64*b)+.15*cos((5+v)*a)*h,.08+.75*pow(1-h,3),.62+.38*h];
      });
    }else if(f===4){
      grid(192,52,53,(u,h)=>{
        const a=u*TAU*(2.25+.35*v),b=h*TAU;
        const grow=pow(.19+.81*u,1.26);
        const r=grow*(.78+.322*cos(b)+.047*sin(b*10+2*a));
        return [r*cos(a),r*sin(a),1.48*(u-.61)+.37*grow*sin(b),.16+.75*u*u,.79+.21*cos(b)];
      });
    }else if(f===5){
      for(let k=0;k<3;k++)grid(144,19,14,(u,h)=>{
        const t=u*TAU,a=k*TAU/3+v*.23,width=h-.5,r=.88+.17*cos(2*t+k)+.28*width;
        return [...rotate([r*cos(t),r*sin(t),.32*width+.22*sin((2+v)*t+s)],.75,.31,a),k===1?.82:.07,.81+.19*sin(h*PI)];
      });
    }else if(f===6){
      // Folded logarithmic fans around a common axis.
      const blades=7+v*3;
      for(let k=0;k<blades;k++)grid(48,14,9,(u,h)=>{
        const t=k*TAU/blades+u*1.68+h*TAU*.54/blades;
        const r=.13+.96*sin(u*1.89),z=-.43+.69*u+.38*h*sin(u*PI);
        return [r*cos(t),r*sin(t),z+.23*cos(t*(2+v)),k%3?.16:.79,.63+.37*h];
      });
    }else if(f===7){
      for(let k=0;k<2+v;k++){
        const a=TAU*k/(2+v);
        spindle(t=>[(.75+.213*cos(3*t+a))*cos(t),(.75+.213*cos(3*t+a))*sin(t),.38*sin(3*t+a)],.126,k%2?.93:.02,1);
      }
    }else if(f===8){
      const bands=21+4*v;
      for(let k=0;k<bands;k++)grid(76,6,3,(u,h)=>{
        const b=(k+h*.67)/bands;
        const angle=b*PI+.44*s;
        const t=TAU*u,r=.74+.12*cos((2+v)*t);
        return [...rotate([.62*r*cos(t)+.35,r*sin(t),.38*(b-.5)],angle*1.28,.22,angle*1.83),b,.6+.4*h];
      });
    }else if(f===9){
      grid(196,50,51,(u,h)=>{
        const a=u*TAU,phi=(h*.996+.002)*PI;
        const r=.82+.19*cos((4+v)*a+4*phi+s)*sin(phi)**2+.12*sin(9*phi);
        return [r*sin(phi)*cos(a),r*sin(phi)*sin(a),r*cos(phi),.25+.22*cos(a*4+phi),.85+.15*sin(phi)];
      });
    }else if(f===10){
      for(let k=0;k<3;k++)grid(96,22,16,(u,h)=>{
        const t=(u-.5)*TAU*.8+k*TAU/3,r=.41+.64*h;
        return [r*cos(t),r*sin(t),.61*(u-.5)+.38*sin(t*(v+1)+s)*h+.19*cos(h*PI),.45*k,.73+.27*h];
      });
    }else{
      // Enneper-like sheets with independently pleated edges.
      const n=v+2;
      grid(196,52,52,(u,h)=>{
        const t=u*TAU,r=.05+1.22*h;
        const a=(2*n-1)*t,roll=pow(r,2*n-1)/(2*n-1);
        return [r*cos(t)-roll*cos(a),r*sin(t)+roll*sin(a),2*pow(r,n)*cos(n*t)/n+.057*sin(13*t)*h,.059+.87*pow(h,5),.7+.3*h];
      });
    }
    return {data:new Float32Array(vertices),index:new Uint16Array(indices),surfaces,scale:1/sqrt(extent),spec};
  }
  const vs=`#version 300 es
  precision highp float;
  layout(location=0) in vec3 position;
  layout(location=1) in vec3 normal;
  layout(location=2) in vec3 ink;
  uniform vec3 pose;
  uniform float scale;
  out vec3 N,plate,point;
  mat2 rotate(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
  vec3 view(vec3 v){
    v.yz=rotate(pose.x)*v.yz;
    v.xz=rotate(-pose.y)*v.xz;
    v.xy=rotate(pose.z)*v.xy;
    return v;
  }
  void main(){
    point=view(position)*scale;
    N=view(normal);
    plate=ink;
    gl_Position=vec4(point.xy*.965,-point.z*.6,1.-.156*point.z);
  }`;
  const fs=`#version 300 es
  precision highp float;
  in vec3 N,plate,point;
  uniform vec3 primary,accent;
  out vec4 color;
  float noise(vec2 p){return fract(52.982*((fract(dot(p.xy,vec2(.06711,.005837))))));}
  void main(){
    vec3 normal=normalize(N);
    if(normal.z<0.)normal=-normal;
    vec3 light=normalize(vec3(-.72,.94,.66));
    float diffuse=dot(normal,light);
    float rim=pow(1.-abs(normal.z),2.);
    float side=dot(normal,normalize(vec3(.73,-.42,.12)));
    float depth=smoothstep(-.82,.85,point.z);
    float tone=clamp(plate.y+.19*(1.-depth),0.,1.);
    vec3 tint=mix(primary,accent,tone);
    float fibre=clamp(fwidth(plate.x),.0001,20.);
    float density=1.-smoothstep(.02,.28,abs(fract(plate.x)-.5));
    float hatch=mix(density,.25,smoothstep(.33,1.3,fibre));
    float lum=.20+.85*pow(max(0.,diffuse+.04),.84)+.20*max(0.,side);
    vec3 pigment=tint*lum*(.97-.51*hatch);
    pigment+=vec3(1.,.97,.92)*(.129*hatch+.137*max(0.,diffuse));
    pigment+=accent*pow(max(0.,side),2.)*.17;
    pigment+=mix(primary,vec3(1.),.48)*(.45+.14*side)*rim;
    pigment*=plate.z*(.65+.42*depth);
    pigment+=vec3(.026,.04,.065)+.059*(noise(gl_FragCoord.xy)-.5);
    color=vec4(pigment,1.);
  }`;
  let canvas,gl,program,locations,buffers,lost=false;
  function init(){
    if(canvas)return;
    canvas=document.createElement('canvas');
    canvas.className='livePrint';canvas.setAttribute('aria-hidden','true');
    gl=canvas.getContext('webgl2',{alpha:true,depth:true,antialias:true,powerPreference:'low-power'});
    if(!gl)return;
    function compile(){
      program=gl.createProgram();
      for(const [kind,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
        const shader=gl.createShader(kind);
        gl.shaderSource(shader,source);gl.compileShader(shader);
        gl.attachShader(program,shader);gl.deleteShader(shader);
      }
      gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
        console.warn(gl.getProgramInfoLog(program));lost=true;return;
      }
      locations=Object.fromEntries(['pose','scale','primary','accent'].map(k=>[k,gl.getUniformLocation(program,k)]));
      buffers=[gl.createBuffer(),gl.createBuffer()];
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER,buffers[0]);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffers[1]);
      for(let j=0;j<3;j++){
        gl.enableVertexAttribArray(j);gl.vertexAttribPointer(j,3,gl.FLOAT,false,36,j*12);
      }
      gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
      gl.clearColor(0,0,0,0);lost=false;
    }
    canvas.addEventListener('webglcontextlost',ev=>{ev.preventDefault();lost=true;canvas.remove()});
    canvas.addEventListener('webglcontextrestored',compile);
    compile();
  }
  function attitude(model,t,mx,my){
    const q=model.spec;
    return [q.pitch+my*.15+.16*sin(t*.34),q.yaw+q.direction*(.09*t+.13*mx),q.roll+.09*sin(.21*t)];
  }
  // The same mesh is visible as a pen-and-ink projection when WebGL is off.
  function engraving(ctx,mesh,pose){
    const {data,surfaces,spec}=mesh,R=ctx.canvas.width/2;
    ctx.clearRect(0,0,2*R,2*R);
    const strokes=[];
    for(const {start,n,m} of surfaces){
      for(let j=0;j<=m;j++){
        const path=new Path2D();
        let z=0;
        for(let i=0;i<=n;i++){
          const k=(start+j*(n+1)+i)*9;
          const [a,b,c]=rotate([data[k],data[k+1],data[k+2]],...pose);
          const scale=mesh.scale*.965*R/(1-c*mesh.scale*.156);
          if(i)path.lineTo(R+a*scale,R-b*scale);else path.moveTo(R+a*scale,R-b*scale);
          z+=c;
        }
        strokes.push({path,depth:z*mesh.scale/(n+1),pigment:data[(start+j*(n+1))*9+7]});
      }
    }
    ctx.lineWidth=Math.max(1,R*.0043);
    strokes.sort((a,b)=>a.depth-b.depth);
    for(const {path,depth,pigment} of strokes){
      ctx.strokeStyle=pigment>.53?spec.metal:spec.paper;
      ctx.globalAlpha=clamp(.63+.58*depth,.13,1);ctx.stroke(path);
    }
    ctx.globalAlpha=1;
  }
  function studio(){
    init();
    let uploaded=null;
    const models=new Map();
    function mesh(spec){
      if(!models.has(spec.id)){
        if(models.size>=10)models.delete(models.keys().next().value);
        models.set(spec.id,shape(spec));
      }
      return models.get(spec.id);
    }
    function draw(target,spec,t=0,mx=0,my=0,live=false){
      const model=mesh(spec),pose=attitude(model,t,mx,my);
      if(!gl||lost||gl.isContextLost()){
        if(live||!target.dataset.etched){
          engraving(target.getContext('2d'),model,pose);
          target.dataset.etched='true';
        }
        return;
      }
      const size=target.width;
      if(canvas.width!==size){
        canvas.width=canvas.height=size;gl.viewport(0,0,size,size);
      }
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      if(uploaded!==model||model.context!==buffers){
        gl.bufferData(gl.ARRAY_BUFFER,model.data,gl.DYNAMIC_DRAW);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,model.index,gl.DYNAMIC_DRAW);
        gl.uniform1f(locations.scale,model.scale);
        gl.uniform3fv(locations.primary,spec.primary);
        gl.uniform3fv(locations.accent,spec.accent);
        model.context=buffers;uploaded=model;
      }
      gl.uniform3fv(locations.pose,pose);
      gl.drawElements(gl.TRIANGLES,model.index.length,gl.UNSIGNED_SHORT,0);
      if(live){
        if(canvas.parentElement!==target.parentElement)target.after(canvas);
      }else{
        const ctx=target.getContext('2d');
        ctx.clearRect(0,0,size,size);ctx.drawImage(canvas,0,0);
      }
    }
    function freeze(){
      if(!canvas.parentElement)return;
      const el=canvas.previousElementSibling;
      if(el&&gl&&!lost&&uploaded)draw(el,uploaded.spec,...(lastPose||[0,0,0]));
      canvas.remove();
    }
    let lastPose;
    return {
      print:draw,
      moving:(target,spec,t,mx,my)=>{
        lastPose=[t,mx,my];draw(target,spec,t,mx,my,true);
      },
      freeze,
      close(){canvas.remove();models.clear();uploaded=null},
      get supported(){return !!gl&&!lost}
    };
  }
  return {plan,studio};
})();
