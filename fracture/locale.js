/* Mirrors the host site's explicit language and saved preference. */
(() => {
  const dictionary={
  "87 帧均达到平衡。到照片 1751，模型累计删除 2,824 条键，其中 2,286 条受拉、538 条受压。压缩断键单独着色。":"All 87 frames reached equilibrium. By photo 1751 the model had removed 2,824 bonds, including 2,286 in tension and 538 in compression. Compressive failures have a separate color.",
  "实验对照 · Fracture Atlas": "Experiment · Fracture Atlas",
  "实验对照": "Experiment",
  "查看数值验证 ↗": "Check the forces ↗",
  "实测边界驱动的计算": "Measured boundaries · computed response",
  "拉伸断键": "Tensile failures",
  "压缩断键": "Compressive failures",
  "实测位移（放大）": "Measured motion (enlarged)",
  "加载回放": "Load history",
  "拖动时间轴，查看每一帧重新平衡后的状态。": "Scrub to see the equilibrated state at each camera record.",
  "播放 ▷": "Play ▷",
  "暂停 Ⅱ": "Pause Ⅱ",
  "定位首次断键": "First failure",
  "累计断键": "Broken bonds",
  "本帧新增": "New this frame",
  "实验观测 · 第一阶段 Face 1 位移场 ↗": "Measured displacement · Face 1, stage A ↗",
  "实验图显示右侧起裂，未标注首裂的确切帧。时间轴仅控制计算回放。": "The experimental image shows the first crack on the right. Its exact onset frame is unknown. The slider controls the simulation record.",
  "数据出处 ↗": "Source ↗",
  "Fracture Atlas · 双缺口断裂实验室": "Fracture Atlas · Qinghui Xiong",
  "双缺口断裂实验室": "The double-notch fracture lab",
  "两道缺口，同一块砂浆。亲手改变加载方向，观察哪一侧先达到断裂阈值，再与真实试验对照。": "Two notches in a mortar specimen. Change the loading direction, see which side reaches the fracture threshold first, then compare with a physical experiment.",
  "进入模拟台": "Open simulator",
  "看实验回放": "Replay experiment",
  "Face 1 · 断键投影": "Face 1 · broken bonds",
  "模型、数据与出处 ↗": "Model, data & credits ↗",
  "互动模拟台 · Fracture Atlas": "Simulator · Fracture Atlas",
  "互动模拟台": "Interactive simulator",
  "对照真实试验 ↗": "Compare with the experiment ↗",
  "正在计算": "Running",
  "已暂停": "Paused",
  "2D · 弹簧格点": "2D · spring lattice",
  "拉伸比 0 → 1": "Tensile ratio 0 → 1",
  "断键": "Broken bond",
  "坐标 / mm": "Axes / mm",
  "加载控制": "Loading controls",
  "↺ 重置": "↺ Reset",
  "拖动上夹具，或调整下方滑块。": "Drag the top grip or adjust the sliders.",
  "拉伸": "Tension",
  "剪切": "Shear",
  "偏心拉伸": "Eccentric pull",
  "夹具转角": "Rotation",
  "最大拉伸比": "Max tensile ratio",
  "自动加载 ▷": "Auto-load ▷",
  "停止加载 ■": "Stop ramp ■",
  "暂停": "Pause",
  "继续": "Resume",
  "可拖动": "Drag",
  "加载量已归一化。卸载保留断键，切换预设会重置试件。": "Normalized controls. Unloading preserves damage. Each preset starts with a fresh specimen.",
  "方法与证据 · Fracture Atlas": "Methods · Fracture Atlas",
  "方法与证据": "Methods & evidence",
  "回到模拟台 ↗": "Open simulator ↗",
  "反力对照": "Reaction forces",
  "模型与局限": "Models & limits",
  "数据与文献": "Data & references",
  "第一次加载，": "The first cycle",
  "反力能差多少？": "in numbers.",
  "比较加载和卸载过程中各力分量的最大值减最小值。上下夹具的位移由相机测得，实验力幅取自试验说明图 8(a)。": "We compare the range of each force component over loading and unloading. Cameras supply the boundary displacements. Experimental ranges come from figure 8(a) of the test description.",
  "校正离散材料刚度后，Face 1 的竖向力幅较实验高 3.7%。改用背面相机的位移，预测降到 7.463 kN，说明结果对输入边界敏感。": "After calibrating the lattice stiffness, the Face 1 vertical force range is 3.7% above the experiment. Using the opposite camera lowers the prediction to 7.463 kN.",
  "初始循环力幅": "First-cycle force range",
  "输入 / 方法": "Input / method",
  "剪切 F": "Shear F",
  "竖向 F": "Vertical F",
  "实验测量": "Experiment",
  "Face 1 · 刚度校正": "Face 1 · calibrated",
  "Face 2 · 刚度校正": "Face 2 · calibrated",
  "Face 1 · 线弹性有限元": "Face 1 · linear FEM",
  "Face 1 · 校正前": "Face 1 · uncalibrated",
  "实验测力与相机使用各自的时钟。此处比较循环幅值，逐帧力误差仍待验证。": "The load cell and cameras have separate clocks. These cycle ranges do not establish frame-by-frame force accuracy.",
  "同一块试件，": "One specimen,",
  "两种计算。": "two models.",
  "互动模拟台用二维弹簧格点即时计算。操作夹具会改变位移边界，局部拉伸过大时连接会断开。纯拉伸时四个槽角同时首断。纯剪切或转动时，夹具角点也可能先断。": "The live simulator solves a damped two-dimensional spring lattice. Moving the grip changes its prescribed displacement. A bond breaks irreversibly when its local tensile strain exceeds the threshold. Under pure tension the four notch corners fail together. Shear or rotation can trigger failure at the grips first.",
  "实验对照怎样得到": "How the replay was computed",
  "在 200 × 150 × 50 mm 砂浆试件的二维截面上，以 2.5 mm 间距和 12.5 mm 作用半径建立近场动力学模型。按 Face 1 的实测位移顺序加载，每次移除越过阈值的键后重新求平衡。": "The replay uses a 2D peridynamic model of the 200 × 150 × 50 mm mortar section, with 2.5 mm spacing and a 12.5 mm horizon. Each recorded Face 1 displacement is imposed in order. After every batch of bond failures the solver restores equilibrium.",
  "独立均匀材料算例给出的等效模量为 40.21 GPa。将初始刚度校正至 20.03 GPa 后，模型预测右槽先断键。仅比较夹具开口也偏向右侧，单凭方向吻合还无法判定裂纹轨迹、起裂时间或模型优越性。": "A homogeneous lattice test gave an effective modulus of 40.21 GPa. After calibration to 20.03 GPa the right notch failed first. The grip opening alone also favors the right. Agreement on side leaves the crack path, timing and comparative model accuracy unresolved.",
  "从原始记录": "From camera records",
  "到浏览器。": "to the browser.",
  "实验对照的每根橙线都能回溯到一个已删除的模型键。下载回放数据，可核对相机照片编号、实测边界箭头、断键端点与模型反力。": "Each orange segment in the replay represents a deleted tensile bond. The download includes camera IDs, sampled boundary displacements, bond endpoints and computed reactions.",
  "下载回放 JSON ↓": "Download replay JSON ↓",
  "文献与数据授权": "References & licensing",
  "Bhattacharya、Lipton 与 Diehl ↗": "Bhattacharya, Lipton & Diehl ↗",
  "准静态近场动力学断裂模型及数值算例。": "Quasistatic peridynamic fracture model and numerical examples.",
  "Carpiuc-Prisacari 等 · 实验论文 ↗": "Carpiuc-Prisacari et al. · experiment ↗",
  "混合加载下砂浆试件的开裂、闭合与相互作用。": "Crack initiation, closure and interaction in mortar under mixed loading.",
  "实验位移图经裁切，边界位移经抽样并换算单位。原始数据按": "The displacement image is cropped. Boundary vectors are sampled and converted to micrometres. The source dataset uses",
  "发布。": ".",
  "首页": "Overview",
  "模拟台": "Simulator",
  "方法": "Methods",
  "返回": "Back",
  "研究与作品": "Research / works",
  "返回上一页": "Back to previous page",
  "项目导航": "Project navigation",
  "加载预设": "Load presets",
  "阅读内容": "Methods topics",
  "查看实验原始位移图摘录": "View the experimental displacement image",
  "试验 Face 1 第一阶段的两个实测位移分量，右槽尖附近可见不连续": "Both measured displacement components for Face 1 in the first stage, with a discontinuity near the right notch.",
  "双缺口砂浆试件轴测示意图，橙色线段标出真实计算记录里的断键投影": "Axonometric mortar specimen with computed tensile failures projected onto the front surface.",
  "双缺口格点试件。拖动上夹具施加加载，也可使用右侧滑块。": "Double-notched lattice specimen. Drag the top grip or use the load sliders.",
  "逐帧计算的累计断键位置，以及上下夹具实测位移箭头": "Computed bond failures and measured displacements along both grips."
};
  const explicit=new URLSearchParams(location.search).get("lang");
  let saved;try{saved=localStorage.getItem("qx-language");}catch{}
  const lang=[explicit,saved].find(l=>l==="en"||l==="zh") || (navigator.language.toLowerCase().startsWith("zh")?"zh":"en");
  try{localStorage.setItem("qx-language",lang);}catch{}
  globalThis.atlasLang=lang;
  document.documentElement.lang=lang==="zh"?"zh-CN":"en";
  globalThis.atlasT=text=>{
    if(lang==="zh")return text;
    if(dictionary[text]!==undefined)return dictionary[text];
    return text.replace(/照片 (\d+) · 断键投影/,"photo $1 · broken bonds").replace(/第 (\d+) 帧，照片 (\d+)/,"Frame $1, photo $2");
  };
  addEventListener("DOMContentLoaded",()=>{
    const walk=document.createTreeWalker(document.documentElement,NodeFilter.SHOW_TEXT);
    while(walk.nextNode()){
      const n=walk.currentNode;if(["SCRIPT","STYLE"].includes(n.parentElement?.tagName))continue;
      const t=n.nodeValue.trim(), translated=atlasT(t);
      if(t!==translated)n.nodeValue=n.nodeValue.replace(t,translated);
    }
    for(const el of document.querySelectorAll("[aria-label],[alt],[aria-valuetext]")){
      for(const attr of ["aria-label","alt","aria-valuetext"])if(el.hasAttribute(attr))el.setAttribute(attr,atlasT(el.getAttribute(attr)));
    }
  });
})();
