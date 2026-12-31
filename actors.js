// The eight rigs are generated in model space. Each moving part has one
// shaded batch and, when needed, a second batch for its luminous inlays.
(() => {
  'use strict';
  const PI = Math.PI, TAU = PI*2, {sin, cos} = Math;
  const sides = [-1,1], V = p => new THREE.Vector3(...p);
  const colors = {
    guardian: [0x142c3b,0x156878,0x2ca7a9,0xbed2cf,0xeab96b,0x90fffb],
    ranger:   [0x292131,0x972c30,0xe74929,0x8f5846,0xf1b95b,0xffdb74],
    mage:     [0x241c4c,0x533998,0x9568d9,0xd5dbee,0xf1c77f,0xd2bdff],
    bell:     [0x13272d,0x11484c,0x248478,0x8d6945,0xf4c16d,0x62ffff],
    captain:  [0x29192a,0x862239,0xd53132,0x464059,0xe6ad60,0xff7241],
    serpent:  [0x11223e,0x1d5171,0x13a9ae,0x9ee9e0,0xd0ac6a,0x7afff2],
    monk:     [0x231831,0x5d337c,0x9660d4,0xf3e6ce,0xeabb65,0xffc8ff],
    dragon:   [0x221422,0x651529,0xb92325,0x523548,0xe99845,0xff9939]
  };
  function create(kind) {
    if (!Object.prototype.hasOwnProperty.call(colors,kind)) throw Error('Unknown mist actor '+kind);
    const [ink,deep,bright,plate,gold,fire] = colors[kind];
    const night = 0x0c0d1b, bronze = kind==='monk' ? 0x996236 : 0x83502b, bone = 0xfce7bd;
    const bell=kind==='bell', captain=kind==='captain', ranger=kind==='ranger';
    const mage=kind==='mage', monk=kind==='monk', dragon=kind==='dragon';
    const root=new THREE.Group(), batches=new Map(), effects=[], paint=new Map();
    root.name='mist-'+kind;
    function joint(parent, pos=[0,0,0], rot=[0,0,0], size=1) {
      const group=new THREE.Group();
      parent.add(group); group.position.set(...pos); group.rotation.set(...rot);
      if (Array.isArray(size)) group.scale.set(...size);
      else group.scale.setScalar(size);
      return group;
    }
    // A negative color is luminous. All colors are baked into vertex data.
    function face(node, c, a, b, d, value=1) {
      if (!batches.has(node)) batches.set(node,[null,null]);
      const sets=batches.get(node), i=+(c<0);
      const buf=sets[i] || (sets[i]={p:[],c:[]});
      if(!paint.has(c)) paint.set(c,new THREE.Color(Math.abs(c)));
      const col=paint.get(c);
      buf.p.push(...a,...b,...d);
      for (let k=0;k<3;k++) buf.c.push(col.r*value,col.g*value,col.b*value);
    }
    function bridge(node,c,a,b,value=1){
      for(let i=0;i<a.length;i++){
        const j=(i+1)%a.length, tint=value*(i%3===0?.96:1);
        face(node,c,a[i],b[i],a[j],tint);face(node,c,b[i],b[j],a[j],tint);
      }
    }
    function cap(node,c,loop,center,reverse=false){
      for(let i=0;i<loop.length;i++){
        const n=(i+1)%loop.length;
        if(reverse) face(node,c,center,loop[n],loop[i]);
        else face(node,c,center,loop[i],loop[n]);
      }
    }
    // A stack of elliptical rings, from a pattern of [y, radiusX, radiusZ, z, x].
    function lathe(g,c,stops,n=10,phase=0){
      let prev;
      stops.forEach(([y,w,d=w,z=0,x=0],k)=>{
        const ring=[];
        for(let j=0;j<n;j++){
          let a=TAU*j/n+phase;
          ring.push([x+w*sin(a),y,z+d*cos(a)]);
        }
        if(prev) bridge(g,Array.isArray(c)?c[k-1]:c,prev,ring,.78+.22*k/(stops.length-1));
        else cap(g,Array.isArray(c)?c[0]:c,ring,[x,y,z],true);
        if(k===stops.length-1) cap(g,Array.isArray(c)?c[k-1]:c,ring,[x,y,z]);
        prev=ring;
      });
    }
    function oval(g,c,[x,y,z],w,h=w,d=w,n=8){
      lathe(g,c,[[-.98,.22],[-.52,.85],[.14,1],[.72,.7],[1,.08]].map(([t,r])=>[y+h*t,w*r,d*r,z,x]),n);
    }
    // Swept tubes. The cross-section is parallel transported at each bend.
    function stroke(g,c,path,rad,n=6){
      let prev,side;
      const pts=path.map(V);
      pts.forEach((p,i)=>{
        const dir=pts[Math.min(i+1,pts.length-1)].clone().sub(pts[Math.max(0,i-1)]).normalize();
        if(!side || Math.abs(side.dot(dir))>.995) side=Math.abs(dir.x)<.94?V([1,0,0]):V([0,0,1]);
        const cross=side.clone().cross(dir).normalize();
        side=dir.clone().cross(cross).normalize();
        const r=Array.isArray(rad)?rad[i]:rad, ring=[];
        for(let j=0;j<n;j++) {
          const a=TAU*j/n;
          ring.push(p.clone().addScaledVector(side,r*cos(a)).addScaledVector(cross,r*sin(a)).toArray());
        }
        if(prev) bridge(g,c,prev,ring); else cap(g,c,ring,path[i],true);
        if(i===pts.length-1) cap(g,c,ring,path[i]);
        prev=ring;
      });
    }
    function ring(g,c,[x,y,z],r,thickness,start=0,end=TAU,n=24){
      const path=[];
      for(let j=0;j<=n;j++){
        const a=start+(end-start)*j/n;
        path.push([x+r*cos(a),y+r*sin(a),z]);
      }
      stroke(g,c,path,thickness,5);
    }
    function gem(g,c,[x,y,z],w,h=w,d=w){
      const belt=[[x-w,y,z],[x,y-h,z],[x+w,y,z],[x,y+h,z]];
      cap(g,c,belt,[x,y,z+d]);cap(g,c,belt,[x,y,z-d],true);
    }
    function panel(g,c,outline,depth=.04,trim=0){
      const center=[0,0,0];
      outline.forEach(a=>a.forEach((v,i)=>center[i]+=v/outline.length));
      const front=[center[0],center[1],center[2]+depth];
      cap(g,c,outline,front);
      if(trim)stroke(g,trim,[...outline,outline[0]],.013,5);
    }
    function star(g,c,pos,rx,ry,depth=.025){
      const [x,y,z]=pos, b=[];
      for(let i=0;i<8;i++){
        const a=i*PI/4;
        b.push([x+rx*sin(a)*(i%2?.32:1),y+ry*cos(a)*(i%2?.32:1),z]);
      }
      cap(g,c,b,[x,y,z+depth]);
    }
    function align(g,a,b){
      g.position.set(...a);
      const target=V(b).sub(g.position);
      g.scale.y=target.length();
      g.quaternion.setFromUnitVectors(V([0,1,0]),target.normalize());
    }
    // Layered, tapered lengths of fabric. Adjacent strips have independent bones.
    function train(parent,p,dx,dy,dz,width,c,phase,edge=gold){
      const f=joint(parent,p), path=[0,.25,.55,.83,1];
      let l,r;
      path.forEach((s,i)=>{
        const w=width*[.65,1,1.05,.87,.035][i];
        const a=[dx*s-w,dy*s+sin(s*5+phase)*s*.075,dz*s*s];
        const b=[dx*s+w,dy*s+sin(s*5+phase+.55)*s*.075,dz*s*s+s*.04];
        if(l){
          face(f,c,a,l,r,.98-.13*s);
          face(f,c,r,b,a,.84-.09*s);
          stroke(f,edge,[l,a],.009,4);
          if(i===3) stroke(f,edge,[a,b],.014,4);
        }
        l=a;r=b;
      });
      effects.push((t,u)=>{ f.rotation.x=.08*sin(t*2.5+phase)+.21*u.attack+.14*u.cast;
        f.rotation.z=.055*cos(t*1.75+phase)+.055*u.hit; });
    }
    function blade(g,len,wide,bend=0){
      const stops=[[0,.5],[.09,1.15],[.21,.78],[.78,.66],[.93,.48],[1,.005]];
      let last;
      for(const [s,w] of stops){
        const x=bend*s*s, y=.125+s*len, b=w*wide;
        const a=[[x-b,y,0],[x,y,b*.42],[x+b,y,0],[x,y,-b*.42]];
        if(last) for(let i=0;i<4;i++){
          const j=(i+1)%4;
          const col=[0xbfe5ee,0x7594a7,0xa5c7d4,0xe5f9ff][i];
          face(g,col,last[i],last[j],a[i]);
          face(g,col,a[i],last[j],a[j]);
        }
        last=a;
      }
      stroke(g,-fire,stops.slice(1,-1).map(([s,w])=>[bend*s*s,.125+s*len,w*wide*.425]),[.014,.011,.009,.001],5);
      stroke(g,bronze,[[0,-.28,0],[0,.14,0]],.037);
      gem(g,gold,[0,-.27,0],.06,.085,.05);
      for(const s of sides){
        stroke(g,gold,[[0,.14,0],[s*.17,.1,0],[s*.28,.2,0]],[.065,.044,.007]);
      }
      gem(g,gold,[0,.14,0],.085,.13,.06);
      gem(g,-fire,[0,.14,.05],.046,.077,.022);
    }
    const base=joint(root);
    const torso=joint(base);
    function wingedHelm(h) {
      lathe(h,[ink,plate,plate,plate],[[-.23,.16,.17,.055],[-.13,.247,.238],[.056,.267,.228],[.195,.185,.17],[.245,.066,.07]],10);
      for(const s of sides){
        panel(h,ink,[[0,.04,.265],[s*.243,.069,.124],[s*.16,-.11,.208],[0,-.114,.264]],.014);
        panel(h,-fire,[[s*.036,-.038,.276],[s*.184,.007,.202],[s*.145,-.039,.224],[s*.041,-.074,.271]],.002);
        panel(h,plate,[[s*.047,-.11,.266],[s*.25,-.015,.142],[s*.22,-.196,.126],[s*.084,-.241,.214]],.043,gold);
        stroke(h,gold,[[0,.021,.277],[s*.21,.073,.184],[s*.292,.145,.06]],[.018,.031,.017]);
        for(let k=0;k<3;k++) stroke(h,k===2?gold:plate,
          [[s*.213,.02-k*.074,0],[s*(.31-.01*k),.115-k*.064,-.046],[s*(.39-.02*k),.324-k*.101,-.16]],[.063,.06,.002],5);
      }
      gem(h,gold,[0,.02,.252],.045,.2,.052);
      stroke(h,bright,[[0,.202,0],[0,.346,-.08],[0,.41,-.26],[0,.318,-.49],[0,.09,-.65]],[.083,.107,.111,.074,.003],8);
      train(h,[0,.34,-.27],.1,-.41,-.6,.067,deep,.2,bright);
    }
    function hood(h){
      lathe(h,[deep,ink,deep,deep],[[-.205,.235,.202],[.013,.285,.264,-.01],[.193,.229,.209,-.02],[.28,.116,.12,-.11],[.325,.033,.054,-.245]],10);
      const brim=[[-.212,-.176,.179],[-.222,.086,.174],[-.083,.187,.222],[0,.132,.292],[.083,.187,.222],[.222,.086,.174],[.212,-.176,.179],[0,-.215,.212]];
      panel(h,night,brim,.025,gold);
      for(const s of sides){
        gem(h,-fire,[s*.1,.005,.258],.059,.016,.01);
        stroke(h,bronze,[[s*.181,.15,.19],[s*.2,-.065,.191],[s*.265,-.26,.123]],[.052,.045,.003]);
      }
      lathe(h,[deep,bright,deep,bright],[[-.328,.248,.207],[-.267,.339,.299],[-.208,.286,.298],[-.142,.272,.292],[-.076,.213,.289]]);
      for(const s of sides){
        train(h,[.1*s,-.235,-.135],.46*s,-.41,-.86,.12,bright,1.5*s,deep);
        train(h,[.12*s,-.27,-.18],.21*s,-.69,-.88,.075,deep,1.1*s,bright);
      }
    }
    function astralMask(h){
      oval(h,ink,[0,-.017,.018],.227,.252,.219,10);
      for(const s of sides){
        panel(h,plate,[[0,.12,.231],[s*.15,.222,.127],[s*.218,.011,.103],[s*.138,-.142,.156],[0,-.225,.172]],.031,gold);
        stroke(h,ink,[[s*.041,-.008,.254],[s*.133,.01,.219],[s*.202,.072,.14]],[.021,.02,.001]);
        stroke(h,-fire,[[s*.044,-.007,.265],[s*.126,.01,.236]],[.012,.006]);
        stroke(h,gold,[[s*.126,.09,.146],[s*.25,.237,.06],[s*.275,.397,-.025]],[.065,.039,.002]);
        stroke(h,plate,[[s*.185,.109,.011],[s*.245,-.165,.111],[s*.298,-.311,.123],[s*.238,-.525,.167]],[.086,.074,.043,.002]);
        for(let i=0;i<2;i++) train(h,[s*(.142+i*.07),.058,-.108],s*(.16+.063*i),-.83-.19*i,-.46,.098,plate,4*s+i,bright);
        gem(h,-fire,[s*.283,-.191,.143],.03,.095,.03);
      }
      star(h,gold,[0,.148,.242],.125,.233);
      gem(h,-fire,[0,.142,.265],.044,.093,.024);
      ring(h,gold,[0,.023,-.2],.368,.013);
      for(let i=-3;i<=3;i++){
        gem(h,i%2?-fire:gold,[.371*sin(i*.56),.023+.371*cos(i*.56),-.2],.033,.067,.024);
      }
    }
    function bellHead(h) {
      // An inverted bell with an openwork crown and a lit crack for a visor.
      lathe(h,[bronze,gold,plate,ink,plate,bronze,plate,gold],
        [[-.27,.427],[-.238,.438],[-.194,.395],[-.097,.334],[.003,.31],[.211,.283],[.245,.28],[.306,.21],[.338,.105]],12);
      ring(h,bronze,[0,.368,0],.123,.043);
      for(let i=0;i<12;i++){
        const t=i*TAU/12,u=sin(t),v=cos(t);
        stroke(h,gold,[[u*.396,-.2,v*.396],[u*.314,.014,v*.314],[u*.282,.185,v*.282],[u*.172,.321,v*.172]],[.022,.012,.018,.007]);
        if(i===0 || i===1 || i===11)continue;
        const a=t+PI/12;
        gem(h,deep,[.31*sin(a),.09,.31*cos(a)],.041,.087,.041);
      }
      for(const s of sides){
        stroke(h,-fire,[[s*.035,-.055,.34],[s*.175,-.038,.285],[s*.277,-.014,.175]],[.029,.025,.006]);
        stroke(h,bronze,[[s*.266,.057,-.033],[s*.431,.125,-.084],[s*.493,.345,-.121],[s*.413,.464,-.144]],[.074,.052,.031,.001]);
      }
      star(h,gold,[0,.141,.312],.099,.149);
      gem(h,-fire,[0,.147,.343],.033,.057,.022);
    }
    function pirate(h) {
      oval(h,bone,[0,0,0],.255,.247,.232);
      oval(h,night,[0,-.135,.136],.199,.107,.113);
      for(const s of sides){
        gem(h,night,[s*.102,.002,.206],.101,.078,.052);
        if(s>0) gem(h,-fire,[s*.102,0,.258],.043,.024,.014);
        stroke(h,gold,[[s*.011,-.065,.268],[s*.115,-.12,.232],[s*.244,-.079,.162]],[.032,.045,.002]);
        for(let i=0;i<3;i++) stroke(h,i===2?deep:ink,[[s*.17,-.05,-.05],[s*.24,-.18-i*.027,.031],[s*(.25-i*.085),-.355-i*.054,.14]],[.068,.077,.002]);
        ring(h,gold,[s*.248,-.099,.088],.054,.012,0,TAU,10);
      }
      stroke(h,night,[[-.213,.125,.116],[-.108,.004,.239],[0,-.047,.222]],[.022,.017,.009]);
      for(let i=-2;i<=2;i++) oval(h,bone,[i*.031,-.148,.243],.014,.027,.014,5);
      stroke(h,ink,[[0,-.19,.176],[.025,-.332,.191],[.074,-.453,.144]],[.126,.077,.003]);
      lathe(h,[bright,ink,ink],[[.066,.264,.255],[.145,.294,.266],[.334,.25,.203],[.374,.18,.16]],9);
      const hat=[[-.598,.242,0],[-.34,.259,.204],[0,.467,.263],[.34,.259,.204],[.598,.242,0],[.335,.121,.153],[0,.079,.325],[-.335,.121,.153]];
      panel(h,ink,hat,.088,gold);
      star(h,gold,[0,.246,.292],.148,.132);
      oval(h,bone,[0,.264,.321],.066,.061,.034);
      for(const s of sides) gem(h,night,[s*.025,.261,.355],.014,.017,.011);
      for(let k=0;k<3;k++){
        const path=[[-.29,.163,-.12],[-.355,.425,-.215],[-.501-.036*k,.617-k*.07,-.249],[-.708,.541-k*.084,-.265]];
        stroke(h,k===1?bright:deep,path,[.011,.069,.058,.002]);
      }
    }

    function legs() {
      if(monk){
        for(const s of sides){
          stroke(base,deep,[[.106*s,.939,0],[s*.514,.763,.181],[-s*.147,.818,.427]],[.153,.151,.116],9);
          oval(base,ink,[-s*.251,.876,.452],.17,.103,.09);
          train(base,[.25*s,.912,-.12],s*.42,-.64,-.17,.145,plate,3*s);
        }
        train(base,[0,1.031,.441],.06,-.85,.23,.176,bright,1);
        return;
      }
      if(mage){
        lathe(base,[gold,deep,ink,deep,plate],[[.025,.53,.383,-.091],[.072,.52,.375,-.095],[.409,.383,.275,-.044],[.725,.246,.221],[1.005,.237,.169],[1.164,.188,.123]],12,PI/12);
        for(const s of sides) {
          panel(base,plate,[[0,1.04,.201],[s*.215,.939,.088],[s*.391,.314,.128],[s*.19,.078,.248],[s*.092,.671,.188]],.019,gold);
          train(base,[s*.164,1.137,-.002],s*.365,-.968,-.456,.144,bright,3*s);
        }
        star(base,gold,[0,.498,.25],.059,.24);
        return;
      }
      for(const s of sides){
        const spread=bell?.398:ranger?.375:.292;
        // Reverse the lead foot on the opponent side of the stage.
        const ankle=[s*spread,.113,s*(ranger?.258:bell||captain?-.18:.161)],knee=[s*(spread-.046),.571,ankle[2]*.74+.111];
        const boot=joint(base,ankle,[0,s*.24,0]);
        lathe(boot,[night,ink,ink],[[-.11,.141,.241,.077],[-.067,.145,.243,.077],[.032,.13,.22,.072],[.12,.11,.123,0]],8);
        oval(boot,captain?bronze:plate,[0,-.007,.19],.127,.081,.145);
        stroke(base,ink,[[.145*s,1.048,0],knee,ankle],[.165,.117,.097],8);
        const shank=joint(base);
        align(shank,ankle,knee);
        lathe(shank,[gold,captain?ink:plate,captain?ink:plate,gold],
          [[.134,.109],[.19,.112],[.669,.143],[.852,.146],[.91,.149]],8);
        if(captain) lathe(shank,[gold,deep],[[.796,.17],[.844,.174],[1,.152]],8);
        else {
          panel(shank,deep,[[0,.111,.126],[-.074,.743,.119],[0,.885,.158],[.074,.743,.119]],.029,gold);
          gem(base,gold,[knee[0],knee[1],knee[2]+.087],.146,.151,.102);
          gem(base,plate,[knee[0],knee[1],knee[2]+.142],.109,.119,.071);
        }
        const fauld=joint(base,[s*.214,1.082,.018],[0,.33*s,.23*s]);
        lathe(fauld,[bronze,plate,ink,plate],[[-.35,.157,.176],[-.312,.162,.19],[-.192,.153,.18],[-.172,.158,.187],[-.012,.131,.144]],8);
      }
      train(base,[0,1.142,.193],.017,-.52,.159,.118,bright,.3);
    }
    function shoulder(g,s){
      const f=joint(g,[s*(bell?.476:.369),.643,.01],[0,0,-.21*s],bell?1.31:1);
      if(mage||monk) {
        oval(f,plate,[0,0,0],.175,.138,.186);
        gem(f,gold,[s*.038,0,.171],.109,.174,.055);
        return;
      }
      const color=captain||ranger ? deep : plate;
      lathe(f,[bronze,gold,color,ink,color,gold],
        [[-.164,.191,.216],[-.14,.218,.233],[-.104,.215,.232],[.028,.222,.234],[.046,.228,.236],[.152,.154,.174],[.171,.091,.119]],8);
      if(bell) {
        for(let k=0;k<3;k++){
          stroke(f,k===0?gold:bronze,[[.063*s,.132,-.109+k*.102],[.199*s,.261,-.133+k*.116],[.257*s,.373-k*.04,-.184+k*.124]],[.069,.036,.001]);
        }
      }
      if(captain){
        for(let i=0;i<8;i++) {
          const a=-.69+i*.418,x=.221*s*cos(a),z=.232*sin(a);
          stroke(f,gold,[[x,-.117,z],[x*1.06,-.273+.02*(i%2),z*1.081]],[.021,.01],5);
        }
      }
      gem(f,ink,[0,.001,.229],.093,.113,.038);
      gem(f,bell?-fire:gold,[0,.002,.255],.057,.069,.02);
    }
    function body() {
      const bulk=bell?1.29:(mage?.83:1);
      const chest=joint(torso,[0,0,0],[0,0,0],[bulk,1,bulk]);
      lathe(chest,[ink,ink,deep,ink,deep,ink],
        [[-.062,.241,.192],[.12,.259,.18],[.244,.221,.164],[.478,.303,.213],[.661,.362,.209],[.748,.273,.181],[.802,.152,.133]]);
      for(const s of sides) {
        shoulder(torso,s);
        panel(chest,ranger||captain?deep:plate,[
          [0,.621,.253],[s*.2,.752,.137],[s*.353,.624,.084],[s*.292,.407,.16],[0,.278,.211]],.075,gold);
        panel(chest,ink,[[0,.59,.262],[s*.294,.76,.14],[s*.21,.543,.222],[0,.46,.268]],.036);
        if(!ranger && !mage && !monk && !captain) {
          for(let i=0;i<3;i++){
            const y=.468-i*.078;
            stroke(chest,gold,[[s*.277,y,.183],[s*.111,y-.092,.225],[0,y-.112,.23]],[.016,.015,.005]);
          }
        }
        if(!ranger)train(chest,[.193*s,.669,-.147],s*(monk?.58:.266),monk?-1.18:-1.475,-.575,.264,deep,2.7*s);
      }
      lathe(chest,[gold,ink,gold],[[.038,.266,.206],[.066,.266,.207],[.156,.27,.193],[.179,.258,.194]]);
      gem(chest,gold,[0,.113,.207],.105,.093,.045);
      gem(chest,-fire,[0,.113,.241],.049,.045,.016);
      lathe(chest,[ink,bright,gold],[[.639,.193,.191],[.72,.315,.229],[.806,.313,.231],[.839,.315,.229]]);
      if(bell||monk) {
        ring(chest,bronze,[0,.528,.24],.179,.035);
        oval(chest,ink,[0,.528,.247],.171,.171,.039);
        star(chest,-fire,[0,.53,.291],.137,.163);
        for(let i=0;i<12;i++){
          const a=i*TAU/12;
          gem(chest,gold,[sin(a)*.169,.53+cos(a)*.169,.278],.019,.028,.019);
        }
      } else if(ranger||captain) {
        stroke(chest,bronze,[[-.278,.722,.149],[0,.45,.289],[.258,.186,.122]],.049);
        gem(chest,gold,[-.041,.489,.314],.067,.076,.036);
        if(ranger) {
          const q=joint(chest,[-.168,.601,-.214],[0,0,.24]);
          lathe(q,[bronze,ink,gold],[[-.407,.08],[-.328,.129],[.263,.135],[.293,.143]]);
          for(let k=-1;k<=1;k++){
            stroke(q,bronze,[[k*.05,.244,0],[k*.088,.652,.016]],[.014,.012]);
            gem(q,bright,[k*.088,.619,.016],.033,.083,.019);
          }
        }
      } else {
        star(chest,gold,[0,.587,.289],.142,.197);
        gem(chest,-fire,[0,.59,.307],.058,.093,.024);
      }
      if(monk) {
        for(let i=0;i<=16;i++){
          const a=i*PI/16;
          oval(chest,i%4===0?gold:night,[.303*cos(a),.746-.418*sin(a),.17+.141*sin(a)],.046);
        }
      }
    }
    function shield(h) {
      const faceplate=joint(h,[0,0,.082],[.05,.309,-.05]);
      const shape=[[0,.607],[.383,.393],[.388,.043],[.275,-.296],[0,-.605],[-.275,-.296],[-.388,.043],[-.383,.393]];
      for(const [k,z,c] of [[1,0,bronze],[.929,.035,plate],[.831,.076,deep]]) {
        panel(faceplate,c,shape.map(([x,y])=>[x*k,y*k,z]),.078,gold);
      }
      for(const s of sides)for(let i=0;i<3;i++) {
        const y=.249-i*.112;
        panel(faceplate,i===1?gold:plate,[[s*.045,y-.122,.18],[s*(.296-.021*i),y,.15],[s*.21,y-.115,.158],[s*.038,y-.165,.18]],.017);
      }
      gem(faceplate,gold,[0,0,.16],.117,.467,.056);
      gem(faceplate,-fire,[0,0,.204],.058,.219,.021);
      const ward=joint(faceplate,[0,0,.229]);
      ring(ward,-fire,[0,0,0],.636,.009,0,TAU,12);
      ring(ward,-fire,[0,0,0],.708,.007,0,TAU,6);
      effects.push((t,u)=>{ward.visible=u.guard||u.cast>.095; ward.rotation.z=t*.553;});
    }
    function staff(h) {
      stroke(h,ink,[[0,-.945,0],[0,.963,0]],.039,8);
      for(const y of [-.883,-.223,.237,.656,.844]){
        stroke(h,gold,[[0,y-.056,0],[0,y+.04,0]],[.063,.049]);
      }
      for(const s of sides){
        stroke(h,gold,[[0,.594,0],[s*.117,.862,.031],[s*.255,1.018,.011],[s*.28,1.241,-.022],[s*.141,1.435,0]],[.034,.045,.067,.038,.001]);
        stroke(h,plate,[[s*.113,.845,0],[s*.32,.94,0],[s*.392,1.054,0]],[.043,.047,.001]);
      }
      ring(h,gold,[0,1.135,.021],.218,.013);
      const orb=joint(h,[0,1.13,0]);
      gem(orb,bright,[0,0,0],.125,.232,.125);
      gem(orb,-fire,[0,0,0],.139,.146,.139);
      effects.push((t,u)=>{orb.rotation.y=t*1.54;orb.position.y=1.13+sin(t*2)*.045+u.cast*.12;});
    }
    function bow(h) {
      stroke(h,bronze,[[0,-.187,0],[0,.181,0]],.036);
      for(const s of sides) {
        const path=[[0,.124*s,0],[0,.313*s,.059],[0,.556*s,-.035],[0,.749*s,-.225],[0,.86*s,-.214]];
        stroke(h,gold,path,[.056,.073,.042,.024,.004],7);
        stroke(h,deep,path.map(([x,y,z])=>[x,y,z+.036]),[.037,.049,.029,.009,.002]);
        stroke(h,gold,[[0,.236*s,.08],[0,.541*s,.121],[0,.677*s,.043]],[.04,.034,.001]);
        gem(h,-fire,[0,.255*s,.133],.028,.08,.026);
      }
    }
    function crossbow(hand) {
      stroke(hand,bronze,[[0,0,-.204],[0,.088,.559],[0,.075,.823]],[.085,.112,.072],8);
      for(const s of sides){
        stroke(hand,gold,[[0,.085,.546],[s*.245,.097,.59],[s*.465,.065,.445],[s*.564,.038,.239]],[.069,.061,.04,.008]);
        stroke(hand,-fire,[[s*.544,.043,.261],[0,.101,-.134]],.008,4);
        stroke(hand,ink,[[s*.063,.165,-.144],[s*.063,.165,.836]],.043,8);
        gem(hand,-fire,[s*.063,.165,.818],.061,.054,.167);
        gem(hand,gold,[s*.255,.11,.601],.091,.061,.044);
      }
      ring(hand,gold,[0,.229,.511],.084,.016);
    }
    function bellHammer(h) {
      stroke(h,ink,[[0,-.456,0],[0,.987,0]],.049,8);
      for(let k=0;k<4;k++)stroke(h,gold,[[0,-.43+.294*k,0],[0,-.374+.294*k,0]],.063);
      const cap=joint(h,[0,.727,0],[1.45,0,0]);
      lathe(cap,[gold,bronze,deep,bronze,plate,gold],
        [[-.437,.351],[-.378,.369],[-.296,.295],[-.217,.272],[.184,.239],[.276,.19],[.311,.114]],12);
      for(let i=0;i<8;i++){
        const t=TAU*i/8;
        stroke(cap,gold,[[sin(t)*.308,-.301,cos(t)*.308],[sin(t)*.246,.176,cos(t)*.246],[sin(t)*.109,.31,cos(t)*.109]],[.019,.026,.015],5);
        gem(cap,-fire,[sin(t+.393)*.265,-.216,cos(t+.393)*.265],.024,.06,.021);
      }
      oval(cap,-fire,[0,-.443,0],.196,.081,.196);
      gem(cap,gold,[0,.394,0],.108,.232,.108);
    }
    const hands=[];
    function arm(s) {
      const upper=joint(torso), lower=joint(torso), hand=joint(torso), grip=joint(hand);
      hands[s+1]={hand,grip};
      const start=[s*(bell?.477:.351),.632,.015];
      const coat=mage||monk?plate:(captain?deep:ink);
      lathe(upper,[coat,coat,bronze],[[.011,.102],[.29,.124],[.878,.093],[1.02,.114]],8);
      lathe(lower,[ink,gold,mage?bright:plate,gold,ink],
        [[-.097,.104],[.11,.113],[.198,.137],[.79,.081],[.853,.095],[1,.068]],8);
      if(mage||monk){
        lathe(upper,[deep,plate,gold],[[.186,.121],[.634,.158],[.827,.172],[.88,.167]],8);
        train(torso,start,s*.26,-.781,-.277,.135,deep,3.21*s);
      }else{
        gem(lower,ink,[0,.335,.113],.063,.302,.039);
        gem(lower,gold,[0,.348,.14],.039,.175,.025);
      }
      oval(hand,ink,[0,0,0],.085,.097,.087);
      for(let i=-1;i<=2;i++){
        stroke(hand,i===1?gold:plate,[[s*.067,.039*i,0],[s*.053,.039*i,.073],[0,.039*i,.092]],[.023,.024,.017],5);
      }
      stroke(hand,bronze,[[-s*.078,.034,-.01],[-s*.08,.074,.063],[0,.046,.094]],[.027,.027,.014]);
      if(ranger&&s>0) bow(grip);
      if(kind==='guardian') s>0 ? shield(grip) : blade(grip,1.044,.094);
      if(mage&&s<0) staff(grip);
      if(bell&&s>0) bellHammer(grip);
      if(captain) s>0 ? crossbow(grip) : blade(grip,.939,.117,-.207);
      if(mage&&s>0) {
        const magic=joint(hand,[0,.222,.116]);
        gem(magic,-fire,[0,0,0],.063,.105,.063);
        ring(magic,bright,[0,0,0],.168,.011,0,TAU,6);
        ring(magic,-fire,[0,0,0],.201,.006,0,TAU,12);
        effects.push((t,u)=>{magic.rotation.set(.39*sin(t),.27*cos(t),-t);magic.scale.setScalar(.939+u.cast*.79+u.attack*.28);});
      }
      return (t,u)=>{
        const a=u.attack,c=u.cast,h=u.hit,b=sin(t*2.4+s)*.022;
        let elbow=[s*.514,.28+b,.113], point=[s*.571,.138+b,.341];
        let rot=[.15,0,s*.25];
        if(kind==='guardian'){
          if(s===1){
            point=[.447-c*.141,.336+b+.113*c,.48+.169*c];
            elbow=[.566,.32+b,.104];
            rot=[.04-.108*c,.048,-.137*c];
          }else{
            point=[-.621+.376*a,.19+b+.254*a,.273+a*.596];
            elbow=[-.583+.224*a,.276+.134*a,.042+.392*a];
            rot=[-.419+a*1.973-.281*c,-.22,.31-.79*a-.116*c];
          }
        }else if(mage){
          point=s>0?[.516-.22*c,.37+b+.189*c+.179*a,.364+.379*a]:[-.732,.258+b+.261*c,.117+.252*a];
          rot=s>0?[.042,0,.231]:[-.091+.229*a,.189,.249+.157*c];
        }else if(ranger){
          point=s>0?[.316-.175*a,.477+b+.192*a,.62+.314*a]:[-.25+.112*a,.538+b+.166*a,.205-.228*a];
          elbow=s>0?[.419,.423+.225*a,.321+.16*a]:[-.573,.48+.27*a,-.134-.137*a];
          rot=s>0?[-.064,0,-.44+.31*a]:[0,0,.287];
        }else if(bell){
          point=s>0?[.824-.383*a,.29+b+.172*a,.264+.609*a]:[-.68+.132*c,.074+b+.53*c,.333+.281*c];
          elbow=[s*.738,.291+b+.111*a,.018+.415*a];
          rot=[-.572+2.314*a-.186*c,.101,-.288+.48*a];
        }else if(captain){
          point=s>0?[.494-.325*a,.348+b+.246*a,.479+.39*a]:[-.55,.176+b+.469*c,.39];
          elbow=[s*.537,.356+b+.125*a,.086+.328*a];
          rot=s>0?[.168-.227*a,-.178,-.1]:[.71-1.04*c,.26,.216];
        }
        point[2]-=.13*h;
        align(upper,start,elbow);align(lower,elbow,point);
        hand.position.set(...point); grip.rotation.set(...rot);
      };
    }

    function bowString(){
      const arrow=joint(torso),cable=[];
      for(const s of sides){
        const line=joint(torso);
        lathe(line,-fire,[[0,.005],[1,.005]],4);
        cable.push(line);
      }
      stroke(arrow,gold,[[0,0,0],[0,1.17,0]],.014);
      gem(arrow,-fire,[0,1.207,0],.039,.146,.046);
      effects.push(()=>{
        const start=hands[0].hand.position;
        const end=hands[2].hand.position;
        align(arrow,start.toArray(),end.toArray());arrow.scale.y=1;
        cable.forEach((line,i)=>{
          const p=V([0,(i?1:-1)*.749,-.225]).applyQuaternion(hands[2].grip.quaternion).add(end);
          align(line,start.toArray(),p.toArray());
        });
      });
    }
    function palm(g,c){
      oval(g,c,[0,.072,0],.112,.143,.047);
      for(let i=-1;i<=2;i++){
        const x=.05*(i-.5),y=.373-Math.abs(i-.45)*.034;
        stroke(g,c,[[x,.141,0],[x*1.13,.269,.018],[x*1.16,y,.043]],[.023,.021,.016],5);
        stroke(g,gold,[[x*1.08,.214,.011],[x*1.1,.237,.014]],.024,5);
      }
      stroke(g,c,[[-.062,.004,.007],[-.14,.102,.031],[-.119,.189,.075]],[.041,.031,.018],5);
      gem(g,-fire,[0,.088,.052],.034,.064,.012);
    }
    function oracle(h) {
      lathe(h,[ink,deep,plate,plate],[[ -.246,.125,.109],[-.15,.223,.188],[.094,.264,.225],[.253,.183,.151],[.307,.034,.032]]);
      oval(h,plate,[0,.012,.106],.205,.264,.171,12);
      gem(h,gold,[0,.076,.274],.033,.172,.012);
      gem(h,-fire,[0,.107,.287],.02,.092,.01);
      for(const s of sides){
        ring(h,gold,[s*.241,-.13,.043],.069,.014,0,TAU,12);
        stroke(h,gold,[[s*.183,.162,.111],[s*.237,.011,.126],[s*.124,-.228,.174]],[.018,.014,.003]);
        const p=joint(torso,[s*.089,.457,.373],[.368,s*1.57,s*.217]);
        stroke(torso,plate,[[s*.374,.611,0],[s*.518,.252,.133],[s*.095,.458,.361]],[.133,.152,.081],9);
        palm(p,gold);
      }
      const aureole=joint(torso,[0,.826,-.414]);
      for(const [radius,weight,c] of [[.523,.019,gold],[.588,.009,-fire],[.899,.024,bronze],[.941,.009,gold]]){
        ring(aureole,c,[0,0,0],radius,weight,0,TAU,48);
      }
      for(let i=0;i<36;i++){
        const a=i*TAU/36;
        gem(aureole,i%3===0?-fire:gold,[.898*sin(a),.898*cos(a),.025],.018,i%3===0?.048:.021,.013);
        if(i%3===0) {
          const q=joint(aureole,[0,0,0],[0,0,a]);
          star(q,gold,[0,.735,0],.068,.143);
        }
      }
      effects.push((t)=>{ aureole.rotation.z=.15*t; });
      for(const s of sides)for(let i=-1;i<=1;i++){
        const limb=joint(torso,[s*.204,.597,-.21]);
        stroke(limb,bronze,[[0,0,0],[0,.362,-.121],[0,.843,.205]],[.113,.111,.071],8);
        for(let k=0;k<3;k++)oval(limb,gold,[0,.794-k*.047,.173-k*.032],.086,.038,.081);
        const p=joint(limb,[0,.843,.205],[.205,.282*s,1.007*s],1.181);
        palm(p,gold);
        effects.push((t,u)=>{
          limb.rotation.z=s*(-1.134+.727*i+.08*sin(1.5*t+i));
          limb.rotation.y=s*(-.25-.951*u.attack-.331*u.cast);
          p.rotation.z=s*(1.007-.343*i+.21*sin(t*1.6+i));
        });
      }
    }
    function person() {
      const scale=bell?1.283:captain?1.176:monk?1.166:1;
      base.scale.setScalar(scale);
      legs(); body();
      const head=joint(torso,[0,bell?.994:1.045,.028]);
      if(mage)astralMask(head);
      else if(bell)bellHead(head);
      else if(captain)pirate(head);
      else if(ranger)hood(head);
      else if(monk)oracle(head);
      else wingedHelm(head);
      if(!monk) for(const s of sides) effects.push(arm(s));
      if(ranger)bowString();
      effects.push((t,u)=>{
        const a=u.attack,h=u.hit,d=u.dead,c=u.cast;
        const breath=sin(t*(bell?1.73:2.22));
        base.position.y=monk?.412+.085*sin(t*1.84):0;
        torso.position.set(0,1.061+.017*breath-.112*a-.049*h-.319*d,.029+.123*a-.089*h);
        torso.rotation.set(.029+.019*breath+.243*a-.118*c-.238*h+.495*d,
          (ranger?.274:.021)+.058*sin(t*1.27)+(bell||captain?-.283:.348)*a,.105*h-.085*c);
        head.rotation.set(-.024*breath-.135*a+.126*h+.47*d,.102*sin(t*.96)-.072*a,.036*sin(t*1.71));
      });
    }
    // Two distinct creatures share a jaw and neck articulation system. The
    // tips of the lower fangs move with the lower jaw, not with the snout.
    function beastHead(head){
      const jaws=joint(head,[0,-.109,.149]);
      const nose=dragon?.84:.633;
      oval(head,ink,[0,.003,.079],.368,.301,.395,10);
      stroke(head,deep,[[0,.024,.109],[0,.008,nose*.693],[0,-.044,nose]],[.306,.218,.166],9);
      stroke(head,ink,[[0,.069,nose*.677],[0,.047,nose]],[.156,.146],7);
      stroke(jaws,ink,[[0,.007,.012],[0,-.13,nose*.64],[0,-.153,nose-.141]],[.15,.13,.104],8);
      stroke(jaws,deep,[[0,.068,.085],[0,-.061,nose-.226],[0,-.054,nose-.113]],[.116,.118,.077]);
      for(let k=-1;k<2;k++){
        const x=k*.101;
        stroke(jaws,dragon?bright:plate,[[x,-.117,.221],[x*1.4,-.263,.118],[x*1.4,-.39,.017]],[.048,.031,.003]);
      }
      for(const s of sides) {
        const eye=joint(head,[s*.248,.084,.347],[0,s*.831,s*.29]);
        gem(eye,night,[0,0,0],.183,.089,.059);
        gem(eye,-fire,[0,0,.058],.122,.042,.019);
        gem(eye,night,[0,0,.077],.012,.041,.003);
        stroke(head,dragon?bright:plate,[[s*.139,.118,.49],[s*.279,.182,.341],[s*.373,.194,.117],[s*.458,.26,-.159]],[.017,.061,.073,.002]);
        stroke(head,ink,[[s*.084,.07,nose+.068],[s*.158,.116,nose+.043]],[.028,.01]);
        for(let i=0;i<4;i++) {
          const z=.245+(nose-.287)*i/3;
          const w=.236-.027*i;
          stroke(head,bone,[[s*w,-.082,z],[s*w,-.183,z+.009],[s*w,-(i===2?.351:.222),z-.028]],[.048,.035,.003]);
          stroke(jaws,bone,[[s*w,-.068,z-.114],[s*w,.047,z-.127]],[.031,.002]);
        }
        for(let k=0;k<4;k++){
          const p=[[s*.249,.094-k*.079,.077],[s*(.462+k*.015),.245-k*.147,-.144],[s*(.582+k*.015),.297-k*.167,-.426]];
          stroke(head,k%2?deep:bright,p,[.124,.086,.002]);
          stroke(head,k%2?bronze:gold,p.map(([x,y,z])=>[x,y+.063,z+.021]),[.03,.027,.002]);
        }
        if(dragon) {
          const horn=[[s*.174,.219,.054],[s*.274,.456,-.14],[s*.271,.512,-.367],[s*.334,.641,-.554],[s*.296,.817,-.639]];
          stroke(head,gold,horn,[.116,.099,.071,.045,.003],7);
          stroke(head,bronze,[horn[2],[s*.493,.658,-.398],[s*.51,.881,-.476]],[.065,.044,.004]);
          stroke(head,gold,[[s*.152,-.051,.771],[s*.414,-.102,.668],[s*.652,-.081,.352],[s*.801,.054,.052],[s*.901,.252,-.173]],[.029,.024,.017,.011,.002]);
        } else {
          // A broad sail-like cobra hood with separate rays and scalloped edges.
          let previous;
          for(let k=0;k<=7;k++) {
            const a=.363*k-.29, v=[s*(.264+.665*sin(a)),.871*cos(a)-.154,-.21];
            if(previous) {
              face(head,k%2===0?deep:bright,[s*.116,-.205,-.127],v,previous);
              stroke(head,plate,[previous,v],.016);
            }
            stroke(head,gold,[[s*.1,-.199,-.161],v,[v[0]*1.091,v[1]*1.096,v[2]-.086]],[.027,.017,.003],5);
            previous=v;
          }
          stroke(head,gold,[[s*.185,.164,.012],[s*.35,.363,-.091],[s*.346,.622,-.263],[s*.201,.777,-.394]],[.097,.066,.031,.001]);
          stroke(jaws,-fire,[[0,.02,.377],[0,.017,.657],[s*.075,-.034,.817]],[.018,.016,.002],5);
        }
      }
      for(let i=0;i<3;i++){
        const z=.098+i*.169;
        gem(head,gold,[0,.293-i*.034,z],.083,.047,.142);
      }
      gem(head,-fire,[0,.295,.236],.061,.051,.193);
      effects.push((t,u)=>{jaws.rotation.x=.088+.071*sin(t*2.1)+.561*u.attack+.148*u.cast+.121*u.hit;});
    }
    function vertebra(radius,index,dragonNeck){
      const vertebra=joint(base), r=radius;
      lathe(vertebra,[ink,dragonNeck?deep:bright,ink],[
        [-.257,r*.864],[-.012,r*.998],[.132,r*1.03],[1.198,r*.861]],10);
      for(const s of sides) {
        panel(vertebra,dragonNeck?bronze:plate,[
          [0,-.137,r*1.068],[s*.676*r,.251,r*.761],[s*.671*r,1.04,r*.662],[0,.88,r*.989]],r*.08);
        for(let k=0;k<2;k++){
          const z=(k===0?.354:-.256)*r;
          gem(vertebra,k?deep:(index%2===0?bright:deep),[s*r*.91,.53,z],r*.11,.612,r*.344);
        }
        if(index%2===0)gem(vertebra,-fire,[s*.975*r,.374,.361*r],.018,.237,.071);
      }
      stroke(vertebra,dragonNeck?bright:plate,[[0,.723,-.729*r],[0,.407,-1.267*r],[0,-.086,-1.688*r]],[.305*r,.211*r,.001],5);
      return vertebra;
    }
    function coils() {
      const points=[],diam=[];
      for(let i=0;i<=48;i++){
        const a=TAU*1.55*i/48+.827, f=i/48;
        points.push([sin(a)*(1.299-.698*f),.112+.74*f,cos(a)*(1.086-.564*f)-.086]);
        diam.push(.035+Math.min(.321,.75*f));
      }
      stroke(base,deep,points,diam,12);
      for(let i=3;i<48;i+=2){
        const p=points[i], r=diam[i];
        const cuff=joint(base), next=points[i+1];
        align(cuff,p,next);
        lathe(cuff,[ink,i%4===1?bright:gold,deep],[[0,r],[.205,r*1.019],[.266,r*1.063],[.574,r*.992]],10);
        stroke(base,bright,[[p[0],p[1]+.54*r,p[2]],[p[0]+.031,p[1]+r*1.47,p[2]-.057]],[.073,.002]);
      }
    }
    function wing(sign){
      const wing=joint(base,[sign*.341,1.251,-.323]);
      const knuckle=[sign*.937,1.362,-.273];
      const tips=[[1.327,2.166,-.368],[1.949,1.68,-.623],[2.233,.672,-.788],[1.965,-.075,-.841],[1.217,-.554,-.947],[.431,-.709,-.723]];
      stroke(wing,ink,[[0,0,0],[sign*.537,.399,-.305],knuckle],[.181,.127,.094],8);
      stroke(wing,gold,[knuckle,[sign*1.126,1.643,-.219],[sign*1.118,1.905,-.132]],[.078,.039,.001]);
      let last;
      tips.forEach(([x,y,z],i)=>{
        const v=[sign*x,y,z], a=[(knuckle[0]+v[0])*.518,(knuckle[1]+y)*.536,(knuckle[2]+z)*.5+.074];
        if(last) {
          const notch=[(v[0]+last[0])*.412+sign*.107,(v[1]+last[1])*.42+.137,(last[2]+z)*.5+.014];
          const middle=[(knuckle[0]+notch[0])*.5,(knuckle[1]+notch[1])*.47,(knuckle[2]+notch[2])*.5-.19];
          for(const [b,c] of [[last,notch],[notch,v],[v,knuckle],[knuckle,last]]) face(wing,b===last?bright:deep,b,c,middle);
          stroke(wing,bright,[last,notch,v],.026);
        }
        stroke(wing,ink,[knuckle,a,v],[.076,.057,.007]);
        stroke(wing,gold,[knuckle,[a[0],a[1]+.009,a[2]+.052],v],[.019,.013,.002]);
        last=v;
      });
      effects.push((t,u)=>{
        wing.rotation.y=sign*(.079+.146*sin(t*1.78)-.448*u.attack-.262*u.cast);
        wing.rotation.z=sign*(-.112+.082*cos(t*1.78)+.181*u.cast-.361*u.dead);
      });
    }
    function wyrm() {
      const torso=joint(base,[0,.848,-.226],[.192,0,0]);
      oval(torso,ink,[0,.316,-.031],.629,.653,.821,12);
      for(let i=0;i<6;i++){
        const y=-.204+.182*i;
        const z=.483+.243*sin(i*.444);
        panel(torso,i%2?deep:bronze,[[0,y-.151,z],[.348,y,z-.172],[0,y+.184,z],[-.348,y,z-.172]],.083,gold);
      }
      for(const s of sides){
        wing(s);
        for(const f of sides){
          const a=[s*.447,f===1?1.168:.838,.416*f-.144],
            b=[s*.751,.613,f*.18-.237],c=[s*.65,.129,f*.531+.014];
          oval(base,deep,a,.287,.338,.292);
          stroke(base,ink,[a,b,c],[.264,.188,.122],9);
          for(let i=0;i<3;i++) {
            const p=[b[0]+s*.114,b[1]+.187*i,b[2]];
            stroke(base,bright,[p,[p[0]+s*.122,p[1]+.169,p[2]-.236]],[.117,.001]);
          }
          oval(base,ink,c,.221,.115,.231);
          for(let k=-1;k<=1;k++){
            const x=c[0]+.121*k;
            stroke(base,bone,[[x,.132,c[2]+.076],[x,.147,c[2]+.23],[x,.029,c[2]+.37-.061*Math.abs(k)]],[.068,.061,.003]);
          }
        }
      }
      const tail=[[0,1,-.569],[.319,.593,-1.18],[.89,.329,-1.55],[1.414,.218,-1.242],[1.645,.204,-.571],[1.436,.262,.166],[1.055,.328,.538]];
      stroke(base,deep,tail,[.451,.357,.298,.233,.165,.086,.024],10);
      for(let k=1;k<tail.length;k++){
        const p=tail[k];
        stroke(base,gold,[p,[p[0]+.062,p[1]+.61-k*.056,p[2]-.043]],[.154-k*.018,.001]);
      }
      const corona=joint(base,[0,2.264,-1.06]);
      ring(corona,-0xff622c,[0,0,0],.912,.014,0,TAU,48);
      ring(corona,gold,[0,0,0],.99,.019,0,TAU,48);
      for(let k=0;k<20;k++){
        const a=k*TAU/20;
        stroke(corona,k%2?gold:-fire,[[sin(a)*.974,cos(a)*.974,0],[sin(a)*(k%2?1.14:1.299),cos(a)*(k%2?1.14:1.299),0]],[.043,.002],5);
      }
      effects.push((t,u)=>{corona.rotation.z=-t*.167;corona.scale.setScalar(u.rage?1.24:1);});
    }
    function monster() {
      if(dragon)wyrm();else coils();
      const skull=joint(base,[0,0,0],[0,0,0],dragon?1.151:1.035);
      beastHead(skull);
      const count=dragon?10:14;
      const spine=Array.from({length:count},(_,i)=>vertebra((dragon?.419:.36)-i/count*(dragon?.174:.149),i,dragon));
      effects.push((t,u)=>{
        const idle=sin(t*1.92),a=u.attack,c=u.cast;
        let last;
        for(let i=0;i<=count;i++) {
          const w=i/count,y=w*(dragon?1.668:2.265);
          const x=dragon?.156*sin(w*4+t)*w:.526*sin(w*5.227+.453+.14*sin(t*.87))+w*.184*sin(t*1.251);
          const z=dragon?.136+.451*w+.208*sin(w*TAU):-.23-.268*sin(PI*w)+.599*w*w;
          const v=[x*(1-.51*a), (dragon?1.03:.66)+y+w*(.071*idle-.42*a+.131*c-.111*u.hit),
              z+w*w*(a*.851-.176*c-.249*u.hit+.085*idle)];
          if(last)align(spine[i-1],last,v);
          last=v;
        }
        skull.position.set(...last);
        skull.rotation.set(.181+.039*idle+.143*a-.21*c+.095*u.hit,.228*sin(t*1.11),.088*cos(t*1.39));
      });
    }
    if(dragon||kind==='serpent')monster();else person();
    const surface=new THREE.MeshStandardMaterial({
      vertexColors:true,side:THREE.DoubleSide,flatShading:true,roughness:.68,metalness:.185
    });
    const light=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false});
    for(const [bone,parts] of batches) parts.forEach((buf,i)=>{
      if(!buf)return;
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(buf.p,3));
      geo.setAttribute('color',new THREE.Float32BufferAttribute(buf.c,3));
      if(!i)geo.computeVertexNormals();
      const mesh=new THREE.Mesh(geo,i?light:surface);
      mesh.castShadow=!i;mesh.receiveShadow=!i;
      bone.add(mesh);
    });
    batches.clear();paint.clear();
    const frame={attack:0,cast:0,guard:false,dead:0,rage:false,hit:0};
    function update(t,state={}){
      const u=frame;
      u.attack=state.attack||0;u.hit=state.hit||0;u.cast=state.cast||0;
      u.dead=state.dead||0;u.guard=!!state.guard;u.rage=!!state.rage;
      base.position.set(0,0,.328*u.attack-.221*u.hit);
      base.rotation.set(.064*u.attack-.138*u.hit-.486*u.dead,0,-.105*u.hit+.185*u.dead);
      for(const render of effects)render(t,u);
      if(u.dead){
        base.position.y-=u.dead*(dragon?1.247:kind==='serpent'?1.734:.963);
        base.position.z-=u.dead*.333;
      }
      surface.emissive.setHex(u.hit>.025?0xffcdaf:u.rage?0xff3b12:0);
      surface.emissiveIntensity=u.hit>.025?.786*u.hit:u.rage?.156+.064*sin(t*5):0;
      light.color.setRGB(1+.382*u.cast,1+.226*u.cast,.955+.042*cos(t*3));
    }
    update(0);
    return {root,update};
  }
  window.MistActors={create};
})();

