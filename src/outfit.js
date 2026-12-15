import * as T from 'three';
import { TAU, clamp } from './costume.js';

const {sin,cos,abs,pow,PI}=Math;
const charcoal=0x25292a, leather=0x47372f, tread=0x292a28, iron=0x81796a, winter=0xbcd0cd;
const chart=[
  // shell, yoke, trousers, knitwear, trim
  [0xb64928,0x79301d,0x394147,0x252a29,0xd2976f],
  [0x395265,0x243643,0x303a44,0x715235,0xb7ad8a],
  [0xd2d8ca,0x8b9b93,0x435f62,0x356562,0xac3d2c],
  [0x977140,0x654730,0x473d35,0x363a36,0xe8c785],
  [0x864344,0x543039,0x403743,0xc38963,0xd19459],
  [0x708171,0x394c44,0x343e3b,0x554634,0xb0996a]
];

// Draw two biased families of folds into a garment. Compression is highest
// near stitched darts or a flexing elbow and falls off toward the shoulder.
export const fold=(amount,freq,seed=0)=>(p,a,u,v,j)=>{
  const phase=p[1]*freq+2.52*v+.79*seed+sin(2*a-j*.185);
  const twist=sin(3*a+1.34*seed+p[1]*12.86);
  const crease=pow(.5+.5*sin(phase+.82*twist),5);
  const crest=pow(.5+.5*sin(phase+2.17),3);
  const gather=pow(.5+.5*cos(p[1]*freq*.67+u*5-1.6*v+seed),6);
  const f=amount*(.31+.35*crest-.84*crease-.51*gather+.23*twist);
  p[0]+=f*u;
  p[1]+=amount*(.36*sin(a*3+seed)+.26*v*twist-.29*gather);
  p[2]-=f*v;
  p[3]*=.99-.23*crease+.054*crest-.16*gather+.043*twist;
};

function stitched(g,count,line,thread,r=.001){
  for(let i=0;i<count;i++){
    const a=line(i/count),b=line((i+.58)/count);
    g.cord([a.slice(0,3),b.slice(0,3)],r,thread,3);
  }
}

// A tuft fans out of the pelt and comes to a soft drooping point. Individual
// hairs break up the silhouette, short carded areas suggest felted salt ice.
function tuft(g,x,y,z,dx,dy,dz,r,tone,value){
  const turn=.96*(g.rand()-.5),length=Math.hypot(dx,dz)||.01;
  const ux=-dz/length,uz=dx/length;
  g.patch(1,3,tone,(u,v)=>{
    const offset=r*(2*u-1)*(.014+(1-v)**.63)+r*turn*sin(v*PI);
    return [x+dx*v+ux*offset,y+dy*v-.009*v*v,z+dz*v+uz*offset,
      value*(.48+.65*v+.11*sin(v*PI))];
  },dy<0);
}

function pocket(g,s,index,y,width,height,z,shell,yoke,trim){
  const x=s*(y>1.17?.101:.117);
  const seam=(u,v)=>{
    const q=2*u-1,b=sin(u*PI),h=sin(v*PI);
    const tuck=.35+.33*cos(11*u+v*1.6)+.19*sin(u*6+v*8);
    const pinch=.008*b*h*tuck;
    const gathered=.0042*sin(PI*v)*cos(q*7+v*.93);
    return [x+q*width, y+(2*v-1)*height-.006*b+.0018*s*q,
      z-.011*h-.011*b+pinch+gathered,.79+.2*b+.08*h-.19*tuck*h];
  };
  g.box(x,y,z+.014,width,height,.015,shell,.31,12);
  g.patch(10,9,shell,seam);
  const base=t=>{
    const f=seam(t,.043);
    return [f[0],f[1],f[2]-.0019];
  };
  if(index!==2){
    g.cord(Array.from({length:12},(_,i)=>base(i/11)),.00176,yoke,4);
    stitched(g,13,base,trim,.00084);
  }
  for(const d of [0,1]){
    const path=Array.from({length:8},(_,i)=>seam(d,i/7).slice(0,3));
    g.cord(path,.0029,yoke,5);
  }
  const flap=(u,v)=>{
    const b=sin(u*PI),h=sin(v*PI);
    return [x+(2*u-1)*(width+.0027),y+height+.014-(.037+.007*b)*v,
      z-.018-.006*b-.004*h-.0034*sin(u*8+v*1.4),.84+.12*h+.09*b];
  };
  g.patch(12,5,yoke,flap,true);
  const edge=t=>flap(t,.92).slice(0,3);
  g.cord(Array.from({length:14},(_,i)=>edge(i/13)),.0022,yoke,4);
  stitched(g,13,t=>flap(t,.81),trim,.00096);
  if(index!==2){
    const c=flap(.5,.64);
    g.zone=4;
    g.ball(c[0],c[1],c[2]-.003,.0062,.0061,.0037,iron,8,4);
    g.zone=0;
  }
}

function hood(g,head,spine) {
  const rand=g.rand, shell=0x9f3c21, seam=0x5c2a22;
  g.bind(spine);
  g.loft([[1.346,.133,.119,0,.022,.62],[1.395,.182,.145,0,.026,.64],
    [1.435,.193,.162,0,.014,.83],[1.459,.185,.17,0,.023,.82],
    [1.472,.18,.154,0,.014,.69],[1.503,.169,.16,0,.012,.98],
    [1.526,.15,.154,0,.01,1],[1.536,.113,.121,0,.013,.73],
    [1.533,.09,.09,0,0,.36]],shell,34,.91,fold(.008,86));
  g.loop(0,1.512,.013,.164,.158,.0042,seam,36);
  // A second band of sheepskin rolls over the nape, packed flat by the straps.
  g.zone=6;
  const roll=(a)=>{
    const u=sin(a),v=cos(a),y=1.503+.014*v+.006*cos(7*a);
    return [.166*u,y,.026-.156*v,.033+.006*sin(5*a)+.005*cos(6*a)];
  };
  const nape=Array.from({length:44},(_,i)=>roll(i*TAU/44));
  g.cord(nape,.034,0x6a5646,11,true);
  g.cord(nape.map(([x,y,z])=>[x,y-.031,z]),.0058,0x482f22,6,true);
  const fibers=[0x554539,0x806c54,0xad9878,0xceb797,0x766353,0x948677];
  for(let i=0;i<1320;i++){
    const a=PI+(rand()-.5)*4.37,b=rand()*4-1.6;
    const [x,y,z,r]=roll(a), h=r*cos(b), k=r*sin(b);
    const u=sin(a),v=cos(a),length=.01+rand()*.02;
    const tone=fibers[(rand()*fibers.length)|0];
    const dx=length*(.44*u+.28-rand()*.49),dy=length*(sin(b)-.59),dz=-length*(.61*v+.16);
    if(i%3===0)tuft(g,x+u*h,y+k,z-v*h,dx,dy,dz,.0038+rand()*.0042,tone,.62+rand()*.58);
    else g.strand(x+u*h,y+k,z-v*h,dx,dy,dz,.0016+rand()*.0022,tone,.61+rand()*.57);
  }
  g.zone=0;
  // A folded, sewn hood around the head opening, tapering into the nape.
  g.bind(head);
  const rows=[
    [.059,.013,.008,0,-1.62,.26],[.061,.102,.136,0,-1.626,.38],
    [-.043,.108,.142,0,-1.635,.35],[-.117,.108,.14,0,-1.636,.46],
    [-.126,.119,.162,0,-1.636,.48],[-.106,.139,.176,0,-1.636,.67],
    [-.079,.145,.177,0,-1.638,1],[-.065,.149,.181,0,-1.635,1],
    [-.044,.143,.177,0,-1.634,.76],[-.018,.15,.185,0,-1.63,.98],
    [.019,.147,.179,0,-1.628,1],[.044,.145,.18,0,-1.625,.97],
    [.077,.132,.163,0,-1.616,.93],[.104,.115,.143,0,-1.604,.93],
    [.128,.094,.116,0,-1.588,.96],[.145,.066,.081,0,-1.567,1],
    [.155,.032,.049,0,-1.549,.91],[.159,.001,.001,0,-1.533,.84]
  ];
  g.loft(rows,shell,52,.91,(p,a,u,v,j)=>{
    const y=-p[2], z=p[1], ridge=sin(9*a+z*28)*.0061+sin(4*a-z*34)*.0042;
    const pinch=pow(.5+.5*cos(y*95+u*3.1+sin(a*5)),3)*(.5+.5*cos(u*5.2));
    p[3]*=.99-.32*pinch;
    const gather=pow(.5+.5*cos(y*63-u*3-v*5+sin(a*5)),5);
    p[0]+=ridge*u; p[1]=y+v*ridge; p[2]=z+.016*v-(j>8?.011*pinch+.005*gather:0);
    // Cut on the bias with a narrower crown and a fuller, puckered nape.
    p[0]*=1-.079*clamp((y-1.602)/.167)+.14*clamp((1.629-y)/.124);
    p[2]+=clamp(z/.14)*(.012*clamp((1.66-y)/.124)+.003*cos(a*3));
    p[3]*=(1+ridge*24)*(.85+.23*rand()-.21*gather);
  });
  const seamPath=rows.slice(5).map(([z,rx,ry,x,cy],i)=>[0,-cy+ry+.003,z+.017]);
  g.cord(seamPath,.0038,seam);
  for(const s of [-1,1])g.cord(seamPath.map(([x,y,z])=>[.007*s,y,z]),.0015,0xc26440,4);
  for(const s of [-1,1]){
    const crown=t=>{
      const y=1.573+.183*t;
      const x=s*(.088-.058*t+.012*sin(t*PI));
      const z=.137+.024*sin(t*PI)-.064*t*t;
      return [x,y,z];
    };
    g.cord(Array.from({length:13},(_,i)=>crown(i/12)),.00285,seam,4);
    stitched(g,23,t=>{const [x,y,z]=crown(t);return [x-s*.004,y,z+.0017];},0xb46b51,.0011);
  }
  // Leather adjustment tab and a drawstring threaded around a pair of brass eyelets.
  g.box(0,1.575,.168,.022,.042,.005,0x583f30,.27,12,(p)=>{p[2]-=.16*(p[1]-1.56);});
  g.ball(0,1.593,.173,.009,.009,.004,0xb09d78,8,5);
  for(const s of [-1,1]){
    g.cord([[s*.013,1.566,.159],[s*.049,1.571,.145],[s*.091,1.581,.131],
      [s*.123,1.594,.1],[s*.138,1.603,.07]],.0048,0x523122);
    g.ball(s*.03,1.57,.156,.008,.008,.006,0xa47846,8,5);
    g.cord([[s*.03,1.57,.157],[s*.041,1.534,.176],[s*.037,1.505,.172]],.0033,0x392d24,5);
    g.box(s*.037,1.51,.173,.006,.014,.006,0x282620,.19,8);
  }
  g.zone=6;
  const rim=Array.from({length:48},(_,i)=>{
    const a=TAU*i/48, u=sin(a),v=cos(a);
    return [.154*u,1.635+.176*v,-.091+.013*v,.04+.006*sin(4*a)];
  });
  g.cord(rim,.035,0x877762,12,true);
  g.cord(rim.map(([x,y,z])=>[x*1.044,1.635+(y-1.635)*1.045,z+.035]),.005,0x5d3527,6,true);
  const shades=[0xc4ad8c,0x8f7353,0x73604b,0xb6a58b,0x8a7a65,0xe0d5c6];
  for(let i=0;i<1690;i++) {
    const a=rand()*TAU, u=sin(a),v=cos(a),h=rand()*TAU;
    const r=.038*cos(h), l=.014+.023*rand();
    const x=(.154+r)*u,y=1.635+(.176+r)*v,z=-.091+.013*v+.038*sin(h);
    const frost=v>.64&&cos(h)>.5;
    const dx=l*(u*cos(h)*.61+rand()*.38-.18),dy=l*(v*cos(h)-.31+rand()*.25),dz=l*sin(h)*.86+.01;
    const shade=frost?winter:shades[(rand()*shades.length)|0];
    if(i%4===0)tuft(g,x,y,z,dx,dy,dz,.0028+.0051*rand(),shade,.67+rand()*.52);
    else g.strand(x,y,z,dx,dy,dz,.0012+.0029*rand(),shade,.59+rand()*.49);
  }
  for(let i=0;i<240;i++) {
    const [z,rx,ry,x,cy]=rows[6+Math.floor(rand()*7)];
    const a=(rand()-.5)*1.75;
    g.strand(rx*sin(a),-cy+ry*cos(a)+.002,z+.018,rand()*.005,rand()*.003,rand()*.009,.0005+rand()*.002,winter,.72);
  }
  g.zone=5;
  // Draw cord anchors on either side of the hood.
  for(const s of [-1,1]){
    g.ball(s*.127,1.56,-.058,.012,.013,.009,iron,9,4);
    g.cord([[s*.13,1.561,-.059],[s*.14,1.524,-.082],[s*.13,1.486,-.122]],.0033,0x43332a);
    g.box(s*.129,1.485,-.122,.008,.014,.008,charcoal,.18,8);
  }
}

function patch(bone,name,back) {
  if(typeof document==='undefined')return;
  const cv=document.createElement('canvas');
  cv.width=384;cv.height=116;
  const c=cv.getContext('2d');
  c.fillStyle=back?'#b5ac89':'#d0cbac';
  c.fillRect(0,0,384,116);
  c.setLineDash([6,3]); c.lineWidth=3;c.strokeStyle='#594d3c';
  c.strokeRect(7,7,370,102);
  c.fillStyle='#252c2a';
  c.font='900 57px Arial, sans-serif';
  c.textAlign='center'; c.textBaseline='middle';
  c.fillText(name,192,60,348);
  for(let x=0;x<384;x+=3) {
    c.fillStyle='rgba(72,59,48,0.12)';c.fillRect(x,0,1,116);
  }
  const map=new T.CanvasTexture(cv);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  const m=new T.Mesh(new T.PlaneGeometry(back?.152:.115,back?.046:.035),new T.MeshStandardMaterial({map,roughness:.89}));
  m.position.set(back?0:-.094,back?1.267:1.324,back?.299:-.171).sub(bone.origin);
  m.rotation.y=back?0:PI;
  bone.add(m);
}

function pack(g,index,spine) {
  const hero=index===0;
  const duck=0x565947, edge=0x30372e, canvas=0x626351, web=0x3f4339;
  for(const s of [-1,1]){
    const x=.141*s;
    // Wide webbing over the shoulder and down the chest.
    for(const side of [-1,1]){
      const zz=side;
      const path=[[s*.164,1.084,zz*.104],[s*.154,1.238,zz*.125],
        [s*.145,1.348,zz*.127],[s*.136,1.414,zz*.112],
        [s*.128,1.455,zz*.069],[s*.127,1.461,0]];
      g.cord(path,.022,edge,9);
      g.cord(path.map(([x,y,z])=>[x+.012*s,y,z+side*.016]),.0036,0x8c8169,4);
    }
    g.box(x,1.246,-.143,.029,.035,.01,iron,.18,8);
    g.box(x,1.246,-.156,.021,.027,.005,web,.1,8);
    g.box(x,1.24,-.164,.025,.004,.004,iron,.15,8);
  }
  if(!hero) {
    g.box(0,1.178,.167,.152,.174,.071,leather,.21,16);
    g.box(0,1.251,.232,.149,.091,.014,0x684d3c,.15,16);
    for(const s of [-1,1])g.box(s*.088,1.171,.244,.017,.106,.007,charcoal,.1,8);
    return;
  }
  // An old canvas service pack, compression webbing and leather heel pad.
  const stitch=0x94886e;
  const load=g.bone('Подвес',spine,0,1.355,.129);
  spine=load;
  const aerial=g.bone('Антенна',spine,-.175,1.304,.215);
  const tails=[-1,1].map(s=>g.bone('Лямка',spine,s*.128,1.175,.304));
  g.bind(spine);
  g.cord([[-.068,1.368,.193],[-.061,1.424,.187],[-.032,1.448,.187],[.032,1.448,.187],[.061,1.424,.187],[.068,1.368,.193]],.011,web);
  g.loft([[.919,.109,.043,0,.196,.48],[.94,.145,.066,0,.194,.61],
    [.986,.157,.076,0,.192,.74],[1.028,.168,.089,0,.196,.98],
    [1.052,.168,.091,0,.2,1.1],[1.071,.160,.082,0,.196,.73],
    [1.145,.174,.085,0,.201,.97],[1.191,.171,.089,0,.201,.91],
    [1.227,.162,.083,0,.194,.82],[1.273,.169,.08,0,.194,1],[1.327,.146,.069,0,.194,1]],
    duck,26,.42,fold(.0065,47));
  g.zone=5;
  g.box(0,.962,.197,.161,.049,.083,0x493d32,.32,20);
  g.zone=0;
  g.box(0,1.315,.201,.173,.074,.089,canvas,.37,24,fold(.007,65));
  g.box(0,1.284,.281,.154,.059,.015,canvas,.18,16);
  g.box(0,1.268,.294,.083,.029,.004,edge,.17,12);
  patch(spine,'КРОМКА-6',true);
  g.loop(0,1.228,.202,.17,.089,.0057,edge,32,.24);
  g.loop(0,.982,.194,.166,.084,.004,web,32,.23);
  g.box(0,1.091,.285,.119,.097,.04,duck,.24,16,fold(.002,74));
  g.box(0,1.14,.323,.115,.042,.007,canvas,.18,16);
  g.box(0,1.098,.329,.111,.004,.005,web,.12,8);
  g.box(0,1.092,.33,.017,.037,.005,leather,.16,8);
  g.ball(0,1.072,.337,.008,.008,.003,iron,8,4);
  for(const s of [-1,1]){
    // Twin buckles, folded strap tails and reinforced side pouches.
    const x=.128*s;
    g.box(x,1.274,.298,.019,.106,.007,web,.14,8);
    g.box(x,1.183,.298,.021,.026,.012,charcoal,.24,8);
    g.box(x,1.183,.309,.015,.017,.004,iron,.16,8);
    g.box(x,1.188,.314,.017,.009,.004,web,.08,8);
    g.bind(tails[s===1?1:0]);
    g.box(x,1.099,.304,.015,.078,.004,web,.05,8,(p)=>{p[0]+=(1.174-p[1])*.075*s;});
    g.bind(spine);
    g.box(.169*s,1.077,.19,.037,.1,.07,canvas,.31,12);
    g.box(.172*s,1.139,.191,.04,.044,.074,duck,.29,12);
    g.loop(.17*s,1.1,.19,.04,.071,.004,edge,18,.28);
    g.box(s*.212,1.117,.185,.004,.048,.014,web,.1,8);
    g.ball(s*.217,1.091,.185,.004,.007,.007,iron,8,4);
    for(let i=0;i<17;i++) {
      const y=1.236+i*.0077;
      g.cord([[x-.013*s,y,.305],[x-.013*s,y+.003,.305]],.00085,stitch,3);
      g.cord([[x+.013*s,y,.305],[x+.013*s,y+.003,.305]],.00085,stitch,3);
    }
    for(let j=0;j<20;j++){
      const x0=s*(.004+j*.005);
      g.cord([[x0,1.104,.331],[x0+s*.0026,1.104,.331]],.00087,stitch,3);
    }
  }
  // Radio receiver, whip aerial, orange coiled cable and a steel snap hook.
  g.box(-.172,1.222,.192,.032,.067,.057,charcoal,.21,12);
  g.box(-.194,1.218,.239,.014,.024,.011,iron,.12,8);
  for(let j=0;j<5;j++)g.box(-.204,1.217+j*.009,.18,.004,.002,.033,0x161b1b,.12,8);
  g.bind(aerial);
  g.cord([[-.174,1.271,.215,.01],[-.176,1.324,.215,.009],[-.184,1.499,.227,.0036],[-.189,1.548,.231,.0035]],.006,charcoal,8);
  g.bind(spine);
  g.cord(Array.from({length:96},(_,i)=>{
    const a=i/95*PI;
    return [-.184+.048*cos(a),1.277+.079*sin(a)+.005*cos(i),.173+.005*sin(i)];
  }),.0028,0x242625,4);
  g.zone=4;
  g.cord([[.126,1.284,.3],[.144,1.285,.31],[.173,1.247,.313],[.167,1.222,.313],[.154,1.22,.313],[.131,1.232,.312]],.0048,0xaca693,7,true);
  g.cord([[.155,1.269,.31],[.17,1.251,.312]],.0057,0xa54e23);
  // Side-slung enamel flask, felt wrap, metal cup and two keeper straps.
  const fx=.196,fz=.253;
  const bottle=(list,tone)=>g.loft(list.map(([y,r,v])=>[y,r,r,fx,fz,v]),tone,16);
  bottle([[.981,.001,.55],[.982,.035,.68],[.988,.044,.76],[1.002,.045,1],
    [1.223,.045,1],[1.236,.042,.9],[1.258,.033,1],[1.273,.032,.91]],0x586153);
  bottle([[1.241,.039,.41],[1.249,.041,.65],[1.258,.04,.94],[1.302,.041,.89],
    [1.307,.038,1.22],[1.308,.001,1]],0x958c73);
  for(const y of [1.247,1.254,1.299,.998,1.002])g.loop(fx,y,fz,y>1.2?.04:.044,y>1.2?.04:.044,.0027,0xb5b6a4,16);
  g.zone=5;
  for(const y of [1.055,1.183]){
    bottle([[y-.015,.046,.73],[y-.012,.048,1],[y+.011,.048,.86],[y+.014,.046,1]],0x412f25);
    g.box(fx,y,fz+.047,.016,.018,.004,0x978264,.14,8);
    g.box(fx,y,fz+.051,.011,.012,.003,leather,.21,8);
    g.box(fx,y,fz+.054,.013,.002,.001,0xc0ad8e,.06,8);
  }
  // Waxed lashings and rolled rain flap on the crown of the pack.
  g.cord([[-.146,1.346,.284],[-.092,1.36,.292],[-.046,1.357,.298],
    [.022,1.363,.294],[.079,1.358,.294],[.137,1.343,.281]],.011,edge,8);
  for(let k=0;k<2;k++){
    const y=1.334+k*.014;
    g.cord([[-.13,y,.295],[-.072,y+.004,.3],[0,y+.006,.301],[.055,y+.003,.298],[.13,y-.001,.296]],.0038,0x847354,6);
  }
  for(const s of [-1,1]){
    const x=s*.089;
    g.box(x,1.344,.298,.012,.028,.005,leather,.18,8);
    g.ball(x,1.329,.305,.006,.006,.003,0xada386,7,5);
    g.cord([[x,1.16,.332],[x,1.115,.334],[x*.86,1.031,.331]],.0039,edge,5);
    g.box(x*.93,1.051,.332,.014,.02,.004,edge,.24,8);
    g.ball(x*.94,1.051,.336,.007,.007,.003,iron,7,5);
    g.cord([[x*.94,1.051,.339],[-x*.98,1.116,.337],[x,1.153,.333]],.0038,0x393631,6);
  }
  g.cord([[-.154,1.266,.275],[-.178,1.246,.283],[-.194,1.197,.301],
    [-.192,1.061,.308],[-.177,1.026,.298],[-.159,1.046,.28]],.008,0xbd6d38,7);
  g.cord([[-.164,1.266,.274],[-.191,1.246,.282],[-.209,1.189,.294],
    [-.211,1.058,.301],[-.184,1.012,.292],[-.158,1.045,.279]],.007,0x92512c,7);
  g.box(-.199,1.13,.303,.019,.016,.012,web,.22,8);
  // A waxed khaki roll is lashed against the lower edge of the pack.
  g.zone=0;
  g.cord(Array.from({length:16},(_,i)=>{
    const x=(i/15-.5)*.371;
    return [x,.947+.005*cos(i),.284+.005*sin(i),.044+.005*sin(i*.5)-.007*abs(sin(i*1.14))];
  }),.043,0x545544,16);
  for(const s of [-1,1]){
    g.cord(Array.from({length:35},(_,i)=>{
      const r=.041*(1-i/36),a=i*.61;
      return [s*.184,.947+r*cos(a),.284+r*sin(a)];
    }),.0052,0x786855,5);
    for(let i=0;i<5;i++){
      const x=s*(.098+i*.004);
      g.cord(Array.from({length:15},(_,j)=>[x,.947+.046*sin(TAU*j/15),.284+.045*cos(TAU*j/15)]),.004,0x3c2d24,5,true);
    }
    g.box(s*.106,.972,.326,.015,.013,.004,iron,.21,8);
    g.box(s*.106,.972,.332,.011,.008,.003,leather,.21,8);
  }
  g.zone=6;
  // Snow caught on the shoulder flap.
  for(let i=0;i<160;i++){
    const x=(g.rand()-.5)*.28;
    g.strand(x,1.38+g.rand()*.008,.22+g.rand()*.042,.003,.003,.009,.001+g.rand()*.003,winter,.84);
  }
  g.zone=0;
  return {aerial,tails,load,restY:load.position.y};
}

export function torso(g,index,spine,hips,head) {
  const [shell,yoke,trousers,knit,trim]=chart[index], hero=index===0;
  g.bind(hips);
  g.ball(0,.928,.016,.184,.146,.15,trousers,20,10,.87);
  g.bind(spine);
  const hem=index===2?.782:index===5?.827:.845;
  const rows=[
    [hem,.176,.122,0,.002,.52,hips,.84],[hem+.011,.229,.181,0,.004,.84,hips,.76],
    [hem+.031,.227,.179,0,.004,.96,hips,.74],[hem+.06,.219,.165,0,0,1,hips,.67],
    [.956,.215,.153,0,0,.92,hips,.55],[.979,.204,.149,0,.004,.96,hips,.43],
    [1.008,.199,.139,0,0,.84,hips,.32],[1.034,.189,.132,0,.001,.79,hips,.19],
    [1.059,.196,.137,0,.002,.98,hips,.1],[1.088,.201,.135,0,0,.87],
    [1.127,.195,.133,0,-.002,.96],[1.177,.202,.147,0,-.003,.98],
    [1.198,.209,.143,0,-.005,.9],[1.244,.214,.15,0,-.006,.98],
    [1.288,.216,.152,0,-.004,1],[1.332,.218,.153,0,-.003,1.02],
    [1.373,.236,.143,0,.002,1],[1.414,.236,.121,0,.005,.93],
    [1.445,.181,.099,0,.003,.86],[1.459,.139,.087,0,.001,.63],
    [1.468,.067,.056,0,0,.34]
  ];
  const fit=[.035,.053,.138,0,.119,.09][index];
  for(const row of rows){
    const waist=clamp(1-abs(row[0]-1.107)/.25);
    row[1]*=1-fit*waist;
    row[2]*=1-fit*waist*.38;
  }
  g.loft(rows,shell,hero?38:29,.91,fold(hero?.014:.012,64,index));
  g.loft([[1.346,.232,.158,0,0,.75],[1.353,.236,.159,0,0,.84],
    [1.383,.242,.147,0,0,1],[1.414,.239,.129,0,0,1.02],
    [1.447,.188,.109,0,0,.96],[1.474,.09,.078,0,0,.73]],yoke,26,.86,fold(.003,66,index));
  g.loop(0,1.352,0,.233,.158,.005,trim,28,.86);
  g.zone=10;
  g.ball(0,1.481,0,hero?.104:.069,hero?.104:.063,hero?.099:.07,knit,16,9);
  if(hero)for(let i=0;i<4;i++){
    g.loop(0,1.46+i*.018,-.003,.117-i*.004,.113-i*.004,.021,knit,22);
  }
  g.zone=0;
  if(hero)hood(g,head,spine);
  else {
    g.loft([[1.414,.141,.128,0,.009,.69],[1.441,.154,.132,0,.006,.89],
      [1.452,.144,.123,0,.002,.96],[1.457,.136,.12,0,0,.79],[1.46,.11,.099,0,0,.5]],shell,29,.91,fold(.0031,45));
    patch(spine,['РУДИН','ВЕТРОВ','СОКОЛОВА','ЛУКИН','МОРОЗ','ОРЛОВ'][index],false);
  }
  g.zone=0;
  g.bind(spine);
  const placket=rows.slice(2,20).map(([y,rx,rz,x,z],i)=>[0,y,-rz+z-.008,.014]);
  g.cord(placket,.014,yoke,8);
  g.cord(placket.map(([x,y,z])=>[-.007,y,z-.013]),.0028,iron,4);
  for(let i=0;i<7;i++){
    const y=.976+i*.067;
    g.ball(.003,y,-(y>1.17?.175:.156),.0055,.0055,.003,i%2?iron:charcoal,7,4);
  }
  if(index===2){
    g.box(.102,1.273,-.155,.051,.056,.005,0xe8ebe0,.12,8);
    g.box(.102,1.273,-.161,.031,.011,.003,0xa62e22,.05,8);
    g.box(.102,1.273,-.161,.011,.031,.003,0xa62e22,.05,8);
  }else{
    for(const s of [-1,1])pocket(g,s,index,1.245,.062,.052,-.15,shell,yoke,trim);
  }
  for(const s of [-1,1])pocket(g,s,index,1.081,.059,.061,-.133,shell,yoke,trim);
  if(!hero)fieldGear(g,index,spine,knit,yoke,trim);
  const kit=(hero||index===3)?pack(g,index,spine):null;
  g.zone=5;
  g.bind(hips);
  g.loft([[.969,.211,.152,0,0,.72],[.974,.216,.156,0,0,.94],[1.013,.216,.156,0,0,.94],
    [1.017,.204,.149,0,0,1]],leather,26,.79);
  g.box(0,.993,-.16,.041,.028,.008,iron,.12,12);
  g.box(0,.993,-.17,.029,.018,.004,leather,.12,8);
  if(hero||index===5){
    g.box(.206,.94,.006,.039,.08,.076,leather,.24,12);
    g.box(.207,.982,.005,.046,.039,.078,0x624e3d,.19,12);
    g.ball(.256,.962,0,.004,.007,.007,iron,7,4);
  }
  g.zone=0;
  return kit;
}

export function limb(g,index,s,hips,spine) {
  const [shell,yoke,trousers,knit,trim]=chart[index], hero=index===0;
  const x=s*.102, a=s*(hero?.224:index===3?.226:.216);
  const hip=g.bone('Бедро',hips,x,.925,0);
  const knee=g.bone('Колено',hip,x,.508,0);
  const ankle=g.bone('Стопа',knee,x,.111,0);
  const shoulder=g.bone('Плечо',spine,a,1.377,0);
  const elbow=g.bone('Локоть',shoulder,a,1.089,0);
  const wrist=g.bone('Кисть',elbow,a,.844,0);
  const n=hero?22:14;
  g.bind(hip);
  g.loft([
    [.482,.076,.081,x,0,.68,knee,.83],[.511,.087,.094,x,-.007,.79,knee,.52],
    [.551,.087,.091,x,0,.88,knee,.17],[.579,.096,.092,x,-.007,1],
    [.602,.089,.092,x,0,.76],[.636,.094,.1,x,0,1],[.679,.099,.098,x,-.004,.91],
    [.727,.102,.107,x,0,1],[.778,.106,.112,x,0,1],[.823,.103,.119,x,0,.84],
    [.877,.102,.124,x,0,.63],[.918,.101,.117,x,0,.43,hips,.53]
  ],trousers,n,.91,fold(.009,83,s));
  g.box(s*.187,.697,0,.021,.065,.067,trousers,.32,12);
  g.box(s*.192,.753,0,.022,.021,.068,charcoal,.19,12);
  g.ball(s*.215,.749,0,.003,.006,.006,iron,8,4);
  g.bind(knee);
  g.loft([
    [.229,.07,.07,x,0,.64],[.271,.087,.084,x,.002,.82],
    [.293,.094,.087,x,.004,.87],[.316,.088,.085,x,.008,.94],
    [.345,.093,.091,x,.009,.97],[.382,.085,.089,x,.011,.88],
    [.419,.085,.085,x,.006,1],[.447,.081,.084,x,.001,.87],
    [.47,.089,.087,x,0,1],[.493,.083,.093,x,0,.91,hip,.18],
    [.517,.083,.085,x,0,1,hip,.55],[.54,.08,.085,x,0,.85,hip,.8]
  ],trousers,n,.92,fold(.008,99,-s));
  g.zone=5;
  g.box(x,.488,-.077,.066,.071,.022,charcoal,.39,12);
  g.loft([[.098,.072,.077,x,.006,.62,ankle,.5],[.143,.078,.084,x,.007,.84,ankle,.3],
    [.184,.075,.078,x,.009,.84],[.207,.083,.083,x,.007,.98],
    [.249,.085,.09,x,.005,.88],[.274,.093,.092,x,.006,1]],
    leather,n,.82,fold(.004,78,s));
  g.loop(x,.27,.005,.089,.092,.008,tread,n);
  g.loop(x,.244,.005,.084,.09,.007,0x645648,n);
  g.bind(ankle);
  g.loft([
    [.018,.072,.14,x,-.048,.66],[.03,.078,.151,x,-.052,.68],[.061,.078,.15,x,-.052,.89],
    [.068,.077,.148,x,-.051,1],[.081,.077,.145,x,-.052,.81],[.108,.073,.133,x,-.046,1],
    [.12,.07,.116,x,-.03,.93],[.139,.07,.091,x,-.005,.9],[.179,.073,.084,x,.003,.96,knee,.52],
    [.198,.072,.084,x,.002,.75,knee,.79]
  ],tread,n,.69,fold(.002,54));
  g.loop(x,.062,-.052,.077,.151,.0059,0x655a48,n,.69);
  for(let i=0;i<6;i++)g.box(x,.017,-.169+.046*i,.069,.014,.017,0x20201f,.14,8);
  if(hero||index===3)for(let i=0;i<4;i++){
    const y=.126+i*.025,z=-.114+Math.min(i,2)*.02;
    g.cord([[x-.047,y,z],[x+.045,y+.023,z+.005]],.005,0x907851);
    g.cord([[x+.041,y,z],[x-.048,y+.02,z+.007]],.005,0x796449);
  }
  g.zone=0;
  g.bind(shoulder);
  g.loft([
    [1.052,.069,.077,a,0,.63,elbow,.88],[1.082,.083,.088,a,.003,.91,elbow,.48],
    [1.115,.086,.092,a,.004,.94,elbow,.18],[1.134,.08,.083,a,.007,.74],
    [1.151,.092,.091,a,.008,.93],[1.178,.088,.088,a,.006,.87],
    [1.197,.084,.091,a,.005,.81],[1.222,.088,.094,a,0,.98],
    [1.24,.088,.096,a,-.002,.96],[1.262,.085,.091,a,-.004,.98],
    [1.28,.092,.097,a,.001,.94],[1.298,.091,.102,a,.002,1],
    [1.338,.093,.106,a,0,.98],[1.384,.088,.098,a-s*.009,0,1],
    [1.414,.078,.086,a-s*.019,0,.98],[1.439,.06,.065,a-s*.036,0,1.01,spine,.16],
    [1.447,.021,.022,a-s*.054,0,.92,spine,.52]
  ],shell,n,.94,fold(hero?.013:.011,97,index+s));
  for(const side of [-1,1]){
    const seam=t=>[a+s*(.039+.014*sin(t*PI)),1.144+t*.249,side*(.078+.011*t+.006*sin(7*t+s))];
    g.cord(Array.from({length:10},(_,i)=>seam(i/9)),.0027,yoke,5);
    stitched(g,18,t=>{
      const [x,y,z]=seam(t);
      return [x+.004*s,y,z+.0013*side];
    },trim,.00079);
  }
  g.loop(a,1.206,.004,.091,.096,.004,yoke,n);
  g.loop(a,1.304,0,.093,.105,.0046,yoke,n);
  if(hero){
    g.cord([[a-s*.017,1.414,.081],[a-s*.014,1.384,.104],[a,1.34,.11],[a,1.303,.11]],.0045,yoke,5);
    g.cord([[a-s*.018,1.411,.082],[a-s*.02,1.383,.105],[a-s*.007,1.34,.111],[a-s*.006,1.303,.111]],.0018,trim,5);
  }
  if(hero||index===3||index===1) {
    g.loft([[1.212,.091,.097,a,.004,.77],[1.219,.094,.099,a,.004,1.12],
      [1.236,.093,.099,a,.004,1.07],[1.24,.088,.092,a,.004,.85]],trim,n,.92,fold(.002,83));
    // Sewn circular expedition insignia, a peak and a red sun.
    const cx=a+s*.091;
    g.ball(cx,1.307,.003,.006,.047,.048,0x232e33,13,9);
    g.cord(Array.from({length:22},(_,i)=>[cx+s*.002,1.307+.045*cos(i*TAU/22),.003+.045*sin(i*TAU/22)]),.0029,0xccc1a3,5,true);
    g.cord([[cx+s*.006,1.294,-.026],[cx+s*.006,1.323,.003],[cx+s*.006,1.294,.028]],.0036,0xe1dfc8);
    g.ball(cx+s*.007,1.325,-.014,.002,.008,.008,0xd3582a,7,5);
    g.cord([[cx+s*.006,1.289,-.023],[cx+s*.006,1.289,.024]],.0022,0xe3e0cf);
  }
  g.bind(elbow);
  g.loft([
    [.837,.057,.061,a,0,.64],[.852,.073,.075,a,0,.93],[.87,.074,.077,a,.002,.95],
    [.89,.069,.073,a,0,.79],[.903,.075,.077,a,0,.96],[.925,.073,.079,a,0,.86],
    [.951,.083,.082,a,.005,1],[.988,.081,.084,a,0,.94],[1.02,.087,.09,a,.004,.96],
    [1.044,.086,.089,a,0,.89],[1.071,.09,.093,a,.004,.92,shoulder,.21],
    [1.094,.083,.086,a,0,1,shoulder,.5],[1.116,.081,.086,a,0,.92,shoulder,.78]
  ],shell,n,.94,fold(.011,99,index+s));
  g.zone=5;
  g.box(a,1.044,.076,.059,.069,.031,hero?0x5c3325:yoke,.52,16);
  if(hero){
    const border=Array.from({length:28},(_,i)=>{
      const h=i*TAU/28;
      return [a+.047*cos(h),1.044+.061*sin(h),.109];
    });
    g.cord(border,.0027,0x995233,5,true);
    for(let i=0;i<28;i+=2)g.cord([border[i],border[i+1]],.0018,0xbb9769,4);
  }
  g.zone=10;
  g.loft([[.822,.054,.06,a,0,.61],[.837,.067,.067,a,0,.83],
    [.856,.076,.078,a,0,.87],[.884,.075,.078,a,0,.98],[.888,.07,.071,a,0,.97]],yoke,n);
  g.loop(a,.881,0,.075,.079,.0043,trim,n);
  g.zone=0;
  if(hero&&s===1){
    g.loop(a,.875,0,.075,.08,.012,charcoal,n);
    g.box(a,.875,-.082,.024,.027,.008,iron,.27,12);
    g.box(a,.875,-.091,.02,.021,.004,charcoal,.2,8);
  }
  g.zone=5;
  g.bind(wrist);
  g.ball(a,.791,0,.046,.078,.061,charcoal,11,8,.78);
  g.ball(a+s*.035,.779,.003,.017,.05,.058,leather,9,6,.76);
  for(let i=0;i<4;i++){
    const z=(i-1.5)*.026, y=.686+(i===3?.023:i===2?.013:.003);
    g.cord([[a+s*.022,.758,z,.017],[a+s*.019,.728,z,.017],[a-s*.003,y+.01,z,.015],[a-s*.034,y,z,.014],[a-s*.044,y+.006,z,.007]],.014,charcoal,7);
    g.cord([[a+s*.036,.765,z],[a+s*.047,.794,z]],.0019,0x896e53,4);
  }
  g.cord([[a,.804,-.04,.024],[a-s*.032,.773,-.063,.021],[a-s*.047,.74,-.055,.019],[a-s*.048,.731,-.044,.008]],.02,charcoal,8);
  g.zone=0;
  return {hip,knee,ankle,shoulder,elbow,wrist,s};
}


// The crew retain their gear in close conversation. The routes follow the
// front of the garment, sitting proud of the pocket flaps and seams.
function fieldGear(g,index,spine,knit,yoke,trim){
  g.bind(spine);
  g.zone=0;
  for(const s of [-1,1]){
    // The top edge folds back on the lining and develops diagonal creases
    // under the snap, continuing down into the front storm flap.
    const lapel=(u,v)=>{
      const x=.014+.086*u+.032*sin(PI*u)+(.014+.023*u)*v;
      const y=1.347+.148*u-.019*v+.021*sin(u*PI)*v+.004*s*u;
      const rolled=.014*sin(v*PI)+.0041*cos(u*18+v*5+s)*sin(u*PI);
      const z=-.158+.067*u*u-.008*sin(PI*u)+.014*v-rolled;
      return [s*x,y,z,.63+.23*sin(v*PI)+.14*u-.095*cos(u*13+s)];
    };
    g.patch(18,9,yoke,lapel,s>0);
    for(const v of [.04,.95]){
      const line=t=>lapel(t,v).slice(0,3);
      g.cord(Array.from({length:18},(_,i)=>line(i/17)),v>.5?.004:.003,
        v>.5?yoke:trim,5);
    }
    stitched(g,20,t=>lapel(t,.16),trim,.00085);
    const [x,y,z]=lapel(.68,.53);
    g.zone=4;
    g.ball(x,y,z-.0028,.0068,.0068,.004,iron,8,4);
    g.zone=0;
    const rib=Array.from({length:10},(_,i)=>{
      const h=i/9;
      return [s*(.12+.071*sin(h*PI*.68)),1.421-.246*h,-.113-.044*sin(PI*h)+.025*h];
    });
    g.cord(rib,.0031,yoke,5);
  }
  g.zone=10;
  // The rolled rim is continuous around the neck. Its front is tucked
  // under the chin while the back rises toward the nape.
  const roll=[
    [1.414,.114,.11,0,0,.43],[1.428,.127,.133,0,0,.68],
    [1.442,.139,.145,0,0,.93],[1.455,.14,.149,0,0,1],
    [1.462,.138,.145,0,0,.73],[1.468,.137,.144,0,0,.81],
    [1.476,.142,.149,0,0,.95],[1.484,.141,.147,0,0,.93],
    [1.491,.134,.139,0,0,.7],[1.499,.132,.137,0,0,.81],
    [1.51,.129,.135,0,0,1.07],[1.516,.121,.126,0,0,1.08],
    [1.52,.111,.114,0,0,.91],[1.518,.088,.099,0,0,.73],
    [1.507,.074,.085,0,0,.57],[1.479,.064,.073,0,0,.4]
  ];
  g.loft(roll,knit,44,.94,(p,a,u,v,j)=>{
    const tuck=.014*u*cos(.14*j)+.0045*cos(3*a+j*.13);
    p[1]+=tuck-.016*v+.0043*sin(6*a-.08*j);
    p[2]+=v*.0023*sin(7*a+j*.61);
    p[3]*=.93+.064*sin(a*12+j*.53);
  });
  g.zone=4;
  for(let i=0;i<14;i++){
    const y=1.176+.012*i;
    g.cord([[-.013,y,-.176],[.001,y+.003,-.177]],.0019,0x927c5b,4);
  }
  if(index===1){
    for(const s of [-1,1]){
      g.box(.156*s,1.423,-.082,.054,.009,.038,yoke,.24,10);
      g.ball(.128*s,1.431,-.09,.009,.004,.009,0xb9975f,7,5);
    }
    // Stacked, worn canvas service bars.
    for(let i=0;i<3;i++)g.box(.074+i*.019,1.332,-.171,.009,.01,.004,[0xb6744d,0xc0ad78,0x83927e][i],.11,8);
  }
  if(index===2){
    g.zone=5;
    for(const s of [-1,1]){
      g.cord([[s*.094,1.508,.017],[s*.126,1.493,-.086],[s*.144,1.429,-.134],
        [s*.154,1.337,-.165],[s*.141,1.197,-.167],[s*.077,1.135,-.168],[0,1.116,-.162]],
        .0054,0x2a373a,6);
      g.cord([[s*.106,1.503,-.103],[s*.135,1.472,-.111],[s*.142,1.436,-.131]],.0057,0xa7ada4);
    }
    g.zone=4;
    g.cord([[0,1.116,-.162],[-.069,1.078,-.163],[-.089,1.045,-.167]],.0061,0x323834);
    g.ball(-.09,1.041,-.168,.031,.03,.008,0xb3b6a4,14,7);
    g.ball(-.09,1.041,-.175,.023,.023,.004,0x596763,12,6);
  }
  if(index===4){
    g.box(.113,1.26,-.175,.04,.063,.023,charcoal,.32,10);
    for(let j=0;j<7;j++)g.box(.113,1.231+j*.009,-.198,.029,.002,.003,0x161b1b,.12,8);
    g.cord(Array.from({length:90},(_,i)=>[.121+.03*sin(i*.036)+.006*sin(i),
      1.32+.0023*i,.008*cos(i)-.179+.08*(i/90)**2]),.0034,0x272724,5);
  }
  if(index===5){
    g.zone=5;
    g.cord([[.153,1.44,-.095],[.128,1.376,-.161],[.05,1.242,-.178],
      [-.054,1.101,-.173],[-.188,.973,-.123]],.018,leather,9);
    for(let j=0;j<2;j++){
      const x=-.067-.018*j;
      g.cord([[x,1.236,-.173],[x,1.292,-.175]],.0059,j?0x91663a:0x282d38);
    }
  }
  g.zone=0;
}
