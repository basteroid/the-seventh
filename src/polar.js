import * as T from 'three';
const pi=Math.PI, hpi=pi/2;
const steel=0x5c696b, dark=0x263336, red=0x934032, white=0xbfd2d9, ochre=0xc28737;
const ridge=(x,z)=>Math.sin(x*.31)*Math.sin(z*.157)*.68+Math.sin(z*.62+x*.32)*.26+Math.cos(x*1.8-z*.47)*.06;

function field(b,x0,z0,w,d,n,height,color,mat) {
  const geo=new T.PlaneGeometry(w,d,n,n);
  geo.rotateX(-hpi);
  const a=geo.attributes.position, ao=[];
  for(let i=0;i<a.count;i++) {
    const x=a.getX(i)+x0,z=a.getZ(i)+z0;
    a.setY(i,height(x,z));
    ao.push(.85+ridge(x*2,z*2)*.14);
  }
  geo.setAttribute('ao',new T.Float32BufferAttribute(ao,1));
  geo.computeVertexNormals();
  b.add(geo,x0,0,z0,1,1,1,color,mat);
}

function iceSpire(b,x,y,z,w,h,d,yaw,material='ice') {
  const {rand}=b, geo=new T.IcosahedronGeometry(1,1);
  const pos=geo.attributes.position, bands=[];
  for(let i=0;i<pos.count;i++) {
    const t=pos.getY(i),l=pos.getX(i),r=pos.getZ(i);
    const deformation=.91+.094*Math.sin(5.1*t+yaw)*Math.cos(14*r)+.126*Math.sin(9*l+3*r);
    const offset=.194*Math.sin(r*2.7+t*.85+yaw);
    pos.setXYZ(i,(l+r*.24)*deformation,(t*.76+.23*l+.18*r)*deformation,r-.17*t+offset);
    bands.push(.76+.25*t+.15*Math.sin(13*t+2*l+r));
  }
  geo.setAttribute('ao',new T.Float32BufferAttribute(bands,1));
  geo.computeVertexNormals();
  b.add(geo,x,y,z,w,h,d,rand()>.5?0x96aeb9:0x728a94,material,0,yaw,0);
}
// Drifting snow covers the horizon. Three irregular, folded ridgelines sit behind the base.
export function terrain(b) {
  const {begin,finish,rand,at,pipe,box,cyl,glow,cable}=b;
  begin('Полярная ночь',8,0,'landscape');
  field(b,8,0,254,254,60,(x,z)=>{
    if(z>18&&x>5&&x<43) return -5;
    return -1.06+ridge(x,z)*(.6+Math.max(0,Math.hypot(x-8,z)-43)*.12);
  },0xbbd1da,'snow');
  // Peaks follow a periodic ridged profile. Eroded gullies, fluted faces and
  // separate snow bands run continuously up each summit instead of isolated cones.
  for(let j=0;j<3;j++){
    const geo=new T.PlaneGeometry(1,1,303,13),p=geo.attributes.position,ao=[];
    for(let i=0;i<p.count;i++){
      const a=(p.getX(i)+.5)*pi*2, t=p.getY(i)+.5, theta=a+j*1.1;
      const ridge=1-Math.abs(Math.sin(theta*4+Math.sin(theta*3)*.51));
      const spur=Math.cos(27*theta)*.91+.49*Math.sin(77*theta+3*t)+.47*Math.cos(45*theta);
      const edge=Math.min(34/Math.abs(Math.sin(a)),27/Math.abs(Math.cos(a)));
      const r=Math.max(edge+2+t*6+j*4,31+j*9+Math.sin(a*7+j)*5+t*11+spur*1.14+rand()*.84);
      const v=6+j*4+ridge*11+Math.sin(theta*11)*2+Math.cos(theta*5)*3+spur+rand()*.73;
      p.setXYZ(i,8+Math.sin(a)*r,-2+t*Math.max(3,v)+rand()*.42,Math.cos(a)*r);
      ao.push((.54+.33*Math.sin(theta*26)+.24*t+.11*rand())*(t>.69+.063*spur?1.67:1));
    }
    const idx=geo.index.array;
    for(let i=0;i<idx.length;i+=3){const q=idx[i+1];idx[i+1]=idx[i+2];idx[i+2]=q;}
    geo.setAttribute('ao',new T.Float32BufferAttribute(ao,1));
    geo.computeVertexNormals();b.add(geo,0,0,0,1,1,1,[0xa4b9bf,0x778d99,0x43637a][j],'snow');
  }
  for(let i=0;i<84;i++){
    const angle=i*2.4, r=28+13*rand();
    const x=8+Math.sin(angle)*r,z=Math.cos(angle)*r;
    if(Math.abs(x-8)<37&&Math.abs(z)<29)continue;
    iceSpire(b,x,0,z,2+rand()*3,.82+rand()*3.716,1+rand(),angle);
  }
  // Guyed lattice aerial and air obstruction beacon over the radio room.
  at(0,3.8,-16,0,()=>{
    for(let i=0;i<13;i++){
      const c=(i%4)<2?white:red, w=.61-i*.032;
      for(let j=0;j<4;j++)at(0,i,0,j*hpi,()=>{
        pipe(-w,0,w,-w+.032,1,w-.032,.041,c);
        pipe(-w,0,w,w-.032,1,w-.032,.021,c);
        pipe(-w,0,w,w,0,w,.033,c);
      });
    }
    for(const s of [-1,1]){
      cable([[0,11,0],[s*4,5.1,2.1],[s*8,-2,4.2]],.017,dark);
      pipe(0,11,0,s*1.23,11,0,.045,white);
      pipe(s*1.23,10,0,s*1.23,12,0,.034,white);
    }
    cyl(0,13.2,0,.13,.35,0xff361b,'led');
    glow(0,13.2,0,2.8,2.8,0xff3211,.6,0,0,'glint');
  });
  finish();
}

export function openAir(b,r) {
  const {rand,at,pipe,box,ball,cyl,decal,glow,solid,light,ring,cable}=b;
  const pad=r.id==='pad';
  field(b,0,0,12.12,12.12,106,(x,z)=>{
    const h=Math.min(Math.abs(x),Math.abs(z)),v=Math.max(Math.abs(x),Math.abs(z));
    const seam=5.81+.142*Math.sin(x*5.25+z*2.39)+.081*ridge(x,z);
    const bank=Math.exp(-((v-seam)**2)*1.638)*Math.min(1,Math.max(0,h-1.42));
    const gust=.26+.131*Math.sin(1.686*z+2.6*x)+.129*ridge(2*x,z*2);
    const drift=bank*Math.max(.065,gust)+Math.max(0,h-3.66)*.041*Math.max(0,ridge(x,z)+.47);
    const prints=!pad&&x<0&&z>0?Math.min(1,Math.max(0,Math.abs(x+z*.82)-.85)):1;
    return -.019+drift*prints+rand()*.009;
  },white,'snow');
  box(0,-.253,0,12,.36,12,steel);
  for(const [side,yaw] of [['n',0],['s',pi],['e',-hpi],['w',hpi]])at(0,0,0,yaw,()=>{
    for(const [l,u] of (r.doors[side]?[[-5.94,-1.47],[1.47,5.94]]:[[-5.94,5.94]])){
      for(let x=l;x<u+.1;x+=(u-l)/Math.ceil((u-l)/1.6)) {
        pipe(x,-.3,-5.88,x,1.08,-5.88,.053,steel);
        cyl(x,1.031,-5.88,.062,.1,red);
        box(x,.031,-5.892,.228,.057,.27,steel);
        for(const y of [.23,.64])cyl(x,y,-5.887,.062,.105,dark,'steel',0,0,hpi);
      }
      for(const h of [.22,.63,1.04])pipe(l,h,-5.88,u,h,-5.88,.046,h===1.04?ochre:steel);
      pipe(l,1.079,-5.88,u,1.079,-5.88,.032,white,'snow');
      cable([[l,.625,-5.866],[(l+u)*.5,.379,-5.813],[u,.625,-5.866]],.022,0x423e29);
    }
    if(!r.doors[side])return;
    for(const s of [-1,1]) {
      pipe(s*1.58,0,-5.8,s*1.58,2.4,-5.8,.047,red);
      for(let t=0;t<5;t++)cyl(s*1.58,t*.45+.22,-5.8,.053,.212,white);
      cyl(s*1.58,2.42,-5.8,.088,.157,0xff4815,'led');
      for(const y of [2.335,2.509])cyl(s*1.58,y,-5.8,.101,.034,steel);
      glow(s*1.58,2.42,-5.8,1.73,1.73,0xff5523,.42,0,0,'glint');
    }
  });
  railing(b,pad);
  if(pad) {
    // De-icing plate stamped with the Cyrillic landing marker.
    cyl(0,-.032,0,4,.075,0x626f70,'deck',0,0,0,48);
    for(let j=0;j<48;j++)at(0,0,0,j*pi/24,()=>{
      box(0,.01,3.61,.48,.012,.168,0xe2cc82);
      if(j%6===0){
        cyl(0,.015,3.85,.094,.1,steel);
        cyl(0,.086,3.85,.065,.044,0xff842b,'led');
        glow(0,.14,3.85,.86,.84,0xff8129,.44,hpi,0,'glint');
      }
    });
    for(const s of [-1,1])box(s*.96,.014,0,.51,.01,3.9,0xe3d6af);
    box(0,.014,0,1.45,.01,.51,0xe3d6af);
    at(3.9,0,2.4,-hpi,()=>{
      solid(0,0,-.076,.91,1.6,.77);
      box(0,.52,0,.84,1.05,.64,red);
      box(0,.92,.324,.75,.66,.17,steel);
      decal(0,1.094,.416,.65,.16,'ЭВАКУАЦИЯ','plate');
      for(const s of [-1,1])cyl(s*.19,.865,.436,.06,.076,dark,'paint',hpi);
      b.contact('pad',0,.865,.501);
      b.actuator('pad',0,.865,.459,()=>cyl(0,0,0,.071,.085,red,'paint',hpi),(n,u)=>{n.position.z=-.049*u;});
      cyl(0,1.257,0,.199,.11,dark);
      cyl(0,1.439,0,.151,.236,0xff4816,'led');
      glow(0,1.439,.169,2.62,2.62,0xff4b1f,.75,0,0,'glint');
      pipe(.41,0,-.26,.41,4.54,-.26,.046,steel);
      panel(b,true);
      for(const h of [1.124,2.21,3.98,4.38])cyl(.41,h,-.26,.071,.085,dark);
      ring(.41,4.31,-.26,.21,.019,steel,'steel',0,hpi);
      windcloth(b,.41,4.31,-.26,0,true);
      light(0,1.6,.54,0xff592c,8);
    });
  } else {
    at(3.1,0,-3.9,-.35,()=>{
      solid(0,0,0,1.2,2,.81);
      box(0,.83,0,.75,1.62,.52,0x4e676b);
      box(0,1.36,.213,.93,.573,.28,steel);
      box(0,1.64,.211,1.06,.08,.51,white,'snow');
      decal(0,1.48,.36,.78,.184,'МЕТЕОПОСТ','plate');
      for(const s of [-1,1])decal(s*.208,1.242,.36,.177,.177,s===1?'°С':'м/с','gauge');
      b.contact('walk',0,1.037,.423);
      b.actuator('walk',0,1.061,.351,()=>{
        cyl(0,0,0,.073,.118,dark,'steel',hpi);box(.028,0,.062,.047,.015,.013,white);
      },(n,u)=>{n.rotation.z=-1.426*u;});
      pipe(0,0,-.32,0,4.12,-.32,.077,steel);
      panel(b,false);
      b.joint(0,4,-.32,()=>{
        for(let j=0;j<3;j++)at(0,0,0,j*2.094,()=>{
          pipe(0,0,0,.52,0,0,.02,steel);ball(.49,0,0,.128,.129,.125,red,'steel');
        });
      },(node,power,time,storm,dt)=>{node.rotation.y+=dt*(2+storm*11+Math.sin(time));});
      box(0,2.47,-.32,.44,.097,.285,0xffb65d,'led');
      light(0,2.12,.74,0xffbc69,7);
    });
    b.contact('tracks',-3,.025,3.5);
    trackway(b);
    for(const s of [-1,1])at(s*5.42,0,s*5.4,0,()=>{
      pipe(0,0,0,0,4.8,0,.083,steel);
      box(0,4.68,0,.666,.422,.279,steel);
      box(0,4.67,-s*.145,.532,.314,.048,0xc0e5ff,'lamp',0,0,0,3.4);
      for(let i=-3;i<=3;i++)pipe(i*.071,4.505,-s*.188,i*.071,4.836,-s*.188,.008,dark);
      for(let j=0;j<5;j++)cyl(0,.62+j*.862,0,.112,.069,ochre);
      cable([[0,4.44,.105],[.146,4.076,.052],[.086,1.751,0],[.04,.245,-.04]],.01,dark);
      glow(0,4.67,-s*.2,3,2,0xd3eaff,.27);
    });
  }
}



// A cable span rotates in the wind about the chord between its two supports.
function span(b,x,y,z,yaw,length,drop,seed) {
  b.at(x,y,z,yaw,()=>{
    b.joint(0,0,0,()=>{
      for(let j=0;j<3;j++){
        const pts=[];
        for(let i=0;i<17;i++){
          const u=i/16;
          pts.push([length*u,(drop+.121*j)*4*u*(u-1),j*.061]);
        }
        b.cable(pts,j?.014:.023,dark,'paint',20);
      }
      for(let j=1;j<=6;j++){
        const u=j/7;
        b.box(length*u,4*u*(u-1)*(drop+.116),.059,.039,.266,.156,0x444a43);
      }
    },(n,power,time)=>{
      const gust=b.state.gust;
      n.rotation.x=.021*(1+gust)*Math.sin(time*1.94+seed)+.198*gust+.039*Math.cos(time*.91+seed);
    });
  });
}

// Cloth is skinned to the sewn hem. Successive sections take the gust later
// than their neighbours, so the tip snaps without sliding the attachment.
function windcloth(b,x,y,z,yaw,sock=false) {
  b.at(x,y,z,yaw,()=>{
    const len=sock?1.82:.684, bands=sock?6:1, offset=b.rand()*6.28;
    let base=null;
    b.joint(0,0,0,()=>{
      for(let j=0;j<bands;j++){
        const shape=new T.PlaneGeometry(1,1,sock?4:12,sock?13:3),p=shape.attributes.position;
        for(let i=0;i<p.count;i++){
          const t=(p.getX(i)+.5+j)/bands, a=p.getY(i)*2*pi, r=.206-.13*t;
          const yy=sock?Math.cos(a)*r:p.getY(i)*.151;
          const zz=sock?Math.sin(a)*r:.014*Math.cos(t*6.28+a*.121);
          p.setXYZ(i,t*len,yy,zz);
        }
        shape.computeVertexNormals();
        b.add(shape,0,0,0,1,1,1,j%2?white:0xb94627,'cloth',0,0,0,[0,0,1,1]);
      }
    },(n,power,time)=>{
      const geo=n.children[0].geometry,p=geo.attributes.position;
      if(!base){base=p.array.slice();geo.boundingSphere.radius+=1.2;}
      const g=b.state.gust,t=time*(b.state.calm?.39:1)+offset;
      n.rotation.y=.19*Math.sin(t*.392)+.17*g;
      n.rotation.z=-(sock?.45:.74)+g*(sock?.39:.594)+Math.sin(t*2.7)*.053;
      for(let i=0;i<p.count;i++) {
        const u=base[i*3]/len,wave=t*8.64-u*9.51;
        const dy=u*(.068+g*.044)*Math.sin(wave)+u*u*.023*Math.cos(t*11-u*16);
        const dz=u*(.045+g*.134)*Math.cos(wave*.67);
        p.setXYZ(i,base[i*3],base[i*3+1]+dy,base[i*3+2]+dz);
      }
      p.needsUpdate=true;geo.computeVertexNormals();
    });
  });
}

function panel(b,pad) {
  const {box,cyl,pipe,decal,mark,cable,ring}=b;
  const w=pad?.821:.748;
  for(const s of [-1,1]) {
    const x=s*(w/2-.039);
    pipe(x,.019,.296,x,.631,.296,.019,steel);
    box(x,.216,.328,.04,.173,.031,dark);
    if(pad) {
      for(const h of [.636,1.203])cyl(x-.032*s,h,.418,.016,.028,white,'steel',hpi,0,0,6);
      box(x-.036*s,1.263,.255,.041,.054,.336,steel);
    }
    else {
      for(const h of [1.124,1.578])cyl(x,h,.356,.016,.027,white,'steel',hpi,0,0,6);
      cable([[x,.783,.21],[x,.784,.433],[x,.496,.428],[x,.491,.23]],.021,steel,'steel');
    }
  }
  box(0,.348,pad?.33:.274,w-.163,.422,.042,dark);
  for(let j=0;j<6;j++)box(0,.194+.051*j,pad?.359:.306,.497,.031,.048,steel,'steel',.267);
  decal(0,.536,pad?.36:.297,.392,.063,pad?'БРМ-6  24 В':'МС-03  12 В','plate');
  mark(0,.49,pad?.387:.338,w,.704,0,0x4a2d21);
  mark(.071,pad?.853:1.101,pad?.419:.363,.27,.189,4,0x694331);
  for(const s of [-1,1]){
    const x=s*w*.5;
    box(x+.015*s,.424,-.131,.064,.638,.24,steel);
    cyl(x+.025*s,.79,-.127,.083,.162,dark);
    cable([[x+.03*s,.837,-.114],[x+.07*s,.885,.08],[x+.09*s,.291,.106],[x+.18*s,.094,.107],[x+.493*s,-.021,.17]],.024,dark);
  }
  if(pad){
    ring(0,.865,.416,.105,.017,ochre,'steel');
    decal(-.193,.749,.417,.201,.057,'СБРОС','plate');
    decal(.194,.749,.417,.201,.057,'СВЯЗЬ','plate');
    for(let i=0;i<5;i++)cyl(0,1.343+i*.043,0,.165,.014,red);
    for(let i=0;i<6;i++)b.at(0,1.44,0,i*pi/3,()=>pipe(.153,-.125,0,.153,.127,0,.009,steel));
    cyl(0,1.579,0,.17,.041,steel);
    cyl(0,1.609,0,.151,.031,white,'snow',0,0,0,14,.91);
    box(-.277,1.048,.043,.348,.061,.418,white,'snow',.044,0,-.071);
  } else {
    for(let j=0;j<5;j++)box(0,.746+j*.045,.278,.303,.019,.031,steel);
    for(const s of [-1,1])cyl(s*.212,1.031,.331,.026,.067,red,'paint',hpi);
    for(let j=0;j<3;j++)cyl(0,2.088+j*.641,-.32,.102,.073,dark);
    pipe(0,2.112,-.326,.433,2.112,-.326,.027,steel);
    cyl(.433,2.11,-.326,.147,.453,dark);
    for(let j=0;j<7;j++)cyl(.433,1.931+j*.061,-.326,.199,.037,white,'paint',0,0,0,12,.73);
    box(0,2.472,-.392,.514,.166,.289,steel);
  }
}

function railing(b,pad) {
  const {at,box,cyl,pipe,cable,decal,ring}=b;
  for(const [x,z,yaw] of (pad?[[-3.49,5.87,pi],[5.87,-2.14,-hpi]]:[[5.87,3.54,-hpi],[-5.87,-3.65,hpi]])){
    at(x,0,z,yaw,()=>{
      box(0,.728,.024,1.039,.464,.047,dark);
      decal(0,.728,.056,.957,.386,pad?'ПЛОЩАДКА|ОТХОДИТЬ|К ХВОСТУ ЗАПРЕЩЕНО':'ВНИМАНИЕ|В ПУРГУ|ДЕРЖИСЬ ЗА ТРОС','warning','#d9c890','#59291d');
      for(const s of [-1,1])box(s*.361,.742,-.034,.037,.611,.063,steel);
      for(let j=0;j<6;j++)ring(.925,.739,.071+j*.022,.311-j*.011,.016,j%2?ochre:0x9d6727);
      box(.928,1.033,.136,.116,.094,.234,dark);
      cable([[1.011,.54,.15],[1.257,.418,.19],[1.353,.125,.31],[1.133,.011,.59]],.017,ochre);
    });
  }
  // Emergency supplies lashed outside the usable deck.
  for(const [x,z,yaw] of (pad?[[5.937,4.55,-hpi],[-4.951,5.93,pi]]:[[5.932,-4.41,-hpi],[3.58,5.933,pi],[-4.921,-5.93,0]])){
    at(x,0,z,yaw,()=>{
      box(0,-.14,-.592,2.091,.139,1.538,dark);
      for(const s of [-1,1]){
        const u=s*.487;
        box(u,.441,-.671,.888,1.008,.879,s>0?0x655849:0x374940);
        box(u,.924,-.671,.924,.117,.914,steel);
        box(u,1.05,-.684,.943,.138,.934,white,'snow',.068,0,.027);
        for(const t of [-1,1]){
          const v=u+.31*t;
          box(v,.519,-.213,.068,.938,.041,ochre);
          box(v,.653,-.174,.102,.118,.053,steel);
          pipe(v,-.086,-.521,v,.634,.03,.021,dark);
        }
        decal(u,.838,-.222,.384,.112,'ПОЛЮС · 06','plate');
      }
    });
  }
  if(pad){
    windcloth(b,-4.977,1.042,5.879,1.672);
    windcloth(b,5.872,1.042,-2.992,1.672);
    for(let i=0;i<8;i++){
      const a=i*.782;
      at(0,.021,0,a,()=>{
        b.mark(.18,.002,2.667,1.647,2.033,5,i%2?0x273337:0x647e89,-hpi);
        for(let j=-1;j<=1;j++)cyl(j*.157,.002,3.371,.02,.011,steel,'steel',0,0,0,6);
      });
    }
  }
  else {
    for(const s of [-1,1]){
      const x=5.42*s,z=-x;
      pipe(x,0,z,x,4.213,z,.059,steel);
      pipe(x,2.874,z,x+.481*s,.151,z,.029,dark);
      for(let j=0;j<4;j++)cyl(x,1.02+j,z,.082,.107,ochre);
      pipe(x-.36,4.134,z,x+.36,4.134,z,.048,steel);
      windcloth(b,x,1.974,z,1.721);
    }
    span(b,-5.42,4.09,-5.4,0,10.84,1.15,.84);
    span(b,5.42,4.09,-5.4,-hpi,10.8,1.23,1.8);
    span(b,-5.42,4.09,5.4,0,10.84,1.04,3.9);
    span(b,-5.42,4.09,-5.4,-hpi,10.8,1.12,-1.47);
  }
}

// Toe creases, separated heels, textured lugs. The stride gets shorter towards
// the last print. Raised snow only accumulates on the downwind side.
function trackway(b) {
  const {at,rand,box,mark}=b;
  for(let i=0;i<12;i++){
    const s=i%2?1:-1,t=i*1.116-.015*i*i;
    const x=-4.25+.295*t+s*.084,z=4.78-.362*t+s*.073;
    at(x,.001,z,-.688-.13*s+(rand()-.5)*.11,()=>{
      const c=0x5c7583;
      for(const [z,len,w] of [[-.058,.189,.127],[.097,.087,.113]]){
        const g=new T.SphereGeometry(1,12,6);const p=g.attributes.position;
        for(let k=0;k<p.count;k++) {
          const u=p.getX(k),v=p.getZ(k);
          p.setX(k,Math.sign(u)*Math.pow(Math.abs(u),.69));
          p.setZ(k,Math.sign(v)*Math.pow(Math.abs(v),.77));
        }
        b.add(g,0,0,z,w*.5,.006,len*.5,c,'snow');
      }
      for(let j=-2;j<=2;j++)for(const f of [-1,1])box(f*.029,.006,-.064+j*.032,.051,.003,.009,0x8fa7af,'snow',0,f*.42);
      for(let j=0;j<3;j++)box(0,.007,.072+j*.024,.087,.003,.008,0x8fa7af,'snow');
      for(let j=0;j<6;j++)box(.068+rand()*.026,.002,rand()*.298-.152,.015,.013,.024+rand()*.037,white,'snow',0,.251);
      mark(0,.003,0,.336,.523,5,0x618090,-hpi);
    });
  }
}
