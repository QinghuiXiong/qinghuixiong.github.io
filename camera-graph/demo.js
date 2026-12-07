(() => {
  const { data, encoded } = window.CameraGraphData;
  const diagram = document.getElementById("demo-plot");
  const steps = Array.from(document.querySelectorAll("[data-step]"));
  const svgNS = "http://www.w3.org/2000/svg";
  const camera = 4;
  const other = 13;
  const sensitive = 1;
  const trial = 0;
  const selectedEdge = data.edges.findIndex(([u, v]) => u === camera && v === other);
  const vectors = new DataView(Uint8Array.from(atob(encoded), value => value.charCodeAt(0)).buffer);

  function displacement(graph, index) {
    const start = ((graph * data.rms[0].length + trial) * data.centers.length + index) * 6;
    return [0, 1, 2].map(axis => vectors.getInt16(start + axis * 2, true) * data.displacementUnit);
  }

  const shifted = data.centers.map((center, index) => {
    const delta = displacement(sensitive, index);
    return center.map((value, axis) => value + delta[axis]);
  });
  const dot = (a, b) => a.reduce((sum, value, index) => sum + value * b[index], 0);
  const plane = point => [dot(point, data.axes[0]), dot(point, data.axes[1])];
  const extent = [...data.centers, ...shifted].map(plane);
  const xs = extent.map(point => point[0]), ys = extent.map(point => point[1]);
  const xMin = Math.min(...xs), xMax = Math.max(...xs);
  const yMin = Math.min(...ys), yMax = Math.max(...ys);
  const scale = Math.min(385 / (xMax - xMin), 185 / (yMax - yMin));
  function project(point) {
    const [x, y] = plane(point);
    return [255 + scale * (x - (xMin + xMax) / 2), 128 - scale * (y - (yMin + yMax) / 2)];
  }
  function add(tag, attrs, text) {
    const node = document.createElementNS(svgNS, tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    if (text !== undefined) node.textContent = text;
    diagram.append(node);
    return node;
  }
  function line(a, b, attrs) {
    add("line", {x1: a[0], y1: a[1], x2: b[0], y2: b[1], ...attrs});
  }
  function mark(point, radius, stroke, fill) {
    add("circle", {cx: point[0], cy: point[1], r: radius, stroke, fill, "stroke-width": 1.6});
  }
  function label(point, text, dx, dy, color) {
    const corner = [point[0] + dx, point[1] + dy];
    line(point, corner, {stroke: color, "stroke-width": 1});
    add("text", {x: corner[0] + (dx > 0 ? 3 : -3), y: corner[1] + 4,
      "text-anchor": dx > 0 ? "start" : "end", fill: color, class: "map-label"}, text);
  }

  function render() {
    if (document.getElementById("panel-demo").hidden) return;
    const stage = location.hash.split("/")[1];
    const step = ["noise", "drop"].includes(stage) ? stage : "layout";
    const zh = document.documentElement.lang.startsWith("zh");
    const t = (en, chinese) => zh ? chinese : en;
    const stableShift = (100 * Math.hypot(...displacement(0, camera))).toFixed(2) + "%";
    const sensitiveShift = (100 * Math.hypot(...displacement(sensitive, camera))).toFixed(2) + "%";
    const notes = {
      layout: [
        t("One scene, two sets of bearings", "同一场景，两组方向观测"),
        t("Camera 05 sits near one end of the layout. The diagram shows the more sensitive graph. Its long observation between cameras 05 and 14 ties this end to the far side. Switch on the first noise sample to watch camera 05 move.",
          "相机 05 位于布局的一端。图中是对噪声更敏感的观测图，05–14 这条长边将它与另一端联系起来。加入第一组噪声，观察相机 05 如何移动。"),
        t("Reference centers · more sensitive graph · blue line = bearing 05–14", "参考中心 · 噪声更敏感的图 · 蓝线为 05–14 的观测")
      ],
      noise: [
        t("Camera 05 moves " + sensitiveShift + " of the layout radius", "相机 05 移动了参考布局半径的 " + sensitiveShift),
        t("In trial 01 at 1°, camera 05 moves " + stableShift + " in the better-conditioned graph and " + sensitiveShift + " in the more sensitive graph. The blue segment traces the displacement in this projection. The percentages use the full three-dimensional displacement.",
          "在 1° 的第 01 次配对试验中，相机 05 在条件较好的图中移动了 " + stableShift + "，在更敏感的图中移动了 " + sensitiveShift + "。蓝色线段画出该位移在平面上的投影，百分数按三维位移计算。"),
        t("Open circles = reference · blue points = first-order estimates at 1°", "空心圆为参考位置 · 蓝点为 1° 下的一阶估计位置")
      ],
      drop: [
        t("Removing 05–14 raises predicted graph RMS from 11.78% to 90.28%", "移除 05–14 后，全图预测 RMS 从 11.78% 升至 90.28%"),
        t("This is a separate test over possible noise directions. Both systems retain rank 38, yet loss of this one bearing leaves positions much more sensitive. At this amplitude the linear model indicates fragility. Open the ablation to see the spectrum and compare other edges.",
          "这一步改为考察不同可能噪声方向下的总体表现。两种系统的秩都为 38，但少了这条观测，定位对噪声会敏感得多。如此大的预测值提示局部线性模型下的脆弱性。打开单边消融，可以查看奇异值谱并比较其他边。"),
        t("Dashed line = removed bearing · reference centers held fixed", "虚线为移除的方向观测 · 相机参考中心固定")
      ]
    };
    for (const link of steps) {
      if (link.dataset.step === step) link.setAttribute("aria-current", "step");
      else link.removeAttribute("aria-current");
    }
    const [title, explanation, caption] = notes[step];
    document.getElementById("demo-observation").textContent = title;
    document.getElementById("demo-explanation").textContent = explanation;
    document.getElementById("demo-plot-caption").textContent = caption;
    diagram.replaceChildren();
    diagram.setAttribute("aria-label", title + ". " + caption);
    const positions = data.centers.map(project);
    const fit = shifted.map(project);
    for (const edge of data.graphs[sensitive]) {
      if (edge === selectedEdge) continue;
      const [a,b] = data.edges[edge];
      line(positions[a], positions[b], {stroke: "#c2c4ba", "stroke-width": 1.05});
    }
    if (step !== "noise") {
      line(positions[camera], positions[other], {stroke: step === "drop" ? "#995527" : "#315cff",
        "stroke-width": 2.4, "stroke-dasharray": step === "drop" ? "5 5" : "none"});
    }
    positions.forEach(point => mark(point, 3, "#4e564d", "#f7f5ef"));
    if (step === "noise") {
      fit.forEach((point, i) => {
        line(positions[i], point, {stroke: i === camera ? "#254bc9" : "#7487cb", "stroke-width": i === camera ? 2.8 : 1.1});
        mark(point, i === camera ? 4 : 1.9, "#315cff", "#315cff");
      });
    }
    mark(positions[camera], 4.5, "#1c211e", "#f7f5ef");
    label(positions[camera], "05", 17, -19, "#191d1b");
    if (step === "noise") label(fit[camera], "05′", 27, 17, "#254bc9");
    else label(positions[other], "14", -18, 18, "#191d1b");
  }
  window.addEventListener("camera-layout", render);
  window.addEventListener("camera-language", render);
  render();
})();
