const finishes = {
  violet: {name: 'Twilight violet', accent: '#c4a8ff', filter: 'none'},
  silver: {name: 'Lunar silver', accent: '#c9d8eb', filter: 'grayscale(1) brightness(1.3)'},
  teal: {name: 'Deep teal', accent: '#8ce2db', filter: 'grayscale(1) sepia(1) hue-rotate(125deg) saturate(1.6)'}
};
document.querySelectorAll('[data-color]').forEach(button => {
  button.addEventListener('click', () => {
    const finish = finishes[button.dataset.color];
    document.documentElement.style.setProperty('--accent', finish.accent);
    document.documentElement.style.setProperty('--filter', finish.filter);
    document.querySelector('#finish').textContent = finish.name;
    const orderFinish = document.querySelector('#reserve select[name=finish]');
    if (orderFinish) orderFinish.value = finish.name;
    document.querySelectorAll('[data-color]').forEach(item =>
      item.setAttribute('aria-pressed', String(item === button)));
  });
});
const menu = document.querySelector('#menu');
const nav = document.querySelector('#nav');
menu.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  menu.setAttribute('aria-expanded', String(open));
});
nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
  nav.classList.remove('open');
  menu.setAttribute('aria-expanded', 'false');
}));


const sections = document.querySelectorAll('.panel');
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, {threshold: 0.08});
  sections.forEach(section => { section.classList.add('reveal'); observer.observe(section); });
}
const viewer = document.querySelector('#viewer');
const viewport = document.querySelector('.viewport');
let studio;
document.querySelector('#open3d').addEventListener('click', () => {
  viewer.showModal();
  if (!studio) studio = createStudio(viewport);
  if (studio) { studio.resize(); studio.start(); }
});
document.querySelector('#close3d').addEventListener('click', () => viewer.close());
viewer.addEventListener('close', () => studio?.stop());
document.querySelector('#reset3d').addEventListener('click', () => studio?.reset());
document.querySelector('#reserve').addEventListener('submit', e => {
  e.preventDefault();
  document.querySelector('#confirmation').textContent = 'Demo reservation confirmed. No order was sent or payment taken.';
});

function createStudio(host, passive = false, displayMode = false) {
  if (!window.THREE) { if (!passive) host.textContent = '3D library could not load.'; return null; }
  const T = THREE;
  let renderer;
  try { renderer = new T.WebGLRenderer({antialias:true, alpha:true}); }
  catch { if (!passive) host.textContent = 'WebGL is unavailable in this browser.'; return null; }


  renderer.setPixelRatio(Math.min(devicePixelRatio, passive ? 1.4 : 2));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.77;
  host.appendChild(renderer.domElement);
  const scene = new T.Scene();
  // A procedural studio environment supplies broad reflections to glass and metal.
  {
    const room = new T.Scene();
    room.background = new T.Color(0x34313e);
    function panel(w,h,color,intensity,x,y,z) {
      const material = new T.MeshBasicMaterial({color,side:T.DoubleSide});
      material.color.multiplyScalar(intensity);
      const item = new T.Mesh(new T.PlaneGeometry(w,h),material);
      item.position.set(x,y,z); item.lookAt(0,0,0); room.add(item);
    }
    panel(4,10,0xffffff,4, -5,3,4);
    panel(2,8,0xb8b1ff,3, 5,1,1);
    panel(7,3,0xffffff,3, 0,6,0);
    panel(2,7,0x9edfff,2, 1,-2,-5);
    const pmrem = new T.PMREMGenerator(renderer);
    const environment = pmrem.fromScene(room,.035);
    scene.environment = environment.texture;
    scene.environmentIntensity = 1.15;
    room.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
    pmrem.dispose();
  }
  const camera = new T.PerspectiveCamera(34,1,0.1,100);
  camera.position.set(0,0,8.2);
  scene.add(new T.HemisphereLight(0xe8e2ff,0x554565,2.1));
  function light(color, intensity, x,y,z) {
    const l = new T.DirectionalLight(color,intensity);
    l.position.set(x,y,z); scene.add(l);
  }
  light(0xffffff,3,3,5,5); light(0xb8a0ff,2,-4,2,-2); light(0x9befff,1,2,-3,-4);
  const phone = new T.Group();
  scene.add(phone);
  function rounded(w,h,r) {
    const s = new T.Shape(), x=-w/2, y=-h/2;
    s.moveTo(x+r,y); s.lineTo(x+w-r,y); s.quadraticCurveTo(x+w,y,x+w,y+r);
    s.lineTo(x+w,y+h-r); s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
    s.lineTo(x+r,y+h); s.quadraticCurveTo(x,y+h,x,y+h-r);
    s.lineTo(x,y+r); s.quadraticCurveTo(x,y,x+r,y); return s;
  }
  function mesh(geometry, material, parent=phone) {
    const m = new T.Mesh(geometry,material); parent.add(m); return m;
  }
  const frameMat = new T.MeshStandardMaterial({color:0x77658d,metalness:.92,roughness:.19});
  const backMat = new T.MeshPhysicalMaterial({color:0x8065ae,metalness:.26,roughness:.32,clearcoat:1,clearcoatRoughness:.14});
  // Fine satin texture gives the back glass a subtle micro-rough finish.
  const satin=document.createElement('canvas');satin.width=128;satin.height=128;
  const satinCtx=satin.getContext('2d'), pixels=satinCtx.createImageData(128,128);
  let seed=17;
  for(let i=0;i<pixels.data.length;i+=4){
    seed=(seed*16807)%2147483647;
    const v=190+(seed%40);
    pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=v;pixels.data[i+3]=255;
  }
  satinCtx.putImageData(pixels,0,0);
  const satinMap=new T.CanvasTexture(satin);
  satinMap.wrapS=satinMap.wrapT=T.RepeatWrapping;satinMap.repeat.set(6,12);
  backMat.roughnessMap=satinMap;
  const body = mesh(new T.ExtrudeGeometry(rounded(1.65,3.45,.24),{
    depth:.13,bevelEnabled:true,bevelThickness:.035,bevelSize:.025,bevelSegments:5,curveSegments:24
  }),frameMat);
  body.position.z=-.065;
  function face(w,h,r,mat,z) {
    const m=mesh(new T.ShapeGeometry(rounded(w,h,r),32),mat); m.position.z=z; return m;
  }
  face(1.62,3.42,.23,backMat,.103);
  // A soft reflection travels across the back glass in the design presentation.
  let glassSweep=null;
  if (host.closest('.mini-stage')) {
    glassSweep=new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      uniforms:{phase:{value:-1}},
      vertexShader:`
        varying vec2 localPos;
        void main(){
          localPos=position.xy;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
        }`,
      fragmentShader:`
        uniform float phase;
        varying vec2 localPos;
        void main(){
          float d=localPos.x+localPos.y*.34-phase;
          float soft=exp(-d*d*3.8);
          float line=exp(-d*d*170.0);
          gl_FragColor=vec4(.83,.88,1.0,soft*.15+line*.10);
        }`
    });
    face(1.60,3.40,.23,glassSweep,.108);
  }
  const island = mesh(new T.ExtrudeGeometry(rounded(.99,.99,.19),{
    depth:.045,bevelEnabled:true,bevelThickness:.016,bevelSize:.015,bevelSegments:4
  }),backMat);
  island.position.set(-.26,1.12,.105);
  const ringMat = new T.MeshStandardMaterial({color:0xb4a8c0,metalness:.82,roughness:.24});
  const darkMetal = new T.MeshStandardMaterial({color:0x24212c,metalness:.65,roughness:.3});
  const glassMat = new T.MeshPhysicalMaterial({color:0x111626,metalness:.3,roughness:.075,clearcoat:1,clearcoatRoughness:.04});
  const coating = new T.MeshPhysicalMaterial({color:0x354c83,metalness:.55,roughness:.12,clearcoat:1});
  const violetCoat = new T.MeshStandardMaterial({color:0x71549d,metalness:.65,roughness:.2});
  function disc(radius, depth, mat, x, y, z) {
    const m=mesh(new T.CylinderGeometry(radius,radius,depth,64),mat);
    m.rotation.x=Math.PI/2; m.position.set(x,y,z); return m;
  }
  function lensRing(radius, thickness, mat, x,y,z) {
    const m=mesh(new T.TorusGeometry(radius,thickness,12,64),mat);
    m.position.set(x,y,z); return m;
  }
  const lensHighlights=[];
  [[-.51,1.36],[-.51,.89],[-.04,1.10]].forEach(([x,y],index) => {
    const highlightMat=ringMat.clone();lensHighlights.push(highlightMat);
    disc(.215,.025,darkMetal,x,y,.173);
    disc(.202,.055,highlightMat,x,y,.202);
    lensRing(.193,.008,highlightMat,x,y,.23);
    lensRing(.181,.007,darkMetal,x,y,.233);
    disc(.171,.012,darkMetal,x,y,.232);
    const lens=mesh(new T.SphereGeometry(.158,48,24),glassMat);
    lens.scale.z=.15; lens.position.set(x,y,.238);
    disc(.087,.004,coating,x,y,.261);
    lensRing(.091,.005,violetCoat,x,y,.262);
    disc(.052,.004,glassMat,x,y,.265);
    lensRing(.042,.003,coating,x,y,.269);
    const glint=mesh(new T.SphereGeometry(.025,20,12),new T.MeshBasicMaterial({color:0x849bd8,transparent:true,opacity:.7}));
    glint.scale.set(1,.38,.12); glint.position.set(x-.055,y+.072,.262);
    glint.rotation.z=-.55;
  });
  disc(.064,.012,ringMat,-.03,1.47,.17);
  const flash=mesh(new T.SphereGeometry(.052,24,12),new T.MeshPhysicalMaterial({color:0xffe9cb,roughness:.35,clearcoat:.6}));
  flash.scale.z=.22; flash.position.set(-.03,1.47,.182);
  disc(.019,.008,darkMetal,-.03,.82,.174);
  function labelTexture() {
    const c=document.createElement('canvas'); c.width=512; c.height=1024;
    const ctx=c.getContext('2d'); ctx.fillStyle='#e6dafa'; ctx.textAlign='center';
    ctx.font='bold 46px sans-serif'; ctx.fillText('Λ',256,750);
    ctx.font='20px sans-serif'; ctx.fillText('VEYRA',256,784);
    return new T.CanvasTexture(c);
  }
  const label=mesh(new T.PlaneGeometry(1.5,3.2),new T.MeshBasicMaterial({map:labelTexture(),transparent:true,depthWrite:false}));
  label.position.z=.106;
  const c=document.createElement('canvas'); c.width=512; c.height=1024;
  const ctx=c.getContext('2d');
  // Animated artwork is drawn directly onto the model's front glass.
  function drawDisplay(theme='aurora', time=0) {
    const palettes={
      aurora:['#100c23','#43267b','#b982ed','#e0b7ff','#302057'],
      ocean:['#061525','#075574','#23a9b8','#a2eee1','#123b65'],
      sunset:['#250e24','#a33c60','#ff9466','#ffd3a4','#60264d']
    };
    const p=palettes[theme] || palettes.aurora;
    const drift=Math.sin(time*.00065)*35;
    const base=ctx.createLinearGradient(0,0,512,1024);
    base.addColorStop(0,p[0]);base.addColorStop(.55,p[1]);base.addColorStop(1,p[0]);
    ctx.fillStyle=base;ctx.fillRect(0,0,512,1024);
    for(let n=0;n<6;n++){
      ctx.beginPath();ctx.moveTo(-110,290+n*105+drift);
      ctx.bezierCurveTo(150,-100+n*120,620,160+n*100+drift,600,520+n*110);
      ctx.bezierCurveTo(410,320+n*100,80,440+n*105,-110,570+n*110);
      ctx.closePath();
      const g=ctx.createLinearGradient(0,120+n*85,430,530+n*80);
      g.addColorStop(0,p[0]);g.addColorStop(.34,p[2]);g.addColorStop(.45,p[3]);
      g.addColorStop(.6,p[2]);g.addColorStop(1,p[4]);
      ctx.fillStyle=g;ctx.fill();ctx.strokeStyle=p[3];ctx.globalAlpha=.3;ctx.lineWidth=1.5;ctx.stroke();ctx.globalAlpha=1;
    }
    ctx.textAlign='center';ctx.fillStyle='rgba(255,255,255,.9)';
    ctx.font='24px system-ui';ctx.fillText('Tuesday, September 8',256,210);
    ctx.font='300 90px system-ui';ctx.fillText('09:41',256,298);
    ctx.fillStyle='#090911';ctx.beginPath();ctx.roundRect(190,22,132,28,14);ctx.fill();
    ctx.fillStyle='#233251';ctx.beginPath();ctx.arc(300,36,6,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='rgba(255,255,255,.7)';ctx.beginPath();ctx.roundRect(190,994,132,5,3);ctx.fill();
  }
  drawDisplay();
  const screenTex=new T.CanvasTexture(c); screenTex.colorSpace=T.SRGBColorSpace;
  const screen=face(1.55,3.34,.21,new T.MeshBasicMaterial({map:screenTex}),-.104);
  screen.rotation.y=Math.PI;
  // Shape geometry UVs are in world coordinates, so normalize them for the display.
  const uv=screen.geometry.attributes.uv, pos=screen.geometry.attributes.position;
  for(let i=0;i<uv.count;i++) uv.setXY(i,pos.getX(i)/1.55+.5,pos.getY(i)/3.34+.5);
  uv.needsUpdate=true;
  // Glass-to-frame seals follow the rounded outline on both faces.
  const sealMat=new T.MeshStandardMaterial({color:0x24212c,roughness:.5,metalness:.18});
  function perimeter(w,h,r,z,thickness,material) {
    const points=rounded(w,h,r).getPoints(64);
    if(points[0].distanceTo(points[points.length-1])<.0001) points.pop();
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(p.x,p.y,z)),true);
    return mesh(new T.TubeGeometry(path,240,thickness,8,true),material);
  }
  perimeter(1.635,3.435,.235,.101,.009,sealMat);
  perimeter(1.63,3.43,.23,-.101,.011,sealMat);
  // Narrow insulating breaks in the machined side rails.
  const insulator=new T.MeshStandardMaterial({color:0x4e4758,roughness:.72});
  [-1,1].forEach(side=>{
    [-1.28,1.28].forEach(y=>{
      const band=mesh(new T.BoxGeometry(.014,.025,.145),insulator);
      band.position.set(side*.846,y,0);
    });
  });
  [-1,1].forEach(side=>{
    const band=mesh(new T.BoxGeometry(.026,.014,.145),insulator);
    band.position.set(side*.54,1.747,0);
  });
  // Front sensor island and a small optical element sit above the display.
  const frontBlack=new T.MeshPhysicalMaterial({color:0x080911,roughness:.16,clearcoat:1});
  const frontIsland=mesh(new T.ShapeGeometry(rounded(.43,.105,.052),32),frontBlack);
  frontIsland.rotation.y=Math.PI;frontIsland.position.set(0,1.53,-.109);
  const frontLens=mesh(new T.SphereGeometry(.036,24,12),coating);
  frontLens.scale.z=.18;frontLens.position.set(-.145,1.53,-.113);
  const ear=mesh(new T.ShapeGeometry(rounded(.32,.018,.009),24),frontBlack);
  ear.rotation.y=Math.PI;ear.position.set(0,1.672,-.108);
  // A flush SIM tray on the left rail with a small eject pin.
  const tray=mesh(new T.ShapeGeometry(rounded(.075,.47,.035),32),sealMat);
  tray.rotation.y=-Math.PI/2;tray.position.set(-.849,-.45,0);
  const trayFace=mesh(new T.ShapeGeometry(rounded(.062,.445,.03),32),frameMat);
  trayFace.rotation.y=-Math.PI/2;trayFace.position.set(-.851,-.45,0);
  const eject=mesh(new T.SphereGeometry(.013,16,8),sealMat);
  eject.scale.x=.18;eject.position.set(-.854,-.62,0);
  // Recessed gaskets and softly bevelled metal keys on the frame.
  function sideKey(side, y, length) {
    const gasket=mesh(new T.ExtrudeGeometry(rounded(.093,length+.035,.043),{
      depth:.012,bevelEnabled:true,bevelSize:.008,bevelThickness:.006,bevelSegments:3
    }),darkMetal);
    gasket.rotation.y=side*Math.PI/2;
    gasket.position.set(side*.842,y,0);
    const key=mesh(new T.ExtrudeGeometry(rounded(.066,length,.031),{
      depth:.022,bevelEnabled:true,bevelSize:.008,bevelThickness:.007,bevelSegments:4
    }),ringMat);
    key.rotation.y=side*Math.PI/2;
    key.position.set(side*.854,y,0);
  }
  sideKey(1,.57,.38); // Power
  sideKey(-1,.73,.24); // Volume up
  sideKey(-1,.40,.24); // Volume down
  // Bottom edge: USB-C socket, inner tongue, speaker perforations and microphone.
  function bottomPlate(w,h,r,mat,x,y,z) {
    const m=mesh(new T.ShapeGeometry(rounded(w,h,r),24),mat);
    m.rotation.x=Math.PI/2;
    m.position.set(x,y,z);
    return m;
  }
  const socketDark=new T.MeshStandardMaterial({color:0x101015,roughness:.72,side:T.DoubleSide});
  const socketRim=new T.MeshStandardMaterial({color:0xaaa4b2,metalness:.8,roughness:.28,side:T.DoubleSide});
  bottomPlate(.31,.103,.047,socketRim,0,-1.752,0);
  bottomPlate(.274,.078,.037,socketDark,0,-1.754,0);
  bottomPlate(.18,.019,.009,socketRim,0,-1.756,0);
  for(let i=0;i<6;i++) {
    const hole=mesh(new T.CylinderGeometry(.027,.027,.008,24),socketDark);
    hole.position.set(.28+i*.073,-1.752,0);
  }
  const mic=mesh(new T.CylinderGeometry(.024,.024,.008,24),socketDark);
  mic.position.set(-.43,-1.752,0);
  [-.23,.23].forEach(x=>{
    const screw=mesh(new T.CylinderGeometry(.023,.023,.009,24),socketRim);
    screw.position.set(x,-1.753,0);
    bottomPlate(.027,.006,.003,socketDark,x,-1.759,0);
  });
  {
    scene.traverse(object => {
      if (object.isLight) object.intensity *= .72;
      if (object.isMesh) {
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach(material => {
          if ('envMapIntensity' in material) material.envMapIntensity = .55;
        });
      }
    });
  }
  let x=-.12,y=-.4,tx=x,ty=y,scale=1,active=false,frame=0,drag=false,px=0,py=0;
  function reset(){tx=-.12;ty=-.4;scale=1;}
  let externalPose = null;
  if (!passive) {
  host.addEventListener('pointerdown',e=>{drag=true;px=e.clientX;py=e.clientY;host.setPointerCapture(e.pointerId);});
  host.addEventListener('pointermove',e=>{
    if(!drag)return;
    ty+=(e.clientX-px)*.012; tx=Math.max(-1.1,Math.min(1.1,tx+(e.clientY-py)*.009));
    px=e.clientX;py=e.clientY;
  });
  ['pointerup','pointercancel','lostpointercapture'].forEach(t=>host.addEventListener(t,()=>drag=false));
  host.addEventListener('wheel',e=>{e.preventDefault();scale=Math.max(.75,Math.min(1.5,scale-e.deltaY*.001));},{passive:false});
  host.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();
    if(e.key==='ArrowLeft')ty-=.2;if(e.key==='ArrowRight')ty+=.2;
    if(e.key==='ArrowUp')tx=Math.max(-1.1,tx-.15);if(e.key==='ArrowDown')tx=Math.min(1.1,tx+.15);
  });
  }
  let lastWidth=0,lastHeight=0;
  function resize(){
    const w=host.clientWidth,h=host.clientHeight;
    if(!w||!h||(w===lastWidth && h===lastHeight))return;
    lastWidth=w;lastHeight=h;
    renderer.setSize(w,h,false);
    camera.aspect=w/h;camera.updateProjectionMatrix();
    camera.position.z=camera.aspect<.8 ? 10 : 8.2;
  }
  new ResizeObserver(resize).observe(host);
  let frameCallback=null,shownScale=1,shownX=0,shownY=0;
  function render(){
    if(!active)return;
    const color=document.querySelector('[data-color][aria-pressed="true"]')?.dataset.color;
    const colors={violet:0x8065ae,silver:0xb8c4d1,teal:0x287e7c};
    backMat.color.lerp(new T.Color(colors[color]||colors.violet),.10);
    if(glassSweep) {
      const now=performance.now();
      if(render.lastFinish && render.lastFinish!==color) render.sweepStart=now;
      render.lastFinish=color;
      const elapsed=render.sweepStart ? Math.min(1,(now-render.sweepStart)/950) : 1;
      const sweep=elapsed<1 ? elapsed : (externalPose?.sweep || 0);
      glassSweep.uniforms.phase.value=-2.1+sweep*4.2;
    }
    frameMat.color.copy(backMat.color);
    if (externalPose) { tx=externalPose.x; ty=externalPose.y; scale=externalPose.scale; }
    x+=(tx-x)*.12;y+=(ty-y)*.12;
    shownScale+=(scale-shownScale)*.16;
    shownX+=((externalPose?.offsetX || 0)-shownX)*.16;
    shownY+=((externalPose?.offsetY || 0)-shownY)*.16;
    phone.rotation.set(x,y,0);phone.scale.setScalar(shownScale);
    phone.position.set(shownX,shownY,0);
    if (displayMode) {
      const theme=document.querySelector('.display-stage')?.dataset.theme || 'aurora';
      const now=performance.now();
      if (!render.lastTextureTime || now-render.lastTextureTime>32) {
        drawDisplay(theme,now);screenTex.needsUpdate=true;render.lastTextureTime=now;
      }
    }
    const cameraPin=host.closest('.camera-pin');
    if(cameraPin) {
      const selected={main:0,wide:1,tele:2}[cameraPin.dataset.activeLens];
      lensHighlights.forEach((material,index)=>{
        const target=index===selected ? .42 : 0;
        material.emissive.setHex(0x9a70ff);
        material.emissiveIntensity+=(target-material.emissiveIntensity)*.12;
      });
    }
    renderer.render(scene,camera);
    if (frameCallback) {
      const project=(x,y,z)=>{
        phone.updateWorldMatrix(true,false);camera.updateMatrixWorld();
        const point=phone.localToWorld(new T.Vector3(x,y,z)).project(camera);
        return {x:(point.x+1)/2,y:(1-point.y)/2};
      };
      frameCallback(project);
    }
    frame=requestAnimationFrame(render);
  }
  return {resize,reset,onFrame(fn){frameCallback=fn;},zoomBy(delta){scale=Math.max(.75,Math.min(1.7,scale+delta));},viewSide(side){tx=0;ty=side === "front" ? Math.PI : side === "edge" ? Math.PI/2 : -.4;scale=1;},setPose(pose){externalPose=pose;},start(){if(!active){active=true;render();}},stop(){active=false;cancelAnimationFrame(frame);}};
}



const introSequence = document.querySelector('#intro-sequence');
if (introSequence) {
  introSequence.classList.add('play');
  setTimeout(() => introSequence.classList.remove('play'), 1850);
}
const progressBar = document.querySelector('.reading-progress');
const heroStage = document.querySelector('.stage');
let scrollFrame = false;
function updateScrollEffects() {
  const available = document.documentElement.scrollHeight - innerHeight;
  if (progressBar) progressBar.style.transform = 'scaleX(' + (available > 0 ? scrollY / available : 0) + ')';
  if (heroStage) heroStage.style.setProperty('--phone-scroll', Math.min(scrollY * .18, 90) + 'px');
  scrollFrame = false;
}
addEventListener('scroll', () => {
  if (!scrollFrame) { scrollFrame = true; requestAnimationFrame(updateScrollEffects); }
}, {passive:true});
addEventListener('resize', updateScrollEffects);
updateScrollEffects();


if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
  const hero = document.querySelector('.hero');
  let pointerFrame = 0, pointerEvent;
  hero.addEventListener('pointermove', e => {
    pointerEvent = e;
    if (pointerFrame) return;
    pointerFrame = requestAnimationFrame(() => {
      const r = hero.getBoundingClientRect();
      const x = (pointerEvent.clientX - r.left) / r.width;
      const y = (pointerEvent.clientY - r.top) / r.height;
      hero.style.setProperty('--cursor-x', x * 100 + '%');
      hero.style.setProperty('--cursor-y', y * 100 + '%');
      hero.style.setProperty('--tilt', ((x - .5) * 7) + 'deg');
      hero.classList.add('cursor-active');
      pointerFrame = 0;
    });
  });
  hero.addEventListener('pointerleave', () => {
    if (pointerFrame) cancelAnimationFrame(pointerFrame);
    pointerFrame = 0;
    hero.classList.remove('cursor-active');
    hero.style.setProperty('--tilt', '0deg');
  });
  document.querySelectorAll('.spec-grid div').forEach(card => {
    card.addEventListener('pointermove', e => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--spot-x', (e.clientX - r.left) + 'px');
      card.style.setProperty('--spot-y', (e.clientY - r.top) + 'px');
    });
  });
  document.querySelectorAll('.button,.nav-cta').forEach(button => {
    button.addEventListener('pointermove', e => {
      const r = button.getBoundingClientRect();
      button.style.setProperty('--mag-x', ((e.clientX - r.left - r.width / 2) * .12) + 'px');
      button.style.setProperty('--mag-y', ((e.clientY - r.top - r.height / 2) * .18) + 'px');
    });
    button.addEventListener('pointerleave', () => {
      button.style.setProperty('--mag-x', '0px');
      button.style.setProperty('--mag-y', '0px');
    });
  });
}



const story = document.querySelector('.product-story');
if (story) {
  const pin = story.querySelector('.story-pin');
  const phone = story.querySelector('.story-phone');
  const macro = story.querySelector('.story-macro');
  const chapters = [...story.querySelectorAll('.story-chapter')];
  const counter = story.querySelector('.story-index');
  let chapter = 0, pending = false;
  function smoothStep(a,b,x) {
    const t = Math.max(0,Math.min(1,(x-a)/(b-a)));
    return t*t*(3-2*t);
  }
  function updateStory() {
    const rect = story.getBoundingClientRect();
    const travel = story.offsetHeight - pin.offsetHeight;
    const progress = Math.max(0,Math.min(1,-rect.top / Math.max(1,travel)));
    pin.style.setProperty('--story-progress',progress);
    const closeup = smoothStep(.22,.43,progress) * (1-smoothStep(.60,.79,progress));
    const finale = smoothStep(.63,1,progress);
    phone.style.transform = 'translate3d(' + (-22*closeup + 16*finale) + 'px,0,0) rotate(' + (-14+22*progress) + 'deg) scale(' + (1+1.1*closeup-.12*finale) + ')';
    phone.style.opacity = String(1-closeup);
    macro.style.opacity = String(closeup);
    macro.style.transform = 'scale(' + (.7+.3*closeup) + ') rotate(' + (-12+12*closeup) + 'deg)';
    const next = progress < .33 ? 0 : progress < .70 ? 1 : 2;
    if (next !== chapter) {
      chapters[chapter].classList.remove('active');
      chapters[next].classList.add('active');
      counter.textContent = '0' + (next+1) + ' / 03';
      chapter = next;
    }
    pending = false;
  }
  function scheduleStory() {
    if (!pending) { pending = true; requestAnimationFrame(updateStory); }
  }
  addEventListener('scroll',scheduleStory,{passive:true});
  addEventListener('resize',scheduleStory);
  updateStory();
}


/* Live product renders. The static artwork remains available without WebGL. */
function mountProductRender(container, mode) {
  if (!container || !window.THREE) return;
  let render=null, surface=null, visible=false;
  function pose() {
    if (!render) return;
    if (mode === 'story') {
      const rect = story.getBoundingClientRect();
      const travel = story.offsetHeight - story.querySelector('.story-pin').offsetHeight;
      const t = Math.max(0,Math.min(1,-rect.top / Math.max(1,travel)));
      const smooth = (a,b,v) => {const n=Math.max(0,Math.min(1,(v-a)/(b-a))); return n*n*(3-2*n);};
      const macro = smooth(.22,.43,t)*(1-smooth(.60,.79,t));
      render.setPose({x:(-.12 + .22*Math.sin(t*Math.PI*2))*(1-macro), y:(-.4 + t*Math.PI*2)*(1-macro) - .15*macro, scale:1 + macro*1.15, offsetX:.45*macro, offsetY:-2.25*macro});
    } else if (mode === 'camera') {
      const section=document.querySelector('.camera-story');
      const pin=section.querySelector('.camera-pin');
      const t=Math.max(0,Math.min(1,-section.getBoundingClientRect().top/Math.max(1,section.offsetHeight-pin.offsetHeight)));
      const smooth=(a,b,v)=>{const n=Math.max(0,Math.min(1,(v-a)/(b-a)));return n*n*(3-2*n);};
      const focus=smooth(.06,.48,t);
      const slide=smooth(.48,.88,t);
      const close=focus*(1-slide);
      render.setPose({x:-.10,y:-.4+close*.18,scale:1.15+close*.85,offsetX:.36*close,offsetY:-1.85*close});
    } else if (mode === 'display') {
      const section=document.querySelector('.display-story');
      const pin=section.querySelector('.display-pin');
      const t=Math.max(0,Math.min(1,-section.getBoundingClientRect().top/Math.max(1,section.offsetHeight-pin.offsetHeight)));
      const smooth=(a,b,v)=>{const n=Math.max(0,Math.min(1,(v-a)/(b-a)));return n*n*(3-2*n);};
      const spin=smooth(.04,.70,t);
      const shift=smooth(.62,.94,t);
      const mobile=innerWidth<=760;
      render.setPose({x:-.06,y:-.4+spin*(Math.PI*3+.28),scale:mobile?1.02:1.17});
    } else if (mode === 'hero') {
      render.setPose({x:-.12,y:-.4,scale:1.15});
    } else {
      const section=document.querySelector('.design-story');
      const pin=section.querySelector('.design-pin');
      const t=Math.max(0,Math.min(1,-section.getBoundingClientRect().top/Math.max(1,section.offsetHeight-pin.offsetHeight)));
      const smooth=(a,b,v)=>{const n=Math.max(0,Math.min(1,(v-a)/(b-a)));return n*n*(3-2*n);};
      render.setPose({x:-.12,y:-.48+smooth(.05,.7,t)*.22,scale:1.12,sweep:smooth(.04,.72,t)});
    }
  }
  function mount() {
    surface=document.createElement('div');
    surface.className='live-product';
    surface.setAttribute('aria-hidden','true');
    container.appendChild(surface);
    render=createStudio(surface,true,mode === 'display');
    if (!render) { surface.remove(); surface=null; return false; }
    if (mode === 'camera') {
      const pin=document.querySelector('.camera-pin');
      const positions={main:[-.51,1.36,.27],wide:[-.51,.89,.27],tele:[-.04,1.10,.27]};
      render.onFrame(project=>{
        const base=pin.getBoundingClientRect(), area=surface.getBoundingClientRect();
        if(!base.width || !area.width) return;
        // Read all positions first, then update the SVG in one batch.
        const updates=Object.entries(positions).map(([name,point])=>{
          const v=project(...point);
          const tag=pin.querySelector('.tag-'+name);
          const line=pin.querySelector('[data-line="'+name+'"]');
          const r=tag.getBoundingClientRect();
          return {line,x1:area.left-base.left+v.x*area.width,y1:area.top-base.top+v.y*area.height,
            x2:name==='tele'?r.left-base.left:r.right-base.left,y2:r.top-base.top+r.height/2};
        });
        updates.forEach(({line,x1,y1,x2,y2})=>{
          line.setAttribute('x1',x1);line.setAttribute('y1',y1);
          line.setAttribute('x2',x2);line.setAttribute('y2',y2);
        });
      });
    }
    container.classList.add('has-live-product');
    return true;
  }
  const observer=new IntersectionObserver(entries => {
    visible=entries[0].isIntersecting;
    if (visible) {
      if (!render && !mount()) return;
      render.resize(); pose(); render.start();
    } else render?.stop();
  }, {rootMargin:'100px'});
  observer.observe(container);
  if (mode === 'story' || mode === 'display' || mode === 'camera' || mode === 'finish') {
    let poseFrame=0;
    const schedulePose=()=>{
      if (!visible || poseFrame) return;
      poseFrame=requestAnimationFrame(()=>{poseFrame=0;if(visible)pose();});
    };
    addEventListener('scroll',schedulePose,{passive:true});
    addEventListener('resize',schedulePose);
  }
}
if ('IntersectionObserver' in window) {
  mountProductRender(document.querySelector('.camera-product'), 'camera');
  mountProductRender(document.querySelector('.stage'), 'hero');
  mountProductRender(document.querySelector('.story-art'), 'story');
  mountProductRender(document.querySelector('.mini-stage'), 'finish');
  mountProductRender(document.querySelector('.display-stage'), 'display');
}



document.querySelectorAll('[data-view]').forEach(button =>
  button.addEventListener('click', () => studio?.viewSide(button.dataset.view)));
document.querySelectorAll('[data-zoom]').forEach(button =>
  button.addEventListener('click', () => studio?.zoomBy(Number(button.dataset.zoom))));


/* Interactive feature showcases */
const lensSettings = {
  wide: {zoom:1, badge:'0.5× / Ultra-wide', description:'Ultra-wide · 12 MP · Expansive landscapes'},
  main: {zoom:1.6, badge:'1× / Main', description:'Main · 50 MP · Balanced everyday framing'},
  tele: {zoom:3.4, badge:'3× / Telephoto', description:'Telephoto · 10 MP · Distant details'}
};
document.querySelectorAll('[data-lens]').forEach(button => {
  button.addEventListener('click', () => {
    const lens=lensSettings[button.dataset.lens];
    const pin=document.querySelector('.camera-pin');
    if (pin) pin.dataset.activeLens=button.dataset.lens;
    document.querySelector('#camera-sample').style.setProperty('--lens-zoom',lens.zoom);
    document.querySelector('#lens-badge').textContent=lens.badge;
    const names={wide:'Ultra-wide camera',main:'Main camera',tele:'Telephoto camera'};
    document.querySelector('#capture-label').textContent='Simulated capture · '+names[button.dataset.lens];
    document.querySelector('#lens-description').textContent=lens.description;
    document.querySelectorAll('[data-lens]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
  });
});
document.querySelectorAll('[data-wall]').forEach(button => {
  button.addEventListener('click', () => {
    document.querySelector('.display-stage').dataset.theme=button.dataset.wall;
    document.querySelectorAll('[data-wall]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
  });
});
/* Battery level follows the reader's scroll position in both directions. */
const batteryScene=document.querySelector('.battery-scene');
const chargeCard=batteryScene?.closest('.performance-card');
const chargePercent=document.querySelector('#charge-percent');
const chargeStatus=document.querySelector('#charge-status');
if (batteryScene && chargeCard) {
  let chargeFrame=0, previous=-1;
  function updateCharge() {
    const rect=chargeCard.getBoundingClientRect();
    const start=innerHeight*.92;
    const end=innerHeight*.22;
    const level=Math.max(0,Math.min(1,(start-rect.top)/(start-end)));
    const percent=Math.round(level*100);
    batteryScene.style.setProperty('--charge-level',String(level));
    batteryScene.classList.toggle('charging',level>0 && level<1);
    if (percent!==previous) {
      chargePercent.textContent=percent+'%';
      chargeStatus.textContent=percent===100?'Battery fully charged.':percent===0?'Scroll to charge the battery.':'Charging · '+percent+'%';
      previous=percent;
    }
    chargeFrame=0;
  }
  function scheduleCharge() {
    if (!chargeFrame) chargeFrame=requestAnimationFrame(updateCharge);
  }
  addEventListener('scroll',scheduleCharge,{passive:true});
  addEventListener('resize',scheduleCharge);
  updateCharge();
}






/* Display reveal choreography */
const displayStory=document.querySelector('.display-story');
if(displayStory) {
  const pin=displayStory.querySelector('.display-pin');
  const copy=displayStory.querySelector('.display-copy');
  let pending=false;
  function updateDisplayStory() {
    const t=Math.max(0,Math.min(1,-displayStory.getBoundingClientRect().top/Math.max(1,displayStory.offsetHeight-pin.offsetHeight)));
    const smooth=(a,b,v)=>{const n=Math.max(0,Math.min(1,(v-a)/(b-a)));return n*n*(3-2*n);};
    const spin=smooth(.04,.70,t), shift=smooth(.62,.94,t), reveal=smooth(.76,1,t);
    pin.style.setProperty('--display-shift',shift);
    pin.style.setProperty('--display-reveal',reveal);
    pin.style.setProperty('--display-offset',(1-reveal)*40+'px');
    pin.style.setProperty('--display-angle',(-.4+spin*(Math.PI*3+.28))+'rad');
    copy.inert=reveal<.9;
    pending=false;
  }
  function scheduleDisplay() {if(!pending){pending=true;requestAnimationFrame(updateDisplayStory);}}
  addEventListener('scroll',scheduleDisplay,{passive:true});
  addEventListener('resize',scheduleDisplay);
  updateDisplayStory();
}


/* Camera focus reveal */
const cameraStory=document.querySelector('.camera-story');
if(cameraStory) {
  const pin=cameraStory.querySelector('.camera-pin');
  const reveal=cameraStory.querySelector('.camera-reveal');
  let pending=false;
  function updateCamera() {
    const t=Math.max(0,Math.min(1,-cameraStory.getBoundingClientRect().top/Math.max(1,cameraStory.offsetHeight-pin.offsetHeight)));
    const smooth=(a,b,v)=>{const n=Math.max(0,Math.min(1,(v-a)/(b-a)));return n*n*(3-2*n);};
    const focus=smooth(.06,.48,t), result=smooth(.50,.82,t);
    pin.style.setProperty('--camera-focus',focus);
    pin.style.setProperty('--lens-labels',smooth(.12,.32,t));
    pin.style.setProperty('--camera-slide',smooth(.48,.88,t));
    pin.style.setProperty('--camera-result',result);
    pin.style.setProperty('--camera-rise',(1-result)*32+'px');
    reveal.inert=result<.9;
    pending=false;
  }
  function scheduleCamera(){if(!pending){pending=true;requestAnimationFrame(updateCamera);}}
  addEventListener('scroll',scheduleCamera,{passive:true});
  addEventListener('resize',scheduleCamera);
  updateCamera();
}





/* Material-led design reveal */
const designStory=document.querySelector('.design-story');
if(designStory) {
  const pin=designStory.querySelector('.design-pin');
  const copy=designStory.querySelector('.design-copy');
  let pending=false;
  function updateDesign() {
    const t=Math.max(0,Math.min(1,-designStory.getBoundingClientRect().top/Math.max(1,designStory.offsetHeight-pin.offsetHeight)));
    const smooth=(a,b,v)=>{const n=Math.max(0,Math.min(1,(v-a)/(b-a)));return n*n*(3-2*n);};
    const slide=smooth(.38,.84,t), reveal=smooth(.57,.94,t);
    pin.style.setProperty('--design-slide',slide);
    pin.style.setProperty('--design-reveal',reveal);
    pin.style.setProperty('--design-offset',(1-reveal)*34+'px');
    copy.inert=reveal<.9;
    pending=false;
  }
  const schedule=()=>{if(!pending){pending=true;requestAnimationFrame(updateDesign);}};
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',schedule);
  updateDesign();
  document.querySelectorAll('.swatches [data-color]').forEach(button=>{
    button.addEventListener('click',()=>{
      const name=document.querySelector('#finish');
      name.classList.remove('finish-announce');
      void name.offsetWidth;
      name.classList.add('finish-announce');
    });
  });
}
