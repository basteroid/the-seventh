// All surfaces are painted at startup. Coordinates on the repeating maps are in metres.
import * as T from 'three';

export function randomStream(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function sheet(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d');
}
function texture(g, repeat = true) {
  const t = new T.CanvasTexture(g.canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}

// Periodic, multiscale stain and crystal noise, reused in colour, roughness and normal maps.
function grain(n, rand) {
  const data = new Float32Array(n * n);
  for (let k = 8; k <= n; k *= 2) {
    const raw = new Float32Array(k * k);
    for (let i = 0; i < raw.length; i++) raw[i] = rand() - .5;
    const s = k / n;
    for (let y = 0; y < n; y++) {
      const lo = (y*s|0)*k, hi = (lo + k) % raw.length, f = y*s % 1;
      for (let x = 0; x < n; x++) {
        const l = x*s|0, r = (l + 1) % k, a = x*s % 1;
        data[x+y*n] += (raw[lo+l]*(1-a)+raw[lo+r]*a)*(1-f)+(raw[hi+l]*(1-a)+raw[hi+r]*a)*f;
      }
    }
  }
  return data;
}
function normals(g) {
  const w = g.canvas.width, h = g.canvas.height;
  const data = g.getImageData(0,0,w,h).data, out = new Uint8ClampedArray(data.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y*w+x)*4;
      out[i] = 128 + (data[(y*w+(x+w-1)%w)*4]-data[(y*w+(x+1)%w)*4]);
      out[i+1] = 128 + (data[(((y+1)%h)*w+x)*4]-data[(((y+h-1)%h)*w+x)*4]);
      out[i+2] = 250;
      out[i+3] = 255;
    }
  }
  const t = new T.DataTexture(new Uint8Array(out.buffer),w,h);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.generateMipmaps = true;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.flipY = true;
  t.needsUpdate = true;
  return t;
}
function weatherSurface(style, noise, n, rand) {
  const g = sheet(n), im = g.createImageData(n,n);
  const cold = style === 'snow', wood = style === 'wood';
  for (let i = 0; i < noise.length; i++) {
    const y = i/n|0, x = i%n;
    let c = 226 + noise[i] * (cold ? 11 : 17) + rand()*16;
    if (wood) c += 18*Math.sin(y*.92 + 2.2*noise[(x/8|0)+(y/2|0)*n]+5*Math.sin(x*.021+y*.09)) - 10;
    if (cold) c += 6 * Math.sin(y*.09 + Math.sin(x*.05) + noise[i]*.32);
    im.data[i*4] = im.data[i*4+1] = im.data[i*4+2] = c;
    im.data[i*4+3] = 255;
  }
  g.putImageData(im,0,0);
  if (style === 'deck') {
    // Patinated recessed studs and expansion seams on anti-slip floor plates.
    for (let y = 0; y < n; y+=16) for (let x = 0; x < n; x+=16) {
      g.beginPath(); g.arc(x+8,y+8,4,0,Math.PI*2);
      g.fillStyle = '#090d1052'; g.fill();
      g.beginPath(); g.arc(x+8,y+7,3.8,0,Math.PI*2);
      g.fillStyle = '#ffffff6a'; g.fill();
    }
    for (let k = 0; k < n; k+=n/2) {
      g.fillStyle = '#02040674'; g.fillRect(k,0,2,n); g.fillRect(0,k,n,2);
      g.fillStyle = '#ffffff9c'; g.fillRect(k+2,0,1,n); g.fillRect(0,k+2,n,1);
    }
  }
  if (!cold) {
    for (let k = 0; k < 480; k++) {
      const x = rand()*n, y = rand()*n, a = rand()*Math.PI, s = rand()**3 * 57;
      g.strokeStyle = rand()<.28?'#061b2b30':'#ffffff41';
      g.lineWidth = rand()*1.7;
      g.beginPath(); g.moveTo(x,y); g.lineTo(x+s*Math.sin(a),y+s*Math.cos(a)); g.stroke();
    }
    for (let k = 0; k < 180; k++) {
      const x = rand()*n, y = rand()*n, s = rand()**4*20 + .5;
      g.fillStyle = '#44140812';
      g.fillRect(x,y,rand()*3,s*3);
      g.fillStyle = '#3b211522';
      for (let j = 0; j < 20; j++) g.fillRect(x+s*(rand()-.5),y+s*(rand()-.5),rand()*2,rand()*3);
    }
  }
  return {map:texture(g), normalMap:normals(g)};
}

// A single atlas keeps the multilingual labels, hands of the gauges, notes, etc.
// in the room's existing draw calls. Each returned rectangle is in UV coordinates.
function atlas(rand) {
  const width = 2048, height = 2560, g = sheet(width,height);
  const tex = texture(g,false);
  let left = 0, top = 0, row = 0;
  const cache = new Map();
  function tile(text, type='sign', bg='#263332', fg='#f3eedc') {
    const key = [text,type,bg,fg].join('|');
    if (cache.has(key)) return cache.get(key);
    const [w,h] = ({sign:[316,76], plate:[208,64], gauge:[112,112], crt:[244,172], poster:[200,248], warning:[184,120], paper:[120,152], stripe:[104,104], digit:[180,180], photo:[180,124],hand:[218,158],plan:[248,180],spine:[134,34]})[type];
    if (left+w+4 > width) {left = 0; top += row; row = 0;}
    if (top+h+4 > height) throw Error('Station sign atlas overflow');
    const rect = [(left+2.5)/width,1-(top+h+1.5)/height,(w-1)/width,(h-1)/height];
    cache.set(key,rect);
    g.save();
    g.translate(left+2,top+2);
    g.beginPath(); g.rect(0,0,w,h); g.clip();
    left += w+4; row = Math.max(row,h+4);
    g.fillStyle=bg; g.fillRect(0,0,w,h);
    g.textBaseline='middle'; g.textAlign='center';
    const write = (str,y,size,color=fg,font='Arial',x=w/2,max=w*.88)=>{
      g.fillStyle=color;
      g.font='bold '+size+'px '+font;
      g.fillText(str,x,y,max);
    };
    if (type==='gauge') {
      g.fillStyle='#ded9bf'; g.fillRect(0,0,w,h);
      g.save(); g.translate(w/2,h/2);
      for (let k=0;k<=40;k++) {
        g.save(); g.rotate((k-20)*.117);
        g.fillStyle=k>32?'#9c3920':'#221d13';
        g.fillRect(-1,-51,k%5?1.4:2.6,k%5?6:11);
        g.restore();
      }
      g.rotate((rand()-.5)*3);g.fillStyle='#322e27';g.fillRect(-1.9,-41,3.8,53);g.restore();
      g.beginPath();g.arc(w/2,h/2,4,0,Math.PI*2);g.fillStyle='#272525';g.fill();
      write(text,h*.74,14,'#322b26');
    } else if (type==='crt') {
      g.fillStyle = '#113127'; g.fillRect(0,0,w,h);
      g.shadowColor='#69ffb6';g.shadowBlur=6;
      write(text,22,18,'#8fe6ac','monospace');
      g.shadowBlur=0;g.strokeStyle='#5caf78';g.lineWidth=.6;
      for (let x=10;x<w-10;x+=12) g.strokeRect(x,45,12,76);
      for (let y=45;y<120;y+=15) g.strokeRect(10,y,w-24,15);
      g.beginPath();
      const channel=text.startsWith('КАМЕРА')?Number(text.slice(-1))||0:0;
      const phase=channel*.69+rand()*.21;
      for (let i=10;i<w-14;i++) g.lineTo(i,84+28*Math.sin(i*(.08+phase*.06))*Math.sin(i*.043+phase)*rand()+6*Math.sin(i*.09));
      g.strokeStyle='#a5ffbd';g.lineWidth=2;g.stroke();
      write(channel?'ЗАПИСЬ  0'+channel+'    03:17:56':'КАНАЛ  2     03:17:56',145,15,'#99deb1','monospace');
      g.fillStyle='#00130f62';for(let i=0;i<h;i+=3) g.fillRect(0,i,w,1);
    } else if (type==='paper') {
      g.fillStyle='#e7e1ca';g.fillRect(0,0,w,h);
      write(text,19,12,'#462c1f','monospace');
      g.fillStyle='#494131a0';
      for (let j=32;j<125;j+=6) for (let i=8;i<w-25;i+=20) g.fillRect(i,j,7+rand()*12,1.8);
      g.strokeStyle='#1b3d79a2';g.lineWidth=2.3;
      g.beginPath();g.arc(82,119,20,0,Math.PI*2);g.stroke();
      g.beginPath();for(let i=0;i<30;i++) g.lineTo(50+i*2,134-12*rand());g.stroke();
    } else if(type==='hand') {
      g.fillStyle=bg;g.fillRect(0,0,w,h);
      g.fillStyle='#775e362d';g.fillRect(7,0,2,h);
      for(let j=25;j<h;j+=24)g.fillRect(0,j,w,1);
      const lines=text.split('|');
      g.translate(5,1);
      g.rotate(-.021);
      g.font='italic 22px "Segoe Print", cursive';
      g.textAlign='left';g.fillStyle=fg;
      for(let i=0;i<lines.length;i++)g.fillText(lines[i],10+rand()*5,18+24*i+rand()*3,w-29);
      g.strokeStyle=fg;g.lineWidth=1.5;
      g.beginPath();g.moveTo(20,139);g.lineTo(129,137);g.lineTo(84,142);g.stroke();
      g.fillStyle='#6d4e2920';
      for(let j=0;j<65;j++)g.fillRect(rand()*w,rand()*h,rand()*8,rand()*6);
    } else if(type==='plan') {
      g.fillStyle=bg;g.fillRect(0,0,w,h);
      g.strokeStyle='#e7e5cd77';g.lineWidth=.6;
      for(let j=0;j<32;j++)g.strokeRect(j*9,0,9,h);
      for(let j=0;j<20;j++)g.strokeRect(0,j*9,w,9);
      g.lineWidth=1.6;g.strokeStyle=fg;
      for(let i=0;i<8;i++){
        const x=14+i%4*58,y=18+(i>3?63:0)+rand()*8;
        const size=21+rand()*18;
        g.strokeRect(x,y,size,31);
        g.beginPath();g.arc(x+size/2,y+15,7,0,Math.PI*2);g.stroke();
        g.beginPath();
        g.moveTo(x+size,y+15);g.lineTo(x+49,y+15);
        g.lineTo(x+49,y+48);g.lineTo(x+size/2,y+48);g.lineTo(x+size/2,y+31);g.stroke();
        if(i<4)g.strokeRect(x+size/2-3,y+48,6,16);
        write('0'+(i+1),y+15,8,fg,'monospace',x+size/2,24);
      }
      g.strokeRect(6,5,w-12,h-10);
      g.fillStyle=bg;g.fillRect(45,h-32,w-53,24);
      write(text,h-19,15,fg,'monospace',w*.576,178);
    } else if(type==='spine') {
      g.fillStyle=bg;g.fillRect(0,0,w,h);
      write(text,h*.52,18,fg,'monospace');
    } else if (type==='photo') {
      g.fillStyle='#e5dabf';g.fillRect(0,0,w,h);g.fillStyle='#b78461';g.fillRect(8,8,w-16,h-23);
      for(let j=0;j<3;j++){
        g.fillStyle=['#a36649','#805440','#342822'][j];
        g.beginPath();g.moveTo(8,h-15);for(let x=8;x<w-8;x+=4)g.lineTo(x,56+25*Math.sin(.024*x+j*1.1)+rand()*8+j*10);
        g.lineTo(w-8,h-15);g.fill();
      }
      g.fillStyle='#e9cd93';g.beginPath();g.arc(text?54:105,33,12,0,7);g.fill();
      if(text==='ВОКЗАЛ'){
        g.fillStyle='#422b26';g.fillRect(18,50,128,45);g.fillRect(64,41,46,16);
        g.fillStyle='#e3b279';for(let j=0;j<8;j++)g.fillRect(25+15*j,59,9,13);
        for(let j=0;j<2;j++){
          g.fillStyle='#251e1a';g.fillRect(84+j*36,73,28,34);
          g.beginPath();g.arc(98+j*36,69,11,0,7);g.fill();
        }
      }else if(text==='МОРЕ'){
        g.fillStyle='#645748';g.fillRect(8,78,w-16,31);
        g.fillStyle='#eee1b8';g.fillRect(102,40,2,43);
        g.beginPath();g.moveTo(100,43);g.lineTo(100,75);g.lineTo(79,75);g.fill();
        g.beginPath();g.moveTo(107,52);g.lineTo(107,76);g.lineTo(128,76);g.fill();
        g.fillStyle='#211c16';g.fillRect(74,82,59,6);
      }
    } else if (type==='stripe') {
      g.fillStyle='#d5a047';g.fillRect(0,0,w,h);
      g.fillStyle='#161b1f';g.transform(1,0,-1,1,0,0);
      for(let i=0;i<2*w;i+=w/2)g.fillRect(i,0,w/4,h);
    } else if (type==='poster' || type==='warning') {
      g.fillStyle=fg;g.fillRect(6,6,w-12,h*.21);
      const lines=text.split('|');
      write(lines[0],h*.11+5,23,bg);
      if (type==='poster'&&text.includes('НАПРЯЖЕНИЕ')) {
        g.strokeStyle='#242221';g.lineWidth=7;
        g.beginPath();g.moveTo(100,75);g.lineTo(32,178);g.lineTo(168,178);g.closePath();g.stroke();
        g.beginPath();g.moveTo(100,100);g.lineTo(80,138);g.lineTo(102,133);g.lineTo(94,159);
        g.lineTo(128,117);g.lineTo(96,124);g.lineTo(112,100);g.closePath();g.fillStyle=fg;g.fill();
      } else if (type==='poster') {
        g.fillStyle=fg;g.beginPath();g.arc(w*.5,h*.47,43,0,7);g.fill();
        g.beginPath();g.moveTo(4,h*.65);g.lineTo(w*.26,h*.39);g.lineTo(w*.55,h*.58);g.lineTo(w*.69,h*.49);g.lineTo(w-4,h*.65);
        g.fillStyle='#162a2e';g.fill();
      }
      for (let i=1;i<lines.length;i++) write(lines[i],h-(lines.length-i)*26,20);
    } else if(type==='digit') {
      write(text,h*.54,155);
    } else {
      g.lineWidth=2;g.strokeStyle=fg;g.strokeRect(4,4,w-8,h-8);
      write(text,h*.53,type==='plate'?30:42);
      g.fillStyle='#726d64';
      for(const x of [10,w-10])for(const y of [10,h-10]){g.beginPath();g.arc(x,y,2,0,7);g.fill();}
    }
    for(let i=0;i<w*h*.035;i++){
      g.fillStyle=rand()<.5?'#1622212d':'#fff7e621';
      g.fillRect(rand()*w,rand()*h,rand()*3,rand()*2);
    }
    g.restore();
    tex.needsUpdate=true;
    return rect;
  }
  return {tex,tile};
}

// Weather marks use a separate alpha sheet so stains, peeled paint and frost
// remain independent of the construction panels' repeating albedo.
function weatherMarks(rand) {
  const g=sheet(1536,1024);
  const stroke=(x,y,X,Y,w,a)=>{
    g.lineWidth=w;g.strokeStyle='rgba(255,255,255,'+a+')';
    g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke();
  };
  const dot=(x,y,w,h,alpha)=>{
    g.fillStyle='rgba(255,255,255,'+alpha+')';
    g.fillRect(x,y,w,h);
  };
  const wash=(x,y,r,a)=>{
    const gradient=g.createRadialGradient(x,y,0,x,y,r);
    gradient.addColorStop(0,'rgba(255,255,255,'+a+')');
    gradient.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle=gradient;g.fillRect(x-r,y-r,2*r,2*r);
  };
  for(let k=0;k<6;k++){
    g.save();g.translate((k%3)*512,(k>2?512:0));g.beginPath();g.rect(3,3,506,506);g.clip();
    if(k===0){
      // Rust bleeding out of fittings and seams.
      for(let j=0;j<93;j++){
        const x=18+rand()*476,h=rand()**3*411+13;
        wash(x,15,rand()*65,.15);
        for(let l=0;l<9;l++){
          const ox=x+(rand()-.5)*12;
          stroke(ox,7+rand()*11,ox+rand()*4,21+rand()*h,rand()*6+.6,.08+rand()*.16);
        }
        for(let l=0;l<50;l++)dot(x+(rand()-.5)*61,rand()*h,rand()*4,rand()*9,rand()*.38);
      }
    } else if(k===1) {
      // Worn enamel exposes an uneven undercoat.
      for(let j=0;j<62;j++) {
        const x=46+rand()*422,y=39+rand()*429,w=rand()**3*56+4;
        for(let i=0;i<86;i++){
          const r=w*(rand()**1.8);
          dot(x+Math.cos(i)*r,y+Math.sin(i)*r,rand()*6,rand()*4,rand()*.71);
        }
        stroke(x,y,x+rand()*83-41,y+rand()*47-23,rand()*3,.37);
      }
    } else if(k===2){
      // Oil and slush under machinery.
      for(let i=0;i<337;i++){
        const r=rand()**.7*203,x=256+Math.cos(i)*r,y=256+Math.sin(i)*r;
        wash(x,y,rand()**4*74+5,.16);
        for(let j=0;j<14;j++)dot(x+(rand()-.5)*43,y+(rand()-.5)*44,rand()*4,rand()*5,rand()*.17);
      }
      for(let j=0;j<55;j++){
        const x=rand()*319+86,y=rand()*368+45;
        stroke(x,y,x+rand()*158-79,y+rand()*81-40,rand()*7,.14);
      }
    } else if(k===4) {
      // Smudged fingerprints in oil film. Ridges fork and stop at skin folds.
      for(let j=0;j<3;j++) {
        g.save();g.translate(108+j*143,258+(j%2?-50:38));g.rotate(rand()*.44-.22);
        for(let l=0;l<25;l++) {
          const r=6+l*3.23;
          g.beginPath();
          for(let a=0;a<6.2;a+=.112) {
            const y=1.57*r*Math.sin(a);
            const x=.84*r*Math.cos(a)-y*y*.00073+Math.sin(y*.116+j)*1.61;
            if(rand()<.067||Math.abs(y+13-x*.13)<3)g.moveTo(x,y);
            else g.lineTo(x,y);
          }
          g.strokeStyle='rgba(255,255,255,'+(.34+rand()*.31)+')';g.lineWidth=1.68;g.stroke();
        }
        wash(0,0,108,.24);
        g.restore();
      }
    } else if(k===5) {
      // A broken waterline deposited as wet snow evaporates on the deck.
      for(let j=0;j<8;j++){
        g.beginPath();
        for(let i=0;i<179;i++){
          const a=i/178*Math.PI*2;
          const radius=134+22*Math.sin(5*a)+32*Math.sin(3*a+.4)+12*Math.cos(21*a)+rand()*13+j*2;
          g.lineTo(256+Math.cos(a)*radius,256+Math.sin(a)*radius);
        }
        g.fillStyle='#ffffff13';g.fill();
        g.strokeStyle='#ffffff32';g.lineWidth=1+rand()*2;g.stroke();
      }
      for(let j=0;j<160;j++){
        const x=rand()*500,y=rand()*500;
        wash(x,y,rand()*11,.52);
      }
    } else {
      // Etched glass with feathered hoarfrost and condensation.
      for(let edge=0;edge<4;edge++){
        for(let i=0;i<63;i++) {
          const x=10+rand()*481,y=rand()*24,h=rand()**2*141+7;
          wash(x,y,h*.84,.23);
          for(let j=0;j<23;j++){
            const l=j/22,px=x+Math.sin(l*2)*h*.18,py=y+l*h;
            const size=(1-l)*h*.185;
            stroke(px,py,px+(j%2?size:-size),py+size,rand()*2.2,.37);
          }
        }
        g.translate(512,0);g.rotate(Math.PI/2);
      }
      for(let i=0;i<480;i++){
        const x=rand()*512,y=rand()*500;
        stroke(x,y,x,y+rand()**6*59+2,rand()*3,.17);
      }
    }
    g.restore();
  }
  return texture(g,false);
}
// Packed microroughness. A second scale of pitting and buffing keeps broad
// reflected bands broken up even where the colour is nearly uniform.
function roughness(noise,rand,n) {
  const values=new Uint8ClampedArray(n*n*4);
  for(let i=0;i<noise.length;i++){
    const x=i%n,y=i/n|0;
    const c=187+noise[i]*42+rand()*35+9*Math.sin(x*.12+y*.006);
    values[i*4+1]=c;values[i*4+3]=255;
  }
  const t=new T.DataTexture(new Uint8Array(values.buffer),n,n);
  t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
  t.flipY=true;t.needsUpdate=true;
  return t;
}
function weave(rand) {
  const g=sheet(256);
  g.fillStyle='#d5cec2';g.fillRect(0,0,256,256);
  for(let y=0;y<256;y+=3){
    g.fillStyle=y%2?'#96816c4a':'#d5a97626';g.fillRect(0,y,256,1);
    for(let x=0;x<256;x+=5){
      g.fillStyle=rand()<.5?'#342b222e':'#f1e7cf73';g.fillRect(x+y%5,y,2,3);
    }
  }
  return {map:texture(g),normalMap:normals(g)};
}
export function makeSurfaces() {
  const rand = randomStream(86322), n = 512, noise = grain(n,rand);
  const finish = style => weatherSurface(style,noise,n,rand);
  const {tex,tile} = atlas(rand);
  const basic = opt => new T.MeshBasicMaterial({vertexColors:true,...opt});
  const pbr = opt => new T.MeshStandardMaterial({vertexColors:true,...opt});
  const worn = finish('worn'), frost = finish('snow');
  const radial = sheet(128), stops = radial.createRadialGradient(64,64,0,64,64,64);
  for(const [p,a] of [[0,1],[.2,.65],[.5,.24],[.75,.065],[1,0]]) stops.addColorStop(p,'rgba(255,255,255,'+a+')');
  radial.fillStyle=stops;radial.fillRect(0,0,128,128);
  const halo = texture(radial,false);
  const luminous = {transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,map:halo};
  const roughnessMap=roughness(noise,rand,n);
  const materials = {
    paint:pbr({...worn,roughnessMap,roughness:.8,metalness:.19}),
    cloth:pbr({...weave(rand),roughness:.94,side:T.DoubleSide}),
    glass:pbr({...frost,roughnessMap,roughness:.239,metalness:.42,normalScale:new T.Vector2(.29,.29)}),
    steel:pbr({...worn,roughnessMap,roughness:.44,metalness:.57,normalScale:new T.Vector2(.45,.45)}),
    deck:pbr({...finish('deck'),roughnessMap,roughness:.59,metalness:.32,normalScale:new T.Vector2(.72,.72)}),
    wood:pbr({...finish('wood'),roughness:.71}),
    snow:pbr({...frost,roughness:.91,normalScale:new T.Vector2(1.7,1.7)}),
    ice:pbr({...frost,roughnessMap,roughness:.29,metalness:.36}),
    label:pbr({map:tex,roughness:.68,side:T.DoubleSide}),
    residue:pbr({map:weatherMarks(rand),transparent:true,depthWrite:false,roughness:.78}),
    crt:basic({map:tex}),
    lamp:basic({}),
    led:basic({}),
    halo:basic(luminous),
    glint:basic(luminous),
    shade:basic({map:halo,color:0x000000,opacity:.88,transparent:true,depthWrite:false,side:T.DoubleSide}),
  };
  return {materials,tile};
}


