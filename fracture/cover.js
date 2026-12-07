(() => {
  const canvas=document.getElementById("coverCanvas");
  const {outline,viewport,path,line,grid,text}=fractureDrawing;
  const frame=fractureReplay.frames.find(f=>f.n===52) || fractureReplay.frames.at(-1);
  const bonds=fractureReplay.frames.filter(f=>f.n<=frame.n).flatMap(f=>f.newBonds);
  document.getElementById("coverCaption").textContent="Face 1 · 照片 "+frame.photo+" · 断键投影";
  function draw(){
    const {ctx,w,h}=viewport(canvas);grid(ctx,w,h);
    const scale=Math.min(w/294,h/240);
    const p=(x,z,t=0)=>[w*.495+scale*(.98*x+.16*z+.50*t-12),h*.52+scale*(-.23*x-.95*z-.38*t+8)];
    const front=outline.map(([x,z])=>p(x,z)),back=outline.map(([x,z])=>p(x,z,50));
    path(ctx,back,"#697c80","#9cafac");
    for(let i=0;i<outline.length;i++){
      const j=(i+1)%outline.length;const z=outline[i][1];
      const top=outline[j][1]===z;
      path(ctx,[front[i],front[j],back[j],back[i]],top?"#acb8b1":"#647b7d","#344a51",.7);
      if(top || outline[j][0]===100){
        for(let k=3;k<50;k+=4)line(ctx,p(...outline[i],k),p(...outline[j],k),"#233e4b33",.45);
      }
    }
    const grad=ctx.createLinearGradient(w*.2,h*.2,w*.8,h*.8);grad.addColorStop(0,"#e3dfce");grad.addColorStop(.6,"#c0c8bd");grad.addColorStop(1,"#a8b6af");
    path(ctx,front,grad,"#dae0d5",1);
    ctx.save();ctx.clip();
    for(let z=-75;z<=75;z+=5) line(ctx,p(-100,z),p(100,z),"#3c595438",.6);
    for(let x=-100;x<=100;x+=5) line(ctx,p(x,-75),p(x,75),"#3c59543b",.6);
    let state=419;const rand=()=>{state=(1664525*state+1013904223)>>>0;return state/4294967296;};
    for(let i=0;i<2900;i++){const [x,y]=p(-100+200*rand(),-75+150*rand());ctx.fillStyle=i%2?"#4b5b5440":"#fff8da54";ctx.fillRect(x,y,.5+rand(),.6+rand());}
    for(const [x,z,X,Z,sign] of bonds) line(ctx,p(x,z),p(X,Z),sign>0?"#d54822bd":"#744bae",Math.max(1,scale*.75));
    ctx.restore();
    const a=p(-100,-88),b=p(100,-88);
    line(ctx,a,b,"#a0b3bd90");for(const pos of [a,b])line(ctx,[pos[0]-2,pos[1]-4],[pos[0]+2,pos[1]+4],"#bac7c9");
    const m=p(0,-96);text(ctx,"200 mm",m[0],m[1]+5,"#cfdbdc","center",10);
    const tip=p(60,2.5),end=[Math.min(w-16,tip[0]+37*scale),Math.max(22,tip[1]-43*scale)];
    line(ctx,tip,end,"#e97b51",1.2);const cap=[Math.min(w-12,end[0]+22*scale),end[1]];line(ctx,end,cap,"#e97b51",1.2);
    ctx.beginPath();ctx.arc(...tip,3.1,0,Math.PI*2);ctx.strokeStyle="#b14322";ctx.stroke();
    text(ctx,"R / +60",cap[0],cap[1]-5,"#71321f","right",10);
    const o=[19,h-22];line(ctx,o,[o[0]+18,o[1]-4],"#a8bbb9");line(ctx,o,[o[0]-3,o[1]-17],"#a8bbb9");text(ctx,"Y",o[0]+20,o[1]-3);text(ctx,"Z",o[0]-5,o[1]-20);
  }
  new ResizeObserver(draw).observe(canvas);draw();
})();
