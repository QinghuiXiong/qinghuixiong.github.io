(() => {
  const {viewport,front,path,grid,line,text,arrow}=fractureDrawing;
  const engine=createFractureEngine();
  const canvas=document.getElementById("labCanvas"),controls=document.getElementById("sliders");
  const spec=[["pull","拉伸",0],["shear","剪切",-1],["rotation","夹具转角",-1]];
  const values={pull:0,shear:0,rotation:0},sliders={},outputs={};
  const ramp=document.getElementById("ramp"),pause=document.getElementById("pause");
  let running=true,ramping=false,drag=null,layout=null,snapshot=engine.snapshot(),fresh=true,lastTime=0;
  let gripBaseline=0, lastModelStep=0, needsSolve=false;
  const xs=[...new Set(snapshot.nodes.map(n=>n.x))].sort((a,b)=>a-b);
  const ys=[...new Set(snapshot.nodes.map(n=>n.y))].sort((a,b)=>a-b);
  const dx=xs.length>1? xs[1]-xs[0]:5,dy=ys.length>1?ys[1]-ys[0]:dx;
  const topY=ys.at(-1);
  function setRamping(on){ramping=on;ramp.textContent=atlasT(on?"停止加载 ■":"自动加载 ▷");}
  function setRunning(on){
    running=on;pause.textContent=atlasT(on?"暂停":"继续");
    document.getElementById("simStatus").textContent=atlasT(on?"正在计算":"已暂停");
  }
  function apply(next,selected){
    for(const [key,,min] of spec){
      if(next[key]===undefined)continue;
      values[key]=Math.max(min,Math.min(1,next[key]));
      sliders[key].value=values[key];outputs[key].value=values[key].toFixed(2);
    }
    document.querySelectorAll("[data-preset]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.preset===selected)));
    engine.setLoad({...values});fresh=true;needsSolve=true;
  }
  for(const [key,name,min] of spec){
    const box=document.createElement("div");box.className="knob";
    const label=document.createElement("label");label.htmlFor="load-"+key;label.append(name);
    const out=document.createElement("output");out.htmlFor=label.htmlFor;label.append(out);
    const input=document.createElement("input");input.type="range";input.min=min;input.max=1;input.step=".01";input.id=label.htmlFor;
    input.addEventListener("input",()=>{setRamping(false);apply({[key]:Number(input.value)});});
    box.append(label,input);controls.append(box);sliders[key]=input;outputs[key]=out;
  }
  const colors=Array.from({length:81},(_,i)=>{
    const t=i/80, low=[105,139,151],mid=[223,203,147],hot=[255,107,64];
    const [a,b,v]=t<.57?[low,mid,t/.57]:[mid,hot,(t-.57)/.43];
    return "rgb("+a.map((n,k)=>Math.round(n+(b[k]-n)*v[k])).join(",")+")";
  });
  function draw(){
    const {ctx,w,h}=viewport(canvas);if(!w||!h)return;
    grid(ctx,w,h);const {s,p}=front(w,h);
    let upper=[],lower=[];
    for(const n of snapshot.nodes){
      const [x,y]=p(n.x+n.ux,n.y+n.uy);
      ctx.fillStyle=colors[Math.round(Math.max(0,Math.min(1,n.level||0))*80)];
      const ww=dx*s*.90,hh=dy*s*.90;
      ctx.fillRect(x-ww/2,y-hh/2,ww,hh);
      if(n.y===topY)upper.push([x,y]);if(n.y===ys[0])lower.push([x,y]);
    }
    for(const b of snapshot.broken)line(ctx,p(b.x1,b.y1),p(b.x2,b.y2),"#ff805a",Math.max(1.5,1.25*s));
    function grip(points,top){
      if(!points.length)return;
      points.sort((a,b)=>a[0]-b[0]);const a=points[0],b=points.at(-1);
      const offset=top?-Math.max(4,dy*s*.65):Math.max(4,dy*s*.65);
      const a1=[a[0],a[1]+offset],b1=[b[0],b[1]+offset];
      line(ctx,a1,b1,top?"#a4e2ce":"#9cabb2",top?3:2);
      if(top){
        const cx=(a1[0]+b1[0])/2,cy=(a1[1]+b1[1])/2;
        layout={left:a1,right:b1,cx,cy,s};
        const radius=Math.max(5,Math.min(9,4*s));
        ctx.beginPath();ctx.arc(cx,cy,radius,0,Math.PI*2);ctx.fillStyle="#202f34";ctx.fill();ctx.strokeStyle="#b1eed9";ctx.lineWidth=2;ctx.stroke();
        line(ctx,[cx-3,cy],[cx+3,cy],"#b1eed9",1);line(ctx,[cx,cy-3],[cx,cy+3],"#b1eed9",1);
        text(ctx,atlasT("可拖动"),Math.min(w-26,cx+radius+6),Math.max(12,cy-5),"#a4e2ce","left",10);
      }
    }
    grip(upper,true);grip(lower,false);
    const o=[14,h-17];arrow(ctx,o,[o[0]+20,o[1]],"#8ba2b0",1);arrow(ctx,o,[o[0],o[1]-19],"#8ba2b0",1);
    text(ctx,"Y",o[0]+23,o[1]+3);text(ctx,"Z",o[0]-3,o[1]-22);
    document.getElementById("lost").textContent=snapshot.brokenCount;
    document.getElementById("level").textContent=Number(snapshot.maxLevel||0).toFixed(2);
  }
  function reset(){
    engine.reset();setRamping(false);setRunning(true);apply({pull:0,shear:0,rotation:0});
    snapshot=engine.snapshot();draw();
  }
  const presets={tension:{pull:.7,shear:0,rotation:0},shear:{pull:0,shear:.84,rotation:0},mixed:{pull:.59,shear:.15,rotation:.72}};
  document.querySelectorAll("[data-preset]").forEach(b=>b.addEventListener("click",()=>{
    reset();apply(presets[b.dataset.preset],b.dataset.preset);
  }));
  document.getElementById("reset").addEventListener("click",reset);
  pause.addEventListener("click",()=>setRunning(!running));
  ramp.addEventListener("click",()=>{if(!ramping&&values.pull>=.999)reset();setRunning(true);setRamping(!ramping);});
  function pos(event){const r=canvas.getBoundingClientRect();return [event.clientX-r.left,event.clientY-r.top];}
  function inGrip(x,y){if(!layout)return false;const {left:a,right:b}=layout,frac=(x-a[0])/Math.max(1,b[0]-a[0]);
    return frac>=-.06&&frac<=1.06&&Math.abs(y-(a[1]+frac*(b[1]-a[1])))<22;}
  canvas.addEventListener("pointerdown",e=>{
    const [x,y]=pos(e);if(!inGrip(x,y))return;
    setRamping(false);setRunning(true);drag={x,y,pull:values.pull,shear:values.shear};gripBaseline=layout.s;
    canvas.setPointerCapture(e.pointerId);canvas.style.cursor="grabbing";
  });
  canvas.addEventListener("pointermove",e=>{
    const [x,y]=pos(e);
    if(!drag){canvas.style.cursor=inGrip(x,y)?"grab":"default";return;}
    apply({pull:drag.pull+(drag.y-y)/(gripBaseline*22),shear:drag.shear+(x-drag.x)/(gripBaseline*38)});
  });
  function end(){drag=null;canvas.style.cursor="default";}
  canvas.addEventListener("pointerup",end);canvas.addEventListener("pointercancel",end);canvas.addEventListener("lostpointercapture",end);
  function animate(now){
    const dt=Math.min(.06,(now-lastTime)/1000);lastTime=now;
    if(running && (ramping || needsSolve) && !document.hidden && now-lastModelStep>=26){
      lastModelStep=now;
      if(ramping){apply({pull:Math.min(1,values.pull+dt*.35)});if(values.pull>=1)setRamping(false);}
      engine.step(10);snapshot=engine.snapshot();needsSolve=!snapshot.settled;draw();fresh=false;
    }else if(fresh){draw();fresh=false;}
    requestAnimationFrame(animate);
  }
  new ResizeObserver(draw).observe(canvas);reset();requestAnimationFrame(animate);
})();
