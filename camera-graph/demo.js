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
  const rmsRadius = Math.sqrt(data.centers.reduce((sum, p) => sum + dot(p, p), 0) / data.centers.length);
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
        t("Bearing 05–14 in the Meadow layout", "Meadow 相机布局中的方向观测 05–14"),
        t("Both graphs use the same 14 camera centers and 38 bearings each. In the more sensitive graph, bearing 05–14 connects cameras at opposite ends of the layout.",
          "两张图采用相同的 14 个相机中心，各含 38 条方向观测。在较敏感的图中，方向观测 05–14 连接布局两端的相机。"),
        t("Open circles mark reference centers. The blue segment marks bearing 05–14.", "空心圆标出参考中心，蓝色线段标出方向观测 05–14。")
      ],
      noise: [
        t("Camera 05 under 1° bearing noise", "1° 方向噪声下的相机 05"),
        t("In paired trial 01, the three-dimensional shift of camera 05 is " + stableShift + " of the reference layout’s RMS radius in the better-conditioned graph and " + sensitiveShift + " in the more sensitive graph.",
          "在第 01 次配对试验中，相机 05 的三维位移在条件较好的图中为参考布局均方根半径的 " + stableShift + "，在较敏感的图中为 " + sensitiveShift + "。"),
        t("The segment from 05 to 05′ shows the projected first-order displacement in the more sensitive graph.", "从 05 到 05′ 的线段是较敏感图中一阶位移的平面投影。")
      ],
      drop: [
        t("Position uncertainty after removing 05–14", "移除 05–14 后的位置不确定性"),
        t("At 1° noise, removing bearing 05–14 raises the graph’s predicted RMS position error from 11.78% to 90.28% of the reference RMS radius. Both systems have rank 38. The larger value measures sensitivity in the local linear approximation.",
          "在 1° 方向噪声下，移除观测 05–14 后，全图预测的均方根定位误差从参考均方根半径的 11.78% 升至 90.28%。删边前后的秩均为 38。较大的预测值反映局部线性近似下的敏感程度。"),
        t("The dashed segment marks the omitted bearing. Camera centers retain their reference positions.", "虚线标出移除的方向观测，各相机中心仍画在参考位置。")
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
      if (edge === selectedEdge && step !== "noise") continue;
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
    const end = 22 + 0.5 * rmsRadius * scale;
    line([22, 240], [end, 240], {stroke: "#545c52", "stroke-width": 1.4});
    for (const x of [22, end]) line([x, 237], [x, 243], {stroke: "#545c52"});
    add("text", {x: end + 7, y: 243, fill: "#4e564d", "font-size": 12},
      t("½ RMS radius", "½ 均方根半径"));
  }
  window.addEventListener("camera-layout", render);
  window.addEventListener("camera-language", render);
  render();
})();
