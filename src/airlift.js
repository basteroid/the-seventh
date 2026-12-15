import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const PI=Math.PI, half=PI/2, full=PI*2, V=T.Vector3;
const orange=0xf05423, ochre=0xe7b647, ivory=0xefe9d4, graphite=0x253035,
  rubber=0x141b20, aluminium=0x96a6a9, steel=0x51616a, navy=0x254058;
const sides=[-1,1];
const v=(x,y,z)=>new V(x,y,z);
const signed=(a,p)=>Math.sign(a)*Math.pow(Math.abs(a),p);

// Stations are measured from the rotor mast. Each row describes the shell at
// a longitudinal position: z, centre height, lateral radius, vertical radius.
const stations=[
  [-3.65,-.338,.022,.03],[-3.61,-.321,.329,.205],[-3.43,-.283,.602,.394],
  [-3.16,-.195,.799,.601],[-2.83,-.116,.951,.789],[-2.53,-.043,1.016,.944],
  [-2.16,-.012,1.051,1.009],[-1.52,0,1.067,1.024],[-.37,0,1.081,1.037],
  [.81,.044,1.053,.989],[1.34,.097,.933,.891],[1.911,.239,.703,.671],
  [2.474,.374,.471,.447],[2.942,.453,.34,.335],[4.12,.539,.283,.284],
  [5.51,.682,.224,.239],[6.79,.815,.186,.193],[7.54,.892,.157,.157],
  [7.749,.91,.071,.105],[7.796,.91,.008,.008]
];
function hullPoint(z,angle,offset=0){
  let j=0;
  while(j<stations.length-2&&stations[j+1][0]<z) j++;
  const start=stations[j],end=stations[j+1],f=(z-start[0])/(end[0]-start[0]);
  const column=i=>start[i]+(end[i]-start[i])*f;
  const round=z>2?.96:.785;
  return v((column(2)+offset)*signed(Math.sin(angle),round),
    column(1)+(column(3)+offset)*signed(Math.cos(angle),round),z);
}
function surface(position,n,m){
  const vertices=[],idx=[];
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    const p=position(i/n,j/m);
    vertices.push(p.x,p.y,p.z);
    const k=j*(n+1)+i;
    if(i<n&&j<m)idx.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setIndex(idx);geo.computeVertexNormals();
  return geo;
}

function insignia(){
  const c=document.createElement('canvas');c.width=1024;c.height=192;
  const g=c.getContext('2d');
  g.fillStyle='#efeada';g.fillRect(0,0,1024,192);
  g.fillStyle='#143754';g.fillRect(6,6,1012,5);g.fillRect(6,181,1012,5);
  g.font='900 95px Arial';g.fillText('ПОЛЯРНЫЙ',179,99,595);
  g.font='bold 59px Arial';g.fillText('СПАСАТЕЛЬНЫЙ ОТРЯД',183,159,578);
  g.fillStyle='#c54421';g.fillRect(67,39,39,114);g.fillRect(29,77,114,39);
  g.font='900 146px Arial';g.fillText('07',805,147);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
  return new T.MeshStandardMaterial({map:t,roughness:.6,emissive:0x282620,side:T.DoubleSide});
}

export function makeHelicopter(scene){
  const root=new T.Group();root.name='Борт 07';scene.add(root);
  const main=new T.Group(),tail=new T.Group();
  main.position.set(0,1.914,0);tail.position.set(.248,1.048,7.383);
  root.add(main,tail);
  const paint=new T.MeshStandardMaterial({vertexColors:true,metalness:.24,roughness:.48,side:T.DoubleSide});
  const glass=new T.MeshStandardMaterial({vertexColors:true,metalness:.46,roughness:.142,side:T.DoubleSide,emissive:0x061625});
  const lit=new T.MeshBasicMaterial({vertexColors:true});
  // Collapse the rivets, framework, hydraulic lines and fairings into three
  // rigid assemblies so the moving aircraft stays inexpensive to render.
  const chunks=new Map();
  function add(geo,c,mat=paint,group=root) {
    if(!chunks.has(group))chunks.set(group,new Map());
    const batch=chunks.get(group);
    if(!batch.has(mat))batch.set(mat,[]);
    const rgb=new T.Color(c),data=new Float32Array(geo.attributes.position.count*3);
    for(let i=0;i<data.length;i+=3)rgb.toArray(data,i);
    geo.setAttribute('color',new T.BufferAttribute(data,3));
    geo.deleteAttribute('uv');
    batch.get(mat).push(geo.index?geo.toNonIndexed():geo);
  }
  function block(x,y,z,w,h,d,c,rx=0,ry=0,rz=0,group=root){
    const g=new T.BoxGeometry(w,h,d);
    g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z);
    add(g,c,paint,group);
  }
  function bulb(x,y,z,w,h,d,c,mat=paint){
    const g=w<.03?new T.SphereGeometry(1,6,4):new T.SphereGeometry(1,16,10);
    g.scale(w,h,d);g.translate(x,y,z);add(g,c,mat);
  }
  function rod(a,b,r,c,group=root,end=r,segments=10){
    const dir=b.clone().sub(a),center=a.clone().lerp(b,.5);
    const g=new T.CylinderGeometry(end,r,dir.length(),segments);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(v(0,1,0),dir.normalize()));
    g.translate(center.x,center.y,center.z);
    add(g,c,paint,group);
  }
  function line(points,r,c,n=22){
    const curve=new T.CatmullRomCurve3(points);
    add(new T.TubeGeometry(curve,n,r,6,false),c);
  }
  function skin(z0,z1,a0,a1,offset,c,mat=paint,n=16,m=4) {
    add(surface((u,t)=>hullPoint(z0+(z1-z0)*t,a0+(a1-a0)*u,offset),n,m),c,mat);
  }
  const loft=surface((u,t)=>hullPoint(stations[Math.round(t*(stations.length-1))][0],u*full),48,stations.length-1);
  add(loft,orange);
  for(const s of sides) {
    // Stripe below the glazing, painted belly and short contrast bands.
    for(let i=0;i<stations.length-1;i++){
      const left=stations[i][0],right=stations[i+1][0];
      if(i<14) {
        skin(left,right,s*1.704,s*2.087,.008,ivory,paint,6,1);
        skin(left,right,s*2.092,s*2.181,.008,navy,paint,3,1);
        skin(left,right,s*2.469,s*PI,.009,graphite,paint,9,1);
      }
    }
    function pane(z0,z1,a,b,windscreen=false) {
      function sheet(u,t,offset){
        const lo=windscreen?.042+.144*t:a;
        const hi=windscreen?1.235+.299*t:b;
        const theta=lo+(hi-lo)*u;
        return hullPoint(z0+(z1-z0)*t,s*theta,offset);
      }
      add(surface((u,t)=>sheet(u,t,.024),15,17),windscreen?0x193046:0x1d2b37,glass);
      for(const q of [0,1]){
        const edge=(fn)=>line(Array.from({length:11},(_,i)=>fn(i/10)),.034,rubber);
        edge(u=>sheet(u,q,.042));edge(t=>sheet(q,t,.042));
      }
      if(windscreen) {
        line([sheet(.34,.056,.059),sheet(.46,.29,.062),sheet(.63,.586,.064)],.016,graphite);
        line([sheet(.27,.29,.07),sheet(.56,.525,.069),sheet(.74,.683,.069)],.021,rubber);
      }
    }
    pane(-3.439,-2.433,0,0,true);
    pane(-2.362,-1.401,.823,1.574);
    for(let i=0;i<3;i++)pane(-1.22+i*.813,-.566+i*.813,.943,1.448);
    // Riveted sliding doors, lower service hatch and grab rails.
    for(const z of [-2.407,-1.323,.326,1.187,1.612,2.426,3.546,5.173]){
      line(Array.from({length:13},(_,i)=>hullPoint(z,s*(.634+1.79*i/12),.016)),.008,graphite,16);
      for(let j=0;j<8;j++){
        const p=hullPoint(z+.035,s*(.936+.19*j),.025);
        bulb(p.x,p.y,p.z,.013,.013,.013,aluminium);
      }
    }
    rod(v(s*1.103,.699,-1.385),v(s*1.068,.703,1.046),.022,steel);
    rod(v(s*1.101,-.489,-1.423),v(s*1.078,-.462,.899),.028,graphite);
    for(const z of [-1.758,-.983,.932]) {
      block(s*1.102,-.043,z,.059,.089,.224,graphite);
      block(s*1.139,-.04,z,.028,.033,.183,aluminium);
    }
    // Turbine nacelles, inlet lips, exhaust shrouds and heat shields.
    bulb(s*.49,1.054,.211,.429,.41,1.519,orange);
    rod(v(s*.494,1.074,-1.138),v(s*.494,1.067,-.779),.261,steel,root,.315,24);
    rod(v(s*.494,1.075,-1.155),v(s*.494,1.074,-1.14),.226,rubber,root,.227,24);
    for(let j=-2;j<=2;j++)block(s*.493,1.077+j*.071,-1.17,.339,.022,.041,graphite);
    rod(v(s*.49,1.116,1.082),v(s*.496,1.217,1.993),.274,steel,root,.207,20);
    rod(v(s*.496,1.217,1.998),v(s*.497,1.216,2.012),.167,rubber,root,.164,20);
    for(let j=0;j<6;j++)block(s*.909,1.092,.225+j*.118,.028,.226,.059,graphite,-.29);
    // Rocker steps, sprung outriggers, two turned-up landing skis per side.
    line([v(s*1.064,-1.16,-2.809),v(s*1.122,-1.42,-2.307),v(s*1.135,-1.461,-1.666),
      v(s*1.136,-1.461,.68),v(s*1.124,-1.463,1.356),v(s*1.114,-1.387,1.604)],.065,graphite,31);
    block(s*1.135,-1.493,-.45,.223,.053,3.991,steel);
    for(const z of [-1.741,.706]) {
      rod(v(s*.622,-.752,z),v(s*1.128,-1.416,z+.197),.071,aluminium);
      rod(v(s*.637,-.768,z),v(s*1.117,-1.432,z-.233),.041,steel);
      rod(v(s*1.134,-1.439,z-.209),v(s*1.134,-1.439,z+.217),.083,graphite);
      rod(v(s*.814,-.82,z+.167),v(s*1.295,-.951,z+.182),.025,steel);
    }
    rod(v(s*1.291,-.949,-1.563),v(s*1.291,-.949,.899),.037,aluminium);
    rod(v(s*1.112,.241,-2.163),v(s*1.368,.161,-2.461),.016,graphite);
    bulb(s*1.393,.156,-2.48,.117,.097,.034,rubber);
  }
  const sidePaint=insignia();
  for(const s of sides){
    const label=new T.Mesh(new T.PlaneGeometry(1.718,.27),sidePaint);
    label.rotation.y=s*half;label.position.set(s*1.11,-.292,-.427);root.add(label);
  }
  // Stabiliser and swept vertical tail, with painted bands and an anti-strike skid.
  block(0,.761,5.893,2.678,.086,.448,ivory,.047);
  for(const s of sides)block(s*1.304,.799,5.907,.102,.194,.462,orange);
  const profile=new T.Shape();
  profile.moveTo(-6.753,.889);profile.lineTo(-7.659,2.355);
  profile.lineTo(-8.069,2.372);profile.lineTo(-7.642,.559);
  profile.lineTo(-7.744,.029);profile.lineTo(-7.453,.029);profile.lineTo(-7.064,.49);profile.closePath();
  const fin=new T.ExtrudeGeometry(profile,{depth:.107,bevelSegments:2,bevelSize:.038,bevelThickness:.028});
  fin.translate(0,0,-.053);fin.rotateY(half);add(fin,orange);
  for(const s of sides) {
    block(s*.091,1.814,7.642,.014,.194,.594,ivory,.151);
    block(s*.091,1.601,7.552,.016,.089,.712,navy,.129);
  }
  for(const z of [4.739,5.12,6.455])skin(z,z+.154,0,full,.007,ivory,paint,24,1);
  rod(v(0,.58,7.155),v(0,-.397,8.231),.024,steel);
  rod(v(0,-.397,8.231),v(0,-.412,8.34),.029,steel);
  rod(v(-.14,1.066,7.376),v(.27,1.051,7.39),.097,graphite);
  // Exposed swash plate, actuators and composite rotor rails.
  rod(v(0,.711,0),v(0,1.931,0),.137,steel);
  for(const y of [1.328,1.493,1.773,1.87])rod(v(0,y-.045,0),v(0,y+.045,0),.275,graphite);
  for(let i=0;i<4;i++){
    const a=half*i,c=Math.cos(a),s=Math.sin(a);
    rod(v(c*.466,1.199,s*.466),v(c*.22,1.769,s*.22),.036,aluminium);
    rod(v(c*.137,0,s*.137),v(c*.661,0,s*.661),.064,steel,main);
    block(c*2.913,.018,s*2.913,4.659,.045,.243,graphite,.054,-a,0,main);
    block(c*5.25,.018,s*5.25,.23,.052,.245,ochre,.054,-a,0,main);
    block(0,Math.cos(a)*.48,Math.sin(a)*.48,.042,.938,.102,graphite,a,0,0,tail);
    block(0,Math.cos(a)*.923,Math.sin(a)*.923,.044,.127,.106,ivory,a,0,0,tail);
    const streak=new T.Mesh(new T.RingGeometry(.69,5.369,24,1,a-.414,.423),
      new T.MeshBasicMaterial({transparent:true,opacity:.093,depthWrite:false,side:T.DoubleSide,color:0x172326}));
    streak.rotation.x=-half;main.add(streak);
  }
  bulb(0,-.849,-2.786,.221,.199,.193,graphite);
  bulb(0,-.942,-2.891,.16,.098,.146,0xfff0cc,lit);
  rod(v(0,.781,-1.646),v(0,1.617,-1.656),.01,graphite);
  for(const [group,batch] of chunks)for(const [mat,geos] of batch){
    const merged=mergeGeometries(geos),mesh=new T.Mesh(merged,mat);
    mesh.castShadow=mesh.receiveShadow=mat!==lit;
    group.add(mesh);
  }
  chunks.clear();

  const map=document.createElement('canvas');map.width=map.height=64;
  const ctx=map.getContext('2d'),gradient=ctx.createRadialGradient(32,32,0,32,32,32);
  for(const [k,a] of [[0,1],[.21,.61],[.51,.13],[1,0]])gradient.addColorStop(k,'rgba(255,255,255,'+a+')');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
  const glow=new T.CanvasTexture(map);
  function marker(x,y,z,c,size){
    const m=new T.Sprite(new T.SpriteMaterial({map:glow,color:c,depthWrite:false,transparent:true,blending:T.AdditiveBlending}));
    m.scale.set(size,size,1);m.position.set(x,y,z);root.add(m);return m;
  }
  const port=marker(-1.364,.882,5.912,0xff4419,.867);
  const starboard=marker(1.364,.882,5.912,0x21ff9e,.867);
  const beacon=marker(0,2.412,7.916,0xff2914,1.62);
  const flare=marker(0,-1.036,-3.038,0xffefd2,1.61);
  const search=new T.SpotLight(0xffecc4,258,32,.319,.73,1.72);
  search.position.set(0,-1.058,-3.012);search.target.position.set(0,-7.42,-6.32);
  root.add(search,search.target);
  const coneGeo=new T.CylinderGeometry(.098,3.161,12,24,1,true);
  coneGeo.translate(0,-6,0);
  const cone=new T.Mesh(coneGeo,new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
    vertexShader:'varying vec2 p; varying float edge; void main(){p=uv; vec4 eye=modelViewMatrix*vec4(position,1.); edge=abs(dot(normalize(normalMatrix*normal),normalize(-eye.xyz))); gl_Position=projectionMatrix*eye;}',
    fragmentShader:'varying vec2 p; varying float edge; void main(){gl_FragColor=vec4(1.,.90,.69,.084*pow(p.y,2.)*smoothstep(.0,.63,edge));}'
  }));
  cone.position.copy(search.position);root.add(cone);
  function update(t){
    main.rotation.y=-t*27.9;
    tail.rotation.x=t*101.47;
    const pulse=Math.pow(Math.max(0,Math.sin(t*5.62)),13);
    beacon.material.opacity=.13+.87*pulse;
    port.material.opacity=starboard.material.opacity=.73+.21*Math.cos(t*2.86);
    flare.material.opacity=.85+.078*Math.sin(t*34);
    search.target.position.x=.69*Math.sin(t*1.128);
    search.target.position.z=-6.325+.557*Math.cos(t*.887);
    cone.quaternion.setFromUnitVectors(v(0,-1,0),search.target.position.clone().sub(search.position).normalize());
  }
  update(0);
  return {root,update};
}



