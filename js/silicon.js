(() => {
  const section=document.querySelector('.silicon-story');
  const canvas=document.querySelector('#board-canvas');
  if(!section || !canvas) return;
  const pin=section.querySelector('.silicon-pin');
  const status=section.querySelector('.silicon-status');
  const ctx=canvas.getContext('2d');
  if(!ctx) return;
  let w=0,h=0,dpr=1,visible=false,frame=0,last=0;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
  const random=n=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v);};
  const traces=[];
  for(let side=0;side<4;side++){
    for(let n=0;n<22;n++){
      const q=-1.22+n*2.44/21;
      const far=2.0+random(n+side*27)*2.2;
      const end=-4.5+random(n*3+side*71)*9;
      let points=[[q,1.43],[q,far],[q+(end-q)*.22,far+Math.abs(end-q)*.22],[end,far+Math.abs(end-q)*.22]];
      points=points.map(([x,z])=>side===0?[x,z]:side===1?[x,-z]:side===2?[z,x]:[-z,x]);
      traces.push(points);
    }
  }
  function resize(){
    const r=canvas.getBoundingClientRect();
    w=r.width;h=r.height;dpr=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  }
  new ResizeObserver(resize).observe(canvas);
  function draw(time,progress){
    if(!w || !h) return;
    const mobile=w<761;
    const boardReveal=smooth(.12,.45,progress);
    const shift=smooth(.76,1,progress);
    const focus=1-smooth(.12,.46,progress);
    const baseScale=Math.min(w*(mobile?.95:.60)/16,h*(mobile?.49:.87)/9);
    const scale=baseScale*(1+focus*1.25);
    const ox=w*(mobile?.5:(.5+.2*shift));
    const oy=h*(mobile?(.5-.21*shift):(.48+.02*(1-shift)))+2.66*scale*focus;
    const p=(x,z,y=0)=>[ox+(x-z)*.72*scale,oy+((x+z)*.32-y)*scale];
    function path(points,close=false){
      ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
      if(close)ctx.closePath();
    }
    function poly(points,fill,stroke){
      path(points,true);ctx.fillStyle=fill;ctx.fill();
      if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=Math.max(.65,scale*.012);ctx.stroke();}
    }
    function top(x,z,wx,dz,y,fill,stroke){
      poly([p(x,z,y),p(x+wx,z,y),p(x+wx,z+dz,y),p(x,z+dz,y)],fill,stroke);
    }
    function box(x,z,wx,dz,y,depth,topColor,sideColor){
      poly([p(x,z+dz,y),p(x+wx,z+dz,y),p(x+wx,z+dz,y-depth),p(x,z+dz,y-depth)],sideColor);
      poly([p(x+wx,z,y),p(x+wx,z+dz,y),p(x+wx,z+dz,y-depth),p(x+wx,z,y-depth)],'#182c25');
      top(x,z,wx,dz,y,topColor,'#4b6558');
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
    ctx.save();ctx.globalAlpha=boardReveal;
    const board=[p(-6,-5),p(6,-5),p(6,5),p(-6,5)];
    ctx.save();ctx.shadowColor='#000b';ctx.shadowBlur=24;ctx.shadowOffsetY=16;
    poly(board,'#123525');ctx.restore();
    poly([p(-6,5),p(6,5),p(6,5,-.13),p(-6,5,-.13)],'#14271c','#365b42');
    poly([p(6,-5),p(6,5),p(6,5,-.13),p(6,-5,-.13)],'#10271a','#365b42');
    poly(board,'#123423','#497558');
    // Fine etched substrate grid.
    ctx.lineWidth=.6;ctx.strokeStyle='#2b593b';
    for(let x=-5.8;x<6;x+=.34){path([p(x,-4.8),p(x,4.8)]);ctx.stroke();}
    for(let z=-4.8;z<5;z+=.34){path([p(-5.8,z),p(5.8,z)]);ctx.stroke();}
    // Copper tracks and solder pads.
    traces.forEach((line,i)=>{
      path(line.map(([x,z])=>p(x,z,.012)));
      ctx.lineWidth=Math.max(.8,scale*.025);ctx.strokeStyle=i%3?'#68885b':'#aa935b';ctx.stroke();
      const [x,z]=line[line.length-1];
      top(x-.055,z-.055,.11,.11,.022,'#b2a273');
    });
    for(let i=0;i<6;i++){
      const x=-5.3+(i%3)*1.1,z=-4.3+Math.floor(i/3)*.72;
      box(x,z,.72,.42,.20,.19,'#34463c','#26372c');
      top(x+.12,z+.08,.48,.26,.205,'#607064');
    }
    for(let i=0;i<12;i++){
      const x=3.4+(i%3)*.66,z=-2.8+Math.floor(i/3)*.75;
      box(x,z,.37,.42,.16,.15,'#807b65','#484536');
      top(x,z,.08,.42,.166,'#ada888');top(x+.29,z,.08,.42,.166,'#ada888');
    }
    // Socket and contact rows.
    box(-1.48,-1.48,2.96,2.96,.11,.1,'#283d31','#1e2d24');
    top(-1.29,-1.29,2.58,2.58,.12,'#1a251c','#829170');
    for(let n=0;n<22;n++){
      const q=-1.22+n*2.44/21;
      top(q-.025,-1.44,.05,.13,.125,'#c2ad70');
      top(q-.025,1.31,.05,.13,.125,'#c2ad70');
      top(-1.44,q-.025,.13,.05,.125,'#c2ad70');
      top(1.31,q-.025,.13,.05,.125,'#c2ad70');
    }
    const connected=smooth(.48,.64,progress);
    const power=smooth(.61,.80,progress);
    if(power>0){
      const pulse=(time*.00032)%1;
      ctx.save();
      traces.forEach((line,i)=>{
        const points=line.map(([x,z])=>p(x,z,.035));
        const reach=clamp(power*1.35-random(i)*.24);
        if(!reach)return;
        // Illuminate progressively along each routed track.
        const total=(points.length-1)*reach;
        const lit=[points[0]];
        for(let j=1;j<points.length;j++){
          const f=clamp(total-(j-1));
          if(f<=0)break;
          lit.push([points[j-1][0]+(points[j][0]-points[j-1][0])*f,points[j-1][1]+(points[j][1]-points[j-1][1])*f]);
          if(f<1)break;
        }
        ctx.shadowColor='#5fffa0';ctx.shadowBlur=10*power;
        ctx.strokeStyle='rgba(105,255,159,'+(.35+.55*power)+')';
        ctx.lineWidth=Math.max(1,scale*.035);path(lit);ctx.stroke();
        const a=points[0],b=points[points.length-1],t=(pulse+random(i))%1;
        if(t<reach){
          ctx.fillStyle='#d5ffdc';ctx.beginPath();
          ctx.arc(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,Math.max(1,scale*.035),0,Math.PI*2);ctx.fill();
        }
      });
      ctx.restore();
    }
    ctx.restore();
    const fall=smooth(.35,.64,progress);
    const settle=progress>.64 && progress<.71 ? Math.sin((progress-.64)/.07*Math.PI)*.07 : 0;
    const height=.31+2.35*(1-fall)+settle;
    const shadow=p(0,0,.135);
    ctx.save();ctx.globalAlpha=.18+.35*fall;
    ctx.fillStyle='#000';ctx.beginPath();ctx.ellipse(shadow[0],shadow[1],scale*1.35,scale*.52,0,0,Math.PI*2);ctx.fill();ctx.restore();
    box(-1.12,-1.12,2.24,2.24,height,.19,'#2f3b37','#1b2421');
    top(-.91,-.91,1.82,1.82,height+.012,'#78877b','#b3bdae');
    top(-.82,-.82,1.64,1.64,height+.02,'#26352e','#53645a');
    // Die engraving on the upper face.
    for(let i=0;i<9;i++){
      const q=-.75+i*.18;
      top(q,-.75,.012,1.5,height+.025,'#3e5445');
      top(-.75,q,1.5,.012,height+.026,'#3e5445');
    }
    const center=p(0,0,height+.035);
    ctx.save();ctx.translate(center[0],center[1]);
    ctx.transform(.72*scale,.32*scale,-.72*scale,.32*scale,0,0);
    ctx.fillStyle=connected>.5?'#b4f7c5':'#d5ded3';
    ctx.font='bold .55px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('V1',0,0);
    ctx.restore();
    if(connected>0){
      ctx.save();ctx.globalAlpha=connected*.65;ctx.shadowColor='#6bff99';ctx.shadowBlur=16;
      path([p(-1.12,-1.12,height+.03),p(1.12,-1.12,height+.03),p(1.12,1.12,height+.03),p(-1.12,1.12,height+.03)],true);
      ctx.strokeStyle='#79f7a0';ctx.lineWidth=2;ctx.stroke();ctx.restore();
    }
  }
  function tick(time){
    if(!visible){frame=0;return;}
    if(time-last>30){
      const r=section.getBoundingClientRect();
      const progress=clamp(-r.top/Math.max(1,section.offsetHeight-pin.offsetHeight));
      pin.style.setProperty('--silicon-progress',progress);
      const specs=smooth(.84,1,progress);
      pin.style.setProperty('--copy-opacity',smooth(.80,.94,progress));
      pin.style.setProperty('--copy-offset',(1-smooth(.80,.94,progress))*38+'px');
      pin.style.setProperty('--status-opacity',smooth(.65,.82,progress));
      pin.style.setProperty('--spec-opacity',specs);
      pin.style.setProperty('--spec-offset',(1-specs)*22+'px');
      status.textContent=progress<.35?'01 / Silicon':progress<.64?'02 / Socket connection':progress<.84?'03 / Circuit pulse':'04 / Silicon online';
      draw(time,progress);last=time;
    }
    frame=requestAnimationFrame(tick);
  }
  const observer=new IntersectionObserver(entries=>{
    visible=entries[0].isIntersecting;
    if(visible&&!frame){resize();frame=requestAnimationFrame(tick);}
    if(!visible&&frame){cancelAnimationFrame(frame);frame=0;}
  });
  observer.observe(section);
  resize();
})();

