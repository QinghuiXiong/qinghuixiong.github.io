(() => {
  const engine=createFractureEngine();
  const canvas=document.getElementById("labCanvas"),controls=document.getElementById("sliders");
  const spec=[["pull","拉伸",0],["shear","剪切",-1],["rotation","夹具转角",-1]];
  const values={pull:0,shear:0,rotation:0},sliders={},outputs={};
  const ramp=document.getElementById("ramp"),pause=document.getElementById("pause");
  let running=true,ramping=false,drag=null,layout=null,snapshot=engine.snapshot(),fresh=true,lastTime=0;
  let gripBaseline=0, lastModelStep=0, needsSolve=false;
  const historyPlots=fractureTelemetry.live(document.querySelector(".workgrid"));
  const renderer=createLabRenderer(canvas,snapshot,()=>{fresh=true;});
  for (const el of document.querySelectorAll("[data-en]")) {
    if (atlasLang==="en") el.textContent=el.dataset.en;
  }
  for (const el of document.querySelectorAll("[data-zh-label]")) {
    el.setAttribute("aria-label",atlasLang==="en"?el.dataset.enLabel:el.dataset.zhLabel);
  }
  document.querySelectorAll("[data-view]").forEach(button=>button.addEventListener("click",()=>{
    const selected=button.dataset.view;
    renderer.setMode(selected);
    for(const other of document.querySelectorAll("[data-view]")) {
      other.setAttribute("aria-pressed",String(other===button));
    }
    const tensile=selected==="tensile";
    document.getElementById("fieldName").textContent=atlasLang==="zh"
      ? (tensile?"拉伸比":"断键比例") : (tensile?"Tensile ratio":"Damage fraction");
    document.getElementById("fieldScale").classList.toggle("damage",!tensile);
    fresh=true;
  }));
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
  function draw(){
    layout=renderer.draw(snapshot);
    document.getElementById("lost").textContent=snapshot.brokenCount;
    document.getElementById("level").textContent=Number(snapshot.maxLevel||0).toFixed(2);
  }
  function reset(){
    engine.reset();setRamping(false);setRunning(true);apply({pull:0,shear:0,rotation:0});
    snapshot=engine.snapshot();renderer.reset();historyPlots.reset(snapshot);draw();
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
    const dt=Math.min(.05,(now-lastTime)/1000);lastTime=now;
    if(running && !document.hidden){
      if ((ramping || needsSolve) && now-lastModelStep>=26){
        const modelDt=Math.min(.06,(now-lastModelStep)/1000);
        lastModelStep=now;
        if(ramping){apply({pull:Math.min(1,values.pull+modelDt*.35)});if(values.pull>=1)setRamping(false);}
        engine.step(10);snapshot=engine.snapshot();historyPlots.sample(10,snapshot);
        needsSolve=!snapshot.settled;
        renderer.capture(snapshot);
        fresh=true;
      }
      if(renderer.hasPulses()){renderer.advance(dt);fresh=true;}
    }
    if(fresh){draw();fresh=false;}
    requestAnimationFrame(animate);
  }
  new ResizeObserver(draw).observe(canvas);
  reset();
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    apply(presets.mixed,"mixed");
  } else {
    document.querySelector(".controls .hint").textContent=atlasT("拖动上夹具，或调整下方滑块。");
  }
  requestAnimationFrame(animate);
})();
