// One persistent render loop. Stage previews and battles share geometry, not simulation state.
window.MistTheater=(canvas,settings)=>{
  const T=THREE, width=()=>canvas.clientWidth, height=()=>canvas.clientHeight;
  let renderer;
  try{
    renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  }catch(e){
    document.body.classList.add('no-gl');
    return {show(){},action(){},setFlags(){},resize(){},valid:false};
  }
  const camera=new T.PerspectiveCamera(34,1,.08,170);
  const kinds=['bell','captain','serpent','monk','dragon'];
  let current='',scene,realm,hero,boss,mode,bits,stage,source,epoch=0,last=0,t=0;
  let flags={},cursor=0,look=0,impact=0,defeat=0;
  const colors=[0x97faff,0xffad54,0x6afbf1,0xfaaaed,0xff692d];
  const ratio=()=>Math.min(1.55,window.devicePixelRatio,Math.sqrt((settings.low?780000:2300000)/(width()*height())));
  function resize(){
    renderer.setPixelRatio(ratio());
    renderer.setSize(width(),height(),false);
    camera.aspect=width()/height();
    camera.updateProjectionMatrix();
  }
  addEventListener('resize',resize);resize();
  addEventListener('pointermove',e=>{cursor=e.clientX/innerWidth-.5},{passive:true});
  function dispose(){
    const drop=new Set();
    scene?.traverse(m=>{
      if(m.isInstancedMesh)drop.add(m);
      if(m.geometry)drop.add(m.geometry);
      for(let mat of [].concat(m.material||[])){
        drop.add(mat);if(mat.map)drop.add(mat.map);
      }
    });
    for(let resource of drop)resource.dispose();
    hero=boss=bits=realm=null;flags={};impact=defeat=0;
  }
  function actor(name,x,turn,size){
    const a=MistActors.create(name);
    const group=new T.Group();group.position.set(x,0,0);
    group.scale.setScalar(size);group.add(a.root);scene.add(group);
    const facing=new T.Group();group.remove(a.root);facing.add(a.root);group.add(facing);
    facing.rotation.y=turn;
    for(let j=0;j<4;j++){
      const disk=new T.Mesh(new T.CircleGeometry(1.08-j*.19,32),new T.MeshBasicMaterial({color:0x050b17,transparent:true,opacity:.19,depthWrite:false}));
      disk.rotation.x=-Math.PI/2;disk.position.y=.025+j*.002;disk.scale.y=.66;group.add(disk);
    }
    const rim=new T.Mesh(new T.RingGeometry(1.1,1.116,64),new T.MeshBasicMaterial({color:x<0?0x80efe1:colors[stage],transparent:true,opacity:.49,depthWrite:false}));
    rim.rotation.x=-Math.PI/2;rim.position.y=.045;rim.scale.y=.79;group.add(rim);
    return {a,group,facing,x,turn};
  }
  function effects(){
    const pool=new T.Group(), shards=[];
    const glow=new T.PointLight(0xffdb83,0,6);
    pool.add(glow);
    const mat=new T.MeshBasicMaterial({color:0xffffb3,transparent:true,blending:T.AdditiveBlending,depthWrite:false});
    const geo=new T.OctahedronGeometry(.055);
    for(let i=0;i<28;i++){
      const m=new T.Mesh(geo,mat);shards.push(m);pool.add(m);
    }
    const arc=new T.Mesh(new T.TorusGeometry(.94,.036,4,48,4.42),mat);
    pool.add(arc);scene.add(pool);pool.visible=false;
    // Fixed-size spell pool in world space, separate from the contact sparks.
    const echoes=new T.Group(),flare=mat.clone();
    const soundWave=new T.TorusGeometry(1,.025,5,44);
    const bolt=new T.OctahedronGeometry(1);
    const count=[4,3,18,14,26][stage];
    for(let i=0;i<count;i++)echoes.add(new T.Mesh(stage===0?soundWave:bolt,flare));
    scene.add(echoes);echoes.visible=false;
    return {pool,shards,mat,arc,glow,echoes,flare};
  }
  function spell(p){
    const {echoes,flare}=bits;
    echoes.visible=!!source&&!source.self&&p<1;
    if(!echoes.visible)return;
    const {move}=source;
    flare.color.set(stage===4&&flags.rage?0xff4716:colors[stage]);
    flare.opacity=Math.min(.85,p*12,(1-p)*3.2);
    echoes.children.forEach((m,i)=>{
      m.visible=true;
      const a=i*2.4+p*9;
      if(stage===0){
        // Pressure waves from the bell, strongest on the third swing.
        const u=(p-.055*i)*1.65;
        m.visible=u>0&&u<1;
        m.position.set(2.55-5.9*u,1.45,.65);
        m.rotation.y=1.26;
        m.scale.setScalar((.22+u)*(move.name==='沉钟坠'?1.55:1));
      }else if(stage===1){
        const u=p*2.15-.083*i;
        m.visible=i<move.hits&&u>0&&u<1;
        m.position.set(2.5-u*5.5,1.4+.65*sine(Math.PI*u)+(i-(move.hits-1)/2)*.41,.8);
        m.rotation.z=-.35*Math.cos(u*Math.PI);m.scale.set(.91,.058,.058);
      }else if(stage===2){
        const u=p*2.3-i*.041;
        m.visible=u>0&&u<1;
        m.position.set(2.45-u*5.45,1.4+.47*sine(a),.69+.4*Math.cos(a));
        m.rotation.z=a;m.scale.set(.21,.105,.1);
      }else if(stage===3){
        const recoil=move.drained&&p>.43;
        const u=recoil?(p-.43)*2.2-i*.023:p*2.6-i*.023;
        m.visible=u>0&&u<1;
        m.position.set((recoil?-1:1)*(2.98-u*5.96),1.44+(recoil?1.16:-.48)*sine(Math.PI*u)+.18*sine(a),.82);
        m.scale.set(.16,.08,.08);
      }else{
        const u=p*2.65-i*.043;
        m.visible=u>0&&u<1;
        const s=(flags.rage?.39:.26)*(1.24-u*.54);
        m.position.set(2.45-u*5.49,2.48-u+.22*sine(a),.69+.22*Math.cos(a));
        m.rotation.z=a;m.scale.set(.5,s,s);
      }
    });
  }
  function show(next,level=0,role='guardian'){
    const key=next+'-'+level+'-'+role;
    if(current===key){
      if(mode==='duel'){flags={};impact=defeat=0;source=null}
      return;
    }
    dispose();current=key;mode=next;stage=level;epoch=performance.now();
    scene=new T.Scene();scene.background=new T.Color(0x0e222d);
    if(mode==='home')realm=MistHaven(scene);
    else {
      realm=MistRealms.create(scene,level);
      if(mode==='duel'){
        hero=actor(role,-3.35,.92,1.08);boss=actor(kinds[level],3.35,-.86,level===4?.91:1);
        bits=effects();
      }else if(mode==='crew')hero=actor(role,0,.43,1.12);
      else boss=actor(kinds[level],0,-.5,level===4?.91:1);
    }
    frame(performance.now(),true);
  }
  const sine=Math.sin;
  function frame(now,force=false){
    if(!scene||(!force&&(document.hidden||now-last<(settings.still?90:settings.low?32:15))))return;
    const dt=Math.min(.08,(now-last)*.001);
    last=now;
    if(!settings.still)t+=dt;
    look+=((settings.still?0:cursor)-look)*dt*2;
    const intro=settings.still?0:Math.exp(-Math.max(0,now-epoch)*.0028);
    const ar=camera.aspect,d=Math.max(1,1.3/ar);
    camera.clearViewOffset();
    if(mode==='home'){
      camera.fov=38;
      camera.position.set(look*.54,2.55+.045*sine(t*.43),17+1.75*intro);
      camera.lookAt(look*.30,2.58,0);
    }else if(mode==='duel'){
      const punch=settings.still||!impact?0:Math.max(0,1-(now-impact-180)/230);
      const k=punch>1?0:punch;
      camera.fov=33;
      camera.position.set(look*.56+k*.1*sine(now*.15),4.28+k*.08*sine(now*.2),14.5*d+.75*intro-.58*k);
      camera.lookAt(.15*look,1.12,0);
    }else{
      // Off-axis lens keeps a portrait composition without the turning stage clipping into the set.
      const left=mode==='crew',z=left?8.75:mode==='map'?10.8:11.25;
      camera.fov=34;
      camera.position.set(1.1*look+1.24*sine(t*.17),left?2.05:2.55,z*d+intro*1.9);
      camera.lookAt(0,left?1.43:1.67,0);
      if(ar>.93)camera.setViewOffset(width(),height(),width()*(left?.208:-.206),0,width(),height());
    }
    camera.updateProjectionMatrix();
    realm.update(t);
    const progress=impact&& !settings.still ?Math.min(1,(now-impact)/520):1;
    const peak=p=>Math.max(0,1-Math.abs(progress-p)*3.2);
    const step=peak(.353),hit=peak(.61);
    for(const unit of [hero,boss]){
      if(!unit)continue;
      const self=unit===hero,attacking=self===source?.self;
      const dying=defeat&&(self===flags.loss);
      const end=dying?Math.min(1,Math.max(0,(now-defeat-180)/600)):0;
      const state={attack:attacking&&!source?.cast?step:0,hit:!attacking&&!source?.cast?hit:0,cast:attacking&&source?.cast?step:0,
        dead:end,guard:self?!!flags.block:!!flags.shield,rage:!self&&!!flags.rage};
      unit.group.position.x=unit.x+(self?1:-1)*(state.attack*.68-state.hit*.26);
      unit.facing.rotation.y=unit.turn+(mode==='duel'?0:sine(t*.44)*.13);
      unit.a.update(t,state);
    }
    if(bits){
      spell(progress);
      const {pool,arc,glow,shards,mat}=bits;
      pool.visible=progress<1;
      if(pool.visible){
        const {self,cast,color}=source;
        const dest=cast?(self?-1:1):(self?1:-1);
        const u=cast?1:Math.min(1,progress*2.4);
        const k=Math.max(0,(progress-.34)/.66);
        pool.position.set(dest*(u*5.6-2.35),1.46+sine(u*Math.PI)*.58,.69);
        glow.color.set(color);glow.intensity=11*(1-k);
        mat.color.set(color);mat.opacity=1-k;
        arc.rotation.set(.22,cast?.24:dest*1.03,progress*6);arc.scale.setScalar(.16+u*.72+.7*k);
        shards.forEach((m,i)=>{
          const a=i*2.399+bias(i)*.34;
          const v=(.04+k*(1.12+(i%5)*.4));
          m.position.set(Math.cos(a)*v,Math.sin(a)*v+.35*k-k*k,Math.sin(i)*.74*k);
          m.rotation.z=a;m.scale.set(2.5+(i%5),.7,.7);
        });
      }
    }
    renderer.render(scene,camera);
  }
  function bias(i){return sine(i*37)}
  renderer.setAnimationLoop(time=>frame(time));
  canvas.addEventListener('webglcontextrestored',()=>location.reload());
  return {show,resize,valid:true,
    action(self,cast,color,move){source={self,cast,move,color:color||(self?0xffe79b:colors[stage])};impact=performance.now();},
    setFlags(g){
      flags={block:g.block,shield:g.shield,rage:g.enraged,loss:!g.hp};
      if((!g.hp||!g.enemy)&&!defeat)defeat=performance.now();
    }};
};

// Short synthesised physical sound effects: filtered surf, metal, paper and impacts.
window.MistFoley=(settings)=>{
  let ctx,master,noise,air;
  function start(){
    if(ctx){if(ctx.state==='suspended')ctx.resume().catch(()=>{});return}
    if(!settings.audio||!window.AudioContext)return;
    ctx=new AudioContext();master=ctx.createGain();master.gain.value=.53;master.connect(ctx.destination);
    noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate);
    const data=noise.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
    air=ctx.createBufferSource();air.buffer=noise;air.loop=true;
    const filter=ctx.createBiquadFilter();filter.frequency.value=510;
    const amp=ctx.createGain();amp.gain.value=.07;
    const surge=ctx.createOscillator();surge.frequency.value=.15;const wind=ctx.createGain();wind.gain.value=.025;
    surge.connect(wind);wind.connect(amp.gain);surge.start();air.connect(filter).connect(amp).connect(master);air.start();
  }
  function volume(){
    if(master)master.gain.setTargetAtTime(settings.audio&&!document.hidden ? .53 : 0,ctx.currentTime,.02);
  }
  document.addEventListener('visibilitychange',volume);
  return (kind='click')=>{
    try{
      start();volume();if(!settings.audio||!ctx)return;
      const specs={hit:[670,.32,.79,144],cast:[1860,.37,.27,550],enemy:[410,.48,1,100],click:[2950,.079,.22,420],deal:[880,.14,.25,260],win:[1800,.96,.22,660]};
      const [freq,dur,vol,ring]=specs[kind]||specs.click;
      const n=ctx.currentTime;
      for(let i=0;i<2;i++){
        const s=i?ctx.createOscillator():ctx.createBufferSource(),a=ctx.createGain(),f=ctx.createBiquadFilter();
        if(i){s.frequency.value=ring;s.frequency.exponentialRampToValueAtTime(ring*(kind==='cast'?1.78:.32),n+dur)}
        else s.buffer=noise;
        f.frequency.value=freq;f.type=i?'lowpass':'bandpass';
        a.gain.setValueAtTime(0,n);a.gain.linearRampToValueAtTime(vol*(i?.27:1),n+.008);
        a.gain.exponentialRampToValueAtTime(.0001,n+dur);
        s.connect(f).connect(a).connect(master);s.start(n);s.stop(n+dur);
      }
    }catch{}
  };
};
