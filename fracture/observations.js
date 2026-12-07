(() => {
  const view=document.getElementById("measuredView"), image=document.getElementById("dicImage");
  const choose=document.getElementById("dicStage"), en=atlasLang==="en";
  const buttons=[...document.querySelectorAll("[data-figure-view]")];
  function loadStage(){
    image.src="assets/dic-uz-"+choose.value+".webp";
    image.alt=en?"Measured vertical displacement, Face 1, stage "+choose.value:"Face 1 实测竖向位移场，阶段 "+choose.value;
    const note=en?"Original camera coordinates and color scale for this stage. Experimental stages have no synchronized model-frame IDs.":"保留各阶段原始坐标与色标。实验阶段没有与模型帧一一同步的编号。";
    const caveat=en?" The source reports incomplete convergence and noise in the last field.":" 原资料指出末阶段的位移计算未充分收敛，局部存在噪声。";
    document.getElementById("dicNote").textContent=note+(choose.value==="d"?caveat:"");
  }
  buttons.forEach(b=>b.addEventListener("click",()=>{
    const measured=b.dataset.figureView==="measured";
    buttons.forEach(button=>button.setAttribute("aria-pressed",String(button===b)));
    view.hidden=!measured;document.getElementById("coverCanvas").hidden=measured;
    document.getElementById("coverCaption").hidden=measured;document.getElementById("dicCredit").hidden=!measured;
    if(measured)loadStage();
  }));
  choose.addEventListener("change",loadStage);
})();
