import {TAU,clamp} from './costume.js';

const {sin,cos,abs,pow,min,max,exp,PI}=Math;
const skins=[0xd59f83,0xd99f86,0xe4b698,0xbb8068,0xda9f85,0xd4ae93];
const hair=[0x34261f,0x443832,0x51332a,0x36271e,0x261d1e,0x795b43];
const cheeks=[0xa66759,0xaa705b,0xc78777,0x924939,0xbd7760,0xbe856d];
const lids=[0x895b4c,0x865141,0xad7360,0x814f40,0x975e51,0xa1745f];
const eyes=[0x435762,0x59462f,0x617c6e,0x745a42,0x47372b,0x637b8e];
const faces=[
  // zygomatic width, chin, temple, nose, eyes, eyelid slope, age lines
  [1,.063,1,.014,.032, .002, .54],
  [1.035,.068,1.04,.015,.032,-.001,.97],
  [.971,.053,1,.011,.032, .001,.58],
  [1.094,.073,1.01,.018,.034,.001,.79],
  [.948,.056,.96,.012,.030,.003,.29],
  [.951,.058,1.02,.013,.031,-.001,.47]
];
const gauss=(n,w)=>exp(-n*n/(w*w));
const signed=(a,p)=>Math.sign(a)*pow(abs(a),p);

function sculpture(g,index,head,jawBone){
  const skin=skins[index], rand=g.rand;
  const [w,jaw,temple,nose,gap,slant,age]=faces[index];
  const beard=[.43,.94,0,1,0,.31][index];
  g.bind(head);g.zone=1;
  g.loft([[1.46,.06,.053,0,.005,.45],[1.545,.056,.065,0,.004,.58],
    [1.594,.064,.057,0,.003,.61]],skin,18);
  // Cross sections follow the mental eminence, mandible, malar pads, orbital
  // rim, temples and occiput. All smaller features sample this same surface.
  const profile=[
    [1.523,.006,.009,-.071,.55],[1.527,.029,.035,-.065,.6],
    [1.536,jaw*.68,.059,-.05,.88],[1.546,jaw*.86,.066,-.039,.87],
    [1.56,jaw,.078,-.027,.81],[1.575,jaw+.003,.083,-.024,.91],
    [1.597,.072*w,.088,-.019,.91],[1.614,.076*w,.09,-.017,.95],
    [1.63,.081*w,.09,-.017,1],[1.642,.08*w,.089,-.018,.89],
    [1.654,.078*w,.089,-.018,.77],[1.671,.078*temple,.092,-.018,1],
    [1.693,.079*temple,.095,-.016,1.01],[1.713,.077*temple,.096,-.01,1],
    [1.742,.065*temple,.087,-.004,.98],[1.762,.041*temple,.058,.001,.93],
    [1.775,.004,.009,.001,.82]
  ];
  const sample=y=>{
    let i=1;
    while(i<profile.length-1&&y>profile[i][0])i++;
    const b=profile[i-1],d=profile[i],a=profile[max(0,i-2)],e=profile[min(i+1,profile.length-1)];
    const f=clamp((y-b[0])/(d[0]-b[0])),r=[];
    for(let k=1;k<5;k++)r.push(.5*((2*b[k])+(-a[k]+d[k])*f+(2*a[k]-5*b[k]+4*d[k]-e[k])*f*f+(-a[k]+3*b[k]-3*d[k]+e[k])*f*f*f));
    return r;
  };
  const relief=(x,y)=>{
    const u=abs(x),side=clamp(x/.016,-1,1),lid=y-1.65-side*.0008;
    const orbit=gauss(u-gap,.019)*gauss(lid,.013);
    const cheek=gauss(u-.045*w,.023)*gauss(lid+.028,.016);
    const mouth=gauss(x,.036)*gauss(y-1.579,.018);
    const fold=gauss(u-(.016+(1.606-y)*.57),.0037)*gauss(y-1.591,.015);
    const notch=gauss(u-.006,.003)*gauss(y-1.592,.009);
    const brow=gauss(u-gap*.87,.023)*gauss(lid-.019,.007);
    const swell=gauss(u-.047,.018)*gauss(lid+.058,.025);
    const trough=gauss(lid+.009+u*.094,.0022)*gauss(u-gap,.019);
    const hollow=gauss(u-.03,.025)*gauss(y-1.566,.013);
    // Sculpt nose, upper lip, glabella and lower orbital fat into the skin
    // itself so their normals remain continuous in raking side light.
    const nx=x-.0017*age*sin((y-1.6)*73+index),ny=y-1.613;
    const tip=gauss(nx,nose*.71)*gauss(ny,.0096);
    const bridge=gauss(nx,.0091+.003*gauss(ny,.022))*gauss(ny-.012,.028);
    const base=gauss(abs(nx)-nose*.75,nose*.45)*gauss(ny+.004,.006);
    const septum=gauss(nx,.0035)*gauss(ny+.006,.0068);
    const noseDepth=.0164*bridge+(.0105+.49*nose)*tip+.0107*base+.0066*septum;
    const chin=gauss(x,.026)*gauss(y-1.545,.0086);
    const roll=gauss(u-gap,.016)*gauss(lid+.0093+.03*side*x,.0047);
    const mental=gauss(x,.021)*gauss(y-1.560,.0042);
    return .0067*orbit-.0082*cheek-.0056*mouth+.0022*fold*age-.0019*notch-.0068*brow+
      .00157*age*trough+.0014*hollow-.0026*chin+.0019*mental-.0029*age*roll-noseDepth+
      .0063*swell*age-.0023*gauss(u,.015)*gauss(lid,.022)+.00117*side*sin(38*y+index);
  };
  const depth=(x,y)=>{
    const [rx,rz,z]=sample(y);
    return z-rz*pow(max(0,1-pow(min(1,abs(x/rx)),2/.884)),.46)+relief(x,y);
  };
  const tones=[];
  g.patch(80,61,skin,(a,b)=>{
    const y=1.523+b*(.201+.051*b**5), [rx,rz,cz,value]=sample(y);
    const theta=(a-.5)*TAU-.754*sin((a-.5)*TAU);
    const u=sin(theta),v=cos(theta),x=rx*signed(u,.884);
    const front=v>0, z=cz-rz*signed(v,.92)+(front?relief(x,y):0);
    const ruddy=front?gauss(abs(x)-.038,.023)*gauss(y-1.62,.02):0;
    const socket=front?gauss(abs(x)-gap,.023)*gauss(y-1.65,.012):0;
    const stubble=front?beard*clamp((1.585-y+.055*abs(u))/.029):0;
    const trough=front?gauss(abs(x)-gap,.022)*gauss(y-1.638,.009):0;
    const bridge=front?gauss(abs(x)-.016,.005)*gauss(y-1.626,.019):0;
    const lipCorner=front?gauss(abs(x)-.029,.006)*gauss(y-1.572,.007):0;
    const temple=front?gauss(abs(x)-.062,.013)*gauss(y-1.661,.024):0;
    const pigment=1-.18*age*trough-.165*bridge-.21*lipCorner-.08*temple;
    tones.push([ruddy,socket,stubble]);
    const influence=clamp((1.593-y)/.037)*clamp(v+.46);
    return [x,y,z,value*(.973+.05*rand())*(1-.5*socket-.47*stubble)*pigment,jawBone,influence];
  });
  const start=g.rgb.length-3*tones.length;
  for(let i=0;i<tones.length;i++){
    const [flush,dark,fuzz]=tones[i];
    g.rgb[start+3*i]*=1+.039*flush-.29*fuzz;
    g.rgb[start+3*i+1]*=1-.16*flush-.18*dark;
    g.rgb[start+3*i+2]*=1-.11*flush+.08*fuzz;
  }
  for(const s of [-1,1]){
    const x=s*nose*.61,y=1.605+s*.0005;
    // The alar shadow is recessed, with a folded rim at its outer end.
    g.patch(11,5,0x522f26,(u,v)=>{
      const h=2*u-1,xx=x+.0047*h,yy=y+.00153*(v*2-1)*Math.sqrt(max(0,1-h*h))+.00084*s*h;
      return [xx,yy,depth(xx,yy)-.00115,.56+.31*v];
    });
    g.ball(s*.079*w,1.626,.002,.013,.032,.019,skin,11,7);
    g.ball(s*.087*w,1.628,-.001,.0068,.018,.013,cheeks[index],10,5);
    g.cord(Array.from({length:15},(_,j)=>{
      const a=j/15*TAU;
      return [s*(.089*w+.002*sin(a)),1.629+.025*cos(a),.001+.014*sin(a),.0028];
    }),.002,skin,5,true);
  }
  return depth;
}

function eye(g,index,head,s,depth) {
  const [, , , ,gap,slant,age]=faces[index],skin=skins[index];
  const x0=s*gap,y0=1.649+s*.00088,z0=depth(x0,y0)-.014;
  const eyeball=g.bone('Радужка',head,x0,y0,z0+.014);
  const brow=g.bone('Надбровье',head,x0,y0+.018,z0);
  const lid=g.bone('Веко',head,x0,y0-.00276,z0);
  const span=[.0156,.0159,.0152,.0162,.0146,.0152][index];
  const slope=.257*s;
  const optical=(x,y)=>z0+slope*x+35*x*x+39*y*y;
  const orbit=(u,top)=>{
    const q=s*u,h=pow(max(0,1-u*u),.78);
    const x=span*u,y=(slant+.00039)*q+h*(top?.00584-.00128*q:-.00434-.00069*q);
    const blend=pow(abs(u),3.3);
    const wall=optical(x,y),plane=depth(x+x0,y+y0);
    return [x0+x,y0+y,wall+(plane-.001-wall)*blend];
  };
  // The sclera follows the lid, but the lens and iris pivot independently.
  g.zone=2;
  g.patch(22,9,0xcac1b2,(u,v)=>{
    const q=2*u-1,[x,y,z]=orbit(q,false),[,yy,zz]=orbit(q,true);
    return [x,y+(yy-y)*v,z+(zz-z)*v-.00106*sin(PI*v)*(1-q*q),
      (.87-.28*q*q-.19*pow(v,3))*(.96+.041*sin(u*81))];
  });
  g.bind(eyeball);
  const iris=.00606;
  g.patch(26,7,eyes[index],(u,v)=>{
    const a=TAU*u,r=iris*v+.00001,dx=sin(a)*r,dy=cos(a)*r+.00042;
    const ring=.11+.98*gauss(v-.69,.184)+.29*gauss(v-.49,.11);
    const rays=.88+.16*sin(a*8+v*.93)+.11*cos(a*13-v);
    return [x0+dx,y0+dy,optical(dx,dy)-.00096-.00006*sin(a*8),ring*rays*(.93-.21*dy/iris)];
  });
  g.patch(15,3,0x151210,(u,v)=>{
    const a=TAU*u,r=.00286*v+.00001,dx=sin(a)*r,dy=cos(a)*r+.00045;
    return [x0+dx,y0+dy,optical(dx,dy)-.00134];
  });
  g.zone=7;
  g.ball(x0-.00168,y0+.0021,z0-.00168-.00168*slope,.00099,.00073,.00064,0xd3dedf,6,4);
  g.ball(x0+.0025,y0-.00195,z0-.0014+.0025*slope,.00046,.00033,.00037,0x8298ab,5,3);
  for(const sign of [-1,1]){
    const top=sign>0;
    g.zone=1;g.bind(head);
    const range=top?.0126:-.0109;
    // The tarsal plate rolls over the lens. Narrowing its aperture also
    // displaces the skin immediately above the lid, preserving a soft fold.
    g.patch(22,9,skin,(u,v)=>{
      const q=2*u-1,[x,y,z]=orbit(q,top),yy=y+range*v;
      const xx=x+q*.0051*v;
      const r=sin(v*PI),h=1-q*q;
      const crease=gauss(v-(top?.61:.79),.13);
      const bulge=top?.00191:.00092;
      const zz=(1-v)*(z-.00218)+v*(depth(xx,yy)+.00036)-bulge*r*h+.00081*crease*h+.0011*v*q*q;
      return [xx,yy,zz,(.76+.18*r-.19*crease)*(.95-.16*q*q),lid,(1-v)**1.48];
    },!top);
    g.bind(lid);
    const row=(dy,dz,r)=>Array.from({length:20},(_,i)=>{
      const q=i/9.5-1,[x,y,z]=orbit(q,top);
      return [x,y+dy,z+dz,r*(.27+.73*sin(PI*i/19))];
    });
    g.cord(row(0,-.00227,top?.00086:.00063),.00082,top?hair[index]:lids[index],5);
    if(top){
      g.zone=3;
      for(let j=0;j<20;j++){
        const q=s*(-.76+j*.088),[x,y,z]=orbit(q,true),f=g.rand();
        g.strand(x,y,z-.0028,s*(.00068+f*.00167),.00033+.00136*f,-.0013-f*.00194,.00028,hair[index],.79);
      }
    }else{
      g.zone=2;
      g.cord(row(.00051,-.00215,.00048),.0004,0xc7a996,4);
      g.zone=1;
      const [x,y,z]=orbit(-.93*s,false);
      g.ball(x,y+.00091,z-.00121,.0018,.00164,.00172,cheeks[index],7,4);
    }
  }
  g.zone=3;g.bind(brow);
  const shape=u=>1.665+.00539*sin(u*PI*.97)+.00082*s+.002*(index%2)
    -.0026*u*u+.00188*s*sin(u*PI)+.00069*cos(9*u+index);
  const shade=index===1?0x655040:hair[index];
  g.patch(18,5,shade,(u,v)=>{
    const x=s*(.012+.051*u),y=shape(u)+(.00512+.00132*age)*v*(1-u*u);
    return [x,y,depth(x,y)-.00134,(.79+.15*cos(u*63))*(.9+.38*v)+.48*pow(1-u,7)];
  },s===-1);
  for(let i=0;i<41;i++){
    const u=i/41,r=g.rand(),x=s*(.0118+.052*u),y=shape(u)+(.00496*r-.0008)*(1-u*u);
    g.strand(x,y,depth(x,y)-.0015,s*(.0028+.0031*r),.0032-.0051*u,
      -.00071,.00056+.00061*g.rand(),shade,.49+.62*g.rand());
  }
  return {eyeball,brow,lid,base:brow.position.y,s,slope};
}

function mouth(g,index,head,jaw,depth){
  const shape=[.026,.028,.025,.03,.024,.027][index];
  const corners=[-1,1].map(s=>g.bone('Угол рта',head,s*shape,1.572,-.112));
  const top=g.bone('Верхняя губа',head,0,1.578,-.112);
  const lower=g.bone('Нижняя губа',jaw,0,1.568,-.112);
  const lip=[0x9b6559,0x94554c,0xb86c63,0x925247,0xa65853,0xab7064][index];
  const line=x=>1.574-.00041*cos(x*8)-.00132*x*x+x*.00058+.00023*sin(5*x+index);
  g.bind(top);g.zone=8;
  // Match every point of the aperture to the corresponding lip edge.
  // Both ends converge on the mobile commissures, even during a grimace.
  // A single shaded surface also prevents a second slit under the upper lip.
  g.patch(28,1,0x52292a,(u,v)=>{
    const f=u*2-1,x=f*shape,y=line(f),z=depth(x,y);
    const full=pow(max(0,1-f*f),.83);
    g.bind(v?top:lower);
    return [x,y+(2*v-1)*.00031*full,z-.00455*full-.00087,
      (.9-.31*v)*(1-.16*f*f),corners[f<0?0:1],abs(f)**1.31];
  });
  g.zone=9;
  for(const side of [-1,1]){
    g.bind(side>0?top:lower);
    g.patch(28,8,lip,(u,v)=>{
      const f=u*2-1,x=shape*f,y=line(f),z=depth(x,y);
      const full=pow(max(0,1-f*f),.83);
      const t=side>0?.00448+.00192*gauss(abs(f)-.29,.23):.00697;
      const shade=(.67+.27*sin(PI*v)+.39*v)*(side>0?.92:1.06)*(.96+.036*sin(83*u));
      return [x,y+side*(.00031+t*v)*full,
        z-(.00455+.00235*sin(PI*v)-.00436*v*v)*full-.00087,shade,
        corners[f<0?0:1],abs(f)**1.31];
    },side<0);
  }
  return {corners,top,lower};
}

function facialHair(g,index,head,jaw,depth){
  if(index===2||index===4)return;
  const rand=g.rand,heavy=index===3,trimmed=index===1;
  const base=heavy?0x4c3428:trimmed?0x665549:hair[index];
  const grey=trimmed?0x948677:0x825c43;
  const width=heavy?.078:trimmed?.072:.069;
  const fuzz=heavy?.026:trimmed?.009:.0018;
  g.bind(jaw);g.zone=3;
  if(heavy||trimmed){
    const lowerFace=(u,v)=>{
      const x=(u-.5)*width*2,f=abs(x/width);
      const rise=.041*f*f+.004*sin(6.6*f);
      const top=1.556+rise+.018*f*f*f;
      const bottom=1.532-fuzz*.62+.018*f*f;
      const y=bottom+(top-bottom)*v;
      const skinY=max(1.543+.015*f*f,y);
      const arc=depth(x,skinY)-(.0022+fuzz*.26)*(1-.83*v)+.015*(1-v)**3;
      return [x,y,arc,.61+.28*v+.19*rand()-.088*sin(u*118)];
    };
    g.patch(52,12,base,lowerFace);
    for(let i=0;i<117;i++){
      const d=rand(),l=rand();
      const p=Array.from({length:5},(_,k)=>{
        const t=k/4,u=d+(.5-d)*.09*t,v=.067+.93*l;
        const [x,y,z]=lowerFace(u,v*(1-t*.58));
        return [x,y-fuzz*t*.4,z-.0023-.0024*sin(PI*t),.00019+(.00084+.00053*l)*(1-t)];
      });
      g.cord(p,.0013,rand()<(heavy?.056:.34)?grey:base,4);
    }
    g.bind(head);
    for(const s of [-1,1])for(let i=0;i<33;i++){
      const d=i/33,r=.0007+rand()*.00122;
      const points=Array.from({length:7},(_,k)=>{
        const u=k/6,x=s*(.00037+u*.036+.003*d);
        const y=1.596-u*u*(heavy?.028:.024)-d*.0107+.00074*sin(u*4+d);
        return [x,y,depth(x,y)-.0037-.0027*rand(),r*(.33+.94*sin(u*PI))];
      });
      g.cord(points,.0012,rand()<(trimmed?.36:.087)?grey:base,4);
    }
  }
  g.bind(jaw);
  for(let i=0;i<(heavy||trimmed?348:325);i++){
    const u=rand()*2-1,x=u*width,f=abs(u),h=rand();
    const y=1.543+h*(.013+.069*f*f);
    const z=depth(x,y)-.00139;
    const length=fuzz*(.19+rand()*.63);
    const r=(heavy?.0017:trimmed?.0012:.00054)*(.63+.68*rand());
    const shade=rand()<(trimmed?.43:.068)?grey:base;
    g.strand(x,y,z,-.11*length*u,-length,-.0017,r,shade,.57+rand()*.64);
  }
  g.bind(head);
}

function coiffure(g,index,head,width){
  const rand=g.rand,base=hair[index],sweep=index===5?1:-1;
  const cap=index===0||index===3||index===4;
  const tone=cap?[0x283338,0,0,0x58432a,0x663739][index]:base;
  const hr=(cap?.094:.092)*width,hz=cap?.113:.112;
  const hem=(v,u)=>{
    if(cap)return 1.665+v*.025+.0022*cos(u*3.84)+.0023*u;
    const hairline=1.641+v*(index===1?.066:index===2?.067:.06);
    const recess=index===1?.0148*sin(u*4.5)**2:.004*sin(u*5+index);
    const part=index===2?-.015*u+.007*cos(u*4.5):.005*u;
    return hairline+v*(recess+part)-.007*abs(u)**3;
  };
  const scalp=(a,t,d=0)=>{
    const f=t*PI*.5,h=sin(f),b=cos(f);
    const u=sin(a),v=cos(a);
    const cut=hem(v,u);
    const lift=cap?.0018:.008;
    const feather=cap?0:.0016*sweep*sin(2*f);
    return [(hr+lift*h+d)*u*b+feather,
      1.662+(.132+d)*h+(cut-1.662)*(1-t)**2,
      -.008-(hz+d+.002*h)*v*b+.011*h,.78+.17*h+.05*cos(13*a+f*.8)];
  };
  g.bind(head);g.zone=cap?10:3;
  g.patch(40,13,tone,(u,v)=>scalp(TAU*u,v));
  if(cap){
    const lip=[[0,.003,.004,.57],[.003,.007,.008,.91],[.008,.008,.008,.98],
      [.026,.006,.008,1],[.034,.006,.006,.86],[.038,.002,.001,.72]];
    g.loft(lip.map(([y,x,z,s])=>[y,hr+x,hz+z,0,-.008,s]),tone,62,1,
    (p,a,u,v,j)=>{
      const band=.0021*sin(3*a)+.0012*sin(9*a);
      p[1]+=hem(v,u)-.004+band;
      p[3]*=.91+.094*cos(31*a);
    });
    for(const side of [-1,1]){
      const ray=Array.from({length:16},(_,i)=>scalp(side*.71,i/15,.0016).slice(0,3));
      g.cord(ray,.0011,0x514338,4);
    }
  }else{
    // Stagger overlapping locks from the part toward the temple. The two
    // faces of each lock share a root, no transparent cards or depth sorting.
    const short=index===5,part=index===1?.25:index===2?.57:-.32;
    const N=98;
    for(let i=0;i<N;i++){
      const a=i/N*TAU-PI,sign=a<part?-1:1;
      const length=(short?.42:.7)+rand()*.28,offset=.0038*rand();
      const height=.0021+.0041*rand();
      const root=rand()*(short?.099:.049);
      const shade=index===1&&rand()<.18?0x68534a:rand()<.14?(short?0x896848:0x604034):base;
      const path=(t,u)=>{
        const b=t*length+root,lanes=(u-.5)*.117;
        const flow=sign*(short?.083:.26)*sin(t*PI)+sweep*.28*t;
        const p=scalp(a+lanes-flow,min(.998,b),.00055+height*sin(u*PI)*sin(t*PI)+offset);
        p[1]-=(short?.012:.007)*(1-t)**3*(1.02-.21*sin(u*PI));
        p[3]*=.78+.26*sin(u*PI)+.17*rand();
        return p;
      };
      g.patch(3,8,shade,(u,v)=>path(v,u));
    }
    for(let i=0;i<214;i++){
      const a=(rand()-.5)*3.76,u=sin(a),v=cos(a);
      const [x,y,z]=scalp(a,rand()*.067,.0028);
      g.strand(x,y,z,.0027*(u+sweep),-.0021-rand()*.006,-.0014*v,
        .0003+.00078*rand(),base,.74+rand()*.46);
    }
  }
  g.zone=3;
}

export function portrait(g,index,head) {
  const rand=g.rand,brow=hair[index];
  const [w]=faces[index];
  const jawBone=g.bone('Челюсть',head,0,1.607,.006);
  const depth=sculpture(g,index,head,jawBone);
  const gaze=[-1,1].map(s=>eye(g,index,head,s,depth));
  const {corners,top,lower}=mouth(g,index,head,jawBone,depth);
  facialHair(g,index,head,jawBone,depth);
  coiffure(g,index,head,w);
  if(index===2||index===4){
    for(const s of [-1,1])for(let i=0;i<31;i++){
      const d=rand(),drift=rand()*.006;
      const path=Array.from({length:9},(_,j)=>{
        const t=j/8;
        return [s*(.047+.03*sin(t*1.79)+d*.012+drift*sin(t*5)),1.718-.114*t-.054*d*t,
          -.084+.064*t+.019*d+.005*cos(t*6+d),.0035*(1-t*t)+.0001];
      });
      g.cord(path,.0017,i%6===0?0x603e31:brow,4);
    }
    g.ball(.002,1.645,.089,.073,.085,.051,brow,13,9);
    g.cord([[-.028,1.62,.107,.041],[-.051,1.557,.104,.04],[-.054,1.492,.118,.025],[-.023,1.457,.114,.008]],.04,brow,11);
    for(const s of [-1,1])g.cord([[s*.072,1.703,-.055,.009],[s*.079,1.632,-.046,.009],
      [s*.081,1.579,-.022,.003],[s*.078,1.553,-.01,.0003]],.003,brow,5);
  }
  g.zone=4;
  if(index===4) {
    // Foam cups, steel band and radio operator's boom mic.
    for(const s of [-1,1]){
      g.ball(s*.097,1.627,0,.027,.049,.043,0x222522,12,8,.65);
      g.ball(s*.119,1.627,0,.016,.039,.037,0x55584b,10,6,.58);
      g.cord([[s*.132,1.626,0],[s*.113,1.746,.011],[s*.082,1.789,.013],[0,1.8,.013]],.009,0x373733);
    }
    g.cord([[.117,1.609,-.021],[.115,1.579,-.083],[.064,1.575,-.133],[.02,1.575,-.141]],.0036,0x232524);
    g.ball(.022,1.575,-.141,.017,.01,.011,0x262625);
  } else if(index===5||index===1) {
    const frame=index===5?0x443832:0x887d66;
    for(const s of [-1,1]){
      g.cord(Array.from({length:20},(_,i)=>{
        const a=i/20*TAU,u=sin(a),v=cos(a);
        return [(u*.029+.037)*s,1.649+.019*v,-.122+.009*u];
      }),index===5?.0026:.0015,frame,5,true);
      g.cord([[s*.067,1.653,-.111],[s*.079,1.655,-.07],[s*.084,1.649,.014]],.0024,frame);
    }
    g.cord([[-.01,1.654,-.131],[0,1.66,-.13],[.01,1.654,-.131]],.0022,frame);
  }
  g.zone=0;
  // Brow and mouth corners can react asymmetrically while the jaw speaks.
  const rests=corners.map(b=>b.position.clone());
  const lipY=top.position.y,lipZ=top.position.z,underLipZ=lower.position.z;
  const react=(blink,alarm,talk,t,lookX,lookY,twitch,air,flinch,spent,heavy=0,numb=0,wound=0,panic=0)=>{
    // Alternate closed consonants, open vowels and pursed shapes. Residual
    // jaw tension remains after an interruption or a gasp for breath.
    const syllable=(16.7+index*.17)*t+.93*sin(3.28*t)+.18*cos(9.6*t);
    const accent=.72+.28*cos(6.84*t+index);
    const pulse=clamp(.53+.33*cos(syllable)+.26*sin(syllable*1.41));
    const vowel=accent*pulse,pucker=clamp(.43+.48*cos(syllable*.63))*talk;
    const ache=clamp(wound*(.56+.41*cos(t*2.7+.61*sin(8*t))));
    const opening=.007*alarm+.021*max(0,air)*(spent+.12+panic*.68)+talk*(.0018+.083*vowel)
      +.091*twitch+.043*flinch+.014*ache;
    jawBone.rotation.x=-opening;
    jawBone.rotation.z=.006*talk*sin(syllable*.72)+.036*twitch-.009*ache;
    top.position.y=lipY+.00172*talk*accent+.0011*alarm-.00087*numb;
    top.position.z=lipZ-.0028*pucker;
    lower.position.z=underLipZ-.0031*pucker;
    top.scale.x=lower.scale.x=1-.075*pucker;
    for(let i=0;i<2;i++){
      const {eyeball,brow,lid,base,s,slope}=gaze[i];
      const flick=s*.002+.004*cos(t*19.1)*talk;
      const tension=clamp(.24*alarm+.38*flinch-.06*spent+.1*talk*sin(t*4.92+s)+.23*panic+.39*ache);
      const heavyLid=.096*spent+.25*heavy+.092*numb+.16*ache*(s===-1?1:.39);
      const aperture=max(.023,(1-blink)*(.876-heavyLid+.061*alarm+.031*talk*sin(3*t+s)+.074*panic));
      eyeball.rotation.y=clamp(.89*lookX+flick,-.212,.212);
      eyeball.rotation.x=clamp(lookY,-.131,.147);
      // Maintain pupil coverage while the upper lid descends. Pull the
      // cornea back only during the last few degrees of closure.
      eyeball.scale.y=max(.034,min(1,aperture+.044)*(1-blink*.31));
      eyeball.position.y=eyeball.origin.y-head.origin.y-.00276*(1-aperture);
      eyeball.position.z=eyeball.origin.z-head.origin.z-.00036+.0037*blink**5-.014*slope*eyeball.rotation.y;
      lid.scale.y=aperture;
      brow.position.y=base+.0054*tension+.0023*talk*cos(4.4*t+s)-.0023*spent-.004*twitch*s-.0016*ache;
      brow.rotation.z=s*(-.11*tension+.037*sin(t*2.7)+.143*ache);
      const b=corners[i];
      b.position.copy(rests[i]);
      b.position.y+=.0012*talk*sin(t*7.7+s)-.00165*alarm-.042*opening-.0014*spent+.00085*sin(t*2+index+s)-.00133*ache*s;
      b.position.x+=s*(.00097*tension-.0031*pucker+.00166*(vowel-.36)*talk);
    }
  };
  return {jawBone,eyelids:gaze[0].lid,brows:gaze[0].brow,gaze,corners,react};
}
