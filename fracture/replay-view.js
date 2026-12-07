(() => {
  const {viewport,front,grid,path,outline,line,text,arrow}=fractureDrawing;
  const canvas=document.getElementById("replayCanvas"),slider=document.getElementById("timeline"),play=document.getElementById("play");
  const records=fractureReplay.frames, first=records.findIndex(f=>f.newBonds.length>0);
  const bonds=records.flatMap(f=>f.newBonds);
  let index=Math.max(0,first),timer=0;
  slider.max=records.length;
  const maxUm=Math.max(1,...records.flatMap(f=>[...f.boundary.top,...f.boundary.bottom].map(q=>Math.hypot(q[1],q[2]))));
  function draw(){
    const {ctx,w,h}=viewport(canvas),{p,s}=front(w,h);
    grid(ctx,w,h);
    path(ctx,outline.map(([x,z])=>p(x,z)),"#647984","#bbcbca",1.2);
    ctx.save();ctx.clip();
    for(let x=-100;x<=100;x+=5)line(ctx,p(x,-75),p(x,75),"#253e4b55",.6);
    for(let z=-75;z<=75;z+=5)line(ctx,p(-100,z),p(100,z),"#253e4b55",.6);
    ctx.restore();
    const f=records[index];
    for(let i=0;i<f.count;i++){
      const [x,z,X,Z,sign]=bonds[i];line(ctx,p(x,z),p(X,Z),sign>0?"#ff9364":"#dac3ff",Math.max(1.4,1.2*s));
    }
    for(const edge of ["top","bottom"]){
      const z=edge==="top"?76:-76;
      f.boundary[edge].forEach(([x,uy,uz])=>{
        const a=p(x,z),b=p(x+24*uy/maxUm,z+24*uz/maxUm);
        arrow(ctx,a,b,"#99efe6",1.5);
        ctx.fillStyle="#99efe6";ctx.fillRect(a[0]-1,a[1]-1,2,2);
      });
    }
    text(ctx,"−100",p(-100,-84)[0],p(-100,-84)[1],"#c0cdd0","center");text(ctx,"+100",p(100,-84)[0],p(100,-84)[1],"#c0cdd0","center");
    const mm=Number((maxUm/2).toPrecision(2)),px=24*mm/maxUm*s;
    arrow(ctx,[12,15],[12+px,15],"#99efe6");text(ctx,mm+" µm",17+px,18,"#aadecF","left",9);
  }
  function update(i){index=i;slider.value=i+1;const f=records[i];slider.setAttribute("aria-valuetext",atlasT("第 "+f.n+" 帧，照片 "+f.photo));
    document.getElementById("frameLabel").textContent=f.n+" / "+records.length;
    document.getElementById("photo").textContent="PHOTO "+f.photo;
    document.getElementById("count").textContent=f.count.toLocaleString("zh-CN");
    document.getElementById("added").textContent="+"+f.newBonds.length;draw();
  }
  function stop(){clearInterval(timer);timer=0;play.textContent=atlasT("播放 ▷");}
  slider.addEventListener("input",()=>{stop();update(Number(slider.value)-1);});
  document.getElementById("first").addEventListener("click",()=>{stop();update(first<0?0:first);});
  play.addEventListener("click",()=>{if(timer){stop();return;}if(index===records.length-1)update(0);
    play.textContent=atlasT("暂停 Ⅱ");timer=setInterval(()=>{if(index+1<records.length)update(index+1);if(index===records.length-1)stop();},280);
  });
  new ResizeObserver(draw).observe(canvas);update(index);
})();
