(() => {
  const canvas = document.getElementById("coverCanvas");
  const { viewport, outline, path, line } = fractureDrawing;
  const frames = fractureReplay.frames;
  const last = frames.at(-1);
  const sites = new Map();
  let tension = 0;
  let compression = 0;

  for (const frame of frames) {
    for (const [y1, z1, y2, z2, sign] of frame.newBonds) {
      const y = (y1 + y2) / 2;
      const z = (z1 + z2) / 2;
      const key = y + "," + z;
      if (!sites.has(key)) sites.set(key, { y, z, tension: 0, compression: 0 });
      const site = sites.get(key);
      if (sign > 0) { site.tension++; tension++; }
      else { site.compression++; compression++; }
    }
  }
  const samples = [...sites.values()].sort((a,b) => a.y-b.y || a.z-b.z);
  const en = atlasLang === "en";
  const word = (zh, english) => en ? english : zh;
  const palette = {
    field: "#18222b", specimen: "#2a3640", edge: "#9daeb7", axis: "#61737e",
    grid: "#35434d", label: "#d4dfe3", muted: "#a4b6c1",
    tension: "#f0a34f", compression: "#63b9e8"
  };
  const windowYZ = { left: -68, right: 68, bottom: -11, top: 22 };
  const caption = document.getElementById("coverCaption");
  if (caption) caption.textContent = word("Face 1 · 照片 ", "Face 1 · photo ") + last.photo;
  const instruction = word("点选数据点查看坐标，聚焦后可用方向键选择。",
    "Select a point for coordinates. With the plot focused, use the arrow keys to inspect points.");
  canvas.title = instruction;
  canvas.tabIndex = 0;
  canvas.setAttribute("aria-description", instruction);

  const live = document.createElement("span");
  Object.assign(live.style, { position:"absolute", width:"1px", height:"1px", overflow:"hidden", clipPath:"inset(50%)" });
  live.setAttribute("aria-live", "polite");
  canvas.after(live);
  let active = -1;
  let hits = [];

  function label(ctx, value, x, y, size, color=palette.muted, align="left", bold=false) {
    ctx.font = (bold ? "600 " : "") + size + 'px "Segoe UI", "Microsoft YaHei", sans-serif';
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  }

  function circle(ctx, x, y, radius, fill) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI*2);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function point(ctx, x, y, site, unit) {
    const count = site.tension + site.compression;
    const radius = unit * Math.sqrt(count);
    circle(ctx, x, y, radius, site.tension ? palette.tension : palette.compression);
    if (site.tension && site.compression) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.arc(x, y, radius, -Math.PI/2, -Math.PI/2 + 2*Math.PI*site.compression/count);
      ctx.closePath();
      ctx.fillStyle = palette.compression;
      ctx.fill();
    }
    return radius;
  }

  function readout(site) {
    return "Y " + site.y + " · Z " + site.z + " mm    " +
      word("拉 ", "T ") + site.tension + " / " + word("压 ", "C ") + site.compression;
  }

  function draw() {
    const { ctx, w, h } = viewport(canvas);
    if (!w || !h) return;
    const small = w < 450;
    const edge = small ? 12 : 22;
    const font = small ? 10 : 12;
    const divider = Math.round(h*.44);
    ctx.fillStyle = palette.field;
    ctx.fillRect(0, 0, w, h);

    // Full specimen at equal Y/Z scale. The rectangle identifies the detailed window below.
    const overviewWidth = w*.47;
    const overviewScale = Math.min((overviewWidth - 2*edge)/200, (divider-31)/150);
    const ov = (y,z) => [overviewWidth*.5 + y*overviewScale, (divider+15)*.5 - z*overviewScale];
    label(ctx, word("试件全景", "Specimen overview"), edge, 12, font, palette.label, "left", true);
    path(ctx, outline.map(([y,z]) => ov(y,z)), palette.specimen, palette.edge, .9);
    for (const site of samples) point(ctx, ...ov(site.y,site.z), site, .39*overviewScale);
    const rect = [[windowYZ.left,windowYZ.bottom],[windowYZ.right,windowYZ.bottom],
      [windowYZ.right,windowYZ.top],[windowYZ.left,windowYZ.top]];
    ctx.setLineDash([3,3]);
    path(ctx, rect.map(([y,z])=>ov(y,z)), null, "#b1c1c9", .9);
    ctx.setLineDash([]);

    const lx = overviewWidth + edge*.45;
    const step = Math.min(small ? 20 : 27, (divider-10)/4);
    const ly = (divider-3*step)*.5;
    label(ctx, word("累计断键", "Cumulative bond failures"), lx, ly, font, palette.label, "left", true);
    for (const [i, color, title, count] of [
      [1,palette.tension,word("受拉", "Tension"),tension],
      [2,palette.compression,word("受压", "Compression"),compression]
    ]) {
      circle(ctx, lx+3.5, ly+i*step, 3.7, color);
      label(ctx, title, lx+14, ly+i*step, font, palette.label);
      label(ctx, count.toLocaleString(en?"en-US":"zh-CN"), w-edge, ly+i*step, font, color, "right", true);
    }
    label(ctx,word("点面积 ∝ 同址断键数","Point area ∝ bonds at site"),lx,ly+3*step,font-.5);
    line(ctx,[edge,divider],[w-edge,divider],palette.grid,.85);

    const plotTitle = word("缺口间区域（局部放大）","Inter-notch region · enlarged");
    label(ctx,plotTitle,edge,divider+14,font,palette.label,"left",true);
    // Independent, equally scaled axes: the enlarged corridor is bounded by the overview box.
    const available = { x: edge+(small?19:27), y: divider+27, w: w-edge*2-(small?25:34), h: h-divider-(small?52:64) };
    const spanY=windowYZ.right-windowYZ.left, spanZ=windowYZ.top-windowYZ.bottom;
    const scale = Math.min(available.w/spanY, available.h/spanZ);
    const left = available.x + (available.w-scale*spanY)/2;
    const top = available.y + (available.h-scale*spanZ)/2;
    const right=left+spanY*scale, bottom=top+spanZ*scale;
    const project = (y,z) => [left+(y-windowYZ.left)*scale, top+(windowYZ.top-z)*scale];

    ctx.save();
    ctx.beginPath();ctx.rect(left,top,right-left,bottom-top);ctx.clip();
    path(ctx,outline.map(([y,z])=>project(y,z)),palette.specimen,palette.edge,.9);
    for(const y of [-60,-40,-20,0,20,40,60]) line(ctx,project(y,windowYZ.bottom),project(y,windowYZ.top),palette.grid,.65);
    for(const z of [-10,0,10,20]) line(ctx,project(windowYZ.left,z),project(windowYZ.right,z),palette.grid,.65);
    const unit = Math.max(.54, scale*.295);
    hits = samples.map(site => {
      const [x,y] = project(site.y,site.z);
      return { x,y, radius:point(ctx,x,y,site,unit) };
    });
    if (active >= 0) {
      const h = hits[active];
      ctx.beginPath();ctx.arc(h.x,h.y,Math.max(5,h.radius+3),0,Math.PI*2);
      ctx.strokeStyle="#ffffff";ctx.lineWidth=1.1;ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle=palette.axis;ctx.lineWidth=.8;ctx.strokeRect(left,top,right-left,bottom-top);
    for(const y of [-60,-40,-20,0,20,40,60]){
      const x=project(y,0)[0];line(ctx,[x,bottom],[x,bottom+3],palette.axis);
      label(ctx,String(y),x,bottom+10,font-1,palette.muted,"center");
    }
    for(const z of [-10,0,10,20]){
      const y=project(0,z)[1];line(ctx,[left-3,y],[left,y],palette.axis);
      label(ctx,String(z),left-5,y,font-1,palette.muted,"right");
    }
    label(ctx,"Z (mm)",left,top-7,font-1);
    label(ctx,"Y (mm)",right,h-7,font-1,palette.muted,"right");
    if (active >= 0) {
      label(ctx,readout(samples[active]),edge,h-7,font-1,palette.label);
    }
  }

  function select(index, announce=false) {
    if (index === active) return;
    active = index;
    if (announce && active >= 0) live.textContent = readout(samples[active]);
    draw();
  }

  function nearest(event) {
    const bounds = canvas.getBoundingClientRect();
    const x=event.clientX-bounds.left, y=event.clientY-bounds.top;
    let index=-1, distance=event.pointerType==="touch" ? 13 : 8;
    hits.forEach((hit,i) => {
      const separation = Math.hypot(x-hit.x,y-hit.y);
      if (separation < distance) { distance=separation; index=i; }
    });
    return index;
  }
  canvas.addEventListener("pointermove",event => {
    if(event.pointerType!=="touch") select(nearest(event));
  });
  canvas.addEventListener("pointerleave",event => {
    if(event.pointerType!=="touch") select(-1);
  });
  canvas.addEventListener("pointerdown",event => select(nearest(event),true));
  canvas.addEventListener("keydown",event => {
    if (event.key==="Escape") { select(-1); return; }
    if (!["ArrowLeft","ArrowRight","Home","End"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key==="Home" ? 0 : event.key==="End" ? samples.length-1 :
      active+(event.key==="ArrowLeft" ? -1 : 1);
    select(Math.max(0,Math.min(samples.length-1,next)),true);
  });
  new ResizeObserver(draw).observe(canvas);
  draw();
})();
