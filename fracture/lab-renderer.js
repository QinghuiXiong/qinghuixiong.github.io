/* Scientific views of the teaching lattice. Both fields use the same
   piecewise-linear interpolation on the deformed geometry. */
globalThis.createLabRenderer = function createLabRenderer(canvas, initial, redraw) {
  const {viewport, front, line, path, text, arrow} = fractureDrawing;
  const local = (zh, en) => atlasLang === "zh" ? zh : en;
  const lattice = new Map(initial.nodes.map(n => [n.x + "," + n.y, n]));
  const top = initial.nodes.filter(n => n.y === 75);
  const bottom = initial.nodes.filter(n => n.y === -75);
  const paths = [], vertices = [], vertexIndex = new Map();
  const events = [];
  let mode = "tensile", activeTime = 0, consumed = 0, latest = -Infinity;
  const pulseDuration = .62;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  reducedMotion.addEventListener("change", () => {
    if (reducedMotion.matches) {
      for (const event of events) event.start = -Infinity;
      latest = -Infinity;
    }
    redraw();
  });

  // Both notch faces end halfway between the missing center row and the
  // nearest material row. Carry the nearest interior value to a free face.
  function vertex(x, z) {
    const key = x + "," + z;
    if (vertexIndex.has(key)) return vertexIndex.get(key);
    let a = lattice.get(key), b = a, t = 0;
    if (Math.abs(z) === 2.5) {
      b = lattice.get(x + "," + Math.sign(z) * 5);
      a = lattice.get(x + ",0") || b;
      t = .5;
    }
    const id = vertices.length;
    vertices.push({x, z, a, b, t, px:0, py:0, value:0});
    vertexIndex.set(key, id);
    return id;
  }

  const levels = [];
  for (let z=-75; z<=75; z+=5) levels.push(z);
  levels.push(-2.5, 2.5);
  levels.sort((a,b) => a-b);
  for (let j=1; j<levels.length; j++) {
    const z0=levels[j-1], z1=levels[j];
    for (let x=-100; x<100; x+=5) {
      if (Math.abs(x+2.5)>60 && z0>=-2.5 && z1<=2.5) continue;
      const a=vertex(x,z0), b=vertex(x+5,z0), c=vertex(x+5,z1), d=vertex(x,z1);
      paths.push([a,b,c], [a,c,d]);
    }
  }

  const field = document.createElement("canvas");
  const fieldCtx = field.getContext("2d");
  const xmin=-111, zmax=87, spanX=222, spanZ=174;
  const res=1.65;
  field.width=Math.ceil(spanX*res); field.height=Math.ceil(spanZ*res);
  const pixels=fieldCtx.createImageData(field.width, field.height);
  const pixel32=new Uint32Array(pixels.data.buffer);
  const littleEndian=new Uint8Array(new Uint32Array([1]).buffer)[0]===1;
  function palette(stops) {
    return Uint32Array.from({length:256},(_,i)=>{
      const q=i/255*(stops.length-1), j=Math.min(stops.length-2,Math.floor(q));
      const [r,g,b]=stops[j].map((v,k)=>Math.round(v+(stops[j+1][k]-v)*(q-j)));
      return littleEndian ? (255<<24|b<<16|g<<8|r)>>>0 : (r<<24|g<<16|b<<8|255)>>>0;
    });
  }
  const tensile=palette([[31,55,83],[36,86,135],[40,137,164],[82,185,168],[192,218,139],[255,220,109]]);
  const damage=palette([[35,47,73],[64,66,114],[110,78,152],[179,96,156],[238,144,129],[255,218,143]]);
  const directionColors=["#ffce66","#f784cd","#ff795f","#70e0ff"];

  function interpolate(cmap) {
    pixel32.fill(0);
    for (const v of vertices) {
      const {a,b,t}=v;
      v.px=(v.x+a.ux+(b.ux-a.ux)*t-xmin)*res;
      v.py=(zmax-v.z-a.uy-(b.uy-a.uy)*t)*res;
      const aa=mode==="tensile"?a.level:a.damage, bb=mode==="tensile"?b.level:b.damage;
      v.value=Math.max(0, Math.min(1, aa+(bb-aa)*t))*255;
    }
    for (const indices of paths) {
      const a=vertices[indices[0]],b=vertices[indices[1]],c=vertices[indices[2]];
      const dx1=b.px-a.px,dy1=b.py-a.py,dx2=c.px-a.px,dy2=c.py-a.py;
      const det=dx1*dy2-dx2*dy1;
      if (Math.abs(det)<1e-8) continue;
      const x0=Math.max(0,Math.ceil(Math.min(a.px,b.px,c.px)-.5));
      const x1=Math.min(field.width-1,Math.floor(Math.max(a.px,b.px,c.px)-.5));
      const y0=Math.max(0,Math.ceil(Math.min(a.py,b.py,c.py)-.5));
      const y1=Math.min(field.height-1,Math.floor(Math.max(a.py,b.py,c.py)-.5));
      for (let y=y0;y<=y1;y++) {
        const ry=y+.5-a.py;
        let u=((x0+.5-a.px)*dy2-ry*dx2)/det, v=(ry*dx1-(x0+.5-a.px)*dy1)/det;
        const du=dy2/det, dv=-dy1/det;
        for (let x=x0;x<=x1;x++,u+=du,v+=dv) {
          if (u<-.00001 || v<-.00001 || u+v>1.00001) continue;
          const value=Math.max(0,Math.min(255,Math.round(a.value+u*(b.value-a.value)+v*(c.value-a.value))));
          pixel32[y*field.width+x]=cmap[value];
        }
      }
    }
    fieldCtx.putImageData(pixels,0,0);
  }

  function record(snapshot) {
    while (consumed<snapshot.broken.length) {
      const bond=snapshot.broken[consumed++];
      const a=lattice.get(bond.x1+","+bond.y1), b=lattice.get(bond.x2+","+bond.y2);
      const dx=b.x-a.x,dz=b.y-a.y;
      const direction=dz===0?0:dx===0?2:dx*dz>0?1:3;
      const start=reducedMotion.matches ? -Infinity : activeTime;
      events.push({a,b,dir:direction,start});
      latest=start;
    }
  }

  let fieldNeedsPaint=true;
  function draw(snapshot) {
    const {ctx,w,h}=viewport(canvas);
    if(!w||!h)return null;
    const {p,s}=front(w,h);
    const ground=ctx.createLinearGradient(0,0,w*.6,h);
    ground.addColorStop(0,"#15283b"); ground.addColorStop(.65,"#111f30"); ground.addColorStop(1,"#101b2b");
    ctx.fillStyle=ground;ctx.fillRect(0,0,w,h);
    const small=w<520 || h<300;
    const [left,topEdge]=p(-100,75),[right,bottomEdge]=p(100,-75);
    for(let x=-100;x<=100;x+=25){
      const xx=p(x,0)[0];
      line(ctx,[xx,8],[xx,h-9],x%50===0?"#5a768733":"#5a76871e",1);
    }
    for(let z=-75;z<=75;z+=25){
      const yy=p(0,z)[1];
      line(ctx,[Math.max(8,left-32),yy],[Math.min(w-8,right+32),yy],"#5a768733",1);
    }
    if (fieldNeedsPaint) {
      interpolate(mode==="tensile"?tensile:damage);
      fieldNeedsPaint=false;
    }
    ctx.drawImage(field,...p(xmin,zmax),field.width*s/res,field.height*s/res);

    // Draw a sparse sample of the actual material nodes. These dots move with
    // the solver; notch voids stay empty even under mixed-mode loading.
    ctx.fillStyle="#deeffb4a";
    const spacing=small?10:5;
    const dot=small?.8:Math.max(.85,Math.min(1.2,s*.38));
    for(const n of snapshot.nodes){
      if(n.x%spacing || n.y%spacing)continue;
      const [x,y]=p(n.x+n.ux,n.y+n.uy);
      ctx.fillRect(x-dot/2,y-dot/2,dot,dot);
    }

    const radius=Math.max(1.8,Math.min(3.3,s*.98));
    for(const event of events){
      const {a,b}=event, xy=p((a.x+a.ux+b.x+b.ux)/2,(a.y+a.uy+b.y+b.uy)/2);
      ctx.beginPath();ctx.arc(...xy,radius,0,Math.PI*2);
      ctx.fillStyle=directionColors[event.dir];ctx.fill();
      ctx.strokeStyle="#132339"; ctx.lineWidth=Math.max(.45,radius*.24);ctx.stroke();
      const age=activeTime-event.start;
      if(!reducedMotion.matches && age>=0 && age<pulseDuration){
        const f=age/pulseDuration;
        ctx.save();ctx.globalAlpha=.75*(1-f);
        ctx.beginPath();ctx.arc(...xy,radius*(1.25+2.6*f),0,Math.PI*2);
        ctx.strokeStyle=directionColors[event.dir];ctx.lineWidth=.9;ctx.stroke();ctx.restore();
      }
    }

    // Boundary bars stay on the current grips. The upper hit region also has
    // a keyboard-accessible equivalent in the three displacement sliders.
    let upper;
    for (const [row,dir] of [[top,-1],[bottom,1]]) {
      const first=row[0],last=row.at(-1),a=p(first.x+first.ux,first.y+first.uy),b=p(last.x+last.ux,last.y+last.uy);
      const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy),nx=-dy/len*dir,ny=dx/len*dir;
      const A=[a[0]+nx*3,a[1]+ny*3],B=[b[0]+nx*3,b[1]+ny*3];
      const thickness=small?3.2:4.5;
      path(ctx,[A,B,[B[0]+nx*thickness,B[1]+ny*thickness],[A[0]+nx*thickness,A[1]+ny*thickness]],dir<0?"#8edbd3":"#a9b8c270");
      if (dir<0) {
        const cx=(A[0]+B[0])/2, cy=(A[1]+B[1])/2;
        path(ctx,[[cx,cy-5],[cx+5,cy],[cx,cy+5],[cx-5,cy]],"#152739","#a4eee4",1.4);
        text(ctx,local("拖动夹具","DRAG GRIP"),cx+9,Math.max(11,cy-5),"#b3e5e0","left",small?8:9);
        upper={left:A,right:B,cx,cy,s};
      }else{
        for(let i=0;i<=12;i++){const t=i/12;const x=A[0]+(B[0]-A[0])*t,y=A[1]+(B[1]-A[1])*t;line(ctx,[x-2,y+6],[x+1,y+3],"#c7d4dc9c",.7);}
      }
    }

    const origin=[Math.max(13,left-(small?24:38)),Math.min(h-14,bottomEdge+14)];
    arrow(ctx,origin,[origin[0]+16,origin[1]],"#9fb9c6",1);
    arrow(ctx,origin,[origin[0],origin[1]-14],"#9fb9c6",1);
    text(ctx,"Y",origin[0]+19,origin[1]+3,"#bfd2db","left",9);
    text(ctx,"Z",origin[0]-2,origin[1]-17,"#bfd2db","left",9);
    if (!small) {
      for(const z of [-50,0,50]) text(ctx,String(z),left-9,p(0,z)[1]+3,"#9eb8c8","right",9);
      for(const x of [-50,0,50]) text(ctx,String(x),p(x,0)[0],Math.min(h-3,bottomEdge+16),"#9eb8c8","center",9);
    }
    return upper;
  }

  return {
    draw,
    advance(dt){activeTime+=dt;},
    capture(snapshot){record(snapshot);fieldNeedsPaint=true;},
    hasPulses:()=>!reducedMotion.matches && activeTime-latest<pulseDuration,
    reset(){events.length=0;consumed=0;activeTime=0;latest=-Infinity;fieldNeedsPaint=true;},
    setMode(next){mode=next;fieldNeedsPaint=true;}
  };
};
