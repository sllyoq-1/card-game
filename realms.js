// Five stages made of triangular geometry. No artwork, bitmaps or network requests.
// One terrain batch, one luminous batch, and a few independent moving batches per stage.
(() => {
  'use strict';
  const TAU = Math.PI * 2;
  const { sin, cos, sqrt, abs, PI } = Math;
  const plus = (p,q) => p.map((v,i)=>v+q[i]);
  const polar = (x,y,z,r,a) => [x+cos(a)*r,y,z+sin(a)*r];
  const mul = (col,f) => col.map(v=>v*f);
  const color = hex => Array.isArray(hex) ? hex : new THREE.Color(hex).toArray();
  const blend = (a,b,u) => a.map((c,i)=>c+(b[i]-c)*u);

  // Geometry is assembled in world space, with separate, flat-shaded faces.
  class Batch {
    constructor() { this.p=[]; this.c=[]; }
    tri(a,b,c,col,c2=col,c3=col) {
      this.p.push(...a,...b,...c);
      this.c.push(...color(col),...color(c2),...color(c3));
    }
    quad(a,b,c,d,col,end=col) {
      this.tri(a,b,c,col,col,end);
      this.tri(c,d,a,end,end,col);
    }
    // Generalized prism, oriented along an arbitrary line.
    pole(a,b,r,R,col,n=7,end=col) {
      const dir = new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a));
      if(dir.lengthSq()<1e-8)return;
      dir.normalize();
      const x = new THREE.Vector3(0,1,0);
      if(abs(dir.y)>.98)x.set(0,0,1);
      x.cross(dir).normalize();
      const z = new THREE.Vector3().crossVectors(dir,x);
      const point=(p,rad,i)=>p.map((v,k)=>v+rad*(cos(TAU*i/n)*x.getComponent(k)+sin(TAU*i/n)*z.getComponent(k)));
      let p=point(a,r,0), q=point(b,R,0);
      for(let i=1;i<=n;i++){
        const pp=point(a,r,i),qq=point(b,R,i);
        if (r) this.tri(a,pp,p,col);
        if (R) this.tri(b,q,qq,end);
        if (r) this.tri(p,pp,q,col,col,end);
        if (R) this.tri(pp,qq,q,col,end,end);
        p=pp; q=qq;
      }
    }
    cyl(x,y,z,h,r,R,col,n=8,end=col) { this.pole([x,y,z],[x,y+h,z],r,R,col,n,end); }
    line(a,b,r,col,n=4) { this.pole(a,b,r,r,col,n); }
    box(x,y,z,w,h,d,col,rot=0,top=col) {
      const pt=(u,v)=>[x+w*u*cos(rot)-d*v*sin(rot), y-h/2, z+d*v*cos(rot)+w*u*sin(rot)];
      const p=[pt(-.5,-.5),pt(.5,-.5),pt(.5,.5),pt(-.5,.5)], q=p.map(v=>plus(v,[0,h,0]));
      this.quad(...p,col);
      this.quad(...q,top);
      for(let i=0;i<4;i++)this.quad(p[i],p[(i+1)%4],q[(i+1)%4],q[i],col,top);
    }
    ring(x,y,z,r,w,c,n=56,start=0,span=TAU,stretch=1) {
      const p=(i,R)=>[x+cos(start+span*i/n)*R,y,z+stretch*sin(start+span*i/n)*R];
      for(let i=0;i<n;i++)this.quad(p(i,r),p(i+1,r),p(i+1,r+w),p(i,r+w),c);
    }
    mount(parent,material) {
      if(!this.p.length)return null;
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));
      geo.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));
      geo.computeVertexNormals();
      const obj=new THREE.Mesh(geo,material);
      parent.add(obj);
      this.c=[]; this.p=[];
      return obj;
    }
  }

  // Environment colors are in sRGB, shaders receive linear colors.
  // zenith, haze, horizon, fog, fill, bounce, key, rim, deep water, surface, glint
  const palettes = [
    [0x071440,0x276498,0x9de9e7,0x569abc,0xbcddff,0x626e91,0xffe1b9,0x53f6ff,0x082745,0x16899c,0xbeffff],
    [0x351939,0xa93b38,0xffb362,0xca6850,0xffdbb8,0x784353,0xffe3b8,0xff6333,0x271d35,0x914045,0xffb251],
    [0x49fafc,0x036f93,0x031b43,0x13638a,0xabf0ff,0x7872bd,0xcafaff,0x49edff,0x092454,0x109b9b,0x99fffa],
    [0x231135,0xb85e86,0xffc298,0xc3819a,0xffdedb,0x7a6094,0xffe1b0,0xff6490,0x312341,0x873d72,0xfda998],
    [0x0f061c,0x6e152e,0xfd6736,0x91303c,0xffb794,0xa84742,0xffdd9d,0xff341e,0x3a0c24,0xe33613,0xffd53a]
  ];
  const skyVS = `
    varying vec3 ray;
    void main(){
      ray=position;
      vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      gl_Position=p.xyww;
    }`;
  const noiseGL = `
    float hash(vec2 p) {
      vec3 v = fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
      v+=dot(v,v.yzx+19.19);
      return fract((v.x+v.y)*v.z);
    }
    float n2(vec2 p){
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    float noise3(vec2 p){
      return n2(p)*.58+n2(2.05*p+3.1)*.28+n2(4.1*p+25.)*.14;
    }`;
  const skyFS = `
    uniform float t;
    uniform vec3 highColor,midColor,lowColor,sunColor;
    uniform vec2 sun;
    varying vec3 ray;
    ${noiseGL}
    void main(){
      vec3 d=normalize(ray);
      vec2 uv=vec2(atan(d.x,-d.z),d.y);
      float u=smoothstep(-.14,.25,d.y);
      vec3 c=mix(lowColor,midColor,smoothstep(-.16,.045,d.y));
      c=mix(c,highColor,smoothstep(.005,.24,d.y));
      #if STAGE==2
        float light=uv.x+.45*uv.y+t*.012;
        float rays=pow(n2(vec2(light*40.,t*.05)),4.);
        c+=sunColor*(rays+.2*n2(vec2(light*90.,t*.13)))*(.55*u+.1);
      #else
        vec2 v=uv-sun;
        float r=length(v);
        float band=noise3(uv*vec2(7.,29.)+vec2(t*.017,0.));
        c*=.75+.36*band;
        c+=sunColor*(.17*smoothstep(.55,.86,band));
        c+=sunColor*.43*exp(-r*8.);
        #if STAGE==4
          float a=atan(v.y,v.x);
          float tendril=noise3(vec2(13.*a,r*24.-t*.4));
          float edge=abs(r-.061);
          c+=sunColor*(.6+1.5*tendril)*exp(-edge*50.);
          c+=vec3(1.,.93,.62)*exp(-edge*350.);
          c=mix(c,vec3(.018,.003,.011),1.-smoothstep(.056,.059,r));
        #else
          float disk=1.-smoothstep(.045,.046,r);
          #if STAGE==1
            disk*=1.-.72*smoothstep(.53,.68,band);
          #endif
          c=mix(c,sunColor*1.25+.14,disk);
          #if STAGE==0
            vec2 star=uv*95.;
            c+=vec3(step(.946,hash(floor(star)))*(1.-smoothstep(0.,.07,length(fract(star)-.5)))*u);
          #endif
        #endif
      #endif
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;

  const seaFS = `
    uniform vec3 deep,shallow,glint;
    uniform float t,lightX;
    varying vec3 point;
    ${noiseGL}
    void main(){
      vec2 p=point.xz;
      float h=noise3(p*vec2(.62,2.3)+vec2(t*.22,-t*.49));
      float wave=noise3(p*vec2(1.1,6.7)-vec2(t*.22,t*.48)+h*.46);
      #if STAGE==4
        vec3 c=mix(deep,shallow,smoothstep(.33,.53,h));
        c+=glint*(smoothstep(.52,.75,h)+.76*smoothstep(.61,.8,wave));
      #else
        float dx=(point.x-cameraPosition.x)/max(.5,cameraPosition.z-point.z)-lightX;
        float shine=1.-smoothstep(.0,.18,abs(dx+.31*(h-.5)));
        vec3 c=mix(deep,shallow,clamp(.48+h*.65+point.z*.035,0.,1.));
        c+=glint*(.19*shine+(.24+.86*shine)*smoothstep(.55,.72,wave));
      #endif
      float fade=smoothstep(8.,60.,-point.z);
      c=mix(c,shallow*.55+glint*.17,fade*.8);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;

  function create(scene,level){
    const [high,mid,low,haze,fill,bounce,key,rim,deep,surface,glint]=palettes[level];
    const sunX=[.04,.32,-.1,-.19,0][level];
    const sunY=[-.047,-.05,.06,-.02,-.036][level];
    const time={value:0}, uniform=c=>({value:new THREE.Color(c)});
    const updates=[];
    let seed=81373+level*4661;
    function rand(a=0,b=1){
      seed=(Math.imul(1664525,seed)+1013904223)>>>0;
      return a+(b-a)*seed/4294967296;
    }
    const pick=arr=>arr[Math.floor(rand(0,arr.length))];
    scene.background=new THREE.Color(haze);
    scene.fog=new THREE.Fog(haze,level===2?13:15.3,level===2?35:49);
    scene.add(new THREE.HemisphereLight(fill,bounce,2.02));
    function light(col,x,y,z,intensity){
      const obj=new THREE.DirectionalLight(col,intensity);
      obj.position.set(x,y,z);
      scene.add(obj);
    }
    light(key,-5,8,6,2.12);
    light(rim,3,3,-5,3.9);
    light(level===4?0x887fc9:0x9ebeff,6,3,5,.8);
    const sky=new THREE.Mesh(new THREE.SphereGeometry(50,24,16),new THREE.ShaderMaterial({
      uniforms:{t:time,highColor:uniform(high),midColor:uniform(mid),lowColor:uniform(low),
        sunColor:uniform(glint),sun:{value:new THREE.Vector2(sunX,sunY)}},
      vertexShader:skyVS,fragmentShader:skyFS,defines:{STAGE:level},side:THREE.BackSide,
      depthWrite:false
    }));
    sky.frustumCulled=false;
    sky.renderOrder=-9;
    scene.add(sky);
    function sea(y){
      const obj=new THREE.Mesh(new THREE.PlaneGeometry(190,110),new THREE.ShaderMaterial({
        uniforms:{t:time,deep:uniform(deep),shallow:uniform(surface),glint:uniform(glint),
          lightX:{value:sunX}},defines:{STAGE:level},
        vertexShader:`varying vec3 point; void main(){
          vec4 p=modelMatrix*vec4(position,1.); point=p.xyz; gl_Position=projectionMatrix*viewMatrix*p;
        }`,fragmentShader:seaFS
      }));
      obj.rotation.x=-PI/2;
      obj.position.set(0,y,-34);
      scene.add(obj);
    }

    const stone=new Batch(),shine=new Batch();
    const matte=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
    const bright=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
    const halos=[];
    function glow(x,y,z,r,c,f=.8){halos.push({x,y,z,r,c:mul(color(c),f)});}
    function finishGlows(){
      // Camera-facing radial lights built from quads in a single additive pass.
      const pos=[],offset=[],colors=[];
      for(const h of halos)for(const [i,j] of [[-1,-1],[1,-1],[1,1],[1,1],[-1,1],[-1,-1]]){
        pos.push(h.x,h.y,h.z);
        offset.push(i,j,h.r);
        colors.push(...h.c);
      }
      const geo=new THREE.BufferGeometry();
      for(const [name,data] of [['position',pos],['offset',offset],['tint',colors]])
        geo.setAttribute(name,new THREE.Float32BufferAttribute(data,3));
      const obj=new THREE.Mesh(geo,new THREE.ShaderMaterial({
        transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{t:time},
        vertexShader:`
          attribute vec3 offset,tint;
          uniform float t;
          varying vec2 v;
          varying vec3 c;
          void main(){
            v=offset.xy;
            c=tint*(.95+.05*sin(3.*t+position.x*8.+position.z));
            vec4 p=modelViewMatrix*vec4(position,1.);
            p.xy+=v*offset.z;
            p.z+=min(.2,offset.z*.24);
            gl_Position=projectionMatrix*p;
          }`,
        fragmentShader:`varying vec2 v; varying vec3 c;
          void main(){float a=max(0.,1.-length(v));gl_FragColor=vec4(c,a*a*a);}`
      }));
      obj.frustumCulled=false;
      obj.renderOrder=2;
      scene.add(obj);
    }

    // Cut-stone formations, distant islands and small contact shadows.
    function rock(x,y,z,w,h,d,col,skew=0,n=7){
      const c=color(col),rings=[[],[],[]];
      for(let i=0;i<n;i++){
        const a=TAU*i/n,r=rand(.74,1.18);
        for(let k=0;k<3;k++){
          const f=[1,.77,.43][k],u=[0,rand(.36,.73),rand(.78,1)][k];
          rings[k].push([x+cos(a)*r*f*w+skew*u,y+h*u,z+sin(a)*r*f*d]);
        }
      }
      for(let i=0;i<n;i++){
        const j=(i+1)%n;
        for(let k=0;k<2;k++)stone.quad(rings[k][i],rings[k][j],rings[k+1][j],rings[k+1][i],
          mul(c,rand(.48,.8)+k*.18),mul(c,rand(.82,1.23)+k*.24));
        stone.tri(rings[2][i],rings[2][j],[x+skew,y+h,z],mul(c,rand(.9,1.3)));
      }
    }
    function islands(col,y=-3,amount=55){
      for(let i=0;i<amount;i++){
        const x=rand(-26,26), z=rand(-30,-15);
        const h=rand(2.4,7.7)*Math.min(1,.43+abs(x)*.043);
        rock(x,y,z,rand(1.3,3.9),h,rand(1,2.4),col,rand(-1.6,1.6),5);
      }
    }
    function shadow(x,z,w,d,col=0x142033,y=.006){
      for(let i=0;i<13;i++){
        const pt=j=>[x+w*cos(j*TAU/13),y,z+d*sin(j*TAU/13)];
        stone.tri([x,y,z],pt(i),pt(i+1),col);
      }
    }
    function sag(a,b,dip,r,c,pieces=9){
      let p=a;
      for(let i=1;i<=pieces;i++){
        const q=blend(a,b,i/pieces);
        q[1]-=dip*sin(PI*i/pieces);
        stone.line(p,q,r,c);
        p=q;
      }
    }
    function ringRunes(x,z,r,c,stretch=1){
      shine.ring(x,.014,z,r,.017,c,80,0,TAU,stretch);
      shine.ring(x,.014,z,r+.18,.012,c,80,0,TAU,stretch);
      for(let i=0;i<48;i++){
        const a=TAU*i/48;
        const vertex=(a,r)=>[x+cos(a)*r,.015,z+sin(a)*r*stretch];
        if(i%6===0){
          shine.quad(vertex(a-.032,r+.09),vertex(a,r-.16),vertex(a+.032,r+.09),vertex(a,r+.34),c);
        } else {
          shine.quad(vertex(a-.004,r+.04),vertex(a+.004,r+.04),vertex(a+.004,r+.15),vertex(a-.004,r+.15),c);
        }
      }
    }
    const lampGold=0xffc678;
    function lamp(x,y,z,s,c=lampGold){
      stone.cyl(x,y,z,.09*s,.22*s,.185*s,0x473040);
      shine.cyl(x,y+.08*s,z,.32*s,.13*s,.15*s,c);
      stone.cyl(x,y+.4*s,z,.16*s,.26*s,.06*s,0x46323c);
      stone.cyl(x,y+.56*s,z,.12*s,.065*s,0,0xc89758);
      for(let i=0;i<4;i++){
        const p=polar(x,y+.08*s,z,.138*s,TAU*i/4+.78);
        stone.line(p,plus(p,[0,.34*s,0]),.018*s,0x372836);
      }
      glow(x,y+.25*s,z+.11*s,1.25*s,c,.94);
    }

    // Moving elements share a geometry each. The small set of flock transforms
    // lives on the CPU; there is no per-frame reassembly of the scenery.
    function animateMesh(batch,mat,fn){
      const obj=batch.mount(scene,mat);
      obj.frustumCulled=false;
      updates.push(t=>fn(obj,t));
      return obj;
    }
    function motes(count,col,speed,size,leaf=false){
      const flake=new Batch();
      if(leaf){
        flake.tri([-.8,0,0],[.3,.36,.1],[1.1,0,0],0xfd6944);
        flake.tri([-.8,0,0],[.3,-.39,-.1],[1.1,0,0],0xffb258);
        flake.tri([-.3,0,0],[-.3,.72,0],[.48,.02,.1],0xf54e4d);
      }else{
        flake.tri([-.56,0,0],[0,1.4,0],[.56,0,0],col);
        flake.tri([-.56,0,0],[0,-1.4,0],[.56,0,0],col);
      }
      const proto=flake.mount(scene,bright);
      scene.remove(proto);
      const instances=new THREE.InstancedMesh(proto.geometry,bright,count);
      instances.frustumCulled=false;
      const tmp=new THREE.Object3D();
      const parts=Array.from({length:count},()=>({
        x:rand(-13,13), y:rand(0,10), z:rand(-12,3.3), speed:rand(.5,1.4),
        r:rand(.18,1.12)*size, a:rand(0,TAU)
      }));
      updates.push(t=>{
        for(let i=0;i<count;i++){
          const p=parts[i],k=t*p.speed;
          const x=leaf ? (p.x+13+k*1.45)%26-13 : p.x+.56*sin(k+p.a);
          const y=((p.y+k*speed)%10+10)%10-1;
          tmp.position.set(x,y,p.z+.21*cos(p.a+k));
          tmp.rotation.set(leaf?k*1.8:.3,leaf?p.a+k:.1,leaf?k*2+p.a:.34*sin(p.a+k));
          tmp.scale.setScalar(p.r*(.76+.24*cos(p.a+3.*k)));
          tmp.updateMatrix();
          instances.setMatrixAt(i,tmp.matrix);
        }
        instances.instanceMatrix.needsUpdate=true;
      });
      scene.add(instances);
    }

    // I. The tideway. Masonry is laid around a surveyor's astrolabe.
    function tideway(){
      sea(-1.2);
      islands(0x1a3956,-3,42);
      const rockBlue=0x345472,brass=0xb28b54, cyan=0x78fff0;
      // Distant coastal arcade with voussoirs.
      function arch(cx,y,z,r,th,w,count,col){
        for(let i=0;i<count;i++){
          const p=(a,rad,off)=>[cx+cos(a)*rad,y+sin(a)*rad,z+off];
          const a=PI*i/count+.005,b=PI*(i+1)/count-.005;
          const c=i===(count-1)/2?0xb39b75:mul(color(col),rand(.8,1.25));
          const t=i===(count-1)/2?th*1.16:th;
          stone.quad(p(a,r,w),p(b,r,w),p(b,r+t,w),p(a,r+t,w),c);
          stone.quad(p(a,r,-w),p(b,r,-w),p(b,r+t,-w),p(a,r+t,-w),c);
          for(const radius of [r,r+t])stone.quad(p(a,radius,-w),p(b,radius,-w),p(b,radius,w),p(a,radius,w),c);
          shine.quad(p(a,r+.073,w+.012),p(b,r+.073,w+.012),p(b,r+.094,w+.012),p(a,r+.094,w+.012),0x72d3cb);
        }
      }
      for(let i=0;i<4;i++){
        const x=6+i*3.8;
        arch(x,.3,-13,1.65,.47,.42,11,0x39516b);
        stone.box(x-1.9,-.5,-13,.66,2.22,1,rockBlue);
        stone.box(x,2.49,-13,3.83,.25,1.18,0x4d677b);
        stone.box(x-1.9,2.89,-13,.29,.72,.29,rockBlue);
      }
      // Lighthouse, gallery rail, revolving searchlight and low outbuildings.
      const x=-4.9,z=-12;
      rock(x,-2,z,2.8,2.66,1.8,0x28435c);
      for(let i=0;i<12;i++)rock(x+rand(-2.8,2.8),-1.66,z+rand(.2,1.85),rand(.2,.68),rand(.9,1.85),.66,rockBlue);
      stone.cyl(x,.31,z,3.28,.74,.42,0xb5c9be,12);
      stone.cyl(x,1.93,z,.54,.61,.54,0x5c3d47,12);
      stone.cyl(x,3.25,z,.29,.44,.78,0x273249,12);
      stone.cyl(x,3.53,z,.08,.78,.78,brass,12);
      for(let i=0;i<10;i++){
        const p=polar(x,3.57,z,.7,TAU*i/10);
        stone.line(p,plus(p,[0,.32,0]),.022,0x213147);
        const q=polar(x,3.89,z,.7,TAU*(i+1)/10);
        stone.line(plus(p,[0,.32,0]),q,.019,0x213147);
      }
      lamp(x,3.57,z,2.16);
      glow(x,4.12,z+.33,2.8,0xffb861,.9);
      for(const s of [-1,1]){
        stone.box(x+s*.86,.82,z,.68,.55,.8,0x364960);
        stone.cyl(x+s*.86,1.09,z,.38,.65,.12,0x22314b,4);
        shine.box(x+s*.86,.87,z+.41,.19,.22,.01,lampGold);
      }
      const beamGeo=new THREE.BufferGeometry();
      beamGeo.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0, 12,-.72,0, 12,.72,0],3));
      const beam=new THREE.Mesh(beamGeo,new THREE.ShaderMaterial({
        transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
        vertexShader:`varying vec2 q; void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`varying vec2 q;void main(){gl_FragColor=vec4(1.,.82,.51,.31*pow(1.-q.x/12.,2.)*(1.-smoothstep(0.,.07,abs(q.y/(q.x+.08)))));}`
      }));
      beam.position.set(x,4.11,z);
      scene.add(beam);
      updates.push(t=>beam.rotation.y=-t*.47);

      // Steps and stone causeway. Dark grout breaks the silhouette at the edges.
      stone.box(0,-.68,1.25,15.66,1.24,7.48,0x15263b);
      for(let row=0;row<10;row++){
        for(let i=-5;i<=5;i++){
          const x=(i+(row%2)*.5)*1.48, z=-2.08+row*.78;
          if(abs(x)>7.7)continue;
          const c=pick([0x536e84,0x4e657c,0x536779,0x526d82]);
          const fac=1-.31*(abs(x)/7)**2-.08*Math.max(0,z);
          stone.box(x,-.153,z,1.458,.3,.755,0x254254,0,mul(color(c),fac));
          if(rand()>.47)stone.box(x+.6,.001,z,.062,.007,.062,brass,.785);
        }
      }
      ringRunes(0,0,2.61,0x92d7c4,.68);
      stone.ring(0,.011,0,2.26,.028,brass,56,0,TAU,.68);
      for(let i=0;i<8;i++){
        const a=TAU*i/8;
        const p=(a,r)=>polar(0,.012,0,r,a);
        const tip=p(a,i%2?1.09:1.48);
        stone.tri(p(a-.49,.49),p(a,.3),tip,brass);
        stone.tri(p(a+.49,.49),p(a,.3),tip,0x304b5c);
      }
      function column(x,z,y=0,h=3.4,r=.5){
        const c=0x455e78;
        stone.box(x,y+.13,z,r*2.9,.27,r*2.9,c);
        stone.cyl(x,y+.22,z,.34,r*1.33,r*.93,c,8);
        stone.cyl(x,y+.55,z,h-.76,r,.8*r,0x36516f,10,0x8296a1);
        for(let i=0;i<10;i++){
          const a=i*TAU/10;
          const p=polar(x,y+.69,z,r*.95,a),q=polar(x,y+h-.38,z,r*.79,a);
          stone.line(p,q,r*.052,0x293b57);
        }
        for(const Y of [y+.56,y+h-.29]){
          stone.cyl(x,Y,z,.12,r*1.02,r*1.02,brass,10);
          shine.cyl(x,Y+.046,z,.025,r*1.04,r*1.04,cyan,10);
        }
        stone.box(x,y+h-.08,z,r*2.32,.24,r*2.33,c);
      }
      for(const s of [-1,1]){
        column(7.04*s,-1.52,0,3.45,.57);
        column(11.2*s,-1.52,0,3.45,.57);
        arch(9.12*s,3.44,-1.52,1.77,.63,.44,13,0x526d82);
        column(8.46*s,-6.2,-1.57,rand(3.5,5.1),.53);
        for(let j=0;j<7;j++)rock(s*rand(6.3,8.12),-.22,rand(-2,3),rand(.28,.68),rand(.26,.78),.47,rockBlue);
        for(const [b,z,sc] of [[5.54,-1.95,1.1],[6.27,2.6,1.48]]){
          stone.cyl(b*s,0,z,.68,.46,.33,0x30495f);
          stone.cyl(b*s,.58,z,.12,.43,.46,brass);
          lamp(b*s,.7,z,sc,cyan);
          shadow(b*s,z,.68,.54);
        }
        sag([s*5.54,.67,-1.95],[s*6.27,.69,2.6],.48,.045,0x283850);
        // Sunken stone and vertical splinters across the channel.
        for(let j=0;j<9;j++)rock(s*rand(4.5,9.3),-1.5,rand(-8,-3.3),rand(.3,1),rand(1,2.45),.9,0x273954,s*.24);
      }
      for(let j=0;j<9;j++){
        const px=rand(-6.2,6.2);
        if(abs(px)<3.15)continue;
        stone.box(px,.18,-2.3,rand(.32,.73),rand(.33,.71),.56,rockBlue);
      }
      for(let i=0;i<6;i++){
        const gull=new Batch(), c=0x1f2f45;
        gull.tri([0,0,0],[0,.13,-.25],[.08,.06,-.54],c);
        gull.tri([0,0,0],[0,.13,.25],[.08,.06,.54],c);
        const y=rand(2.62,4.05),z=rand(-15,-9);
        animateMesh(gull,bright,(o,t)=>{
          o.position.set(((t*1.33+i*.93+5)%33)-16,y+.19*sin(t*1.6+i),z);
          o.rotation.set(.2*sin(t*4+i),.88,.15);
        });
      }
      motes(130,0x9ffbeb,.28,.026);
    }

    function harbor(){
      sea(-.94);
      islands(0x43283d,-3,27);
      const black=0x261c2c, timber=0x553134,rope=0x372632, copper=0xb6703b;
      // Rooftops, watchtowers and stacks of the red harbor.
      for(let i=0;i<62;i++){
        const x=rand(-18,18),y=rand(.3,2.9)-1.37*Math.exp(-x*x*.085),z=rand(-19,-11);
        const w=rand(.54,1.44),c=pick([0x482c3c,0x754036,0x3d2131]);
        stone.box(x,y*.5-.45,z,w,y+.96,.95,c);
        stone.cyl(x,y,z,rand(.22,.8),w*.8,w*.07,black,4);
        if(rand()>.69)stone.box(x+.26,y+.6,z,.22,1.95,.24,c);
        for(let j=0;j<3;j++)if(rand()>.3)shine.box(x+(j-1)*w*.25,y-.3,z+.49,.09,.21,.02,lampGold);
      }
      function ship(x,y,z,s){
        const node=(a,b,c=0)=>[x+s*a,y+s*b,z+s*c];
        const hull=[[-5,1.67],[-3.3,1.18],[2.8,1.05],[5,1.78],[3.72,.26],[1.94,.04],[-3.4,.06]];
        for(let i=0;i<hull.length;i++){
          const a=node(...hull[i]),b=node(...hull[(i+1)%hull.length]);
          stone.tri(a,b,node(.2,.67),black);
          if(i<3)stone.line(a,b,.069*s,copper);
        }
        for(let i=-5;i<=5;i++)shine.box(x+i*.57*s,y+.74*s,z+.04*s,.18*s,.14*s,.03*s,lampGold);
        stone.line(node(3.5,1.2),node(6.5,2.42),.065*s,black);
        for(const [mx,h,w] of [[-3.25,4.55,2.21],[-.39,7.42,3.42],[2.32,5.83,2.72]]){
          const tip=node(mx-.4,h);
          stone.line(node(mx,1),tip,.081*s,black,7);
          for(const dx of [-1,1])for(let j=0;j<3;j++)stone.line(
            node(mx-.36,h-.67),node(mx+dx*(.58+j*.45),1.17),.015*s,rope,3);
          stone.line(tip,node(5.6,2.05),.018*s,black,3);
          stone.line(tip,node(-4.74,1.51),.018*s,black,3);
          const fabric=new Batch();
          for(let j=0;j<2;j++){
            const wy=h-.7-j*(h-2.3)*.46,W=w*(.65+j*.27);
            const c=pick([0x9b292e,0xa53634,0xcb774d]);
            stone.line(node(mx-W*.59-.23,wy),node(mx+W*.59-.23,wy),.047*s,black,6);
            const sheet=(f,v)=>node(mx-.21+W*f-.24*sin(v*PI),wy-(h-2.22)*.437*v-.18*(1-4*f*f),.08+.57*sin(v*PI));
            for(let k=0;k<8;k++){
              const a=k/8-.5,b=a+.125;
              const shade=mul(color(c),k%2?.88:1);
              for(let l=0;l<3;l++){
                const e=(l+1)/3;
                fabric.quad(sheet(a,l/3),sheet(b,l/3),sheet(b,e),sheet(a,e),shade,mul(shade,l===2?.48:1));
              }
              fabric.tri(sheet(a,1),sheet(b,1),plus(sheet(a+.07,1),[0,-rand(.04,.36)*s,0]),shade);
            }
            if(mx<0&&mx>-2&&j===1){
              const g=node(mx-.47,wy-(h-2.22)*.24,.7);
              fabric.quad(plus(g,[-.43*s,0,0]),plus(g,[0,.73*s,0]),plus(g,[.43*s,0,0]),plus(g,[0,-.73*s,0]),0xffc06c);
              fabric.tri(plus(g,[-.18*s,0,.02]),plus(g,[0,.32*s,.02]),plus(g,[.16*s,0,.02]),black);
            }
          }
          fabric.tri(tip,node(mx-.4,h-.44),node(mx-2.15,h-.17),0x9f1c2c);
          animateMesh(fabric,matte,(o,t)=>o.position.x=.044*s*sin(t*2.7+mx));
        }
      }
      ship(-.8,-.93,-8.9,1.04);
      ship(10.6,-1.07,-12,.62);
      const fire=new Batch();
      for(let i=0;i<14;i++){
        const a=rand(0,TAU),r=rand(.04,.49),h=rand(.39,1.47);
        const warm=i%3===0?0xf53f17:0xff951e;
        fire.pole(polar(0,0,0,r,a),polar(.14,h,0,r*.82,a),rand(.09,.28),0,warm,5,0xff4808);
      }
      const f0=fire.mount(scene,bright);
      function flame(x,y,z,s){
        const obj=f0.clone();
        obj.position.set(x,y,z);
        scene.add(obj);
        updates.push(t=>{
          obj.scale.set(s,s*(1+.18*sin(6*t+x)+.099*cos(11*t+z)),s);
          obj.rotation.y=t*.85+x;
        });
        glow(x,y+.36*s,z+.13,s*2.46,0xff5d0f,1.25);
        glow(x,y+.3*s,z+.3,s*1.17,0xffbc4d,1.2);
      }
      scene.remove(f0);
      for(let j=0;j<20;j++)flame(rand(-11,11),rand(-.1,.57),rand(-11.5,-8.7),rand(.45,1.36));
      for(const s of [-1,1]){
        const X=s*7.82;
        stone.cyl(X,-1.5,-3.83,7,.35,.21,black);
        stone.line([X,3.36,-3.83],[X-3.14*s,5.44,-3.83],.14,timber);
        stone.line([X,4.92,-3.83],[X-3.14*s,5.44,-3.83],.06,rope);
        sag([X-3*s,5.42,-3.8],[X-3*s,3.27,-3.8],0,.026,rope);
        lamp(X-3*s,2.68,-3.8,1.14);
      }
      // Thick weathered pier, pegs, cleats, coiled rope and wine barrels.
      stone.box(0,-.59,1,17,.93,7.7,0x261923);
      for(let i=-9;i<13;i++){
        const z=i*.407+.86,offset=rand(-1.9,1.9);
        for(let j=-2;j<=2;j++){
          const x=j*4.32+offset;
          const c=pick([0x965442,0x784234,0x884a38,0x864a43]);
          stone.box(x,-.088,z,4.29,.17,.389,timber,0,mul(color(c),1-abs(x)*.039));
          for(const side of [-1,1])stone.cyl(x+side*2,.002,z,.007,.038,.038,black,5);
          for(let k=0;k<2;k++)stone.box(x+rand(-1,1),.003,z+rand(-.17,.17),rand(.13,1.76),.003,.012,0x542b29);
        }
      }
      for(const s of [-1,1]){
        let prev=null;
        for(let j=0;j<4;j++){
          const p=[s*(1.83+1.83*j),.82,-2.59];
          stone.cyl(p[0],-.29,p[2],1.23,.195,.2,timber,9);
          for(let v=0;v<3;v++)stone.cyl(p[0],.58+.078*v,p[2],.065,.225,.225,0xc38f57);
          if(prev)sag(prev,p,.34,.032,0xd7ac72);
          prev=p;
          if(j===1||j===3)lamp(p[0],.94,p[2],1.04);
        }
        for(const [x,z,r] of [[5.98,-.7,.51],[6.82,-1,.36],[6.6,2.76,.58]]){
          const h=2.62*r;
          stone.cyl(x*s,0,z,h/2,r*.8,r,timber,12,0xa15a37);
          stone.cyl(x*s,h/2,z,h/2,r,r*.8,0xa15a37,12,timber);
          for(const a of [.08,.34,.66,.92])stone.cyl(x*s,a*h,z,.062,r*(1.04-.41*abs(a-.5)),r*(1.04-.41*abs(a-.5)),black,12);
          shadow(x*s,z,.84,.5,0x301b24);
        }
        for(const a of [0,1,2,3])stone.ring(5.8*s,.016+a*.007,1,.42+a*.063,.06,0xc48950,28);
        flame(s*7.21,0,-2.2,1.32);
        flame(s*6.57,0,1.33,.86);
        sag([s*8,5,-2.13],[s*5.83,0,-.94],.46,.046,black);
      }
      motes(222,0xffbc54,.94,.036);
    }

    // III. The broken reef. Bioluminescence, moving caustics and migrating rays.
    function reef(){
      const blue=0x254064, cyan=0x59ffee;
      islands(0x17284c,-5,35);
      for(let i=0;i<62;i++){
        const x=rand(-17,17), z=rand(-20,-6);
        const h=rand(3,9)*Math.min(1,abs(x)*.1+.39);
        rock(x,-4.9,z,rand(.64,2.2),h,rand(.54,2.2),pick([0x202f61,0x194267,0x176885]),rand(-1.22,1.22));
      }
      // Pale basalt shelf and moving light refracted from the surface.
      stone.cyl(0,-2.87,1,2.79,9,8.6,blue,24,0x30788e);
      const floor=new THREE.Mesh(new THREE.CircleGeometry(7.85,45),new THREE.ShaderMaterial({
        uniforms:{t:time},
        vertexShader:`varying vec2 xy;
          void main(){xy=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`
          varying vec2 xy;
          uniform float t;
          ${noiseGL}
          void main(){
            vec2 p=xy*.76;
            vec3 tint=mix(vec3(.047,.114,.192),vec3(.135,.35,.414),noise3(p));
            vec2 q=p+vec2(.26*sin(p.y*3.+t*.44),.34*cos(p.x*2.+t*.54));
            float caustic=abs(noise3(q*1.7+t*.05)-.5);
            float a=.033/(caustic+.037);
            tint+=vec3(.19,.87,1.)*pow(a,2.)*.36;
            tint*=1.-.68*smoothstep(3.,8.,length(xy));
            gl_FragColor=vec4(tint,1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`
      }));
      floor.rotation.x=-PI/2;
      floor.position.set(0,-.012,3.95);
      scene.add(floor);
      ringRunes(0,.4,3.96,0x40adae,.68);
      function crystal(x,y,z,s,dx,c){
        const a=[x,y,z],b=[x+dx*.8,y+s*.73,z];
        const tint=mul(color(c),.36);
        stone.pole(a,b,s*.147,s*.119,tint,5,c);
        stone.pole(b,[x+dx,y+s,z],s*.119,0,c,5,0xeeffff);
        shine.line([x,y,z+s*.122],[b[0],b[1],z+s*.118],.014,c);
        glow(b[0],b[1],z+.1,s*.56,c,.78);
      }
      function coral(x,y,z,h,c,a=0,depth=3){
        const q=[x+h*sin(a),y+h*cos(a),z+rand(-.21,.21)*h];
        stone.pole([x,y,z],q,h*.127,h*.075,c,5,depth?c:0xffdfbf);
        if(depth>0)for(let i=-1;i<=1;++i){
          if(i===0&&rand()>.43)continue;
          coral(...q,h*rand(.5,.73),c,a*.58+i*rand(.38,1.02),depth-1);
        }
      }
      for(const side of [-1,1]){
        for(let i=0;i<31;i++){
          const z=rand(-7.2,4),x=side*(rand(5.55,9.82)+Math.max(0,-z)*.33);
          const s=rand(.42,1.2);
          rock(x,-.51,z,s,rand(.47,1.67),s,blue,.24);
          if(i%3===0)crystal(x,.14,z,rand(1.1,3.8),rand(-1.1,1.1),pick([0x898cff,cyan,0x34cef2]));
          if(i%3===1)coral(x,.13,z,rand(.45,1.23),pick([0xff6777,0xc03f8d,0x823fbc]));
        }
        for(let i=0;i<12;i++){
          const x=side*rand(1.4,6.3),z=rand(-4.4,-2.62);
          rock(x,-.51,z,.68,rand(.44,1.2),.77,blue);
          if(i%2===0)crystal(x,0,z,rand(.92,1.42),rand(-.76,.76),cyan);
          else coral(x,.1,z,rand(.21,.55),0xf7746b);
        }
        for(let i=0;i<45;i++){
          const x=side*rand(5,8),z=rand(-1.5,4.5),h=rand(.5,1.5);
          const c=pick([0x137d74,0x116d82,0x216087]);
          const p=[x,.02,z],q=[x+.25,h*.48,z],v=[x-.16,h,z];
          stone.quad(p,plus(p,[.15,0,0]),plus(q,[.11,0,0]),q,c);
          stone.tri(q,plus(q,[.11,0,0]),v,c,c,cyan);
        }
      }
      // Two shoals; a larger, slowly banking manta with elastic fins.
      for(let i=0;i<2;i++){
        const school=new Batch();
        for(let n=0;n<22;n++){
          const p=[rand(-2.7,2.7),rand(-.65,.65),rand(-1,1)];
          const s=rand(.17,.37),c=pick([0x75e8fc,0xffae6b,0x182747]);
          school.pole(p,plus(p,[.9*s,0,0]),.029,s*.28,c,4);
          school.pole(plus(p,[.9*s,0,0]),plus(p,[1.61*s,0,0]),s*.28,0,c,4);
          school.tri(p,plus(p,[-s*.4,s*.23,0]),plus(p,[-s*.35,-s*.32,0]),c);
        }
        animateMesh(school,matte,(m,t)=>{
          m.position.set(((t*1.04+i*18+6)%39)-19,2.28+i*1.75+.31*sin(t*.93),-9-i*6);
          m.rotation.z=.071*cos(t*.82);
        });
      }
      const manta=new THREE.Group();
      scene.add(manta);
      const back=new Batch();
      back.pole([-1.72,.05,0],[.65,.02,0],.12,.53,0x14254e,6);
      back.pole([.65,.02,0],[1.42,.02,0],.53,.2,0x193868,6);
      back.line([-1.6,.05,0],[-4.23,.47,0],.047,0x14254e);
      back.mount(manta,matte);
      for(const side of [-1,1]){
        const wing=new Batch();
        wing.tri([1.16,0,0],[-1.8,0,0],[-1.32,.48,3.12*side],0x18406a,0x19284c,0x56bfc7);
        wing.tri([1.16,0,0],[.02,.23,1.8*side],[-1.32,.48,3.12*side],0x2d8197);
        const w=wing.mount(manta,matte);
        updates.push(t=>w.rotation.x=side*.55*sin(t*1.44));
      }
      updates.push(t=>{
        manta.position.set((t*1.17+12)%36-18,3.23+.48*cos(t*.65),-12);
        manta.rotation.set(.28,.32,.14*cos(t));
      });
      for(let j=0;j<8;j++){
        const rays=new THREE.Mesh(new THREE.PlaneGeometry(rand(.24,1.38),16),new THREE.ShaderMaterial({
          transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,
          vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
          fragmentShader:`varying vec2 v;void main(){gl_FragColor=vec4(.37,.82,1.,v.y*v.y*.35*sin(v.x*3.14159));}`
        }));
        rays.position.set(rand(-12,12),1,-4-j*.81);
        rays.rotation.z=-.48;
        scene.add(rays);
        updates.push(t=>rays.rotation.z=-.47+.05*sin(.38*t+j));
      }
      motes(182,0x9bfefc,.48,.034);
    }

    // IV. Red mountain sanctuary. Eaves lift at the corners in every roof tier.
    function sanctuary(){
      sea(-1.75);
      islands(0x482348,-3.4,72);
      const lacquer=0x87242e,wood=0x42243a,tile=0x29203b,gold=0xce8542;
      function templeRoof(x,y,z,w,h,d){
        for(let side=0;side<4;side++){
          const span=side%2?d:w,reach=side%2?w:d;
          const point=(u,v,dy=0)=>{
            const angle=side*PI/2;
            const a=u*span*(.54+.46*v),b=reach*(.44+.56*v);
            return [x+a*cos(angle)-b*sin(angle),y+h*((1-v)**2+.28*(abs(u)**4)*v)+dy,z+a*sin(angle)+b*cos(angle)];
          };
          for(let j=-8;j<8;j++){
            const u=j/8,v=(j+1)/8;
            for(let l=0;l<3;l++){
              const b=l/3,a=b+1/3;
              stone.quad(point(u,b),point(v,b),point(v,a),point(u,a),j%2?tile:0x38294a);
              if(j%2===0)stone.line(point(u,b),point(u,a),.021,0x5b4151);
            }
            stone.quad(point(u,1),point(v,1),point(v,1,-.1),point(u,1,-.1),gold,wood);
          }
          const tip=point(1,1);
          stone.pole(tip,plus(tip,[0,.31,0]),.092,.01,gold);
        }
      }
      for(const s of [-1,1]){
        const x=s*7.4,z=-10.8;
        rock(x,-2,z,3.85,2.42,3,0x372239);
        for(let i=0;i<3;i++){
          const r=1.53-.24*i, y=.4+1.53*i;
          stone.box(x,y+.52,z,r*2,1.23,r*2,lacquer);
          for(let j=-3;j<=3;j++){
            shine.box(x+j*r*.247,y+.49,z+r+.012,r*.18,.62,.03,lampGold);
            stone.box(x+j*r*.247,y+.48,z+r+.044,r*.21,.058,.068,wood);
          }
          for(const a of [-1,1])stone.box(x+a*r*.95,y+.5,z+r,.15,1.31,.22,wood);
          templeRoof(x,y+1.07,z,r*1.45,.87,r*1.42);
          glow(x,y+.53,z+r+.21,2,lampGold,.33);
        }
        stone.cyl(x,5.32,z,1.37,.22,0,gold);
        for(let j=0;j<6;j++)stone.cyl(x,5.36+j*.13,z,.062,.28-j*.032,.28-j*.032,gold);
      }
      // Two receding sets of gates with a shimenawa and paper streamers.
      function torii(x,z,s){
        function box(a,b,w,h,c,dep=.36){stone.box(x+a*s,b*s,z,w*s,h*s,dep*s,c);}
        for(const sign of [-1,1]){
          const px=x+sign*2.54*s;
          stone.cyl(px,-2,z,2+4.13*s,.31*s,.24*s,lacquer,12);
          stone.cyl(px,-1,z,1+.71*s,.34*s,.34*s,wood);
          stone.cyl(px,3.67*s,z,.18*s,.34*s,.34*s,gold);
          lamp(px,2.86*s,z+.42,s*.84);
          stone.line([px,3.47*s,z+.36],[px,3.98*s,z+.36],.023,wood);
        }
        box(0,3.11,6.79,.23,lacquer,.29);
        box(0,3.94,7.05,.33,lacquer,.41);
        box(0,3.58,.38,1.21,wood,.43);
        for(let j=-8;j<8;j++){
          const p=i=>[x+i*.47*s,(4.12+.4*(i/8)**4)*s,z];
          stone.line(p(j),p(j+1),.177*s,tile,6);
          stone.line(plus(p(j),[0,-.13*s,.14*s]),plus(p(j+1),[0,-.13*s,.14*s]),.023*s,gold);
        }
        sag([x-2.54*s,2.86*s,z],[x+2.54*s,2.86*s,z],.62*s,.041*s,0xd6b080);
        for(let j=0;j<7;j++){
          const a=x+(j-3)*.6*s,b=(2.86-.62*cos((j-3)*.37))*s;
          stone.quad([a,b,z],[a+.17*s,b,z],[a+.09*s,b-.21*s,z],[a-.07*s,b-.21*s,z],0xffe4cc);
          stone.quad([a,b-.19*s,z],[a+.16*s,b-.19*s,z],[a+.21*s,b-.46*s,z],[a+.06*s,b-.43*s,z],0xefcdab);
        }
      }
      torii(0,-13,.69);
      torii(0,-6.95,1.02);
      for(let i=0;i<9;i++)stone.box(0,-.145-i*.1,-2.51-i*.59,4.35,.16,.63,0x46324b,0,0x8d6674);
      stone.box(0,-.64,1.36,16,1.18,7.8,0x321e37);
      for(let j=0;j<8;j++)for(let i=-5;i<=5;i++){
        const x=(i+(j%2)*.5)*1.68, z=-2+j*1.02;
        const c=pick([0x73556c,0x8d6672,0x855d68,0x83657b]);
        stone.box(x,-.087,z,1.65,.162,.991,wood,0,c);
        if(i===-2||i===1)stone.box(x,.003,z,.12,.007,.12,gold,.785);
      }
      // Four overlapping petals inlaid in the paving.
      for(let i=0;i<4;i++){
        const a=i*PI*.5;
        stone.ring(cos(a)*.66,.007,sin(a)*.66,.97,.041,0xcd9366,36);
      }
      for(const s of [-1,1]){
        for(const [x,z,k] of [[5.65,-1.66,1.28],[6.51,2,1.2],[2.25,-3.6,.74]]){
          const X=x*s;
          if(z>=-2)shadow(X,z,.67,.47,0x322039);
          stone.cyl(X,-.6,z,.95,.35,.32,0x4f3851);
          stone.cyl(X,.3,z,.62*k,.28,.13,0x75637b);
          stone.cyl(X,.3+.62*k,z,.15,.34,.42,0x62536d,6);
          lamp(X,.45+.62*k,z,k*1.31,0xffb961);
        }
        for(let i=0;i<19;i++){
          const x=s*rand(5.9,8.2),z=rand(-2.6,2.6);
          rock(x,-.24,z,.78,rand(.29,.74),.7,pick([0x572d49,0x78243a,0x973138]));
        }
        function maple(x,y,z,h){
          const trunk=[[x,y,z],[x-s*.41,y+h*.38,z],[x+s*.17,y+h*.67,z],[x-s*.39,y+h*.93,z]];
          for(let j=0;j<3;j++)stone.pole(trunk[j],trunk[j+1],h*(.099-.021*j),h*(.08-.021*j),0x361d32);
          for(let i=0;i<11;i++){
            const tip=[x+rand(-2.4,1.7)*s,y+h*rand(.58,1.16),z+rand(-1.61,1.65)];
            const p=trunk[i%3?2:1],q=blend(p,tip,.62);
            q[1]-=.34;
            stone.pole(p,q,.121,.063,0x2b172d,5);
            stone.pole(q,tip,.072,.019,0x472837,5);
            for(let j=0;j<4;j++){
              const c=pick([0xbd263c,0xbb203e,0xc53327,0xfb623d,0xc2294b]);
              rock(tip[0]+rand(-.67,.66),tip[1]+rand(-.37,.15),tip[2]+rand(-.42,.4),
                rand(.51,1.28),rand(.29,.62),.88,c,rand(-.3,.3),5);
            }
          }
        }
        maple(7.34*s,0,-.82,4.85);
        maple(11.42*s,-.97,-7.11,5.69);
        maple(5.25*s,-1.8,-14,3.65);
      }
      for(let i=0;i<365;i++){
        const x=rand(-7,7),z=rand(-2,4.5);
        if(abs(x)<4.3&&rand()>.15)continue;
        const c=pick([0xd94e43,0xe18d55,0xa9213a]);
        stone.box(x,.01,z,rand(.06,.19),.015,.053,c,rand(-PI,PI));
      }
      motes(145,0xf6756e,-.96,.073,true);
    }

    // V. The eclipse court. Faulted basalt mosaic, dragon effigies, broken orrery.
    function eclipse(){
      sea(-1.09);
      islands(0x210f29,-2.9,52);
      const obsidian=0x23182b, volcanic=0x402238, gold=0xc38645, lava=0xff7529;
      for(let i=0;i<42;i++){
        const x=rand(-19,19),z=rand(-20,-6);
        const h=Math.min(abs(x)*.27+1.5,1)*rand(1.6,5.6);
        if(abs(x)<4.1)continue;
        stone.cyl(x,-1.5,z,h,rand(.63,1.6),rand(.13,.76),obsidian,5,volcanic);
        if(i%2)stone.cyl(x,h-1.5,z,rand(.41,2.31),.31,0,volcanic,5);
      }
      // Floating solar apparatus, with missing and dislodged fragments.
      for(let j=0;j<3;j++){
        const halo=new Batch();
        const r=3.26+.48*j;
        const pt=(a,r,z)=>[cos(a)*r,sin(a)*r,z];
        for(let i=0;i<48;i++){
          if(rand()<.21)continue;
          const a=i*TAU/48,b=a+.121;
          const c=pick([gold,0x7d443d,0xeab268]);
          halo.quad(pt(a,r,0),pt(b,r,0),pt(b,r+.1,0),pt(a,r+.1,0),c);
          if(i%3===0)halo.tri(pt(a,r+.12,0),pt(b,r+.12,0),pt(a+.055,r+.51,0),c);
        }
        animateMesh(halo,bright,(o,t)=>{
          o.position.set(0,3.39,-13.5);
          o.rotation.set(j*.17,j*.09,t*(j%2?.044:-.059)+j);
        });
      }
      // Fan of fractured stairs and hexagonal pavers. Molten grout beneath.
      shine.box(0,-.068,.23,15.86,.04,7.4,0x8a281e);
      const r=.74;
      for(let i=-6;i<=6;i++)for(let j=-3;j<=4;j++){
        const x=i*r*1.5,z=(j+abs(i%2)*.5)*r*sqrt(3);
        if(z< -2.9 || x*x+z*z*.5>57)continue;
        const p=k=>polar(x,-.007,z,r-.012,TAU*k/6);
        const col=pick([0x422c40,0x342338,0x463143,0x44273c,0x392337]);
        for(let k=0;k<6;k++){
          const a=p(k),b=p(k+1);
          stone.tri([x,-.005,z],a,b,mul(color(col),rand(.92,1.06)));
          stone.quad(a,b,plus(b,[0,-.72,0]),plus(a,[0,-.72,0]),obsidian);
          if(rand()<.14)shine.line(a,b,.014,0xe35726,3);
        }
      }
      ringRunes(0,0,2.2,0xfc8e38,.81);
      for(let j=0;j<6;j++){
        const a=TAU*j/6;
        stone.tri(polar(0,.012,0,1.88,a),polar(0,.012,0,.65,a-.85),polar(0,.012,0,.65,a+.84),0x956139);
      }
      for(const s of [-1,1]){
        for(let i=0;i<6;i++){
          const x=(6.9+i*.83)*s,z=-.55-i*2.08,h=3.58+i*.89;
          stone.box(x,.34,z,1.62,.68,1.62,volcanic);
          stone.cyl(x,.53,z,h,.57,.46,obsidian,6);
          for(let j=0;j<5;j++){
            const y=.79+j*(h-.47)/4;
            stone.cyl(x,y,z,.1,.615,.614,gold,6);
            shine.cyl(x,y+.12,z,.054,.555,.548,lava,6);
          }
          for(const u of [-1,1])stone.pole([x+u*.38,h+.32,z],[x+u*.86,h+1.99,z],.33,0,obsidian,5,gold);
          stone.cyl(x,h+.34,z,.95,.64,.08,volcanic);
          glow(x,h+.96,z,1.4,lava);
          if(i>0)sag([x,h,z],[x-.83*s,h-.89,z+2.08],.9,.053,gold);
        }
        // Angular dragon head standards. Gold horns, cheek spines and glowing slit eyes.
        const x=6.39*s,z=-1.14;
        const v=(a,b,c)=>[x-a*s,b,z+c];
        stone.pole(v(-.31,.61,0),v(.04,2.1,0),.91,.65,obsidian,7,volcanic);
        stone.pole(v(.01,2.19,0),v(1.39,1.77,.06),.74,.34,volcanic,6,obsidian);
        stone.pole(v(.05,1.41,0),v(1.28,1.25,.05),.45,.22,obsidian,5);
        for(const d of [-1,1]){
          stone.pole(v(.26,2.46,d*.27),v(-.92,3.61,d*.69),.23,0,gold,5);
          stone.pole(v(.84,2.3,d*.36),v(-.37,2.91,d*.69),.14,.012,gold,4);
          for(let j=0;j<3;j++){
            stone.pole(v(.14*j,1.87-j*.16,d*.55),v(-.69,1.7-j*.3,d*1.07),.18,0,gold,5);
            const a=.8+j*.24;
            stone.pole(v(a,1.71,d*.2),v(a+.066,1.28+j*.034,d*.18),.081,.011,0xe1ad78,5);
          }
        }
        shine.tri(v(.17,2.41,.654),v(.67,2.14,.618),v(.39,2.13,.678),0xffab3a);
        glow(...v(.38,2.2,.71),.9,0xff5416,1.31);
        glow(...v(1.09,1.47,.31),1.22,lava,1.13);
        for(let i=0;i<9;i++){
          const x=s*rand(5.5,8.43),z=rand(.44,4.22);
          rock(x,-.03,z,.42,rand(.52,1.7),.49,obsidian,s*.31,5);
        }
        for(let i=0;i<8;i++){
          const x=s*rand(1.28,8.6),z=rand(-11,-5.5);
          const shard=new Batch(),r=rand(.1,.44);
          shard.cyl(0,0,0,r*2,r,0,volcanic,5,gold);
          shard.cyl(0,-r,0,r,0,r,obsidian,5);
          const h=rand(.33,4.5);
          animateMesh(shard,matte,(o,t)=>{
            o.position.set(x,h+.25*sin(t+z),z);
            o.rotation.set(x+.21*t,z+t*.11,s*.15*t);
          });
        }
      }
      motes(215,0xff8c48,.82,.027);
    }

    [tideway,harbor,reef,sanctuary,eclipse][level]();
    stone.mount(scene,matte);
    shine.mount(scene,bright);
    finishGlows();
    const update=t=>{time.value=t;for(const fn of updates)fn(t);};
    update(0);
    return {update};
  }
  window.MistRealms={create};
})();
