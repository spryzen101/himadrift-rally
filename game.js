
'use strict';
const $=x=>document.getElementById(x);
function loadError(e){$('loading').hidden=false;$('loadmsg').textContent='The 3D scene could not start. Open this file in a browser with WebGL 2 and hardware acceleration enabled. '+(e.message||e);console.error(e)}
function boot(){

// ---------- World, lighting and route generation ----------
// HimaDrift Rally • distance and lateral displacement are in meters.
const T=THREE, V=T.Vector3, PI=Math.PI, TAU=PI*2, {sin,cos,exp,abs,min,max,floor,hypot,pow}=Math;
const clamp=(x,l=0,h=1)=>min(h,max(l,x)),mix=(a,b,k)=>a+(b-a)*k,smooth=x=>x*x*(3-2*x),step=(a,b,x)=>smooth(clamp((x-a)/(b-a))),damp=(a,b,v,t)=>mix(a,b,1-exp(-v*t));
let seed=756421;
function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
const range=(a,b)=>mix(a,b,random());
const noiseBase=Float32Array.from({length:65536},()=>random());
function noise(x,y,nx=256,ny=256){
 const ix=floor(x),iy=floor(y),a=smooth(x-ix),b=smooth(y-iy),l=ix&(nx-1),r=(ix+1)&(nx-1),up=(iy&(ny-1))<<8,down=((iy+1)&(ny-1))<<8;
 return mix(mix(noiseBase[up+l],noiseBase[up+r],a),mix(noiseBase[down+l],noiseBase[down+r],a),b)
}
function fbm(x,y,count=5){let v=0,w=.53;for(let i=0;i<count;i++){v+=w*noise(x,y);x=x*2.08+4.8;y=y*2.08+19.23;w*=.5}return v}
const FX_NAMES=['Procedural noise','Normal maps','Roughness','Ambient occlusion','HDRI sky','Soft shadows','Planar reflection','Subsurface scattering','Particles','Volumetric light','Motion blur','Color grade'];
const DESC=['Snowbanks, alpine ridges and granular tire tracks.','Fine surface relief in packed snow and ice.','Glossy ice, dry powder and reflective bodywork.','Contact shading under cars and in tight corners.','A generated high-dynamic-range sky lights the scene.','Filtered shadows from trees, rocks and cars.','Mirrored scenery on the two frozen lake crossings.','Light diffuses through snow at grazing angles.','Falling flakes and powder thrown from tires.','Sunbeams filtered by the mountains and forest.','Directional streaks increase with speed.','Cool shadows and warmer highlights.'];
let fx=Array(12).fill(true),restore=null;
const screen=$('screen'),small=matchMedia('(pointer:coarse)').matches;
const renderer=new T.WebGLRenderer({canvas:screen,alpha:false,antialias:false,powerPreference:'high-performance',stencil:false});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
const hdrOK=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float');
const scene=new T.Scene(),camera=new T.PerspectiveCamera(56,1,.13,1450);
const snowFog=new T.FogExp2(0xc2d5e5,.0043);scene.fog=snowFog;
const sunDir=new V(.237,.235,-1).normalize();
const hemi=new T.HemisphereLight(0xd4e4ff,0x9eb2d4,1.63),sun=new T.DirectionalLight(0xffe2b8,5.10);
sun.castShadow=true;
const sh=sun.shadow,shadowRes=small?1024:2048;
Object.assign(sh.camera,{left:-35,right:35,top:36,bottom:-28,near:1,far:205});
sh.camera.updateProjectionMatrix();sh.mapSize.set(shadowRes,shadowRes);sh.bias=-.00023;sh.normalBias=.032;sh.intensity=.84;
scene.add(hemi,sun,sun.target);
function texture(c,linear=false){let t=new T.CanvasTexture(c.canvas||c);t.colorSpace=linear?T.NoColorSpace:T.SRGBColorSpace;t.anisotropy=4;return t}
function paper(w,h){let c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d')}
function hdrSky(){
 const w=1024,h=w/2,A=hdrOK?Uint16Array:Uint8Array,data=new A(w*h*4),enc=hdrOK?T.DataUtils.toHalfFloat:q=>Math.round(clamp(q)*255);
 for(let i=0,k=0;i<h;i++){
  const phi=((i+.5)/h-.5)*PI,y=sin(phi),rad=cos(phi),air=pow(clamp(y*2.42),.40);
  for(let j=0;j<w;j++){
   const theta=((j+.5)/w-.5)*TAU,x=cos(theta)*rad,z=sin(theta)*rad;
   let a=1-clamp(x*sunDir.x+y*sunDir.y+z*sunDir.z,-1,1);
   let halo=.017/(.019+a)+.00072/(.00021+a)+45*exp(-a*9500);
   let thick=y>0?step(.427,.77,fbm(x*3/(y+.13)+153,z*5/(y+.13)+61,6))*.78:0;
   let r=mix(1.09,.097,air),g=mix(1.28,.288,air),b=mix(1.52,.67,air);
   if(night){
    const fold=.28+.118*sin(3.7*theta+1.24)+.048*cos(8*theta+1.4)+.043*noise(10*x,10*z);
    const wave=(y-fold),ribbon=exp(-abs(wave)*(wave>0?8:48))*(.24+.68*fbm(x*45,z*45,4))*(.51+.37*sin(theta*5+6*y));
    const veil=exp(-abs(y-.52-.126*cos(theta*4.4))*13)*(.36+.56*noise(theta*65,y*3.1));
    const star=(y>.06&&noiseBase[((j*37+i*7193)^((j*i)*7))&65535]>.9977)?.85:0;
    r=.006+.029*(1-air)+.09*veil+.018*ribbon+star;
    g=.016+.065*(1-air)+.93*ribbon+.016*veil+star;
    b=.057+.13*(1-air)+.53*ribbon+.21*veil+star;
    thick=0;halo=.0015/(.014+a)+6*exp(-a*4500);
   }else if(desert){
    r=mix(2.1,.14,air);g=mix(.68,.19,air);b=mix(.18,.36,air);thick*=.3;
    halo=.045/(.021+a)+.001/(.0005+a)+12*exp(-a*1850);
    r+=halo*.46;g-=halo*.24;b-=halo*.292
   }
   if(y<0){r=night?.05:desert?.6:.42;g=night?.105:desert?.27:.52;b=night?.18:desert?.14:.66;halo*=step(-.2,0,y)}
   data[k++]=enc(mix(r,1.35,thick)+halo);data[k++]=enc(mix(g,1.41,thick)+halo*.72);data[k++]=enc(mix(b,1.55,thick)+halo*.39);data[k++]=enc(1)
  }
 }
 const tex=new T.DataTexture(data,w,h,T.RGBAFormat,hdrOK?T.HalfFloatType:T.UnsignedByteType);
 tex.mapping=T.EquirectangularReflectionMapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearFilter;tex.needsUpdate=true;return tex
}
// Car settings, stage data and control defaults live in tuning.js.
const memory={};
const getData=(key,fallback)=>{if(key in memory)return JSON.parse(memory[key]);try{return JSON.parse(localStorage.getItem('himadrift:'+key))??fallback}catch(_){return fallback}};
const putData=(key,v)=>{memory[key]=JSON.stringify(v);try{localStorage.setItem('himadrift:'+key,memory[key]);return true}catch(_){return false}};

const settings=Object.assign({device:matchMedia('(pointer:coarse)').matches?'mobile':'pc',track:0,type:'race',paint:0},getData('options',{}));
settings.touch=Object.assign(defaultTouch(),settings.touch||{});settings.keys=Object.assign({},defaults,settings.keys||{});
let stageNum=courses[settings.track]?settings.track:0,eventType=['race','trial','rush'].includes(settings.type)?settings.type:'race';
let course,LENGTH,zones,bends,desert,night,path,sky,plainSky;
const HALF=5.7;
function saveSettings(){return putData('options',settings)}
function isLake(s){return course.ice.some(([a,b])=>s>=a&&s<=b)}
function lakeMix(s){let value=0;for(let [a,b] of course.ice)value=max(value,step(a-46,a,s)*step(b+46,b,s));return value}
function height(s){
 if(desert)return 3+3.7*sin(s/93)+1.5*sin(s/41)+.48*sin(s/17);
 if(night)return (1-lakeMix(s))*(.92+.62*sin(s/67)+.34*sin(s/24));
 return (1-lakeMix(s))*(2.35+1.56*sin((s+6)/68)+.85*sin(s/36)+.32*sin(s/23))
}
function buildPath(line,length,elevate=false){
 const arr=[];let px=0,pz=120,j=0;
 for(let s=-120;s<length+460;s++){
  while(s>line[j+1][0])j++;
  const [s0,a0]=line[j],[s1,a1]=line[j+1],a=mix(a0,a1,step(s0,s1,s));
  arr.push({x:px,z:pz,y:elevate?height(s):0,a});px+=sin(a);pz-=cos(a)
 }
 return arr
}
for(const track of courses)track.map=buildPath(track.bends,track.length);
function loadRoad(index){
 stageNum=settings.track=index;course=courses[index];LENGTH=course.length;zones=course.zones;bends=course.bends;
 night=index===1;desert=index===2;seed=course.salt;path=buildPath(bends,LENGTH,true);
}
loadRoad(stageNum);

function frame(s){
 const i=clamp(floor(s)+120,0,path.length-2),l=path[i],r=path[i+1],f=s-floor(s),a=mix(l.a,r.a,f);
 return {x:mix(l.x,r.x,f),z:mix(l.z,r.z,f),y:mix(l.y,r.y,f),a,sn:sin(a),cs:cos(a)}
}
function bank(s,d){
 const u=abs(d),p=step(HALF-.35,HALF+1.8,u),v=noise(s*.155,d*.408+106);
 return (1-lakeMix(s))*p*(.25+.65*v+step(10,50,u)*(1.6+12*noise(d*.035+21,s*.018))+.66*noise(s*.07+23,d*.19))
}
function vertex(s,d,lift=0,onBank=false){let f=frame(s);return new V(f.x+d*f.cs,f.y+lift+(onBank?bank(s,d):0),f.z+d*f.sn)}
const boxGeo=new T.BoxGeometry(),planeGeo=new T.PlaneGeometry(),cylinderGeo=new T.CylinderGeometry(1,1,1,12);
function standard(col,rough=.72,metal=.04,p={}){return new T.MeshStandardMaterial({color:col,roughness:rough,metalness:metal,...p})}
function basic(col,p={}){return new T.MeshBasicMaterial({color:col,...p})}
function mesh(root,geo,m,x=0,y=0,z=0,shadow=true){
 const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=shadow;o.receiveShadow=true;root.add(o);return o
}
function block(root,m,x,y,z,w,h,d,r=0,shadow=true){const o=mesh(root,boxGeo,m,x,y,z,shadow);o.scale.set(w,h,d);o.rotation.x=r;return o}
function card(root,m,x,y,z,w,h,rx=0,ry=0){const a=mesh(root,planeGeo,m,x,y,z,false);a.scale.set(w,h,1);a.rotation.set(rx,ry,0,'YXZ');return a}
function geo(pos,uv,col,idx){
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));if(col)g.setAttribute('color',new T.Float32BufferAttribute(col,3));if(idx)g.setIndex(idx);g.computeVertexNormals();return g
}
const white=standard(0xe3ecf5),black=standard(0x101722,.46,.27),chrome=standard(0xb0bbc7,.23,.84),orange=standard(0xf55314,.65),glass=standard(0x192635,.14,.47),rubber=standard(0x11161d,.92,0);
const contactMats=[];
function ambientPatch(opacity){
 const ctx=paper(128,128),r=ctx.createRadialGradient(64,64,4,64,64,63);r.addColorStop(0,'#112337');r.addColorStop(.47,'#152840bd');r.addColorStop(1,'#20355000');ctx.fillStyle=r;ctx.fillRect(0,0,128,128);
 const mat=basic(0xffffff,{map:texture(ctx),transparent:true,opacity,depthWrite:false});contactMats.push(mat);return mat
}


// ---------- Snow, ice and road surfaces ----------
// Tileable compacted snow with pairs of recessed ruts, frost and polished ice.
function buildRelief(){
 const w=512,h=1024,m=w*h,heights=new Float32Array(m),albedo=new Uint8Array(m*4),normal=new Uint8Array(m*4),rough=new Uint8Array(m*4);
 for(let y=0;y<h;y++){
  const v=y/h;
  for(let x=0;x<w;x++){
   const i=y*w+x,u=x/w,d=(u-.5)*HALF*2;
   let n=noise(16*u,16*v,16,16)*.54+noise(64*u,32*v,64,32)*.29+noise(128*u,256*v,128,256)*.17;
   let grit=random(), grain=noise(256*u,256*v,256,256),f=0;
   for(let a=-1;a<=1;a++){
    const t=abs(d-a*3.19+.13*sin(TAU*v*(a+2)+a)+.035*sin(v*15*TAU)+.04*(grain-.5));
    const gap=abs(t-.83),rut=1-step(.08,.42,gap);
    f+=rut*(.75+.17*sin(d*105)+.1*noise(192*u,v*16,256,16))+.22*(1-step(.42,1.6,t))
   }
   let gravel=noise(128*u,8*v,128,8)*.8+noise(64*u,64*v,64,64)*.2;
   heights[i]=n*.29+grain*.15+grit*.097+gravel*.15-f*.31;
   let shade=clamp(.83+(n-.5)*.34+(grit-.5)*.115+(grain-.5)*.15+(gravel-.5)*.12-f*(.14+.18*n)+step(4.55,5.6,abs(d))*.08);
   const k=4*i;
   albedo[k]=shade*249;albedo[k+1]=min(255,shade*254+4);albedo[k+2]=min(255,shade*251+14);albedo[k+3]=255;
   let b=clamp(.87+(n-.55)*.41-f*.68,.13,.99)*255;rough[k]=rough[k+1]=rough[k+2]=b;rough[k+3]=255
  }
 }
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const l=y*w+x,k=l*4,dx=heights[y*w+((x-1)&511)]-heights[y*w+((x+1)&511)],dy=heights[(l-w+m)%m]-heights[(l+w)%m],f=1/hypot(dx,dy,.33);
  normal[k]=128+126*f*dx;normal[k+1]=128+126*f*dy;normal[k+2]=128+126*f*.33;normal[k+3]=255
 }
 function map(data,color=false){
  let tex=new T.DataTexture(data,w,h,T.RGBAFormat);tex.wrapT=tex.wrapS=T.RepeatWrapping;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.generateMipmaps=true;tex.anisotropy=4;tex.needsUpdate=true;if(color)tex.colorSpace=T.SRGBColorSpace;return tex
 }
 return [map(albedo,true),map(normal),map(rough)]
}
const [ruts,bump,slick]=buildRelief();
const targets={type:hdrOK?T.HalfFloatType:T.UnsignedByteType,minFilter:T.LinearFilter,magFilter:T.LinearFilter};
const mirror=new T.WebGLRenderTarget(512,256,targets),mirrorCam=new T.PerspectiveCamera(),mirrorMat=new T.Matrix4();
const uniforms={detail:{value:1},subsurface:{value:1},gloss:{value:1},glaze:{value:1},sunVec:{value:sunDir},reflected:{value:mirror.texture},projectionReflect:{value:mirrorMat}};
const iceGroup=[],patchList=[];
function surface(kind){
 const banked=kind==='bank',ice=kind==='ice',color=ice?0xacc7dc:banked?0xedf6ff:0xffffff;
 let mat=standard(color,ice?.34:.99,ice?.11:0,{map:ruts,normalMap:bump,roughnessMap:slick,vertexColors:true,side:T.DoubleSide});
 mat.normalScale.setScalar(ice?.14:banked?.36:.64);
 mat.customProgramCacheKey=()=>kind;
 mat.onBeforeCompile=s=>{
 Object.assign(s.uniforms,uniforms);
 s.vertexShader='varying vec3 flWorld;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nflWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
 s.fragmentShader=`varying vec3 flWorld;
 uniform float detail,subsurface,gloss,glaze;
 uniform vec3 sunVec;
 uniform sampler2D reflected;uniform mat4 projectionReflect;
 `+s.fragmentShader.replace('#include <map_fragment>',`
 vec4 compact=texture2D(map,vMapUv);
 diffuseColor.rgb*=mix(vec3(1.),compact.rgb,detail*`+(banked?'0.22':ice?'0.39':'1.')+`);
 `).replace('#include <roughnessmap_fragment>',`
 #include <roughnessmap_fragment>
 roughnessFactor=mix(.93,roughnessFactor,gloss);
 `).replace('#include <opaque_fragment>',`
 vec3 wN=inverseTransformDirection(normal,viewMatrix);
 vec3 eye=normalize(cameraPosition-flWorld);
 float forwardScatter=pow(max(0.,dot(-eye,sunVec)),4.);
 float wrap=clamp((dot(wN,sunVec)+.48)/1.48,0.,1.);
 float edge=pow(clamp(1.-dot(eye,wN),0.,1.),2.0);
 vec3 scatter=(vec3(.078,.16,.275)*(1.-wrap)+vec3(.57,.27,.077)*forwardScatter*wrap)*(edge+.22);
 outgoingLight+=subsurface*scatter*diffuseColor.rgb;
 `+(ice?`
 if(glaze>.5){
  vec4 ref=projectionReflect*vec4(flWorld,1.);
  vec2 tc=(ref.xy/ref.w)*.5+.5;
  tc=clamp(tc+wN.xz*.081*gloss,vec2(.002),vec2(.998));
  vec3 refl=texture2D(reflected,tc).rgb;
  float fres=pow(clamp(1.-eye.y,0.,1.),4.);
  outgoingLight=mix(outgoingLight*.65,refl,(.30+.57*fres)*(.96-gloss*.34*compact.r));
 }
 `:'')+`
 #include <opaque_fragment>
 `)
 };return mat
}
const snowRoad=surface('road'),snowSide=surface('bank'),lake=surface('ice');
const chunks=[];
const bankWidths=[5.69,5.99,6.25,6.62,7.1,7.65,8.4,9.4,10.6,12,14,17,21,26,33,44,59,77,103,142,215];
function strip(parent,start,end,side,ice){
 const pos=[],uv=[],idx=[],col=[],flat=[],offs=side?bankWidths.map(v=>v*side):[-HALF,-5.36,-4.5,-3,-2,-1,0,1,2,3,4.5,5.36,HALF],n=offs.length;
 const density=side?1:2;
 for(let s=start,j=0;s<=end;s+=density,j++){
  let f=frame(s);
  for(let k=0;k<n;k++){
   let d=offs[k],u=abs(d),v=noise(d*1.3+54,s*.61),t=step(42,118,u);
   let dy=side?bank(s,d)+.042*(v-.5)*step(5.8,6.4,u)*(1-lakeMix(s))-.018:.008*(v-.5)*(1-lakeMix(s));
   let shade=side?.86+.16*v-.17*step(10,42,u):1;
   if(ice){dy=0;shade=(side?.77:.93)+.08*noise(s*.081,d*.1)}
   pos.push(f.x+d*mix(f.cs,1,t),f.y+dy,f.z+d*f.sn*(1-t));flat.push(f.y+(side?-.035:0));col.push(shade,shade,shade);
   uv.push(side?(.5+d/15):.5+d/(HALF*2),s/(side?14:24));
   if(k>0&&j>0){let m=j*n+k;if(side<0)idx.push(m-n-1,m-1,m-n,m-1,m,m-n);else idx.push(m-n-1,m-n,m-1,m-1,m-n,m)}
  }
 }
 const g=geo(pos,uv,col,idx),a=mesh(parent,g,ice?lake:side?snowSide:snowRoad,0,0,0,false);
 if(ice)iceGroup.push(a);
 else patchList.push([g,new Float32Array(pos),flat]);
}
function makeFloor(){
 const sections=new Set();
 for(let s=-80;s<=LENGTH+420;s+=80)sections.add(s);
 for(const [l,r] of course.ice){sections.add(l);sections.add(r)}
 const edges=[...sections].sort((a,b)=>a-b);
 for(let j=0;j<edges.length-1;j++){
 const a=edges[j],b=edges[j+1],ice=isLake((a+b)*.5),group=new T.Group();
 chunks.push({a,b,group,ice});scene.add(group);
 for(const side of [-1,0,1])strip(group,a,b,side,ice)
}
}
function setTerrain(on){
 for(const [g,pos,flat] of patchList){let p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,on?pos[3*i+1]:flat[i]);p.needsUpdate=true;g.computeVertexNormals()}
}


// ---------- Forest and terrain ----------
// Snow-laden conifers. Each branch has its own droop, spray and light-facing cap.
function coniferAtlas(){
 const ctx=paper(2048,1024);
 ctx.lineCap='round';ctx.lineJoin='round';
 function twig(x,y,ex,ey,width,col){
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(ex,ey);ctx.strokeStyle=col;ctx.lineWidth=width;ctx.stroke()
 }
 for(let j=0;j<4;j++){
  ctx.save();ctx.translate(j*512+256,0);
  let spread=[175,221,154,207][j];
  const bend=range(-14,14),drift=y=>bend*(1-y/1024)+3*sin(y*.014);
  twig(0,1024,drift(260),260,16,'#2f2723');twig(4,1024,drift(260)+4,260,5,'#6b5f58');
  twig(drift(390),390,drift(13),13,7,'#293839');
  const base=range(816,935);
  for(let y=base;y>15;y-=range(8,16)){
   let l=spread*pow(y/base,.75),a=drift(y);
   for(let side of [-1,1]){
    let len=l*range(.49,1.08),drop=len*range(.14,.54)+7,fall=range(-19,11),sunlit=side===1;
    const tint=range(.08,.35)+.06*sunlit;
    const shade=1-abs(y/base-.6)*.5,cap=range(.28,1);
    let pts=[];
    for(let k=0;k<=18;k++){
     let p=k/18;
     pts.push([a+side*p*len,y+drop*(1-(1-p)**2)+fall*p*p+range(-3,3)])
    }
    ctx.beginPath();ctx.moveTo(a,y);for(let pt of pts)ctx.lineTo(...pt);
    ctx.lineWidth=clamp(len*.12,4,19);ctx.strokeStyle='#182e33';ctx.stroke();
    for(let k=0;k<=18;k++){
     let [x,v]=pts[k],size=(1.18-k*.042)*range(10,21)*clamp(len/62,.45,1.25);
     for(let q=0;q<5;q++){
      let dx=side*range(-.6,1.6)*size,dy=range(-.57,1.58)*size;
      let c=random()*.23+tint*.7;
      twig(x,v,x+dx,v+dy,range(2,6),'rgb('+floor(12+c*60)+','+floor(25+c*92)+','+floor(28+c*95)+')')
     }
    }
    for(let k=1;k<=18;k++){
     let [x,v]=pts[k],sz=range(5,16)*cap*clamp(len/70,.44,1.25);
     if(random()<.16)continue;
     let h=floor((82+105*random()+34*sunlit)*shade);
     twig(x-side*sz*.7,v-3,x+side*sz,v-5+range(-6,3),sz+2,'rgb('+floor(h*.65)+','+floor(h*.81)+','+h+')');
     if(random()<.8)twig(x-side*sz*.6,v-8,x+side*sz*.92,v-10+range(-8,3),sz*.79,'rgb('+min(255,h+23)+','+min(255,h+38)+','+min(255,h+48)+')')
    }
   }
  }
  ctx.restore()
 }
 return texture(ctx)
}
const firTex=coniferAtlas();
const firMat=basic(0xffffff,{map:firTex,alphaTest:.36,side:T.DoubleSide}),pineSimple=standard(0x438961),pineG=new T.ConeGeometry(.24,1,8).translate(0,.5,0);
const detailed=[],simple=[],scenery=[];
function grove(root,trees){
 if(!trees.length)return;
 const xyz=[],uv=[],c=[],idx=[],m=new T.InstancedMesh(pineG,pineSimple,trees.length),o=new T.Object3D();
 trees.forEach(([s,d,h,t],ind)=>{
  const p=vertex(s,d,-.28,true),w=h*range(.19,.285),a=range(-.3,.3),v=floor(random()*4)*.25;
  o.position.copy(vertex(s,d,-.12));o.scale.setScalar(h);o.updateMatrix();m.setMatrixAt(ind,o.matrix);
  let shade=range(.70,1.09);
  for(let j=0;j<2;j++){
   const angle=a+PI*.5*j,dx=w*cos(angle),dz=w*sin(angle),k=xyz.length/3;
   xyz.push(p.x-dx,p.y,p.z-dz, p.x+dx,p.y,p.z+dz, p.x+dx+t,p.y+h,p.z+dz, p.x-dx+t,p.y+h,p.z-dz);
   uv.push(v+.001,0,v+.249,0,v+.249,1,v+.001,1);
   for(let k=0;k<4;k++){let brightness=shade*(k>1?1.28:.64);c.push(brightness,brightness,brightness*1.035)}
   idx.push(k,k+1,k+2,k+2,k+3,k)
  }
 });
 m.visible=false;m.castShadow=m.receiveShadow=true;root.add(m);simple.push(m);
 const g=geo(xyz,uv,c,idx);firMat.vertexColors=true;const f=mesh(root,g,firMat);detailed.push(f)
}
const rockG=new T.DodecahedronGeometry(1,1),rockP=rockG.attributes.position,rockColors=[];
for(let i=0;i<rockP.count;i++){
 const v=new V().fromBufferAttribute(rockP,i),n=noise(v.x*2+v.z*1.2,v.y+12),amt=.89+n*.25;
 v.multiplyScalar(amt);rockP.setXYZ(i,v.x,v.y,v.z);
 let c=new T.Color(0x353b4b).lerp(new T.Color(0xf4f8ff),step(.13,.41,v.y+.5*(n-.45)));rockColors.push(c.r,c.g,c.b)
}
rockG.setAttribute('color',new T.Float32BufferAttribute(rockColors,3));rockG.computeVertexNormals();
const rockMat=standard(0xffffff,.97,0,{vertexColors:true,flatShading:true});
const shading=ambientPatch(.82);
function populate(root,g,m,list,casts=true){
 if(!list.length)return;
 let inst=new T.InstancedMesh(g,m,list.length),a=new T.Object3D();
 list.forEach(([p,x,y,z,rx=0,ry=0,rz=0],i)=>{a.position.copy(p);a.scale.set(x,y,z);a.rotation.set(rx,ry,rz,'YXZ');a.updateMatrix();inst.setMatrixAt(i,a.matrix)});
 if(g===rockG||g===planeGeo){
  const full=new Float32Array(inst.instanceMatrix.array),flat=new Float32Array(full);
  list.forEach(([point],i)=>{
   let dist=1e6,match=0;
   for(let s=root.userData.start-18;s<=root.userData.end+18;s+=2){
    let f=frame(s),ds=(point.x-f.x)**2+(point.z-f.z)**2;
    if(ds<dist){dist=ds;match=s}
   }
   if(g===rockG||g===planeGeo)flat[16*i+13]=height(match)+(g===rockG?-.17:.025)
  });
  scenery.push([inst,full,flat])
 }
 inst.castShadow=casts;inst.receiveShadow=casts;root.add(inst);return inst
}
function makeScenery(){
for(const {a,b,group,ice} of chunks){
 group.userData.start=a;group.userData.end=b;
 const trees=[],stones=[],contacts=[],poles=[],reflectors=[],bands=[];
 for(const side of [-1,1]){
  for(let s=a+1;s<b;s+=range(2.5,4.8)){
   const shore=lakeMix(s)*range(40,64);
   let d=side*(range(8.6,14)+shore),h=range(7.2,18);
   if(s<61&&s>0&&side==1)h*=.63;
   if(random()>.2)trees.push([s,d,h,range(-.6,.6)]);
   for(let j=0;j<4;j++){
    const u=range(14,72);
    trees.push([s+range(-1,1),side*(u+shore),range(8,24),range(-.8,.8)])
   }
   if(shore<4){
    let r=range(.32,1.5),dist=side*range(6.55,11);
    const p=vertex(s,dist,-.24,true);
    stones.push([p,r,r*range(.58,1.21),r*range(.72,1.54),range(-.2,.2),range(0,6),range(-.22,.22)]);
    contacts.push([p.clone().add(new V(0,.31,0)),r*3,r*2.6,1,-PI/2])
   }
  }
  for(let s=Math.ceil(a/14)*14;s<b;s+=14){
   let d=side*(HALF+.22),p=vertex(s,d,0,true),v=frame(s);
   poles.push([p.clone().add(new V(0,.65,0)),.095,1.5,.095,0,-v.a,-.048*side]);
   reflectors.push([p.clone().add(new V(.03*side,1.25,0)),.11,.22,.11,0,-v.a]);
   bands.push([p.clone().add(new V(.02*side,.98,0)),.108,.24,.108,0,-v.a])
  }
 }
 if(!desert)grove(group,night?trees.filter((_,i)=>i%5===0):trees);
 populate(group,rockG,rockMat,stones);populate(group,planeGeo,shading,contacts,false);
 populate(group,boxGeo,ice?orange:white,poles);populate(group,boxGeo,ice?white:orange,reflectors);populate(group,boxGeo,black,bands);
 addLandmarks(a,b,group,ice)
}
}
// The distant ranges stay on the horizon. Wind-scoured rock alternates with snowfields.
function rangeMesh(layer){
 const xyz=[],uv=[],col=[],idx=[],nx=576,ny=44,R=layer?740:494;
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
  let a=TAU*i/nx,s=sin(a),c=cos(a),u=s*7+34+layer*63,v=c*7+14,t=j/ny;
  let ridge=1-abs(2*fbm(u,v)-1),peak=fbm(u*.7+5,v*.7,5),f=fbm(u*3+t,v*3-t*2,5);
  let tall=(.03+.24*peak+.145*ridge*ridge+.15*(f-.48))*(layer?1:.67);
  let dist=R*(.61+.39*t+.1*(fbm(u*5+t*2,v*5+t)-.45));
  let y=R*(-.055+(tall+.055)*t+.073*(f-.5)*sin(t*PI));
  let p=xyz.length/3;
  xyz.push(s*dist,y,-c*dist);
  let scar=fbm(u*13+t*4,v*13-t*3.4,4),ravine=fbm(u*5.3+t*1.3,v*5.3+t*1.7,3);
  let light=step(.43,.60,.43*f+.38*scar+.28*ravine+.21*t+.05*sin(57*a)-.15);
  light=mix(light,.99,step(.91,1.,t)*.88);
  let tone=new T.Color(layer?0x46556c:0x354359).lerp(new T.Color(0xf2f6ff),light);
  tone.multiplyScalar(mix(.56,1.2,t));col.push(tone.r,tone.g,tone.b);
  uv.push(i*.12,t*6);
  if(i&&j)idx.push(p-nx-2,p-nx-1,p,p-nx-2,p,p-1)
 }
 const mat=standard(0xdce7ee,1,0,{vertexColors:true,side:T.DoubleSide,fog:false,flatShading:true});
 mat.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>','outgoingLight=mix(outgoingLight,vec3('+(night?'.022,.044,.12':desert?'.84,.37,.15':'.64,.79,.98')+'),'+(layer?'.48':'.29')+');\n#include <opaque_fragment>')};
 mat.customProgramCacheKey=()=>stageNum+"-"+layer;
 return mesh(scene,geo(xyz,uv,col,idx),mat,0,0,0,false)
}
const ranges=[];


// ---------- Car body, wheels and paint ----------
// Original short-wheelbase all-wheel-drive rally hatch.
function labelTexture(w,h,draw){const c=paper(w,h);draw(c,w,h);return texture(c)}
function print(c,txt,x,y,size,fill='#fff',font='italic 900'){
 c.textBaseline='middle';c.textAlign='center';c.font=font+' '+size+'px Helvetica, Arial, sans-serif';c.fillStyle=fill;c.fillText(txt,x,y)
}
const wheelMap=labelTexture(256,256,c=>{
 c.translate(128,128);const disc=(r,color)=>{c.beginPath();c.arc(0,0,r,0,TAU);c.fillStyle=color;c.fill()};
 disc(128,'#141a21');disc(119,'#282d32');disc(108,'#141820');disc(91,'#373a3c');disc(87,'#e3e8ed');disc(80,'#141619');disc(66,'#484d53');
 for(let i=0;i<12;i++){c.rotate(TAU/12);c.fillStyle='#929397';c.fillRect(-7,-84,16,76);c.fillStyle='#f4f4f1';c.fillRect(-6,-84,11,76)}
 disc(29,'#e1e6ea');disc(22,'#4e5051');disc(13,'#24272e');disc(6,'#e94c26')
});
const wheelFace=standard(0xffffff,.44,.29,{map:wheelMap,side:T.DoubleSide});
const rimG=new T.CircleGeometry(.367,32),tyreG=new T.CylinderGeometry(.37,.37,.30,32,1,true).rotateZ(PI/2);
const aoCar=ambientPatch(.98),bumper=standard(0x1d222a,.53,.27),lampWhite=basic(0xfff8dd);
const lens=labelTexture(256,88,(c,w,h)=>{
 c.fillStyle='#571014';c.fillRect(0,0,w,h);
 for(let i=0;i<29;i++){c.fillStyle=i%2?'#a31617':'#b71814';c.fillRect(i*9,0,7,h)}
 for(let y of [16,58]){c.shadowColor='#ff2300';c.shadowBlur=15;c.fillStyle='#ff4d1d';c.fillRect(8,y-5,240,20);c.fillStyle='#ffb391';c.fillRect(12,y,232,7)}
});
const tailM=basic(0xffffff,{map:lens});
const grille=labelTexture(256,64,c=>{
 c.fillStyle='#111520';c.fillRect(0,0,256,64);
 for(let i=0;i<6;i++){c.fillStyle='#3c4754';c.fillRect(0,i*11,256,3)}
});
const grillM=standard(0xffffff,.6,.48,{map:grille});
const frost=labelTexture(1024,256,(c,w,h)=>{
 for(let i=0;i<10000;i++){
  let x=random()*w,t=pow(random(),3),y=h*(1-t*(.16+.82*pow(abs(x/w-.5)*2,2)+.17*sin(x*.04)));
  c.fillStyle='rgba(223,237,249,'+range(.1,.68)+')';c.fillRect(x,y,range(.6,6),range(.6,6))
 }
});
const sprayM=standard(0xffffff,.9,0,{map:frost,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
const decals=labelTexture(512,180,(c,w,h)=>{
 c.fillStyle='#f8f8f3';c.beginPath();c.moveTo(120,0);c.lineTo(300,0);c.lineTo(165,180);c.lineTo(0,180);c.fill();
 c.fillStyle='#222a33';c.beginPath();c.moveTo(330,0);c.lineTo(375,0);c.lineTo(241,180);c.lineTo(196,180);c.fill();
 print(c,'FR',389,122,72)
});
const livery=standard(0xffffff,.45,.08,{map:decals,transparent:true,alphaTest:.28,side:T.DoubleSide});
function bakeParts(root){
 // Combine fixed details by material. Moving suspension, wheels and brake LEDs remain separate.
 const groups=new Map();
 for(const a of [...root.children]){
  if(!a.isMesh||a.material.transparent||a.userData.move)continue;
  const k=a.material;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(a)
 }
 for(const [m,items] of groups){
  if(items.length<2)continue;
  const p=[],n=[],uv=[],ix=[];
  for(const a of items){
   a.updateMatrix();
   const g=a.geometry.clone().applyMatrix4(a.matrix),i=p.length/3;
   p.push(...g.attributes.position.array);n.push(...g.attributes.normal.array);
   if(g.attributes.uv)uv.push(...g.attributes.uv.array);else for(let j=0;j<g.attributes.position.count;j++)uv.push(0,0);
   if(g.index)for(let j of g.index.array)ix.push(i+j);else for(let j=0;j<g.attributes.position.count;j++)ix.push(i+j);
   root.remove(a)
  }
  let g=geo(p,uv,null,ix);g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
  mesh(root,g,m,0,0,0,items.some(a=>a.castShadow))
 }
}
function buildCar(color,no,player=false){
 const root=new T.Group(),body=new T.Group();scene.add(root);root.add(body);
 const paint=standard(color,.28,.33,{side:T.DoubleSide}),darkGlass=glass.clone();darkGlass.side=T.DoubleSide;
 const lamp=tailM.clone(),wheels=[];
 // Cross-sections have bevels along the leading and trailing edges.
 function shell(mat,rows){
  let p=[],idx=[];
  for(let j=0;j<rows.length;j++){
   let [y,w,nose,tail,b]=rows[j];
   p.push(-w+b,y,tail,w-b,y,tail,w,y,tail-b,w,y,nose+b,w-b,y,nose,-w+b,y,nose,-w,y,nose+b,-w,y,tail-b);
   for(let k=0;k<8;k++)if(j){
    const i=8*(j-1)+k,l=8*(j-1)+((k+1)%8);idx.push(i,l,l+8,i,l+8,i+8)
   }
  }
  let end=p.length/3-8;
  for(let i=1;i<7;i++)idx.push(end,end+i,end+i+1,0,i+1,i);
  const g=geo(p,null,null,idx);let obj=mesh(body,g,mat);return obj
 }
 const carBase=black.clone();carBase.side=T.DoubleSide;
 shell(carBase,[[.21,.85,-1.91,1.94,.16],[.34,1,-2.07,2.04,.19],[.56,.97,-2.06,1.97,.14]]);
 shell(paint,[[.39,.98,-2.09,2,.16],[.53,1.03,-2.1,2.05,.12],[.83,1.01,-2.05,2.03,.1],[.94,.968,-1.96,1.96,.11],[1.005,.91,-.99,1.91,.12]]);
 shell(darkGlass,[[1.01,.91,-1,1.91,.126],[1.49,.752,-.29,1.28,.113],[1.524,.736,-.23,1.225,.12]]);
 shell(paint,[[1.5,.766,-.27,1.265,.119],[1.565,.723,-.21,1.19,.11],[1.59,.64,-.14,1.13,.13]]);
 block(body,paint,0,1.615,.165,.65,.105,.62,-.04);block(body,black,0,1.61,-.151,.57,.075,.055);
 const plate=labelTexture(360,194,(c,w,h)=>{
  c.fillStyle='#f5f4ed';c.fillRect(0,0,w,h);c.fillStyle='#17202c';c.fillRect(0,0,w,37);
  print(c,'F R O S T L I N E',180,19,23);print(c,no,180,121,159,'#111c28')
 });
 const num=standard(0xffffff,.44,.08,{map:plate});
 const rear=labelTexture(512,80,(c,w,h)=>{
  c.fillStyle='#161d28';c.fillRect(0,0,w,h);print(c,'F R O S T L I N E',w/2,h/2+3,44,'#f4f7fa')
 });
 const brand=standard(0xffffff,.47,.26,{map:rear});
 const strip=basic(0xff3021);
 block(body,bumper,0,.391,2.039,1.84,.163,.105);
 block(body,paint,0,.363,2.096,1.01,.027,.018);
 block(body,bumper,0,.733,2.034,1.83,.223,.052);
 card(body,brand,0,.773,2.064,.802,.118);
 block(body,black,0,.567,2.063,.466,.255,.039);
 card(body,num,0,.569,2.086,.425,.225);
 block(body,black,0,.999,1.926,1.595,.052,.058);
 block(body,black,-.105,1.075,1.843,.64,.02,.026).rotation.z=.056;
 // Black rear wing, end plates, roof aerial and high stop light.
 block(body,black,0,1.657,1.595,2.098,.065,.32,.045);
 block(body,paint,0,1.683,1.595,2.126,.033,.335,.045);
 block(body,strip,0,1.626,1.748,.55,.021,.018);
 block(body,black,.37,1.826,.783,.014,.56,.014,.33);
 block(body,bumper,.37,1.608,.702,.065,.075,.105);
 block(body,black,0,.62,-2.095,1.4,.288,.08);
 block(body,black,0,.88,-1.97,.58,.135,.2,.07);
 const dust=card(body,sprayM,0,.599,2.104,1.86,.704);dust.renderOrder=1;
 for(let sign of [-1,1]){
  const s=sign;
  block(body,paint,.823*s,1.25,1.572,.136,.804,.13,-.895).rotation.z=s*.179;
  block(body,black,.83*s,1.26,.509,.054,.546,.095).rotation.z=s*.298;
  block(body,paint,.814*s,1.252,-.626,.085,.864,.086,.947).rotation.z=s*.168;
  block(body,chrome,.773*s,1.12,1.796,.028,.3,.028,-.89);
  block(body,black,.63*s,1.541,1.427,.05,.288,.278,-.64);
  block(body,paint,1.05*s,1.645,1.574,.042,.163,.425,.055);
  block(body,black,.973*s,1.049,-.608,.24,.048,.068);
  block(body,bumper,1.093*s,1.097,-.625,.193,.13,.164);
  block(body,paint,1.098*s,1.129,-.64,.198,.086,.156);
  block(body,chrome,1.098*s,1.091,-.533,.147,.062,.018);
  block(body,black,.683*s,.73,2.062,.459,.207,.039);
  card(body,lamp,.686*s,.751,2.087,.419,.139);
  block(body,lampWhite,.824*s,.662,2.086,.135,.02,.012);
  block(body,lampWhite,.795*s,.745,-2.076,.318,.123,.072);
  card(body,grillM,.689*s,.407,2.099,.4,.099);
  block(body,bumper,.833*s,.239,1.789,.32,.369,.048);
  block(body,paint,.833*s,.083,1.812,.32,.044,.016);
  block(body,black,s*1.019,.353,0,.083,.12,1.75);
  card(body,livery,s*1.04,.665,0,1.56,.458,0,s*PI/2);
  card(body,num,s*1.057,.733,-.215,.46,.25,0,s*PI/2);
  for(let z of [-1.31,1.34]){
   block(body,paint,s*.96,.736,z,.226,.254,.84,0).rotation.z=s*.18;
   block(body,black,s*.99,.731,z,.133,.09,.72);
   let pivot=new T.Group(),w=new T.Group();root.add(pivot);pivot.add(w);pivot.position.set(s*.924,.376,z);
   mesh(w,tyreG,rubber);mesh(w,rimG,wheelFace,s*.151,0,0,false).rotation.y=s*PI/2;
   wheels.push({pivot,w,front:z<0});
  }
  const exhaust=mesh(body,cylinderGeo,chrome,.55*s,.258,2.012);exhaust.rotation.x=PI/2;exhaust.scale.set(.078,.235,.078);
  const hole=mesh(body,cylinderGeo,black,.55*s,.258,2.135);hole.rotation.x=PI/2;hole.scale.set(.063,.013,.063);
  for(let k=0;k<3;k++)block(body,black,s*(.11+k*.094),.241,1.963,.026,.133,.26,-.14);
 }
 card(root,aoCar,0,.031,.079,3.7,6.1,-PI/2);
 const contact=card(root,aoCar,0,.033,.02,2.89,4.68,-PI/2);
 block(body,orange,-.647,.36,2.114,.105,.045,.08);
 bakeParts(body);
 return {root,body,wheels,lamp,strip,paint,darkGlass,dust,no,player}
}
const cars=[buildCar(0xff620e,'07',true),buildCar(0x1455cc,'31'),buildCar(0xecf1f6,'19'),buildCar(0x009776,'42')];


// ---------- Stage markers and course boundaries ----------
// Stage markers, turn boards, start fencing and finish timing gate.
const chevrons=[-1,1].map(dir=>basic(0xffffff,{map:labelTexture(256,160,(c,w,h)=>{
 c.fillStyle='#1e2732';c.fillRect(0,0,w,h);c.strokeStyle='#ff8129';c.lineWidth=32;c.beginPath();
 for(let j=0;j<2;j++){let x=43+j*109+(dir<0?64:0);c.moveTo(x,12);c.lineTo(x+dir*64,80);c.lineTo(x,148)}
 c.stroke()
})}));
const flagMat=[0,1].map(k=>basic(0xffffff,{side:T.DoubleSide,map:labelTexture(192,896,(c,w,h)=>{
 c.fillStyle=k?'#ff6218':'#17283c';c.fillRect(0,0,w,h);c.translate(96,448);c.rotate(-PI/2);print(c,k?'R A L L Y':'HIMADRIFT',0,-1,113)
})}));
function sectionAt(s){return chunks.find(q=>s>=q.a&&s<q.b).group}
function markerGroup(s,d){
 let o=new T.Group();o.position.copy(vertex(s,d,0,true));o.rotation.y=-frame(s).a;sectionAt(s).add(o);return o
}
const finishBanner=basic(0xffffff,{map:labelTexture(1536,192,(c,w,h)=>{
 c.fillStyle='#162235';c.fillRect(0,0,w,h);
 for(let x=0;x<32;x++)for(let y=0;y<4;y++)if((x+y)%2&&(x<8||x>23)){c.fillStyle='#f6f8fa';c.fillRect(x*48,y*48,48,48)}
 print(c,'FINISH',768,104,168)
})});
function makeSigns(){
const flags=[4,19,35,LENGTH-40,LENGTH-23,LENGTH-6];
for(const [start,end] of course.ice)flags.push(start-17,start-5,end+4,end+21);
for(let s of flags){
 for(const sign of [-1,1]){
  const o=markerGroup(s,sign*6.5);block(o,black,0,2.15,0,.055,5,.055);
  card(o,flagMat[s%2],sign*.4,2.96,0,.82,3.43,0,-sign*.34)
 }
}
for(let i=1;i<bends.length-1;i++){
 const [sa,aa]=bends[i],[sb,ab]=bends[i+1];
 if(sa>=LENGTH-80||abs(ab-aa)<.26)continue;
 const s=Math.round(sa+(sb-sa)*.42),dir=Math.sign(ab-aa);
 for(let j=0;j<3;j++){
  const o=markerGroup(s+j*9,-6.68*dir);
  block(o,black,0,.8,0,.10,1.9,.10);
  card(o,chevrons[(dir+1)/2],0,1.43,.11,1.59,1,0,dir*.32)
 }
}
const gate=markerGroup(LENGTH,0);
for(let i of [-1,1]){block(gate,black,i*6.3,2.8,0,.6,6.4,.76);block(gate,orange,i*6.3,2.3,.4,.61,2.9,.1)}
block(gate,black,0,5.4,0,13.3,1.7,.75);
card(gate,finishBanner,0,5.4,.386,13.29,1.685);
}
const particleCount=small?820:1570,flakes=small?390:730;
const positions=new Float32Array(particleCount*3),opa=new Float32Array(particleCount),radii=new Float32Array(particleCount),vels=new Float32Array(particleCount*3);
let cursor=flakes;
const pg=new T.BufferGeometry();
for(let [k,buf,size] of [['position',positions,3],['opacityP',opa,1],['diameter',radii,1]])pg.setAttribute(k,new T.BufferAttribute(buf,size).setUsage(T.DynamicDrawUsage));
const particleMat=new T.ShaderMaterial({
 uniforms:{pp:{value:500},hue:{value:new T.Color(1.65,1.79,1.95)}},transparent:true,depthWrite:false,
 vertexShader:`attribute float diameter,opacityP;varying float alphaP;uniform float pp;
 void main(){
 vec4 p=modelViewMatrix*vec4(position,1.);
 alphaP=opacityP*smoothstep(1.5,4.,-p.z)*(1.-smoothstep(38.,93.,-p.z));
 gl_PointSize=clamp(diameter*pp/max(.5,-p.z),1.,68.);
 gl_Position=projectionMatrix*p;
 }`,
 fragmentShader:`varying float alphaP;uniform vec3 hue;
 void main(){
 vec2 pt=gl_PointCoord-.5;float r=dot(pt,pt)*4.;
 if(r>1.)discard;
 gl_FragColor=vec4(hue,alphaP*(1.-smoothstep(.01,1.,r)));
 }`
});
const particles=new T.Points(pg,particleMat);particles.frustumCulled=false;particles.renderOrder=3;scene.add(particles);
function powder(dt,t){
 if(!particles.visible)return;
 for(let i=0;i<flakes;i++){
  let k=i*3;
  positions[k]=camera.position.x+((i*71.36+sin(t+i))%49)-24;
  positions[k+1]=camera.position.y+((i*1.638+10000-t*(.61+.04*(i%10)))%18)-7;
  positions[k+2]=camera.position.z-((i*21.838+t*.37)%42);
  opa[i]=desert?0:night?.20:.31+(.62*(i%5)/5);radii[i]=.018+(i%6)*.009
 }
 for(let i=flakes;i<particleCount;i++)if(opa[i]>0){
  let k=i*3;vels[k+1]-=dt*6;
  for(let j=0;j<3;j++)positions[k+j]+=vels[k+j]*dt;
  if(radii[i]>.108)radii[i]+=dt*1.07;
  opa[i]=max(0,opa[i]-dt*(radii[i]>.105?.67:1.95))
 }
 for(let car of cars){
  if(car.speed<2||!car.root.visible)continue;
  let count=(small?125:265)*dt*clamp(car.speed/23)*(lakeMix(car.s)>.9?.46:1)*(car.player?1:.71);
  const o=car.root.position,f=frame(car.s);
  for(let i=0;i<floor(count+random());i++){
   if(cursor>=particleCount)cursor=flakes;
   const ix=cursor++,k=ix*3,sign=random()<.5?-1:1,dx=sign*range(.81,1.07),dz=range(1.75,2.33);
   positions[k]=o.x+dx*f.cs-dz*f.sn;positions[k+1]=o.y+.135;positions[k+2]=o.z+dz*f.cs+dx*f.sn;
   vels[k]=range(.4,2.8)*sign-car.lateral*.24;vels[k+1]=range(1,4.9);vels[k+2]=range(1.4,6.4);
   if(random()<.32){radii[ix]=range(.14,.4);opa[ix]=range(.2,.41)}else{radii[ix]=range(.028,.104);opa[ix]=range(.68,1)}
  }
 }
 for(let key in pg.attributes)pg.attributes[key].needsUpdate=true
}


// ---------- Landmarks and scenery ----------
// Scenery stays local to track chunks so the draw distance is bounded on a phone.
const basalt=standard(0x262236,.5),iron=standard(0x415366,.32,.52),neon=basic(0x61ebff),hot=basic(0xfc536c),sand=standard(0x984d2d,.96),sand2=standard(0xd48146,.87),leaf=standard(0x3c724e),pool=basic(0x55edff);
neon.color.multiplyScalar(3.2);hot.color.multiplyScalar(3);pool.color.multiplyScalar(2.6);
const rotors=[],pads=[],gates=[];
const cliffGeo=new T.CylinderGeometry(.79,1,1,13,6);
{
 const p=cliffGeo.attributes.position;
 for(let i=0;i<p.count;i++){
  let x=p.getX(i),y=p.getY(i),z=p.getZ(i),bump=1+.14*noise(7*x+3*y,7*z)+.026*sin(53*y+2*z);
  p.setXYZ(i,x*bump,y+.025*noise(x*11+z,9*z),z*bump)
 }
 cliffGeo.computeVertexNormals()
}
const blades=standard(0xcbdcec,.34,.4),blade=new T.ConeGeometry(.58,14,4).translate(0,7,0);
const cap=standard(0xf19862,.96);
function addLandmarks(a,b,group,ice){
 if(night){
  let posts=[],diodes=[],lamps=[],barriers=[];
  for(let sign of [-1,1]){
   for(let s=18*Math.ceil(a/18);s<b;s+=18){
    const p=vertex(s,sign*6.31,0,true),ang=-frame(s).a;
    posts.push([p.clone().add(new V(0,1.17,0)),.14,2.75,.16,0,ang]);
    diodes.push([p.clone().add(new V(0,1.82,0)),.18,.93,.195,0,ang]);
    if(!ice&&s%36===0){
     let base=vertex(s,sign*7.36,0,true);
     posts.push([base.clone().add(new V(0,3.39,0)),.18,7.64,.22,0,ang]);
     lamps.push([base.clone().add(new V(-sign*1.17,7.1,0)),2.66,.14,.21,0,ang]);
    }
   }
   if(!ice)for(let s=a+2;s<=b-2;s+=4){
     let p=vertex(s,sign*5.87,.34);
     barriers.push([p,.26,.59,4.04,0,-frame(s).a])
   }
  }
  populate(group,boxGeo,iron,posts);
  populate(group,boxGeo,neon,diodes,false);populate(group,boxGeo,hot,lamps,false);populate(group,boxGeo,basalt,barriers);
  for(let s=116*Math.ceil(a/116);s<b;s+=116){
   let side=s%232===0?1:-1;
   const base=markerGroup(s+4,side*range(32,55));base.position.y-=1;
   let high=range(20,35);
   let shaft=mesh(base,cylinderGeo,blades,0,high*.5,0);shaft.scale.set(.74,high,.74);
   let rotor=new T.Group();rotor.position.set(0,high,1.24);base.add(rotor);rotor.rotation.z=range(0,6);rotors.push(rotor);
   for(let i=0;i<3;i++){const v=mesh(rotor,blade,blades,0,0,0,false);v.rotation.z=i*TAU/3}
   block(rotor,hot,0,0,.11,1.1,1.1,1.1,0,false)
  }
  for(const s of [49,104,169,801,876,951,1026,1872,1944,2016,2088,2372]){
   if(s<a||s>=b)continue;
   let o=markerGroup(s,0);
   for(let i of [-1,1]){
    block(o,iron,i*6.19,6.02,0,.87,13.26,1.22);block(o,neon,i*5.72,5.1,.66,.088,9.5,.092,0,false);
    block(o,hot,i*6.19,12.65,0,.98,.28,1.24,0,false);
    block(o,iron,i*4.47,8.49,.03,.54,4.82,.57).rotation.z=-i*.80
   }
   block(o,basalt,0,10.06,0,12.7,.87,.85);block(o,neon,0,9.61,.48,11.32,.1,.14,0,false)
  }
 }else if(desert){
  let bases=[],stripes=[],tops=[],cacti=[];
  for(const side of [-1,1]){
   for(let s=a+4;s<b;s+=range(10,21)){
    const shoulder=side*range(8.2,14.3),c=vertex(s,shoulder,-.3,true),height=range(1.25,4.3);
    cacti.push([c.clone().add(new V(0,height*.5,0)),.156,height,.156]);
    for(let i of [-1,1]){
     const yy=height*range(.31,.69),width=range(.29,.66);
     cacti.push([c.clone().add(new V(i*width*.5,yy,0)),.09,width,.09,0,0,PI/2]);
     cacti.push([c.clone().add(new V(i*width,yy+height*.127,0)),.102,height*.31,.102])
    }
   }
   for(let s=a+7;s<b;s+=range(13,25)){
    let w=range(4.8,12),h=range(11,38),d=side*(range(14,28)+w);
    if(sin(s*.013+side)<-.6){h*=.39;d*=1.74}
    let v=vertex(s,d,-3.8,true),ang=range(0,5);
    bases.push([v.clone().add(new V(0,h*.48,0)),w,h,w*1.36,0,ang]);
    stripes.push([v.clone().add(new V(0,h*.81,0)),w*.9,h*.096,w*1.19,0,ang]);
    stripes.push([v.clone().add(new V(0,h*.54,0)),w*.97,h*.051,w*1.32,0,ang]);
    tops.push([v.clone().add(new V(0,h*.981,0)),w*.91,h*.06,w*1.25,0,ang])
   }
  }
  for(let s of [83,530,560,1220,2110,2692,3350]){
   if(s<a||s>=b)continue;
   let o=markerGroup(s,0);
   for(let sign of [-1,1]){
    let buttress=mesh(o,cliffGeo,sand,sign*9,5.65,0);
    buttress.scale.set(3.89,14.6,4.2);
    let ledge=mesh(o,cliffGeo,sand2,sign*6.72,10.3,0);
    ledge.scale.set(3.64,4.66,3.35)
   }
   let bridge=mesh(o,cliffGeo,sand,0,12.07,0);bridge.scale.set(9.18,3.39,3.6);
   let crown=mesh(o,cliffGeo,cap,0,13.8,0);crown.scale.set(8.8,.66,3.5)
  }
  populate(group,cliffGeo,sand,bases);populate(group,cliffGeo,sand2,stripes);populate(group,cliffGeo,cap,tops);populate(group,cylinderGeo,leaf,cacti)
 }
}
const boostMat=basic(0xffffff,{map:labelTexture(192,384,(ctx,w,h)=>{
 ctx.fillStyle='#09344d';ctx.fillRect(0,0,w,h);
 ctx.fillStyle='#4bfbff';ctx.fillRect(0,0,8,h);ctx.fillRect(w-8,0,8,h);
 for(let j=0;j<4;j++){
  const y=18+j*91;ctx.fillStyle='#b3fffe';ctx.beginPath();
  ctx.moveTo(20,y+41);ctx.lineTo(96,y);ctx.lineTo(172,y+41);ctx.lineTo(172,y+78);
  ctx.lineTo(96,y+38);ctx.lineTo(20,y+78);ctx.closePath();ctx.fill()
 }
}),polygonOffset:true,polygonOffsetFactor:-1,side:T.DoubleSide});
boostMat.color.multiplyScalar(1.42);
const archGraphic=basic(0xffffff,{map:labelTexture(1024,96,(c,w,h)=>{
 c.fillStyle='#0e233a';c.fillRect(0,0,w,h);print(c,'C H E C K P O I N T',512,50,65);
 c.fillStyle='#39e8fa';c.fillRect(12,12,160,72);c.fillRect(852,12,160,72)
})});
function makePickups(){
 for(let j=0,s=120;s<LENGTH-105;s+=206,j++){
  const d=[.4,-2.75,2.7,-1.45,2.86,-2.78,.24,2.56][(j+stageNum*2)%8];
  const pts=[],uv=[],ind=[];
  for(let k=0;k<=8;k++){
   for(let side of [-1,1]){
    const p=vertex(s+k-4,d+side*1.24,.049);pts.push(p.x,p.y,p.z);uv.push(side<0?0:1,k/8)
   }
   if(k){let m=k*2;ind.push(m-2,m-1,m,m,m-1,m+1)}
  }
  const tile=mesh(sectionAt(s),geo(pts,uv,null,ind),boostMat,0,0,0,false);
  pads.push({s,d,tile,used:false})
 }
 for(let j=1;j<=4;j++){
  const s=Math.round(LENGTH*j/5),o=markerGroup(s,0);
  for(let sign of [-1,1]){
   block(o,basalt,sign*6.04,2.68,0,.58,6.82,.67);
   block(o,neon,sign*5.72,2.57,.09,.087,5.45,.36,0,false)
  }
  block(o,basalt,0,5.9,0,12.6,1.33,.68);card(o,archGraphic,0,5.89,.352,12.35,1.21);
  gates.push({s,o})
 }
}
const exhaustMat=basic(0x56ddff,{transparent:true,opacity:.89,depthWrite:false,blending:T.AdditiveBlending});
exhaustMat.color.multiplyScalar(4);
const flameGeo=new T.ConeGeometry(.09,1,12).rotateX(PI/2).translate(0,0,.5);
const jets=[-1,1].map(s=>mesh(cars[0].body,flameGeo,exhaustMat,s*.55,.256,2.14,false));
const headLamp=new T.SpotLight(0xc7eaff,125,36,.64,.66,1.35);
headLamp.position.set(0,1.03,-1.9);headLamp.target.position.set(0,-.47,-13);cars[0].root.add(headLamp,headLamp.target);
function releaseStage(){
 const shared=[planeGeo,boxGeo,cylinderGeo,rockG,pineG,cliffGeo,blade];
 for(const item of chunks){
  scene.remove(item.group);item.group.traverse(o=>{
   if(o.isInstancedMesh)o.dispose();
   if(o.geometry&&!shared.includes(o.geometry))o.geometry.dispose()
  })
 }
 for(let r of ranges){scene.remove(r);r.geometry.dispose();r.material.dispose()}
 for(let list of [chunks,ranges,detailed,simple,scenery,patchList,iceGroup,rotors,pads,gates])list.length=0;
 scene.background=null;scene.environment=null;if(sky)sky.dispose()
}
function buildStage(index){
 releaseStage();loadRoad(index);
 sunDir.set(night?-.29:desert?.26:.237,night?.33:desert?.186:.235,-1).normalize();
 sky=hdrSky();plainSky=new T.Color(course.sky);scene.background=scene.environment=sky;
 scene.environmentIntensity=night?.61:desert?.33:.37;
 sun.color.set(night?0x9bc9ff:desert?0xffcc9b:0xffe2b8);sun.intensity=night?1.4:desert?6.1:5.10;
 hemi.color.set(night?0x80a6ee:desert?0xffe2d2:0xd4e4ff);hemi.groundColor.set(night?0x7995d1:desert?0xff9354:0x9eb2d4);
 hemi.intensity=night?.78:1.63;
 snowFog.color.set(course.fog);snowFog.density=night?.0056:desert?.0041:.0043;
 firMat.color.set(night?0x839dc1:0xffffff);rockMat.color.set(desert?0xc57647:0xffffff);
 snowRoad.color.set(desert?0xe4a473:night?0x9cb5d8:0xffffff);
 snowSide.color.set(desert?0xca7740:night?0xa2bddc:0xedf6ff);
 lake.color.set(night?0x5d97c5:0xacc7dc);headLamp.visible=night;
 particleMat.uniforms.hue.value.setRGB(...(desert?[1,.46,.19]:night?[.54,.8,1.22]:[1.65,1.79,1.95]));
 ranges.push(rangeMesh(0),rangeMesh(1));for(let m of ranges)m.material.color.set(desert?0xd88951:night?0x7e8ec7:0xdce7ee);
 makeFloor();makeScenery();makeSigns();makePickups();
}



// ---------- Rendering and visual effects ----------
// Linear-light scene buffer, screen-space occlusion, light shafts and final color transform.
const mainTarget=new T.WebGLRenderTarget(1,1,{...targets,depthBuffer:true,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)});
const passScene=new T.Scene(),flatCamera=new T.OrthographicCamera(-1,1,1,-1,0,2);
const pp={sceneImage:{value:mainTarget.texture},depthTex:{value:mainTarget.depthTexture},sunScreen:{value:new T.Vector2()},pixel:{value:new T.Vector2()},strength:{value:0},blurAmt:{value:0},useAO:{value:1},grade:{value:1},aspect:{value:1},nearZ:{value:camera.near},farZ:{value:camera.far}};
const composite=new T.ShaderMaterial({
 uniforms:pp,depthTest:false,depthWrite:false,
 vertexShader:`varying vec2 coords;
 void main(){coords=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`
 varying vec2 coords;
 uniform sampler2D sceneImage,depthTex;
 uniform vec2 sunScreen,pixel;
 uniform float strength,blurAmt,useAO,grade,aspect,nearZ,farZ;
 float zAt(vec2 p){return (nearZ*farZ)/(farZ-texture2D(depthTex,p).r*(farZ-nearZ));}
 float nrand(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.00584))));}
 vec3 compress(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
 void main(){
  vec2 p=coords,off=p-vec2(.50,.56);
  float dep=zAt(p),rn=nrand(gl_FragCoord.xy);
  vec3 col=texture2D(sceneImage,p).rgb;
  if(blurAmt>.0002){
   float speedMask=smoothstep(.075,.55,length(off*vec2(1.,1.22)))*smoothstep(.0,.3,length((p-vec2(.5,.36))*vec2(aspect,.8)));
   vec2 dv=off*blurAmt*speedMask;
   vec3 accum=col;
   for(int i=1;i<=7;i++){accum+=texture2D(sceneImage,p-dv*(float(i)-.5+rn)/7.).rgb;}
   col=accum/8.;
  }
  if(useAO>.5&&dep<95.){
   float occ=0.;vec2 ray=vec2(cos(rn*6.28),sin(rn*6.28));
   float size=clamp(180./dep,2.,18.);
   for(int i=0;i<9;i++){
    ray=mat2(-.737,.676,-.676,-.737)*ray;
    vec2 offset=ray*pixel*(1.+size*(float(i)+1.)/9.);
    float delta=dep-zAt(p+offset);
    float opposite=dep-zAt(p-offset);
    float k=smoothstep(.008,.14,delta+.86*min(0.,opposite));
    occ+=k*(1.-smoothstep(.45,1.3,abs(delta)));
   }
   col*=1.-min(.56,.098*occ);
  }
  if(strength>.001){
   vec2 ray=sunScreen-p;float dist=length(ray*vec2(aspect,1.));
   vec2 ds=ray*.050;float beam=0.;vec2 samplePt=p+ds*rn;
   for(int i=0;i<20;i++){
    samplePt+=ds;
    beam+=smoothstep(135.,600.,zAt(samplePt))*(1.-.028*float(i));
   }
   float energy=strength*(beam*.019*exp(-dist*2.65)+.24*exp(-dist*5.1)+.38*exp(-dist*16.));
   col+=vec3(1.35,.92,.49)*energy;
  }
  vec3 outC=compress(max(col,vec3(0.))*.94);
  if(grade>.5){
   float lum=dot(outC,vec3(.2126,.7152,.0722));
   outC=mix(vec3(lum),outC,1.19);
   outC=outC*vec3(1.01,1.,.963)+vec3(.002,.012,.046)*(1.-lum);
   outC=mix(outC,outC*outC*(3.-2.*outC),.16);
   outC*=1.-.33*dot(p-.5,p-.5);
  }
  gl_FragColor=vec4(outC,1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb+=(rn-.5)*.005*grade;
 }`
});
const quad=new T.Mesh(new T.PlaneGeometry(2,2),composite);quad.frustumCulled=false;passScene.add(quad);
let camMode=0,quality=1,dpr=1,cameraTarget=new V(),sunPoint=new V(),priorSteer=0;
function resize(){
 const w=max(1,innerWidth),h=max(1,innerHeight);
 camera.aspect=w/h;camera.updateProjectionMatrix();pp.aspect.value=w/h;
 dpr=quality*min(devicePixelRatio||1,small?1.6:1.8,Math.sqrt((small?1260000:2520000)/(w*h)));
 const rw=floor(w*dpr),rh=floor(h*dpr);
 renderer.setSize(rw,rh,false);mainTarget.setSize(rw,rh);mirror.setSize(max(240,floor(rw*.52)),max(180,floor(rh*.52)));
 pp.pixel.value.set(1/rw,1/rh);particleMat.uniforms.pp.value=rh*.85
}
addEventListener('resize',resize);resize();
function setCar(car,dt){
 const {s,d,root,body,slide,steer,speed}=car;
 root.visible=(car.player||(eventType==='race'&&mode!=='grid'))&&abs(s-cars[0].s)<212;
 if(!root.visible)return;
 const f=frame(s),slope=(height(s+1.9)-height(s-1.9))/3.8;
 root.position.set(f.x+d*f.cs,f.y+.012,f.z+d*f.sn);
 root.rotation.set(slope,-f.a-slide,0,'YXZ');
 body.rotation.z=damp(body.rotation.z,steer*clamp(speed/25)*.044,6,dt);
 body.rotation.x=damp(body.rotation.x,car.braking?-.031:.008,5,dt);
 body.position.y=sin(s*1.7)*.007*clamp(speed/18)+sin(s*.32)*.006;
 car.lamp.color.setScalar(car.braking?3.5:1.25);car.strip.color.setScalar(car.braking?3.5:1.02).multiply(new T.Color(0xff2914));
 for(let w of car.wheels){w.w.rotation.x=-s/.37;if(w.front)w.pivot.rotation.y=-steer*.29}
}
function follow(dt){
 const c=cars[0],s=c.s,v=clamp(c.speed/52),a=frame(s).a;
 let tall=clamp((1.36-camera.aspect)/.98),behind=camMode===1?9.85:camMode===2?-.02:7.65;
 let rise=camMode===1?4.34:camMode===2?1.97:2.54;
 if(camMode!==2){behind+=tall*.53+v*.68;rise+=tall*.18+v*.24}
 const wide=clamp((camera.aspect-2)*.8);
 const fov=(camMode===1?52:camMode===2?65:50)+tall*22+v*6.8-wide*3;
 camera.clearViewOffset();camera.fov=fov+nitroVisual*5.3;camera.updateProjectionMatrix();
 priorSteer=damp(priorSteer,c.lateral,4,dt);
 const pt=vertex(s,c.d,0),dx=sin(a),dz=-cos(a);
 camera.position.set(pt.x-dx*behind,pt.y+rise-behind*(height(s+4)-height(s-4))/8,pt.z-dz*behind);
 camera.position.x-=priorSteer*.067;camera.position.y+=sin(s*1.45)*v*.012;
 let targetDist=camMode===1?17:camMode===2?26:17;
 cameraTarget.copy(vertex(s+targetDist,c.d*.8,camMode===1?.34:camMode===2?.62:1.01));
 cameraTarget.y=mix(pt.y+cameraTarget.y-height(s+targetDist),cameraTarget.y,.85);
 if(camMode===1)cameraTarget.y=pt.y-.80+.93*(height(s+targetDist)-pt.y);
 if(camMode===0)cameraTarget.y=pt.y+rise-(behind+targetDist)*(.158-.071*tall+.022*wide+.016*step(680,510,innerHeight))+.89*(height(s+targetDist)-pt.y);
 camera.up.set(0,1,0);camera.lookAt(cameraTarget);
 camera.rotateZ(-c.steer*.014*v);
 if(mode==='grid'){
  const w=innerWidth,h=innerHeight,ratio=w/h,portrait=ratio<.94,az=.68+.049*sin(clock*.33);
  const dist=portrait?8.6:7.45;
  camera.position.set(-dist*sin(az),pt.y+2.31+sin(clock*.5)*.063,dist*cos(az));
  cameraTarget.set(pt.x,pt.y+.94,pt.z);
  camera.position.x+=pt.x;camera.position.z+=pt.z;
  camera.lookAt(cameraTarget);
  camera.fov=portrait?2*Math.atan(max(2.92,5.9*ratio)/(dist*ratio))*180/PI:clamp(2*Math.atan(4.78/(dist*ratio))*180/PI,32,57);
  camera.setViewOffset(w,h,portrait?0:-w*(ratio<1.16?.211:.185),portrait?h*(.301+max(0,(750-h)*.000051)):-h*.027,w,h);
 }
 camera.updateMatrixWorld();
 const center=vertex(s+18,0);sun.target.position.copy(center);sun.position.copy(center).addScaledVector(sunDir,95);
 for(let r of ranges){r.position.x=pt.x;r.position.z=pt.z}
 sunPoint.copy(camera.position).addScaledVector(sunDir,100).project(camera);
 pp.sunScreen.value.set(.5+sunPoint.x*.5,.5+sunPoint.y*.5);
 pp.strength.value=fx[9]?(night?.075:1)*step(1.55,.9,max(abs(sunPoint.x),abs(sunPoint.y))):0;
 pp.blurAmt.value=fx[10]?max(0,v-.17)*.123:0;
}
let reflectedFrame=0,nitroVisual=0;
function drawScene(dt,time){
 const c=cars[0];let showsIce=false;
 for(let it of chunks){it.group.visible=it.a<c.s+360&&it.b>c.s-40;if(it.ice&&it.a<c.s+244&&it.b>c.s-6)showsIce=true}
 for(let car of cars)setCar(car,dt);
 nitroVisual=damp(nitroVisual,(boosting||flashBoost>0)&&mode==='race'?1:0,7,dt);
 for(let jet of jets){jet.visible=nitroVisual>.05;jet.scale.z=nitroVisual*(1+.24*cos(time*64))}
 for(let turbine of rotors)turbine.rotation.z+=dt*.43;
 updatePhantom();follow(dt);powder(dt,time);
 renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=fx[5];
 if(showsIce&&fx[6]&&(!small||reflectedFrame++%2===0)){
  for(let o of iceGroup)o.visible=false;
  particles.visible=false;
  mirrorCam.position.copy(camera.position);mirrorCam.position.y*=-1;
  mirrorCam.up.set(0,-1,0);mirrorCam.lookAt(cameraTarget.x,-cameraTarget.y,cameraTarget.z);mirrorCam.rotateZ(c.steer*.014*clamp(c.speed/52));
  mirrorCam.projectionMatrix.copy(camera.projectionMatrix);mirrorCam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);mirrorCam.updateMatrixWorld();
  mirrorMat.multiplyMatrices(mirrorCam.projectionMatrix,mirrorCam.matrixWorldInverse);
  renderer.setRenderTarget(mirror);renderer.render(scene,mirrorCam);
  for(let o of iceGroup)o.visible=true;
  particles.visible=fx[8]
 }
 renderer.setRenderTarget(mainTarget);renderer.render(scene,camera);
 renderer.setRenderTarget(null);renderer.render(passScene,flatCamera)
}


// ---------- Driving physics and rivals ----------
const blankKeys=()=>Object.create(null);
let keys=blankKeys(),padKeys=blankKeys(),mode='grid',previousMode='grid',elapsed=0,launch=0,clock=0,zone=0,auto=false,assisted=false,impact=0,flashTime=0,best=0,lastPlace=4,popup=-1,coast=0;
const human=cars[0];
function msg(txt,sec=1.6){$('notice').textContent=txt;$('notice').hidden=false;flashTime=sec}
function clearInput(){
 keys=blankKeys();padKeys=blankKeys();
 clearTouch()
}
const held=action=>!!(keys[settings.keys[action]]||padKeys[action]||(alternate[action]&&keys[alternate[action]]&&settings.keys[action]===defaults[action]&&!Object.values(settings.keys).includes(alternate[action])));
function position(){
 if(eventType!=='race')return 1;let place=1;for(let i=1;i<4;i++)if(cars[i].s>human.s)place++;return place
}
function setAuto(v,show=true){
 auto=v;
 if(v&&['race','countdown'].includes(mode))assisted=true;
 for(let id of ['auto','pilot'])$(id).setAttribute('aria-pressed',String(v));
 if(show)msg(v?'Auto drive on':'Manual control')
}
function stateUI(){
 const before=mode==='grid',during=mode==='countdown'||mode==='race';
 $('ready').hidden=!before;$('running').hidden=!during;$('touch').hidden=!during||settings.device!=='mobile';
 $('game').classList.toggle('atGrid',before);$('game').classList.toggle('mobile',settings.device==='mobile');
 $('lobby').hidden=!before;
 $('pause').hidden=before;$('editControls').hidden=!before;layoutButtons();
 
 $('overlay').hidden=mode!=='paused'&&mode!=='finished';
 $('game').classList.toggle('ontrack',during);
 if(!during)$('count').hidden=true;
 if(!$('overlay').hidden){drawer(false);clearInput()}
}
function grid(){
 mode='grid';elapsed=0;launch=0;zone=0;impact=0;lastPlace=4;priorSteer=0;popup=-1;coast=0;
 opa.fill(0);clearInput();setAuto(false,false);camMode=0;
 $('notice').hidden=true;$('count').hidden=true;drawer(false);
 cars.forEach((c,i)=>{Object.assign(c,{s:[0,11,22,35][i],d:[0,-2.3,2.45,-.55][i],steer:0,speed:0,slide:0,braking:false,lateral:0,finish:0,hit:0});c.body.rotation.set(0,0,0)});
 resetEvent();refreshMenu();stateUI();updateHud()
}
function start(){
 if(mode!=='grid')return;
 if(busy||dialog)return;launch=1.95;mode='countdown';popup=-1;assisted=auto;stateUI();drawer(false);
 if(soundOn)enableAudio()
}
function restart(){grid();start()}
function timeText(seconds,html=false){
 const cs=floor(seconds*100),t=floor(cs/6000)+':'+String(floor(cs/100)%60).padStart(2,'0'),ms='.'+String(cs%100).padStart(2,'0');
 return t+(html?'<i>'+ms+'</i>':ms)
}
function togglePause(){
 if(mode==='finished'||mode==='grid')return;
 if(mode==='paused'){mode=previousMode;popup=-1;stateUI();return}
 previousMode=mode;mode='paused';stateUI();
 $('eyebrow').textContent=course.name+'  /  '+(LENGTH/1000).toFixed(2)+' km';$('headline').textContent='Paused';pauseGuide();
 $('continue').textContent='Resume';$('restart').hidden=false;$('adjust').hidden=false;$('toGrid').hidden=false
}
function finish(){
 mode='finished';stateUI();eventResults()
}
function botControl(car,i){
 let lane=[.1,-2.75,2.65,-.12][i]+(i?.82:.57)*sin(car.s*.014+2.1*i)+.38*sin(car.s*.025+i);
 let turn=(frame(car.s+25).a-frame(car.s-3).a)/28,danger=0;
 for(let rival of cars)if(rival!==car&&eventType==='race'){
  let gap=rival.s-car.s;
  if(gap>0&&gap<35&&abs(lane-rival.d)<2.6){
   const side=rival.d>1.4?-1:rival.d< -1.4?1:car.d<rival.d?-1:1;
   lane=mix(lane,clamp(rival.d+side*2.98,-4,4),step(35,8,gap));
   if(abs(car.d-rival.d)<2.25&&gap<9)danger=max(danger,step(9,3,gap))
  }
 }
 let goal=[43.7,41.5,43.8,46.2][i]+2.55*sin(car.s*.018+i*3)-abs(turn)*685;
 if(i){
  // Give each rival a different racing pace and short bursts on the recharge strips.
  let gap=human.s-car.s;
  const pace=step(36,64,human.speed);
  const pursuit=step(-16,88,gap)*pace;
  goal+=clamp(gap*.043,-3.7,5.9)+[0,5.4,7.2,8.8][i]*pace+[0,4.6,6.4,7.9][i]*pursuit;
  for(let pad of pads)if(abs(pad.s-car.s)<4&&abs(pad.d-car.d)<1.48)car.hit=1.25;
  if(car.hit>0)goal+=5.7;
  goal=min(goal,67);
 }
 let aim=clamp((lane-car.d)*2.35,-7.6,7.6);
 car.lateral=damp(car.lateral,aim,3.5,.01);
 car.steer=clamp(car.lateral*.117+turn*27,-1,1);
 car.braking=(goal<car.speed-1||danger>.23);
 let acceleration=(i?[8.4,8.45,9.25,9.57][i]:8.8)*(1-.38*car.speed/55)+(i&&car.hit>0?8:0);
 car.speed+=clamp((goal-car.speed)*2.2,-8,acceleration)*.01-danger*.12;
 car.speed=max(0,car.speed)
}
function manualControl(c){
 const dt=.01,foot=held('brake'),gas=held('gas')||(settings.device==='mobile'&&settings.touch.gasAssist),drift=held('drift');
 let steer=clamp((+held('right')-held('left')+stickInput)*(settings.device==='mobile'?settings.touch.sense:1),-1,1);
 boosting=held('boost')&&!foot&&tank>0&&c.speed>2;
 if(boosting)tank=max(0,tank-vehicle.nitroDrain*dt);
 else if(!held('boost')&&c.speed>12)tank=min(100,tank+dt*1.42);
  let snow=step(4.0,5.36,abs(c.d)),ice=lakeMix(c.s),grip=(1-.50*ice)*(drift?.53:1);
 let v=c.speed,bend=(frame(c.s+3).a-frame(c.s-3).a)/6;
 c.steer=damp(c.steer,steer,steer?6.9:9,dt);
 c.braking=foot||drift;
 let thrust=(gas||elapsed<1.4)&&!foot?vehicle.acceleration*(1-.009*v):0;
  const charged=boosting||flashBoost>0;
 c.speed=clamp(c.speed+dt*((charged&&!foot?vehicle.nitroThrust:0)-(v>55.6&&!charged?6:0)+thrust*(1-ice*.13)-.65-.00123*v*v-(foot?20*grip+4:0)-(drift?6:0)-snow*(1+v*.61)-abs(c.steer)*.026*v),0,vehicle.topSpeed);
 let side=c.steer*min(v*.55,9.9+v*.052)*(drift?1.22:1);
 c.lateral=damp(c.lateral,side,6.2*grip,dt)-bend*v*v*dt*.64;
 c.lateral*=1-dt*(.4+snow*2.2);
 if(c.speed<.35)c.lateral=0;
 if(!gas&&elapsed>4&&c.speed<.25&&coast<=0){msg(settings.device==='mobile'?'Hold GAS to drive':'Hold '+keyLabel(settings.keys.gas)+' to accelerate',2.4);coast=6}
}
function advance(dt){
 if(mode==='countdown'){
  launch-=dt;let stepNo=Math.ceil(launch/.65);
  if(popup!==stepNo){popup=stepNo;$('count').hidden=false;$('count').innerHTML='<b>'+(stepNo>0?stepNo:'GO!')+'</b>';chime(stepNo>0?430:880,.12)}
  if(launch<=0)mode='race';
  return
 }
 if(mode!=='race')return;
 elapsed+=dt;impact-=dt;coast-=dt;if(elapsed>.64)$('count').hidden=true;
 if(auto)boosting=false;
 for(let i=0;i<(eventType==='race'?4:1);i++){
  let c=cars[i];
  c.hit-=dt;
  if(c.finish){c.s=min(LENGTH+80,c.s+c.speed*dt);continue}
  if(i||auto)botControl(c,i);else manualControl(c);
  c.s+=dt*c.speed*max(.82,1-.12*abs(c.steer)-.002*abs(c.lateral));
  c.d+=c.lateral*dt;
  if(abs(c.d)>5.17){
   c.d=Math.sign(c.d)*5.17;c.lateral=-c.lateral*.31;
   if(!i&&impact<0&&c.speed>14){impact=1.1;c.speed*=.89;msg(desert?'Loose gravel':'Deep snow',.85);thump()}
  }
  const sliding=held('drift')&&i===0&&!auto;
  c.slide=damp(c.slide,clamp(c.lateral/max(c.speed,13)*.64+c.steer*(sliding?.35:.11),-.43,.43),5.4,dt);
  if(c.s>=LENGTH)c.finish=elapsed
 }
 // Resolve contact along the shortest overlap. Scraping costs speed, but never locks a lane.
 if(eventType==='race')for(let i=0;i<3;i++)for(let j=i+1;j<4;j++){
  const a=cars[i],b=cars[j],dx=a.d-b.d,dz=a.s-b.s;
  if(abs(dz)>4.29||abs(dx)>2.05||a.finish||b.finish)continue;
  let front=dz>0?a:b,back=dz>0?b:a;
  if(4.29-abs(dz)<2.05-abs(dx)&&abs(dx)<1.73){
   back.s=front.s-4.30;let change=max(0,back.speed-front.speed);
   back.speed=max(0,back.speed-.8*change-1.9);front.speed=min(54,front.speed+.22*change);
   back.lateral+=back.d>front.d?2.95:-2.95
  }else{
   let push=(2.06-abs(dx))*.51*(Math.sign(dx)||1);
   a.d=clamp(a.d+push,-5.16,5.16);b.d=clamp(b.d-push,-5.16,5.16);
   a.lateral=push>0?max(a.lateral,1.35):min(a.lateral,-1.35);
   b.lateral=push>0?min(b.lateral,-1.35):max(b.lateral,1.35)
  }
  if(i===0&&impact<0){impact=.63;human.speed*=.95;thump()}
 }
 if(zone<zones.length-1&&human.s>=zones[zone+1][0]){zone++;msg(zones[zone][1]+(isLake(human.s+25)?'  ·  Ice ahead':''),1.8)}
 let rank=position();
 if(eventType==='race'&&rank<lastPlace&&impact<0)msg(rank===1?'In the lead':'P'+rank+'  ·  Overtake',1.3);
 lastPlace=rank;
 tickEvent(dt);if(human.finish)finish()
}


// ---------- Events, scorekeeping and ghost runs ----------
// Independent records for every stage and event. Time trials store a distance sample every 0.1 s.
let tank=vehicle.startNitro,boosting=false,flashBoost=0,drifting=false,driftMeters=0,picked=0,maxVelocity=0,splits=[],checkpoint=0,remaining=0,ghostRun=[],ghostData=[],resultExpired=false,recordBook={},scoreText='';
const meterMax=100,recordsKey=()=>course.short+'-'+eventType;
function readRecord(){
 recordBook=getData(recordsKey(),{});
 best=Number(recordBook.time)||0;
 if(!best&&stageNum===0&&eventType==='race'){try{best=Number(localStorage.getItem('himadrift-pinefall-v1'))||0}catch(_){}}
 ghostData=eventType==='trial'&&Array.isArray(recordBook.line)?recordBook.line:[];
}
const phantom=buildCar(0x68ddff,'PB');
const ghostPaint=basic(0x46e4ff,{transparent:true,opacity:.31,depthWrite:false,side:T.FrontSide});
phantom.root.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=false;if(o.material===aoCar||o.material===sprayM)o.visible=false;else o.material=ghostPaint}});
phantom.root.visible=false;
function resetEvent(){
 readRecord();tank=vehicle.startNitro;flashBoost=0;boosting=drifting=resultExpired=false;driftMeters=maxVelocity=picked=checkpoint=0;remaining=LENGTH/5/36+4.7;
 ghostRun=[0,0,0];splits=[];scoreText='';
 phantom.root.visible=false;
 for(let item of gates)item.o.visible=true;
 for(let p of pads){p.used=false;p.tile.visible=true}
 for(let c of cars)c.root.visible=c.player||eventType==='race';
}
function updatePhantom(){
 if(!ghostData.length||eventType!=='trial'||elapsed<=0||mode==='grid'){phantom.root.visible=false;return}
 const idx=floor(elapsed*10),n=idx*3;
 if(n+5>=ghostData.length){phantom.root.visible=false;return}
 let t=elapsed*10-idx,s=mix(ghostData[n],ghostData[n+3],t)/100,d=mix(ghostData[n+1],ghostData[n+4],t)/100;
 const near=hypot(s-human.s,d-human.d);
 phantom.root.visible=near>2.6&&s-human.s<145&&s-human.s>-9;
 if(!phantom.root.visible)return;
 ghostPaint.opacity=.22*step(2.55,5,near);
 phantom.root.position.copy(vertex(s,d,.02));phantom.root.rotation.set((height(s+2)-height(s-2))*.25,-frame(s).a-ghostData[n+2]/100,0,'YXZ');
 for(let {w} of phantom.wheels)w.rotation.x=-s/.37
}
function tickEvent(dt){
 const c=human;
 if(elapsed>=ghostRun.length/30&&eventType==='trial'&&!assisted)ghostRun.push(Math.round(c.s*100),Math.round(c.d*100),Math.round(c.slide*100));
 maxVelocity=max(c.speed,maxVelocity);
 flashBoost=max(0,flashBoost-dt);
 const driftNow=!auto&&held('drift')&&abs(c.steer)>.2&&c.speed>8&&abs(c.d)<4.65;
 drifting=driftNow;
 if(driftNow){driftMeters+=c.speed*dt;tank=min(100,tank+dt*(17+abs(c.lateral)*1.5))}
 for(const pad of pads){
  if(pad.used||abs(c.s-pad.s)>3.98||abs(c.d-pad.d)>1.42)continue;
  pad.used=true;pad.tile.visible=false;tank=min(100,tank+29);flashBoost=1.25;picked++;
  msg('Nitro pad  ·  '+picked+' collected',.87);chime(920,.16)
 }
 if(eventType==='rush')remaining-=dt;
 if(checkpoint<gates.length&&c.s>=gates[checkpoint].s){
  let old=recordBook.splits?.[checkpoint],delta=elapsed-old;
  splits.push(elapsed);checkpoint++;
  let txt='Split '+checkpoint+'  ·  '+timeText(elapsed);
  if(eventType==='rush'){const bonus=LENGTH/5/38;remaining+=bonus;txt='Checkpoint '+checkpoint+'  +'+bonus.toFixed(1)+' s'}
  else if(old)txt='Split '+checkpoint+'  ·  '+(delta>0?'+':'')+delta.toFixed(2)+' s';
  msg(txt,1.4);chime(720,.19)
 }
 if(eventType==='rush'&&remaining<=0&&!c.finish){remaining=0;resultExpired=true;finish()}
}
function refreshEvent(){
 const solo=eventType!=='race';
 $('place').textContent=solo?(eventType==='rush'?'CP '+checkpoint:'TT'):'P'+position();
 $('field').textContent=solo?(eventType==='rush'?'/ 4':''):'/ 4';
 $('timer').innerHTML=timeText(eventType==='rush'?remaining:elapsed,true);$('timer').classList.toggle('hurry',eventType==='rush'&&remaining<5);
 $('boostFill').style.width=tank+'%';$('boostValue').textContent=Math.round(tank);
 $('game').classList.toggle('nitrous',boosting||flashBoost>0);
 $('skill').textContent=drifting?'DRIFT  +N₂O':flashBoost>0?'PAD BOOST':boosting?'NITRO':isLake(human.s)?'ON ICE':'';
 $('challenge').textContent=eventType==='trial'?(best?'PB  '+timeText(best):'Set your first time'):eventType==='rush'?(checkpoint===4?'Finish before zero':Math.ceil(gates[checkpoint].s-human.s)+' m to checkpoint'):'';
}
function eventResults(){
 let place=position(),record=!assisted&&!resultExpired&&(!best||elapsed<best),saved=true;
 if(record){
  best=elapsed;recordBook={time:elapsed,splits:splits.slice(),line:eventType==='trial'?ghostRun:[]};saved=putData(recordsKey(),recordBook)
 }
 $('eyebrow').textContent=assisted?'Auto drive':record?'Personal best':course.name;
 $('headline').textContent=resultExpired?'Time up':eventType==='trial'?'Trial complete':eventType==='rush'?'Rush complete':['','Victory!','2nd place','3rd place','4th place'][place];
 const row=(a,b)=>'<div><span>'+a+'</span><strong>'+b+'</strong></div>';
 $('details').innerHTML=(eventType==='race'?row('Position',place+' / 4'):row('Checkpoints',checkpoint+' / 4'))+row(resultExpired?'Distance':'Finish time',resultExpired?(human.s/1000).toFixed(2)+' km':timeText(elapsed))+row('Best time',best?timeText(best):'—')+row('Top speed',Math.round(maxVelocity*3.6)+' km/h')+row('Nitro pads',picked+' / '+pads.length)+row('Drift distance',Math.round(driftMeters)+' m')+'<p class="sub">'+(resultExpired?'Hit the blue pads and use nitro on the straights.':assisted?'Auto drive was used. Drive manually to set a record.':!saved?'This browser could not save your record for next time.':eventType==='trial'?'Race your ghost on the next run.':record?'New stage record saved on this device.':'Drift through turns to recharge nitro.')+'</p>';
 $('continue').textContent='Race again';$('restart').hidden=true;$('adjust').hidden=true;$('toGrid').hidden=false;updateHud();chime(resultExpired?160:760,.27)
}



// ---------- Speedometer, route map and race HUD ----------
const dial=$('dial').getContext('2d'),route=$('route').getContext('2d');
let lastRPM=-1,lastMap=-1,lastGear=-1;
function drawDial(rpm){
 if(abs(rpm-lastRPM)<.011)return;lastRPM=rpm;
 dial.clearRect(0,0,474,408);dial.save();dial.translate(237,233);
 for(let i=0;i<=52;i++){
  const theta=PI*(.793+i/52*1.414),inner=i%4?196:180,x=cos(theta),y=sin(theta);
  dial.lineWidth=i%4?5.3:7.5;dial.strokeStyle=i/52<rpm?'#ff7126':i>=45?'#ff834dd9':i%4?'#f1f8ff9e':'#ffffff';
  dial.beginPath();dial.moveTo(x*inner,y*inner);dial.lineTo(x*211,y*211);dial.stroke()
 }
 dial.lineWidth=3;dial.strokeStyle='#fff6';dial.beginPath();dial.arc(0,0,169,PI*.79,PI*2.21);dial.stroke();
 dial.lineWidth=7;dial.strokeStyle='#ff6a24';dial.beginPath();dial.arc(0,0,169,PI*.79,PI*(.79+rpm*1.42));dial.stroke();
 dial.restore()
}
function miniMap(){
 const f=frame(human.s),pts=[];
 for(let j=-26;j<229;j+=4){
  const v=frame(min(human.s+j,LENGTH));let x=v.x-f.x,z=v.z-f.z;
  pts.push([157+(x*f.cs+z*f.sn)*1.07,287+(-x*f.sn+z*f.cs)*1.19])
 }
 route.clearRect(0,0,320,350);route.lineCap='round';route.lineJoin='round';
 route.beginPath();for(let [x,y] of pts)route.lineTo(x,y);
 for(let [a,b] of [[21,'#132740ac'],[10,'#f7fbff']]){route.lineWidth=a;route.strokeStyle=b;route.stroke()}
 if(eventType==='race')for(let i=1;i<4;i++){
  let c=cars[i];if(c.s-human.s>220||c.s-human.s< -26)continue;
  let v=vertex(c.s,c.d),x=v.x-f.x,z=v.z-f.z;
  route.beginPath();route.arc(157+(x*f.cs+z*f.sn)*1.07,287+(-x*f.sn+z*f.cs)*1.19,6.8,0,TAU);
  route.strokeStyle='#14253b';route.lineWidth=4;route.stroke();route.fillStyle='#cdddf1';route.fill()
 }
 route.fillStyle='#ff6727';route.strokeStyle='white';route.lineWidth=4;
 route.beginPath();route.moveTo(157,256);route.lineTo(175,301);route.lineTo(157,294);route.lineTo(139,301);route.closePath();route.fill();route.stroke()
}
function updateHud(){
 let v=human.speed*3.6,gear=v<.55?0:v<37?1:v<69?2:v<102?3:v<138?4:v<171?5:6;
 let rpm=gear?clamp(.33+.59*(v-[0,0,37,69,102,138,171][gear])/34):.085;
 if(gear!==lastGear){$('gear').textContent=gear||'N';lastGear=gear}
 $('speed').textContent=Math.round(v);$('place').textContent='P'+position();$('timer').innerHTML=timeText(elapsed,true);
 $('progress').style.width=clamp(human.s/LENGTH)*100+'%';
 $('district').textContent=zones[zone][1];
 $('remaining').textContent=(max(0,LENGTH-human.s)*.001).toFixed(2)+' KM TO FINISH';
 drawDial(rpm);refreshEvent();
 if(abs(clock-lastMap)>.075||mode==='grid'){miniMap();lastMap=clock}
 engineSound(rpm)
}
const shortcuts=['Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','Digit9','Digit0','Minus','Equal'];
const buttons=FX_NAMES.map((name,i)=>{
 let b=document.createElement('button');b.className='line';b.type='button';b.setAttribute('role','switch');b.title=DESC[i];
 b.innerHTML='<kbd>'+('1234567890-='[i])+'</kbd><span>'+name+'</span><i class="switch"></i>';
 b.onclick=()=>toggle(i);
 b.onpointerenter=()=>{$('help').textContent=DESC[i]};
 b.onpointerleave=()=>{$('help').textContent='Auto drive follows the route while you compare effects.'};
 $('toggles').append(b);return b
});
function drawer(show){
 $('drawer').hidden=!show;$('game').classList.toggle('editing',show);$('fx').setAttribute('aria-expanded',String(show))
}
function applyFx(changeSurface=false){
 if(changeSurface){
  setTerrain(fx[0]);
  for(let [o,full,flat] of scenery){
   o.instanceMatrix.array.set(fx[0]?full:flat);o.instanceMatrix.needsUpdate=true
  }
 }
 for(let obj of detailed)obj.visible=fx[0];
 for(let obj of simple)obj.visible=!fx[0];
 for(let r of ranges)r.visible=fx[0];for(let c of cars)c.dust.visible=fx[0];
 for(let [m,n] of [[lake,.14],[snowRoad,.64],[snowSide,.36]])m.normalScale.setScalar(fx[1]?n:0);
 uniforms.detail.value=+fx[0];uniforms.gloss.value=+fx[2];uniforms.glaze.value=+fx[6];uniforms.subsurface.value=+fx[7];
 for(let c of cars){c.paint.roughness=fx[2]?.28:.93;c.darkGlass.roughness=fx[2]?.14:.82}
 for(let m of contactMats)m.visible=fx[3];pp.useAO.value=+fx[3];
 scene.background=fx[4]?sky:plainSky;scene.environment=fx[4]?sky:null;
 sh.intensity=fx[5]?.84:0;particles.visible=fx[8];pp.grade.value=+fx[11];
 buttons.forEach((b,i)=>b.setAttribute('aria-checked',String(fx[i])));
 $('full').setAttribute('aria-pressed',String(fx.every(Boolean)));$('raw').setAttribute('aria-pressed',String(!fx.some(Boolean)))
}
function toggle(i){fx[i]=!fx[i];restore=null;applyFx(!i);if($('drawer').hidden)msg(FX_NAMES[i]+(fx[i]?' on':' off'),1.05);else $('help').textContent=DESC[i]}
function allFX(on){let changed=fx[0]!==on;restore=null;fx.fill(on);applyFx(changed);$('help').textContent=on?'All twelve effects are on.':'Basic scene. Add effects one at a time to see what changes.'}
function compare(){
 if(restore){let old=fx[0];fx=restore;restore=null;applyFx(fx[0]!==old);msg('Effects restored',1)}
 else if(!fx.some(Boolean)){allFX(true);msg('All effects on',1)}
 else{let saved=fx.slice();allFX(false);restore=saved;msg('Basic view  ·  '+keyLabel(settings.keys.compare)+' to restore',1.2)}
}
let soundOn=false,soundCtx,master,osc,low,filter,rush,gainAir;
function enableAudio(){
 try{
  if(!soundCtx){
   soundCtx=new (window.AudioContext||window.webkitAudioContext)();master=soundCtx.createGain();master.gain.value=0;master.connect(soundCtx.destination);
   filter=soundCtx.createBiquadFilter();filter.type='lowpass';filter.Q.value=1.45;filter.frequency.value=190;filter.connect(master);
   osc=soundCtx.createOscillator();osc.type='sawtooth';osc.frequency.value=43;osc.connect(filter);osc.start();
   low=soundCtx.createOscillator();low.type='triangle';low.frequency.value=22;low.connect(filter);low.start();
   const data=soundCtx.createBuffer(1,soundCtx.sampleRate*2,soundCtx.sampleRate),a=data.getChannelData(0);
   for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
   rush=soundCtx.createBufferSource();rush.buffer=data;rush.loop=true;gainAir=soundCtx.createGain();gainAir.gain.value=.03;
   const lp=soundCtx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=1750;rush.connect(lp);lp.connect(gainAir);gainAir.connect(master);rush.start()
  }
  soundCtx.resume().catch(()=>{})
 }catch(e){soundOn=false;msg('Sound unavailable')}
}
function switchSound(){
 soundOn=!soundOn;if(soundOn)enableAudio();$('volIcon').setAttribute('href',soundOn?'#volume':'#muted');
 $('sound').setAttribute('aria-pressed',String(soundOn));$('sound').setAttribute('aria-label',soundOn?'Mute sound':'Enable sound');
 if(!soundOn&&master)master.gain.setTargetAtTime(0,soundCtx.currentTime,.02)
}
function engineSound(rpm){
 if(!soundCtx||!soundOn)return;
 const t=soundCtx.currentTime,v=human.speed/55,rev=clamp(rpm+.035*sin(clock*29)*v);
 master.gain.setTargetAtTime((mode==='paused'||mode==='finished')?0:.044+.051*v,t,.04);
 osc.frequency.setTargetAtTime(36+rev*119,t,.055);low.frequency.setTargetAtTime(21+rev*60,t,.06);
 filter.frequency.setTargetAtTime(110+rev*360,t,.08);
 gainAir.gain.setTargetAtTime(v*(.58+abs(human.steer)*.42),t,.1)
}
function chime(hz,duration){if(!soundOn||!soundCtx)return;
 const o=soundCtx.createOscillator(),g=soundCtx.createGain(),t=soundCtx.currentTime;
 o.frequency.value=hz;g.gain.value=.06;g.gain.exponentialRampToValueAtTime(.0001,t+duration);o.connect(g);g.connect(soundCtx.destination);o.start();o.stop(t+duration)
}
function thump(){chime(76,.23)}
function nextCam(){camMode=(camMode+1)%3;msg(['Chase camera','High chase','Roof camera'][camMode],1.1)}
function enter(){
 if(mode==='grid')start();else if(mode==='finished')restart();else if(mode==='paused'){togglePause();if(mode==='grid')start()}
}
$('fx').onclick=()=>drawer($('drawer').hidden);$('closeFx').onclick=()=>drawer(false);
$('raw').onclick=()=>allFX(false);$('full').onclick=()=>allFX(true);
$('auto').onclick=$('pilot').onclick=()=>setAuto(!auto);
$('pause').onclick=togglePause;$('sound').onclick=switchSound;$('cam').onclick=nextCam;
$('start').onclick=start;$('toGrid').onclick=grid;$('restart').onclick=restart;$('continue').onclick=enter;
screen.addEventListener('pointerdown',()=>drawer(false));
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){clearInput();if(mode==='race'||mode==='countdown')togglePause();if(master)master.gain.setTargetAtTime(0,soundCtx.currentTime,.01)}
});
screen.addEventListener('webglcontextlost',e=>{e.preventDefault();loadError(new Error('Graphics context lost. Reload the page to restart.'))});
let previous=0,accumulator=0,uiTime=0,renderTime=0,sampled=0;
function adaptQuality(dt){
 if(dt>.118||dt<.003||mode!=='race'||elapsed<2)return;
 renderTime+=dt;sampled++;
 if(sampled<105)return;
 let avg=renderTime/sampled,scale=quality;
 if(avg>.029)scale=max(.61,quality*.845);else if(avg<.0177)scale=min(1,quality+.085);
 if(abs(scale-quality)>.03){quality=scale;resize()}
 sampled=0;renderTime=0
}
function loop(now){
 let dt=previous?clamp((now-previous)/1000,0,.12):.016;previous=now;
 if(mode!=='paused'&&mode!=='finished'){
  clock+=dt;adaptQuality(dt);
  if(flashTime>0){flashTime-=dt;if(flashTime<=0)$('notice').hidden=true}
  accumulator+=dt;
  while(accumulator>=.01){advance(.01);accumulator-=.01}
  drawScene(dt,clock);
 }else if(renderer.domElement.width!==loop.previousWidth||renderer.domElement.height!==loop.previousHeight){drawScene(0,clock)}
 loop.previousWidth=renderer.domElement.width;loop.previousHeight=renderer.domElement.height;
 uiTime+=dt;if(uiTime>.032){uiTime=0;updateHud()}
 requestAnimationFrame(loop)
}



// ---------- Stage selection and paint picker ----------
let busy=false,dialog='',returnToRace=false,rebinding='',working=null;
function pressed(id,yes){$(id).setAttribute('aria-pressed',String(yes))}
function isMobile(){return settings.device==='mobile'}
function keyLabel(code){
 return ({ShiftLeft:'L Shift',ShiftRight:'R Shift',ArrowLeft:'←',ArrowRight:'→',ArrowUp:'↑',ArrowDown:'↓',Minus:'−',Equal:'=',Period:'.',Comma:',',Semicolon:';',Slash:'/',Backslash:'\\',Quote:"'",BracketLeft:'[',BracketRight:']',Backquote:'`',CapsLock:'Caps'})[code]||code.replace(/^Key|^Digit/,'').replace('Numpad','Num ')
}
function paintVehicle(){
 cars[0].paint.color.set(paints[settings.paint]||paints[0]);
 paints.forEach((_,i)=>pressed('paint'+i,settings.paint===i))
}
function refreshMenu(){
 $('stageTag').textContent='STAGE 0'+(stageNum+1);
 $('trackName').textContent=course.name;
 $('facts').innerHTML=(LENGTH/1000).toFixed(2)+' km<i></i>'+course.terrain+'<i></i>'+course.level;
 $('game').style.setProperty('--accent',course.color);
 courses.forEach((item,i)=>{pressed('track'+i,i===stageNum);$('track'+i).lastElementChild.textContent=item.short});
 for(let type of ['race','trial','rush'])pressed(type,eventType===type);
 pressed('pc',!isMobile());pressed('mobile',isMobile());
 $('startText').textContent={race:'Start race',trial:'Start trial',rush:'Start rush'}[eventType];
 $('modeNote').textContent={race:'Beat three rivals. Drift to recharge nitro.',trial:ghostData.length?'Chase the ghost of your fastest run.':'Set a time to race your ghost next run.',rush:'Beat the clock. Each checkpoint adds time.'}[eventType];
 const k=settings.keys;
 $('howTo').textContent=isMobile()?(settings.touch.steering==='stick'?'Joystick':'Arrows')+'  ·  '+(settings.touch.gasAssist?'Auto gas':'Hold gas')+'  ·  Drift and nitro':(['gas','left','brake','right'].map(x=>keyLabel(k[x])).join(' '))+'   Drive     ·     '+keyLabel(k.drift)+'  Drift     ·     '+keyLabel(k.boost)+'  Nitro';
 $('screen').setAttribute('aria-label',course.name+' rally. '+$('howTo').textContent);
 for(const [id,key] of [['fx','effects'],['pilot','auto'],['cam','cam'],['raceMap','chart'],['sound','audio'],['pause','pause']])$(id).title=actions[key]+(isMobile()?'':' ('+keyLabel(k[key])+')');
 $('game').classList.toggle('mobile',isMobile());$('help').textContent='Auto drive follows the route while you compare effects.';
 shortcuts.forEach((k,i)=>{const code=Object.values(settings.keys).includes(k)?'':keyLabel(k);buttons[i].firstElementChild.textContent=code});
 paintVehicle()
}
function setCourse(i){
 if(busy||mode!=='grid'||i===stageNum||dialog)return;
 busy=true;$('start').disabled=true;$('stageTag').textContent='LOADING STAGE';drawer(false);
 requestAnimationFrame(()=>{try{
  buildStage(i);applyFx(!fx[0]);grid();saveSettings();drawScene(.016,clock)
 }catch(e){loadError(e)}finally{busy=false;$('start').disabled=false;previous=0}})
}
function setType(kind){if(!busy&&mode==='grid'&&!dialog){eventType=settings.type=kind;grid();saveSettings()}}
function chooseDevice(value){if(mode!=='grid'||dialog)return;settings.device=value;drawer(false);clearInput();saveSettings();stateUI();refreshMenu()}
function chartPath(canvas,track,large){
 const c=canvas.getContext('2d'),W=canvas.width,H=canvas.height,pts=[],margin=large?85:23;
 const start=track.map[120];
 let lo=Infinity,hi=-Infinity;
 for(let j=0;j<=track.length;j+=5){
  const p=track.map[j+120];lo=min(lo,p.x);hi=max(hi,p.x)
 }
 function point(s){
  let n=track.map[120+clamp(Math.round(s),0,track.length)];
  const u=(start.z-n.z)/(start.z-track.map[track.length+120].z);
  return [margin+u*(W-2*margin),H*(large?.23:.17)+((n.x-lo)/(hi-lo))*H*(large?.55:.66)]
 }
 c.clearRect(0,0,W,H);
 if(large){
  c.fillStyle='#0b1929';c.fillRect(0,0,W,H);c.strokeStyle='#c1ddff0f';c.lineWidth=1;
  for(let j=0;j<W;j+=40){c.beginPath();c.moveTo(j,0);c.lineTo(j,H);c.stroke();c.beginPath();c.moveTo(0,j);c.lineTo(W,j);c.stroke()}
  for(let yy=0;yy<H;yy+=16){
   c.beginPath();for(let x=0;x<W;x+=6)c.lineTo(x,yy+106*(noise(x*.004,yy*.006)-.48));c.strokeStyle='#bfe1ff0c';c.stroke()
  }
 }
 const draw=(l,r,w,col)=>{
  c.beginPath();c.lineWidth=w;c.strokeStyle=col;c.lineCap='round';c.lineJoin='round';
  for(let s=l;s<r;s+=4)c.lineTo(...point(s));
  c.lineTo(...point(r));c.stroke()
 };
 draw(0,track.length,large?31:13,'#52648166');draw(0,track.length,large?11:6,large?'#e4eef7':track.color);
 if(large){
  for(let [a,b] of track.ice)draw(a,b,11,'#91b0ff');
  if(human.s>0)draw(0,human.s,10,'#ff782f');
  for(let item of pads){
   let [x,y]=point(item.s);c.save();c.translate(x,y);c.rotate(PI*.25);c.fillStyle=item.used?'#508da0':'#28edff';c.fillRect(-9,-9,18,18);c.restore()
  }
  for(let [i,g] of gates.entries()){
   let [x,y]=point(g.s);c.fillStyle='#edf8ff';c.strokeStyle='#102842';c.lineWidth=5;c.fillRect(x-17,y-17,34,34);c.strokeRect(x-17,y-17,34,34);print(c,''+(i+1),x,y+1,24,'#0b1930','800')
  }
 }
 function round(s,col,r){let [x,y]=point(s);c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();c.strokeStyle='#fff';c.lineWidth=large?4:2.5;c.stroke()}
 round(0,'#0c2039',large?11:7);round(track.length,track.color,large?11:7);
 if(large){
  round(human.s,'#ff6019',16);
  for(let [word,s] of [['START',0],['FINISH',track.length]]){const [x,y]=point(s);print(c,word,x,y-51,27,'#f1faff','800')}
 }
}
function openChart(){
 if(dialog||busy)return;
 returnToRace=mode==='race'||mode==='countdown';if(returnToRace)togglePause();
 dialog='map';drawer(false);$('chart').hidden=false;$('mapTitle').textContent=course.name+'  /  '+(LENGTH/1000).toFixed(2)+' km';
 $('mapSub').textContent=course.intro;$('iceLegend').hidden=desert;
 $('stageNames').innerHTML=zones.map(([s,n])=>'<div><b>'+(s/1000).toFixed(2)+' km</b> '+n+'</div>').join('');
 $('bestLabel').textContent=({race:'Race',trial:'Time trial',rush:'Rush'}[eventType])+' best  '+(best?timeText(best):'—');
 $('chartReturn').textContent=returnToRace?'Resume':'Back';chartPath($('stagePlan'),course,true)
}
function closeMap(){
 $('chart').hidden=true;dialog='';if(returnToRace&&mode==='paused')togglePause();returnToRace=false
}
function pauseGuide(){
 const bind=(name)=>keyLabel(settings.keys[name]);
 const drive=isMobile()?[[settings.touch.steering==='stick'?'Joystick':'Arrows','Steer'],['Gas / Brake',settings.touch.gasAssist?'Auto gas on':'Hold'],['Drift / Nitro','Hold']]:
 [['Gas / Brake',bind('gas')+' / '+bind('brake')],['Steer',bind('left')+' / '+bind('right')],['Drift / Nitro',bind('drift')+' / '+bind('boost')],['Camera / Map',bind('cam')+' / '+bind('chart')]];
 $('details').innerHTML=drive.map(([name,key])=>'<div><span>'+name+'</span><strong>'+key+'</strong></div>').join('')+'<p class="sub">Drive over blue pads to gain speed. Drift to refill nitro.</p>'
}
function setupLobby(){
 for(let [i,track] of courses.entries()){
  chartPath($('thumb'+i),track,false);$('track'+i).onclick=()=>setCourse(i)
 }
 paints.forEach((color,i)=>{
  let el=document.createElement('button');el.id='paint'+i;el.className='swatch';el.style.background=color;
  el.title=paintNames[i] || color;el.setAttribute('aria-label',el.title);el.onclick=()=>{settings.paint=i;paintVehicle();saveSettings()};$('colors').append(el)
 });
 for(let key of ['race','trial','rush'])$(key).onclick=()=>setType(key);
 $('pc').onclick=()=>chooseDevice('pc');$('mobile').onclick=()=>chooseDevice('mobile');
 $('overview').onclick=$('raceMap').onclick=openChart;$('chartReturn').onclick=$('closeChart').onclick=closeMap;
 $('custom').onclick=$('editControls').onclick=$('adjust').onclick=openOptions;
}



// ---------- Keyboard and touch controls ----------
// Keyboard profiles and multi-pointer touch input. Changes are staged until Save.
const padNames=['left','right','gas','brake','drift','boost','stick'],padNodes={},keyNodes={},touchIds=new Map();
let stickInput=0,stickOwner=null,dragging=null,positionsUI={};
for(let a of padNames)padNodes[a]=$(a==='stick'?a:'pad'+a[0].toUpperCase()+a.slice(1));
function clearTouch(){
 for(let n of Object.values(padNodes))n.classList.remove('down','grab');
 $('knob').style.transform='';stickOwner=null;stickInput=0;touchIds.clear();dragging=null
}
function profile(){return working&&dialog==='arrange'?working.touch:settings.touch}
function orientation(){return innerWidth>innerHeight?'landscape':'portrait'}
function layoutKey(p){return orientation()+'-'+p.steering}
function layoutButtons(){
 const p=profile(),w=innerWidth,h=innerHeight,portrait=w<=h,edit=dialog==='arrange';
 const unit=clamp(min(w/(portrait?6.35:10.4),h/4.97)*p.scale,43,min(105,w/(portrait?5.7:8.8),h/3.9));
 const gap=clamp(unit*.14,7,13),margin=max(16,w*.025),lower=h-max(26,h*.046)-unit*.52;
 let pos={
  left:[margin+unit*.5,lower,unit,unit*1.1],
  right:[margin+unit*1.5+gap,lower,unit,unit*1.1],
  stick:[margin+unit*1.03,lower-unit*.49,unit*1.96,unit*1.96],
  gas:[w-margin-unit*.5,lower-unit*.09,unit,unit*1.22],
  brake:[w-margin-unit*1.5-gap,lower,unit,unit*1.05],
  boost:[w-margin-unit*.5,lower-unit*1.21-gap,unit,unit*.89],
  drift:[w-margin-unit*1.5-gap,lower-unit*1.04-gap,unit,unit*.89]
 };
 let stored=p.layouts[layoutKey(p)]||{};
 for(let [name,item] of Object.entries(pos)){
  let node=padNodes[name],shown=name==='stick'?p.steering==='stick':(name==='left'||name==='right')?p.steering==='arrows':true;
  node.hidden=!shown;
  if(!shown)continue;
  let [x,y,dx,dy]=item;
  if(stored[name]){x=stored[name][0]*w;y=stored[name][1]*h}
  if(p.mirror)x=w-x;
  y=clamp(y,(edit?86:86)+dy/2,h-dy/2-8);x=clamp(x,dx/2+8,w-dx/2-8);
  positionsUI[name]={x,y,dx,dy};
  Object.assign(node.style,{left:x+'px',top:y+'px',width:dx+'px',height:dy+'px'});
  node.style.fontSize=clamp(unit*.196,11,18)+'px'
 }
 $('touch').style.setProperty('--padAlpha',p.alpha);
 $('padGas').textContent=p.gasAssist?'Auto':'Gas';
 $('padGas').setAttribute('aria-label',p.gasAssist?'Auto accelerate on':'Accelerate');
}
function joystick(e){
 if(e.pointerId!==stickOwner)return;
 let box=positionsUI.stick,r=box.dx*.31,dx=clamp(e.clientX-box.x,-r,r),dy=clamp(e.clientY-box.y,-r*.55,r*.55);
 let f=dx/r;stickInput=abs(f)<.085?0:Math.sign(f)*(abs(f)-.085)/.915;
 $('knob').style.transform='translate('+dx+'px,'+dy+'px)'
}
function holdPad(e,name){
 const node=padNodes[name];
 if(node.hidden)return;
 if(dialog==='arrange'){
  e.preventDefault();if(dragging)return;
  let p=positionsUI[name];dragging={id:e.pointerId,name,x:e.clientX-p.x,y:e.clientY-p.y};
  node.classList.add('grab');node.setPointerCapture(e.pointerId);return
 }
 if(!isMobile()||dialog||!['race','countdown'].includes(mode))return;
 e.preventDefault();if(name==='stick'&&stickOwner!==null)return;
 node.setPointerCapture(e.pointerId);node.classList.add('down');
 if(auto)setAuto(false);
 touchIds.set(e.pointerId,name);
 if(name==='stick'){stickOwner=e.pointerId;joystick(e)}else padKeys[name]=true
}
function movePad(e,name){
 if(dialog==='arrange'&&dragging&&dragging.id===e.pointerId){
  const p=positionsUI[name];
  p.x=clamp(e.clientX-dragging.x,8+p.dx/2,innerWidth-8-p.dx/2);
  p.y=clamp(e.clientY-dragging.y,86+p.dy/2,innerHeight-10-p.dy/2);
  padNodes[name].style.left=p.x+'px';padNodes[name].style.top=p.y+'px';
 }else if(name==='stick'&&stickOwner===e.pointerId)joystick(e)
}
function release(e,name){
 const n=padNodes[name];
 if(dialog==='arrange'&&dragging&&dragging.id===e.pointerId){
  const p=positionsUI[name],opts=working.touch,k=layoutKey(opts);
  const overlap=padNames.some(a=>{
   const q=positionsUI[a];return a!==name&&!padNodes[a].hidden&&abs(p.x-q.x)<(p.dx+q.dx)*.43&&abs(p.y-q.y)<(p.dy+q.dy)*.43
  });
  if(!overlap){
   if(!opts.layouts[k])opts.layouts[k]={};opts.layouts[k][name]=[opts.mirror?1-p.x/innerWidth:p.x/innerWidth,p.y/innerHeight];
  }
  $('layoutNote').textContent=overlap?'Leave room between buttons':'Drag controls to move them';
  dragging=null;n.classList.remove('grab');layoutButtons();return
 }
 if(!touchIds.has(e.pointerId))return;
 touchIds.delete(e.pointerId);
 if(name==='stick'&&stickOwner===e.pointerId){stickOwner=null;stickInput=0;$('knob').style.transform=''}
 if(![...touchIds.values()].includes(name)){padKeys[name]=false;n.classList.remove('down')}
}
function displayOptions(){
 const pc=working.device==='pc',t=working.touch;
 $('keysPanel').hidden=!pc;$('touchPanel').hidden=pc;
 pressed('choosePC',pc);pressed('chooseMobile',!pc);
 pressed('joystick',t.steering==='stick');pressed('arrows',t.steering==='arrows');
 for(const [field,id] of [['scale','size'],['alpha','alpha'],['sense','sense']]){
  $(id+'Slider').value=Math.round(t[field]*100);$(id+'Value').textContent=Math.round(t[field]*100)+'%'
 }
 for(const [field,id] of [['mirror','flip'],['gasAssist','autoGas']])$(id).setAttribute('aria-checked',String(t[field]));
 for(let [k,b] of Object.entries(keyNodes)){
  b.classList.toggle('active',k===rebinding);b.lastElementChild.textContent=k===rebinding?'…':keyLabel(working.keys[k]);
  b.setAttribute('aria-label',actions[k]+' '+keyLabel(working.keys[k]))
 }
 $('keyTip').textContent=rebinding?'Press a key for '+actions[rebinding].toLowerCase()+'. Esc cancels.':'Select an action, then press a key. Reusing a key swaps actions.'
}
function openOptions(){
 if(dialog||busy)return;
 drawer(false);clearInput();working=JSON.parse(JSON.stringify(settings));rebinding='';dialog='settings';
 $('config').hidden=false;$('settingsCard').scrollTop=0;displayOptions()
}
function closeOptions(save){
 if(save){
  settings.device=working.device;settings.keys=working.keys;settings.touch=working.touch;
  const stored=saveSettings();if(mode==='grid')msg(stored?'Controls saved':'Controls set for this session',1.15)
 }
 rebinding='';working=null;dialog='';$('config').hidden=true;clearInput();refreshMenu();stateUI();if(mode==='paused')pauseGuide()
}
function layoutEdit(on){
 clearInput();dialog=on?'arrange':'settings';$('config').hidden=on;$('arranging').hidden=!on;
 $('layoutNote').textContent='Drag controls to move them';
 $('game').classList.toggle('reposition',on);$('touch').hidden=!on;
 layoutButtons();if(!on)displayOptions()
}
function assignKey(k){
 if(!rebinding)return;
 if(k==='Escape'){rebinding='';displayOptions();return}
 if(!/^(Key[A-Z]|Digit[0-9]|Arrow(Left|Right|Up|Down)|Shift(Left|Right)|Space|Numpad[0-9]|Bracket(Left|Right)|Semicolon|Quote|Period|Comma|Slash|Backslash|Backquote|Minus|Equal)$/.test(k)){
  $('keyTip').textContent='Choose a letter, number, arrow, Shift, Space or punctuation key.';return
 }
 const was=working.keys[rebinding],other=Object.keys(working.keys).find(a=>working.keys[a]===k);
 if(other)working.keys[other]=was;
 working.keys[rebinding]=k;rebinding='';displayOptions()
}
function keyDown(e){
 if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
 const k=e.code,action=Object.keys(settings.keys).find(a=>settings.keys[a]===k);
 if(dialog==='settings'){
  if(rebinding){e.preventDefault();if(!e.repeat)assignKey(k)}
  else if(k==='Escape'){e.preventDefault();closeOptions(false)}
  return
 }
 if(dialog==='arrange'){if(k==='Escape')layoutEdit(false);return}
 if(dialog==='map'){if(k==='Escape'||action==='chart'){e.preventDefault();if(!e.repeat)closeMap()}return}
 if((k==='Space'||k==='Enter')&&e.target?.tagName==='BUTTON'&&e.target.matches(':focus-visible'))return;
 if(action||['Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter','Escape'].includes(k))e.preventDefault();
 if(e.repeat||busy)return;
 if(k==='Escape'||action==='pause'){
  if(!$('drawer').hidden)drawer(false);else togglePause();return
 }
 if(k==='Enter'){enter();return}
 if(action==='restart'){restart();return}
 if(mode==='paused'||mode==='finished')return;
 if(action==='effects'){drawer($('drawer').hidden);return}
 if(action==='chart'){openChart();return}
 if(action==='cam'&&mode!=='grid')nextCam();
 if(action==='audio')switchSound();
 if(action==='auto')setAuto(!auto);
 if(action==='compare')compare();
 const index=shortcuts.indexOf(k);if(index>=0&&!action)toggle(index);
 const move=action||Object.keys(alternate).find(a=>settings.keys[a]===defaults[a]&&alternate[a]===k);
 if(['left','right','gas','brake','drift','boost'].includes(move)){
  if(auto)setAuto(false);
  if(mode==='grid'&&move==='gas')start();
  keys[k]=true
 }
}
function connectControls(){
 for(let [name,n] of Object.entries(padNodes)){
  n.onpointerdown=e=>holdPad(e,name);n.onpointermove=e=>movePad(e,name);
  n.onpointerup=n.onpointercancel=n.onlostpointercapture=e=>release(e,name);
  n.oncontextmenu=e=>e.preventDefault()
 }
 for(let [k,title] of Object.entries(actions)){
  const b=document.createElement('button');b.className='binder';b.innerHTML='<span>'+title+'</span><kbd></kbd>';
  b.onclick=()=>{rebinding=rebinding===k?'':k;displayOptions()};$('keyGrid').append(b);keyNodes[k]=b
 }
 for(let [id,value] of [['choosePC','pc'],['chooseMobile','mobile']])$(id).onclick=()=>{working.device=value;rebinding='';displayOptions()};
 for(let [id,style] of [['joystick','stick'],['arrows','arrows']])$(id).onclick=()=>{working.touch.steering=style;displayOptions()};
 for(let [k,id] of [['mirror','flip'],['gasAssist','autoGas']])$(id).onclick=()=>{working.touch[k]=!working.touch[k];displayOptions()};
 for(let [k,id] of [['scale','size'],['alpha','alpha'],['sense','sense']])$(id+'Slider').oninput=e=>{working.touch[k]=Number(e.target.value)/100;$(id+'Value').textContent=e.target.value+'%'};
 $('arrange').onclick=()=>layoutEdit(true);$('arranged').onclick=()=>layoutEdit(false);
 $('defaultPos').onclick=()=>{clearInput();delete working.touch.layouts[layoutKey(working.touch)];layoutButtons()};
 $('resetSettings').onclick=()=>{rebinding='';if(working.device==='pc')working.keys={...defaults};else working.touch=defaultTouch();displayOptions()};
 $('saveSettings').onclick=()=>closeOptions(true);$('cancelSettings').onclick=()=>closeOptions(false);
 document.addEventListener('click',e=>{if(e.detail>0&&e.target.closest('button'))e.target.closest('button').blur()});
 addEventListener('keydown',keyDown);addEventListener('keyup',e=>{keys[e.code]=false});
 addEventListener('blur',clearInput);
 addEventListener('resize',()=>{clearInput();layoutButtons()})
}
connectControls();setupLobby();buildStage(stageNum);
grid();applyFx();drawScene(.016,0);$('loading').hidden=true;requestAnimationFrame(loop);

}
requestAnimationFrame(()=>{try{boot()}catch(e){loadError(e)}})
