// The title bay is built in world units. No image maps or pre-rendered sky.
window.MistHaven = (scene) => {
  const T=THREE, pi=Math.PI, sin=Math.sin, cos=Math.cos;
  let r=77;
  const rand=()=> (r=r*16807%2147483647)/2147483647;
  const moon=new T.Vector3(.32,.154,-1).normalize();
  const unis={time:{value:0},luna:{value:moon}};
  const glsl=`
    uniform float time;
    uniform vec3 luna;
    varying vec3 W;
    float hash(vec2 p){ vec3 h=fract(p.xyx*.1031);h+=dot(h,h.yzx+31.52);return fract((h.x+h.y)*h.z); }
    float n(vec2 p) {
      vec2 i=floor(p),u=fract(p); u=u*u*(3.-2.*u);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
    }
    float cloud(vec2 p){return n(p)*.5+n(p*2.2)*.25+n(p*4.6)*.15+n(p*9.7)*.07+n(p*18.8)*.03;}
  `;
  function shader(geo,fs){
    const m=new T.Mesh(geo,new T.ShaderMaterial({uniforms:unis,side:T.DoubleSide,
      vertexShader:`varying vec3 W;void main(){vec4 w=modelMatrix*vec4(position,1.);W=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader:glsl+`void main(){vec3 d=normalize(W-cameraPosition);`+fs+`
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`}));
    scene.add(m);return m;
  }
  shader(new T.SphereGeometry(142,40,32),`
    float h=max(d.y,0.);
    vec2 p=d.xy / max(-d.z,.1);
    float dist=distance(d,luna);
    vec3 col=mix(vec3(.035,.145,.195),vec3(.002,.009,.035),smoothstep(.0,.33,h));
    col+=vec3(.25,.43,.44)*exp(-h*19.)+vec3(.20,.46,.41)*exp(-dist*7.);
    vec2 star=p*185.;
    col+=pow(hash(floor(star)),70.)*smoothstep(.23,0.,length(fract(star)-.5))*.66;
    float a=atan(d.y-luna.y,d.x-luna.x);
    col+=vec3(.65,.76,.58)*exp(-dist*19.);
    col+=.34*(1.-smoothstep(.00015,.0006,abs(dist-.105)));
    col+=.17*step(.92,cos(a*96.))*(1.-smoothstep(.002,.003,abs(dist-.101)));
    float disk=1.-smoothstep(.082,.083,dist);
    col=mix(col,vec3(1.,.91,.64)+.16*cloud(p*88.),disk);
    float clouds=cloud(p*vec2(4.,23.)+vec2(time*.007,0.))+.07*sin(p.x*10.+p.y*25.);
    col=mix(col,vec3(.035,.11,.135)+vec3(.11,.27,.29)*exp(-dist*5.),smoothstep(.44,.83,clouds)*.8);
    col+=.09*smoothstep(.30,.61,clouds)*(1.-smoothstep(.61,.77,clouds))*(1.-disk);
  `);
  let seaGeo=new T.PlaneGeometry(180,166,180,138);seaGeo.rotateX(-pi/2);
  const sea=shader(seaGeo,`
    float z=max(0.,cameraPosition.z-W.z);
    vec2 p=W.xz;
    float shade=cloud(p*vec2(.23,2.4)+vec2(.08,-.45)*time);
    float bright=n(vec2(p.x*.88+time*.31,p.y*6.+shade*8.-time*.55));
    float glitter=pow(max(0.,bright*.61+shade*.62),5.);
    float lane=exp(-abs(d.x-luna.x+(shade-.5)*.35)*17.);
    float gold=exp(-abs(d.x-.14+(bright-.5)*.085)*32.)*smoothstep(17.,10.,z);
    vec3 col=mix(vec3(.002,.018,.035),vec3(.013,.148,.17),shade);
    col+=vec3(.10,.52,.54)*glitter*.60;
    col+=vec3(.8,.9,.67)*lane*(.04+glitter*1.95);
    col+=vec3(.86,.42,.11)*gold*(.08+glitter*1.6);
    col=mix(col,vec3(.25,.47,.51),smoothstep(14.,75.,z)*.8);
  `);
  sea.position.z=-56;
  scene.fog=new T.FogExp2(0x77b4c3,.023);
  scene.add(new T.HemisphereLight(0xddefff,0x365869,1.28));
  const sun=new T.DirectionalLight(0xffefcb,2.05);sun.position.set(8,7,-5);scene.add(sun);
  const fill=new T.DirectionalLight(0x7cd1ee,1);fill.position.set(-6,3,4);scene.add(fill);
  const materials=new Map();
  const mat=(color,lit=true)=>{
    const key=color+'-'+lit;
    if(!materials.has(key)) materials.set(key,lit?new T.MeshStandardMaterial({color,flatShading:true}):new T.MeshBasicMaterial({color}));
    return materials.get(key);
  };
  function obj(par,geo,x,y,z,c,lit=true){
    const m=new T.Mesh(geo,mat(c,lit));m.position.set(x,y,z);par.add(m);return m;
  }
  const g=(par,x,y,z)=>{const o=new T.Group();o.position.set(x,y,z);par.add(o);return o};
  const tube=(par,x,y,z,a,b,h,c,seg=9,l=true)=>obj(par,new T.CylinderGeometry(a,b,h,seg),x,y,z,c,l);
  const box=(par,x,y,z,a,b,h,c,l=true)=>obj(par,new T.BoxGeometry(a,b,h),x,y,z,c,l);
  function line(par,u,v,rad,c){
    let a=new T.Vector3(...u),b=new T.Vector3(...v),o=tube(par,...a.clone().lerp(b,.5).toArray(),rad,rad,a.distanceTo(b),c,5);
    o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.sub(a).normalize());return o;
  }
  const rock=new T.DodecahedronGeometry(1,0);
  function cliff(x,y,z,w,h,d,cl=0x102532){
    const a=obj(scene,rock,x,y,z,cl);a.scale.set(w,h,d);a.rotation.set(.1*rand(),2*rand(),(rand()-.5)*.5);return a;
  }
  for(let j=0;j<3;j++)for(let i=-9;i<=10;i++){
    const x=i*4.1+rand()*2,z=-17-12*j;
    const h=(2+rand()*8)*(Math.abs(x/(16-z)-.26)<.19?.36:.89);
    cliff(x,-.35,z,3+rand()*5,h,4,0x0e2530);
  }
  // Stacked basalt spire, projecting lip, copper lighthouse with a working lantern.
  for(let i=0;i<34;i++){
    let x=8.55+rand()*7,z=-4+rand()*4;
    cliff(x,.1,z,.68+rand()*1.75,1.1+4.3*rand()+.17*(x-9),1.4+rand()*.9,i%2?0x0c2631:0x1a3441);
  }
  cliff(9.55,.21,-2.65,2.15,5.1,2.25);cliff(8.97,4,-2.53,1.92,.62,1.69);
  for(let i=0;i<21;i++){
    const h=1+rand()*2.7;
    tube(scene,10+rand()*4,4.5+h*.35,-2-rand()*3,.02,.18* h,h,0x0c3036,5);
  }
  const lamp=g(scene,8.72,4.06,-2.48),gold=0xd09951, ink=0x142435;
  lamp.scale.setScalar(.77);
  tube(lamp,0,1.45,0,.46,.86,3.6,0xd1c49d,10);
  for(let k=0;k<3;k++)tube(lamp,0,.92+1.04*k,0,.767-.12*k,.79-.12*k,.115,ink,10);
  for(let k=0;k<3;k++)box(lamp,-.16,1+k*.86,.78-k*.104,.135,.29,.1,0xffdf86,false);
  tube(lamp,0,3.37,0,.86,.46,.32,ink);
  tube(lamp,0,3.56,0,.87,.87,.09,gold);
  tube(lamp,0,4.01,0,.44,.44,.86,0xffec9b,10,false);
  for(let i=0;i<8;i++)tube(lamp,.49*cos(pi*i/4),4,.49*sin(pi*i/4),.042,.042,1,ink,5);
  tube(lamp,0,4.66,0,.01,.84,.64,ink);tube(lamp,0,5.13,0,.012,.094,.66,gold);
  const light=new T.PointLight(0xffae42,8,6);light.position.set(-.7,4,.85);lamp.add(light);
  const ray=obj(lamp,new T.ConeGeometry(1.46,14,24,1,true),0,4,0,gold);
  ray.geometry.translate(0,-7,0);ray.rotation.z=-pi/2;
  ray.material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:'varying vec2 U;void main(){U=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 U;void main(){gl_FragColor=vec4(1.,.82,.44,.15*pow(U.y,1.5));}'});
  for(let i=0;i<16;i++)cliff(-12+rand()*4,0,-3+rand()*10,1.25,1+rand()*4.4,2);
  for(let i=0;i<16;i++)cliff(4.6+rand()*9,-.25,-.3+rand()*3,.5+rand(),.29+.7*rand(),1.1);
  // Sailing cutter. Triangulated, wind-filled canvas and taut rigging.
  const boat=g(scene,2.55,.08,3.5), hull=0x122433;
  boat.rotation.y=-.32;
  for(const [y,a,b,h,c] of [[.11,1.4,1.08,.48,hull],[.36,1.49,1.37,.09,gold],[.46,1.5,1.45,.15,ink],[.55,1.54,1.52,.036,0xde9e44]])
    tube(boat,0,y,0,a,b,h,c,10).scale.z=.37;
  line(boat,[-1,.32,0],[-2.15,.92,0],.035,ink);
  line(boat,[.08,.22,0],[.08,3.47,0],.048,ink);
  line(boat,[.06,3.24,0],[-2.1,.88,0],.012,ink);
  line(boat,[.06,3.24,0],[1.28,.47,0],.011,ink);
  line(boat,[.04,2.88,0],[1.09,3.12,0],.03,ink);
  line(boat,[.0,.86,0],[1.39,1.05,0],.03,ink);
  function sail(points,colors) {
    const pts=[],ix=[],cols=[];
    for(let row=0;row<8;row++)for(let k=0;k<6;k++){
      const u=k/5,v=row/7;
      for(let i=0;i<2;i++)pts.push((points[0][i]*(1-u)+points[1][i]*u)*(1-v)+(points[2][i]*(1-u)+points[3][i]*u)*v-.12*sin(pi*v));
      pts.push(.06+.35*sin(pi*u)*(.7+.3*sin(pi*v)));
      const clr=new T.Color(colors[row%2]);cols.push(clr.r,clr.g,clr.b);
      if(k&&row){let j=row*6+k;ix.push(j-7,j-6,j,j-7,j,j-1)}
    }
    const geo=new T.BufferGeometry();geo.setIndex(ix);geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setAttribute('color',new T.Float32BufferAttribute(cols,3));geo.computeVertexNormals();
    boat.add(new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide})));
  }
  sail([[.14,.92],[1.35,1.08],[.14,2.84],[.96,3.03]],[0xdb531d,0xf69442]);
  sail([[-1.65,.91],[-.05,.9],[-.01,3.05],[0,3.05]],[0xf7bd62,0xe0792a]);
  sail([[.1,3.16],[.91,3.29],[.1,3.52],[.91,3.27]],[0xc83f18,0xf8aa33]);
  for(let i=-2;i<=2;i++)box(boat,i*.36,.235,.49-.029*i*i,.082,.092,.05,0xffca70,false);
  box(boat,1,.73,.14,.17,.27,.2,0xffe3a4,false);
  let wick=new T.PointLight(0xff7f28,2,3.1);wick.position.set(.6,1,.6);boat.add(wick);
  const gulls=[];
  for(let i=0;i<7;i++){
    const b=g(scene,0,0,0);gulls.push(b);
    for(const s of [-1,1]){let wing=box(b,0,0,0,.18,.02,.045,ink);wing.geometry.translate(s*.09,0,0)}
  }
  return {update(t){
    unis.time.value=t;
    boat.position.y=.09+.045*cos(t*1.64);boat.rotation.z=.032*sin(t*1.4);
    boat.rotation.x=.045*sin(t*1.28+.2);boat.position.x=2.6+.28*sin(t*.2);
    ray.rotation.x=0;ray.rotation.order='YXZ';ray.rotation.y=.5+.6*sin(t*.43);
    for(const [i,b] of gulls.entries()){
      b.position.set(2+sin(.12*t+i*.48)*3.25,5.1+.57*sin(i*2.7+t*.5),-1.2-i*.52);
      b.children[0].rotation.z=-.24+.4*cos(t*4+i);b.children[1].rotation.z=-b.children[0].rotation.z;
    }
  }};
};
