(() => {
  const {viewport,path,line,text,outline} = fractureDrawing;
  const en = atlasLang === "en";
  const tr = (zh,english) => en ? english : zh;
  const byId = id => document.getElementById(id);
  if(en)for(const node of document.querySelectorAll("[data-replay-en]"))node.textContent=node.dataset.replayEn;
  const canvas = byId("replayCanvas"), slider = byId("timeline"), fieldMode = byId("field");
  const coarseFrames = fractureReplay.frames, coarseFields = globalThis.fractureFields;
  let frames=coarseFrames, fields=coarseFields;
  let first = coarseFrames.findIndex(frame => frame.newBonds.length > 0);
  const panels = {all:[-100,100,-75,75],right:[26,85,-24,24],left:[-85,-26,-24,24]};
  const ramp = [[40,38,91],[45,81,137],[34,128,141],[89,167,111],[183,206,91],[247,228,132]];
  const colors = Array.from({length:256},(_,i)=>{
    const p=i/255*(ramp.length-1),j=Math.min(ramp.length-2,Math.floor(p)),t=p-j;
    return ramp[j].map((a,k)=>Math.round(a+(ramp[j+1][k]-a)*t));
  });
  let index=first, timer=0, hover=null, projection=null, cachedField=null, currentPoints=[];
  const ranges={...coarseFields.ranges};
  const updateCharts=fractureTelemetry.replay(document.querySelector(".workgrid"),frames,i=>{stop();update(i);});
  function loadFields(file,globalName){
    if(globalThis[globalName])return Promise.resolve(globalThis[globalName]);
    return new Promise((resolve,reject)=>{
      const script=document.createElement("script");
      script.src="assets/"+file;
      script.onload=()=>globalThis[globalName]?resolve(globalThis[globalName]):reject(new Error("Missing replay fields"));
      script.onerror=()=>{script.remove();reject(new Error("Field download failed"));};
      document.head.append(script);
    });
  }
  const meshPicker=byId("meshDataset");
  const coarseNote=tr("4,736 个节点 · 87 帧 · 含断键扩展","4,736 nodes · 87 records · progressive bond failure");
  byId("meshStatus").textContent=coarseNote;
  let currentDataset="coarse";
  const initialUrl=new URL(location.href);
  async function chooseDataset(requested,initial=false){
    stop();
    const fine=requested==="fine",cohesive=requested==="cohesive";
    meshPicker.disabled=true;
    try{
      let nextFields=coarseFields,nextFrames=coarseFrames,note=coarseNote;
      if(fine){
        byId("meshStatus").textContent=tr("正在读取细网格场…","Loading fine-grid fields…");
        nextFields=await loadFields("fields-fine.js","fractureFineFields");
        nextFrames=coarseFrames.filter(f=>nextFields.frames[f.n]).map(f=>({
          ...f,count:0,newBonds:[],topReactionN:nextFields.frames[f.n].topReactionN
        }));
        note=tr("18,944 个节点 · 首轮 15 帧 · 此段未断键","18,944 nodes · first 15 records · no bond failures in this cycle");
      }else if(cohesive){
        byId("meshStatus").textContent=tr("正在读取双线性内聚场…","Loading bilinear cohesive fields…");
        nextFields=await loadFields("fields-cohesive.js","fractureCohesiveFields");
        nextFrames=nextFields.records;
        note=tr("4,736 个节点 · 88 帧 · Face 1 实测边界加载。橙点表示完全分离的键。","4,736 nodes · 88 records · measured Face 1 boundary loading. Orange points mark fully separated bonds.");
      }
      if(!nextFrames?.length || !nextFields.frames[nextFrames.at(-1).n])throw new Error("Incomplete replay");
      fields=nextFields;frames=nextFrames;cachedField=null;hover=null;currentDataset=requested;
      const loaded=[coarseFields,globalThis.fractureFineFields,globalThis.fractureCohesiveFields].filter(Boolean);
      for(const key of ["uY","uZ"]){
        ranges[key]=[Math.min(...loaded.map(d=>d.ranges[key][0])),Math.max(...loaded.map(d=>d.ranges[key][1]))];
      }
      byId("meshStatus").textContent=note;
      first=frames.findIndex(f=>f.newBonds.length>0);
      byId("first").disabled=first<0;
      byId("first").textContent=cohesive?tr("定位首次完全分离","First full separation"):atlasT("定位首次断键");
      byId("countLabel").textContent=cohesive?tr("累计完全分离","Fully separated bonds"):atlasT("累计断键");
      byId("tensionLabel").textContent=cohesive?tr("拉伸完全分离","Fully separated in tension"):atlasT("受拉失效");
      byId("compressionKey").hidden=cohesive;
      byId("softeningStatus").hidden=!cohesive;
      const damageMode=fieldMode.querySelector('[value="damage"]');
      if(!cohesive && fieldMode.value==="damage")fieldMode.value="z";
      damageMode.hidden=!cohesive;damageMode.disabled=!cohesive;
      fieldMode.querySelector('[value="bonds"]').textContent=cohesive?tr("仅显示完全分离点","Fully separated bonds only"):atlasT("仅显示断键点");
      canvas.setAttribute("aria-label",cohesive?tr("位移与完全分离点","Displacement and fully separated bonds"):atlasT("位移与断键分布"));
      slider.max=frames.length;
      updateCharts.setFrames(frames,cohesive?"cohesive-2p5mm":fine?"1p25mm":"2p5mm");
      update(initial && first>=0?first:Math.min(index,frames.length-1));
    }catch(error){
      meshPicker.value=currentDataset;
      byId("meshStatus").textContent=tr("所选数据读取失败。当前回放仍可使用，重新选择即可重试。","The selected dataset could not be loaded. The current replay is available. Select the dataset again to retry.");
    }finally{meshPicker.disabled=false;}
  }
  meshPicker.addEventListener("change",async()=>{
    await chooseDataset(meshPicker.value);
    if(location.protocol!=="file:"){
      const url=new URL(location.href);
      if(currentDataset==="coarse")url.searchParams.delete("dataset");else url.searchParams.set("dataset",currentDataset);
      history.replaceState(history.state,"",url);
    }
  });
  function readField(n,component){
    if(cachedField?.n===n && cachedField.component===component) return cachedField;
    const field=fields.frames[n];
    if(!field){cachedField=null;return null;}
    const raw=Uint8Array.from(atob(field.uv),c=>c.charCodeAt(0));
    const data=new DataView(raw.buffer);
    const damage=component===2?new DataView(Uint8Array.from(atob(field.damage),c=>c.charCodeAt(0)).buffer):null;
    const image=document.createElement("canvas");image.width=fields.nx;image.height=fields.ny;
    const ctx=image.getContext("2d"), pixels=ctx.createImageData(fields.nx,fields.ny);
    const range=damage?[0,100]:ranges[component===0?"uY":"uZ"];
    for(let j=0;j<fields.ny;j++)for(let i=0;i<fields.nx;i++){
      const pos=j*fields.nx+i;
      const encoded=damage?damage.getUint16(pos*2,true):data.getInt16(4*pos+component*2,true);
      if(encoded===(damage?65535:fields.missing))continue;
      const value=encoded*(damage?100*fields.damageQuantum:fields.quantum);
      const bin=Math.max(0,Math.min(255,Math.round((value-range[0])*255/(range[1]-range[0]))));
      const out=4*((fields.ny-1-j)*fields.nx+i);
      pixels.data.set([...colors[bin],255],out);
    }
    ctx.putImageData(pixels,0,0);
    cachedField={n,component,data,damage,image,range};
    return cachedField;
  }
  function aggregate(n){
    const points=new Map();
    for(let i=0;i<=n;i++)for(const [x,z,X,Z,sign] of frames[i].newBonds){
      const y=(x+X)/2, h=(z+Z)/2, key=y+","+h;
      let point=points.get(key);
      if(!point){point={y,z:h,tensile:0,compression:0};points.set(key,point);}
      if(sign>0)point.tensile++;else point.compression++;
    }
    return [...points.values()];
  }
  function draw(){
    const {ctx,w,h}=viewport(canvas);
    if(w<1 || h<1)return;
    const mode=fieldMode.value, component=mode==="damage"?2:mode==="y"?0:1;
    const field=readField(frames[index].n,component);
    const [xmin,xmax,zmin,zmax]=panels[byId("zoom").value];
    const left=w<400?36:48, right=16, top=16, bottom=mode==="bonds"?29:55;
    const s=Math.min((w-left-right)/(xmax-xmin),(h-top-bottom)/(zmax-zmin));
    const ox=left+(w-left-right-(xmax-xmin)*s)/2,oy=top+(h-top-bottom-(zmax-zmin)*s)/2;
    const p=(y,z)=>[ox+(y-xmin)*s,oy+(zmax-z)*s];
    projection={inv:(x,y)=>[xmin+(x-ox)/s,zmax-(y-oy)/s],xmin,xmax,zmin,zmax};
    const [x0,y0]=p(xmin,zmax),[x1,y1]=p(xmax,zmin);
    ctx.save();ctx.beginPath();ctx.rect(x0,y0,x1-x0,y1-y0);ctx.clip();
    path(ctx,outline.map(a=>p(...a)),"#303f4e","#adbcc5",1);
    if(mode!=="bonds" && field){
      const [x,y]=p(fields.x0-fields.h/2,fields.z0+(fields.ny-.5)*fields.h);
      ctx.imageSmoothingEnabled=false;
      ctx.drawImage(field.image,x,y,fields.nx*fields.h*s,fields.ny*fields.h*s);
    }
    path(ctx,outline.map(a=>p(...a)),null,"#b9c4c9",.8);
    for(const point of currentPoints){
      if(point.y<xmin||point.y>xmax||point.z<zmin||point.z>zmax)continue;
      const [x,y]=p(point.y,point.z), total=point.tensile+point.compression;
      const radius=Math.max(1,Math.min(6,Math.sqrt(total)*s*.30));
      const angle=-Math.PI/2+2*Math.PI*point.tensile/total;
      ctx.beginPath();ctx.arc(x,y,radius,0,2*Math.PI);ctx.fillStyle=point.tensile?"#f0a34f":"#63b9e8";ctx.fill();
      if(point.compression && point.tensile){
        ctx.beginPath();ctx.moveTo(x,y);ctx.arc(x,y,radius,angle,1.5*Math.PI);ctx.closePath();ctx.fillStyle="#63b9e8";ctx.fill();
      }
      ctx.strokeStyle="#1f2633";ctx.lineWidth=.5;ctx.beginPath();ctx.arc(x,y,radius,0,2*Math.PI);ctx.stroke();
    }
    if(hover && field){
      const [x,y]=p(hover[0],hover[1]);
      line(ctx,[x-6,y],[x+6,y],"#fff",1.4);line(ctx,[x,y-6],[x,y+6],"#fff",1.4);
    }
    ctx.restore();
    for(const y of [xmin,(xmin+xmax)/2,xmax]){
      const [x]=p(y,zmin);line(ctx,[x,y1],[x,y1+3],"#9caeba");text(ctx,String(y),x,y1+13,"#c6d2d6","center",9);
    }
    for(const z of [zmin,(zmin+zmax)/2,zmax]){
      const [,y]=p(xmin,z);line(ctx,[x0-3,y],[x0,y],"#9caeba");text(ctx,String(z),x0-5,y+3,"#c6d2d6","right",9);
    }
    text(ctx,"Z / mm",x0,Math.max(10,y0-6),"#b8c7ce","left",9);
    text(ctx,"Y / mm",x1,y1+24,"#b8c7ce","right",9);
    if(mode!=="bonds" && field){
      const barW=Math.min(145,w*.33),barX=(w-barW)/2,barY=h-18;
      const gradient=ctx.createLinearGradient(barX,0,barX+barW,0);
      ramp.forEach((rgb,i)=>gradient.addColorStop(i/(ramp.length-1),"rgb("+rgb.join(",")+")"));
      ctx.fillStyle=gradient;ctx.fillRect(barX,barY,barW,6);
      text(ctx,field.range[0].toFixed(1),barX-5,barY+6,"#d6dee0","right",9);
      text(ctx,field.range[1].toFixed(1)+(field.damage?" %":" µm"),barX+barW+5,barY+6,"#d6dee0","left",9);
    }
    let readout=tr("移动指针读取节点位移，方向键逐节点移动。","Point to inspect a node, or move with the arrow keys.");
    if(field?.damage)readout=tr("颜色表示节点相连键受拉刚度损失的平均值，范围 0–100%。","Color shows the mean tensile stiffness loss of bonds incident on a node, from 0 to 100%.");
    if(hover && field){
      const i=Math.round((hover[0]-fields.x0)/fields.h),j=Math.round((hover[1]-fields.z0)/fields.h);
      if(i>=0&&i<fields.nx&&j>=0&&j<fields.ny){
        const off=4*(j*fields.nx+i),a=field.data.getInt16(off,true),b=field.data.getInt16(off+2,true);
        readout=a===fields.missing?tr("探针位于缺口内。","Probe inside notch."):
          "Y "+(fields.x0+i*fields.h)+" · Z "+(fields.z0+j*fields.h)+" mm   |   uY "+(a*fields.quantum).toFixed(2)+" · uZ "+(b*fields.quantum).toFixed(2)+" µm";
        if(a!==fields.missing && field.damage)readout+="   |   D "+(100*fields.damageQuantum*field.damage.getUint16(off/2,true)).toFixed(2)+"%";
      }
    }
    byId("probe").textContent=readout;
  }
  function probe(y,z){
    const a=projection;
    hover=[Math.max(a.xmin,Math.min(a.xmax,y)),Math.max(a.zmin,Math.min(a.zmax,z))];
    draw();
  }
  canvas.addEventListener("pointermove",event=>{
    const box=canvas.getBoundingClientRect();
    const q=projection.inv(event.clientX-box.left,event.clientY-box.top);
    if(q[0]<projection.xmin||q[0]>projection.xmax||q[1]<projection.zmin||q[1]>projection.zmax){hover=null;draw();return;}
    probe(...q);
  });
  canvas.addEventListener("pointerleave",()=>{hover=null;draw();});
  canvas.addEventListener("keydown",event=>{
    const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[event.key];
    if(!d)return;
    event.preventDefault();const q=hover??[(projection.xmin+projection.xmax)/2,0];
    probe(q[0]+d[0]*fields.h,q[1]+d[1]*fields.h);
  });
  slider.max=frames.length;
  function update(i){
    index=Math.max(0,Math.min(frames.length-1,i));
    const f=frames[index];slider.value=index+1;slider.setAttribute("aria-valuetext",atlasT("第 "+f.n+" 帧，照片 "+f.photo));
    byId("frameLabel").textContent=f.n+" / "+frames.length;byId("photo").textContent="PHOTO "+f.photo;
    byId("count").textContent=f.count.toLocaleString("en-US");byId("added").textContent="+"+f.newBonds.length;
    if(currentDataset==="cohesive")byId("softeningCount").textContent=f.softening.toLocaleString("en-US");
    byId("prev").disabled=index===0;byId("next").disabled=index===frames.length-1;
    currentPoints=aggregate(index);updateCharts(index);draw();
  }
  function stop(){clearInterval(timer);timer=0;byId("play").textContent=atlasT("播放 ▷");}
  function start(){
    stop();if(index===frames.length-1)update(0);
    byId("play").textContent=atlasT("暂停 Ⅱ");
    timer=setInterval(()=>{update(index+1);if(index===frames.length-1)stop();},370/Number(byId("speed").value));
  }
  byId("play").addEventListener("click",()=>timer?stop():start());
  byId("speed").addEventListener("change",()=>{if(timer)start();});
  byId("first").addEventListener("click",()=>{stop();update(first);});
  byId("prev").addEventListener("click",()=>{stop();update(index-1);});
  byId("next").addEventListener("click",()=>{stop();update(index+1);});
  slider.addEventListener("input",()=>{stop();update(Number(slider.value)-1);});
  fieldMode.addEventListener("change",draw);
  byId("zoom").addEventListener("change",()=>{hover=null;draw();});
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();});
  new ResizeObserver(draw).observe(canvas);update(index);
  const requested=initialUrl.searchParams.get("dataset");
  if(requested==="cohesive" || requested==="fine"){
    meshPicker.value=requested;chooseDataset(requested,true);
  }
})();
