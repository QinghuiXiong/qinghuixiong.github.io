globalThis.fractureDrawing = (() => {
  const outline = [[-100,-75],[100,-75],[100,-2.5],[60,-2.5],[60,2.5],[100,2.5],[100,75],[-100,75],[-100,2.5],[-60,2.5],[-60,-2.5],[-100,-2.5]];
  function viewport(canvas) {
    const w=canvas.clientWidth, h=canvas.clientHeight, d=Math.min(window.devicePixelRatio || 1,2);
    if(canvas.width!==Math.round(w*d) || canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);}
    const ctx=canvas.getContext("2d");
    ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
    return {ctx,w,h};
  }
  function path(ctx,points,fill,stroke,width=1) {
    ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();
    if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
  }
  function line(ctx,a,b,color,width=1) {
    ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
  function grid(ctx,w,h) {
    ctx.fillStyle="#b8cdd522";
    for(let x=12;x<w;x+=18)for(let y=9;y<h;y+=18)ctx.fillRect(x,y,1,1);
  }
  function front(w,h) {
    const s=Math.min((w-66)/216,(h-32)/185);
    return {s,p:(x,y)=>[w/2+x*s,h/2-y*s]};
  }
  function text(ctx,value,x,y,color="#a8b7bf",align="left",size=10) {
    ctx.fillStyle=color;ctx.font=size+'px Consolas, monospace';ctx.textAlign=align;ctx.fillText(value,x,y);ctx.textAlign="left";
  }
  function arrow(ctx,a,b,color,width=1.5) {
    const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
    if(len<1)return;line(ctx,a,b,color,width);
    const head=Math.min(6,len*.36),ux=dx/len,uy=dy/len;
    path(ctx,[b,[b[0]-head*ux+head*.48*uy,b[1]-head*uy-head*.48*ux],[b[0]-head*ux-head*.48*uy,b[1]-head*uy+head*.48*ux]],color);
  }
  return {outline,viewport,path,line,grid,front,text,arrow};
})();
