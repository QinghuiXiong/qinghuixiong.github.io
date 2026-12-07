/* Time histories from the loaded solver state or the released camera records. */
globalThis.fractureTelemetry = (() => {
  const en = atlasLang === "en";
  const label = (zh, english) => en ? english : zh;
  const palette = ["#2860ab", "#945322", "#286655"];
  const sampleLimit = 181;
  const format = (value, decimals) => Number(value).toLocaleString(en ? "en-US" : "zh-CN", {
    minimumFractionDigits: decimals, maximumFractionDigits: decimals
  });

  function createPanel(anchor, series, options) {
    const panel = document.createElement("section");
    panel.className = "history-panel";
    const head = document.createElement("div");
    head.className = "history-heading";
    const heading = document.createElement("h2");
    heading.textContent = options.title;
    const clock = document.createElement("output");
    clock.className = "history-clock";
    head.append(heading, clock);
    const figures = document.createElement("div");
    figures.className = "history-figures";
    const help = document.createElement("p");
    help.className = "history-note";
    help.textContent = options.note;
    const download = document.createElement("button");
    download.type = "button";
    download.className = "history-download";
    download.textContent = label("导出曲线 CSV", "Export curves CSV");
    const footer = document.createElement("div");
    footer.className = "history-footer";
    footer.append(help, download);
    panel.append(head, figures, footer);
    anchor.after(panel);
    const main = anchor.closest("main");
    const chooser = document.createElement("div");
    chooser.className = "history-mobile-chooser";
    chooser.setAttribute("role", "group");
    chooser.setAttribute("aria-label", label("仪表面板","Instrument panel"));
    const views = [
      ["controls", options.seek ? label("回放控制","Replay controls") : label("加载控制","Loading controls")],
      ["history", label("变化曲线","Time histories")]
    ];
    function selectPanel(view) {
      main.dataset.mobilePanel = view;
      for (const button of chooser.children) button.setAttribute("aria-pressed", String(button.value === view));
    }
    for (const [id,title] of views) {
      const button = document.createElement("button");
      button.type = "button"; button.value = id; button.textContent = title;
      button.addEventListener("click", () => selectPanel(id));
      chooser.append(button);
    }
    anchor.insertBefore(chooser, anchor.querySelector("aside"));
    selectPanel("controls");
    let rows = [], selected = 0;
    const charts = series.map((s, k) => {
      const fig = document.createElement("figure");
      const caption = document.createElement("figcaption");
      const name = document.createElement("span");
      name.textContent = s.title;
      const reading = document.createElement("output");
      caption.append(name, reading);
      const canvas = document.createElement("canvas");
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", s.title);
      fig.append(caption, canvas);
      figures.append(fig);
      if (options.seek) {
        function seek(event) {
          if (!rows.length) return;
          const box = canvas.getBoundingClientRect();
          const q = Math.max(0, Math.min(1, (event.clientX - box.left - 38) / Math.max(1, box.width - 50)));
          const wanted = rows[0][0] + q * (rows.at(-1)[0] - rows[0][0]);
          const nearest = rows.reduce((best,row,i) => Math.abs(row[0]-wanted)<Math.abs(rows[best][0]-wanted)?i:best,0);
          options.seek(nearest);
        }
        canvas.classList.add("seekable");
        canvas.addEventListener("pointerdown", event => {
          canvas.setPointerCapture(event.pointerId);
          seek(event);
        });
        canvas.addEventListener("pointermove", event => {
          if (canvas.hasPointerCapture(event.pointerId)) seek(event);
        });
      }
      return {canvas, name, reading, series:s, color:palette[k]};
    });

    function draw() {
      if (!rows.length) return;
      const row = rows[selected];
      clock.textContent = options.clock(row[0]);
      charts.forEach(({canvas, reading, series:s, color}, k) => {
        const rect = canvas.getBoundingClientRect();
        if (rect.width < 1) return;
        const w = rect.width, h = rect.height, d = Math.min(2,devicePixelRatio||1);
        if (canvas.width !== Math.round(w*d) || canvas.height !== Math.round(h*d)) {
          canvas.width = Math.round(w*d); canvas.height = Math.round(h*d);
        }
        const ctx = canvas.getContext("2d");
        ctx.setTransform(d,0,0,d,0,0);
        ctx.clearRect(0,0,w,h);
        const values = rows.map(v=>v[k+1]);
        const low = Math.min(0,...values), high = Math.max(low+s.minSpan,...values);
        const left = 38, right = w-12, top = 9, bottom = h-20;
        const first = rows[0][0], last = rows.at(-1)[0];
        const px = v => left + (v-first)/Math.max(1,last-first)*(right-left);
        const py = v => bottom - (v-low)/(high-low)*(bottom-top);
        ctx.font = '10px Consolas, monospace';
        ctx.lineWidth=1;
        const ticks = new Set([low, high]);
        if(low<0 && high>0) ticks.add(0);
        for (const value of ticks) {
          const y=py(value);
          ctx.strokeStyle=value===0?"#a6a79c":"#cccbbf";
          ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(right,y);ctx.stroke();
          ctx.textAlign="right";ctx.fillStyle="#53564d";
          ctx.fillText(format(value,s.ticks),left-5,y+3);
        }
        ctx.strokeStyle=color;ctx.lineWidth=1.8;ctx.lineJoin="round";ctx.beginPath();
        rows.forEach((v,i)=>{
          const x=px(v[0]), y=py(v[k+1]);
          if(!i)ctx.moveTo(x,y);
          else {if(s.stepped)ctx.lineTo(x,py(rows[i-1][k+1]));ctx.lineTo(x,y);}
        });
        ctx.stroke();
        const x=px(row[0]), y=py(row[k+1]);
        ctx.strokeStyle="#4e5148";ctx.lineWidth=.8;ctx.setLineDash([3,3]);ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,bottom);ctx.stroke();ctx.setLineDash([]);
        ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,3.3,0,2*Math.PI);ctx.fill();
        ctx.fillStyle="#53564d";ctx.textAlign="left";ctx.fillText(options.tick(first),left,h-5);
        ctx.textAlign="right";ctx.fillText(options.tick(last),right,h-5);
        const value = format(row[k+1],s.decimals) + (s.unit ? " "+s.unit : "");
        reading.textContent=value;
        canvas.setAttribute("aria-label",s.title+" · "+value+" · "+clock.textContent);
      });
    }
    download.addEventListener("click",()=>{
      const header=[options.csvAxis,...series.map(s=>s.key)].join(",");
      const lines=rows.map(r=>r.join(",")).join("\r\n");
      const url=URL.createObjectURL(new Blob([header+"\r\n"+lines+"\r\n"],{type:"text/csv;charset=utf-8"}));
      const link=document.createElement("a");link.href=url;link.download=options.filename;link.click();
      setTimeout(()=>URL.revokeObjectURL(url),3000);
    });
    new ResizeObserver(draw).observe(figures);
    const render=(data,i) => { rows=data;selected=i;draw(); };
    render.setSeriesLabel=(index,title,key)=>{
      const chart=charts[index];
      chart.series.title=title;chart.series.key=key;
      chart.name.textContent=title;chart.canvas.setAttribute("aria-label",title);
    };
    return render;
  }
  function live(anchor){
    let step=0, rows=[];
    const render=createPanel(anchor,[
      {title:label("上夹具平均竖向位移","Mean vertical grip displacement"),key:"mean_top_uz_mm",unit:"mm",minSpan:.1,ticks:1,decimals:2},
      {title:label("完整键最大拉伸比","Peak intact-bond tensile ratio"),key:"max_intact_tensile_ratio",unit:"",minSpan:1,ticks:1,decimals:3},
      {title:label("累计断键数","Cumulative broken bonds"),key:"broken_bonds",unit:"",minSpan:1,ticks:0,decimals:0,stepped:true}
    ],{
      title:label("实时加载历程","Live loading history"),clock:n=>label("求解步 ","Solver step ")+format(n,0),
      tick:n=>format(n,0),csvAxis:"solver_step",filename:"fracture-live-history.csv",
      note:label("每 10 个求解步采样一次，显示最近 1,800 步。横轴为数值迭代步。","Sampled every 10 solver steps. The horizontal axis spans up to 1,800 numerical steps.")
    });
    function record(state) {
      let sum=0,count=0;
      for(const node of state.nodes) if(node.y===75){sum+=node.uy;count++;}
      rows.push([step,sum/count,state.maxLevel,state.brokenCount]);
      if(rows.length>sampleLimit) rows.shift();
      render(rows,rows.length-1);
    }
    return {reset(state){rows=[];step=0;record(state);},sample(n,state){step+=n;record(state);}};
  }
  function uzAt(edge,y){
    const j=edge.findIndex(sample=>sample[0]>=y);
    if(j<1)return edge[j<0?edge.length-1:0][2];
    const a=edge[j-1], b=edge[j];
    return a[2]+(b[2]-a[2])*(y-a[0])/(b[0]-a[0]);
  }
  function replay(anchor,frames,seek){
    const options={
      title:label("边界与损伤历程","Boundary and damage histories"),clock:t=>"t = "+format(t/60,1)+" min",
      tick:t=>format(t/60,1)+" min",csvAxis:"camera_elapsed_s",filename:"fracture-replay-history.csv",seek,
      note:label("t 从照片 31 起算。张开量为 Y = +60 mm 处上下边界竖向位移之差，由相机采样点线性插值。反力来自模型。点击曲线可定位相机帧。","Time starts at photo 31. Opening is the upper minus lower vertical boundary displacement at Y = +60 mm, interpolated between camera samples. Reaction force is computed. Select a curve to seek a frame.")
    };
    const render=createPanel(anchor,[
      {title:label("边界张开量 ΔuZ","Boundary opening ΔuZ"),key:"opening_at_Y60_um",unit:"µm",minSpan:1,ticks:0,decimals:2},
      {title:label("上夹具竖向反力 FZ","Vertical top reaction FZ"),key:"top_reaction_FZ_kN",unit:"kN",minSpan:.1,ticks:1,decimals:2},
      {title:label("累计断键数","Cumulative broken bonds"),key:"broken_bonds",unit:"",minSpan:1,ticks:0,decimals:0,stepped:true}
    ],options);
    let rows;
    function setFrames(records, tag) {
      const cohesive=tag==="cohesive-2p5mm";
      render.setSeriesLabel(2,cohesive?label("累计完全分离键数","Cumulative fully separated bonds"):label("累计断键数","Cumulative broken bonds"),
        cohesive?"fully_separated_bonds":"broken_bonds");
      rows=records.map(f=>[f.seconds,uzAt(f.boundary.top,60)-uzAt(f.boundary.bottom,60),f.topReactionN[1]/1000,f.count]);
      options.filename="fracture-"+tag+"-history.csv";
    }
    setFrames(frames,"2p5mm");
    const show=i=>render(rows,i);
    show.setFrames=setFrames;
    return show;
  }
  return {live,replay};
})();
