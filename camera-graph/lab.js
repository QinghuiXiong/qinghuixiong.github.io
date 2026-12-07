(() => {
  'use strict';

  const { data, encoded, labels } = window.CameraGraphData;
  const byId = id => document.getElementById(id);
  const noise = byId('noise');
  const sample = byId('sample');
  const camera = byId('camera');
  const edgeMode = byId('edge-mode');
  const zoom = byId('zoom');
  const play = byId('play');
  const trialGrid = byId('trial-grid');
  const trialCount = data.rms[0].length;
  const cameraCount = data.centers.length;
  const methods = ['stable', 'sensitive'];
  const panels = methods.map((_, i) => ({
    canvas: byId('plot' + i),
    metric: byId('rms' + i),
    detail: byId('detail' + i),
    selection: byId('selection' + i),
    marks: [],
  }));
  const sharedEdges = new Set(data.graphs[0].filter(edge => data.graphs[1].includes(edge)));
  const degree = data.graphs.map(graph => {
    const counts = Array(cameraCount).fill(0);
    for (const edge of graph) {
      for (const endpoint of data.edges[edge]) counts[endpoint]++;
    }
    return counts;
  });
  const increments = new DataView(Uint8Array.from(atob(encoded), c => c.charCodeAt(0)).buffer);
  // Each stored vector is the signed, quantized first-order shift for one degree of noise.
  const trials = data.graphs.map((_, graph) => data.rms[graph].map((_, trial) =>
    data.centers.map((point, index) => {
      const byteOffset = ((graph * trialCount + trial) * cameraCount + index) * 6;
      return point.map((_, axis) => increments.getInt16(byteOffset + axis * 2, true) * data.displacementUnit);
    })
  ));
  const radius = Math.max(...data.centers.map(p => Math.hypot(...p))) * 1.23;
  const rmsRadius = Math.sqrt(data.centers.reduce((sum, point) => sum + Math.hypot(...point) ** 2, 0) / cameraCount);
  const maximumRms = Math.max(...data.rms.flat()) * Number(noise.max);
  const stripCeiling = Math.ceil(maximumRms * 10) / 10;
  const startingYaw = 0.36;
  const startingPitch = -0.36;
  let yaw = startingYaw;
  let pitch = startingPitch;
  let selected = -1;
  let frame = 0;
  let animation = 0;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const chinese = () => document.documentElement.lang.toLowerCase().startsWith('zh');
  const local = (en, zh) => chinese() ? zh : en;
  const translate = key => labels[key][chinese() ? 1 : 0];
  const percent = value => (value * 100).toFixed(2) + '%';
  const tag = index => String(index + 1).padStart(2, '0');
  const cameraName = index => translate('camera') + ' ' + tag(index);
  const trialButtons = [];

  for (let trial = 0; trial < trialCount; trial++) {
    sample.add(new Option(tag(trial), String(trial)));
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'trial';
    const bars = document.createElement('span');
    bars.className = 'trial-bars';
    bars.setAttribute('aria-hidden', 'true');
    for (const method of methods) {
      const bar = document.createElement('span');
      bar.className = 'trial-' + method;
      bars.append(bar);
    }
    const number = document.createElement('span');
    number.className = 'trial-number';
    number.textContent = tag(trial);
    button.append(bars, number);
    button.addEventListener('click', () => {
      sample.value = String(trial);
      refresh();
    });
    trialGrid.append(button);
    trialButtons.push(button);
  }
  sample.value = '0';
  camera.replaceChildren(new Option('', '-1'));
  for (let index = 0; index < cameraCount; index++) {
    camera.add(new Option('', String(index + 1)));
  }
  camera.value = '-1';

  function refreshLanguage() {
    camera.options[0].textContent = local('Largest shift', '最大位移');
    for (let i = 0; i < cameraCount; i++) camera.options[i + 1].textContent = cameraName(i);
    panels.forEach((panel, graph) => {
      panel.canvas.setAttribute('aria-label', translate(methods[graph]) + '. ' + translate('help'));
    });
    updatePlay();
    refresh();
  }

  function refresh() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const level = Number(noise.value);
      const trial = Number(sample.value);
      byId('noiseValue').textContent = level.toFixed(2) + '°';
      byId('zoomValue').textContent = Number(zoom.value).toFixed(1) + '×';
      byId('selection-name').textContent = selected === -1
        ? local('Largest shift in each graph', '各图中位移最大的相机')
        : cameraName(selected);
      panels.forEach((panel, graph) => renderPanel(panel, graph, trial, level));
      updateTrialStrip(trial, level);
    });
  }

  function updateTrialStrip(trial, level) {
    trialButtons.forEach((button, i) => {
      const values = data.rms.map(series => series[i] * level);
      methods.forEach((method, graph) => {
        button.style.setProperty('--' + method, (100 * values[graph] / stripCeiling) + '%');
      });
      const label = local('Trial ', '试验 ') + tag(i) + ' · ' + translate('stable') + ' '
        + percent(values[0]) + ' · ' + translate('sensitive') + ' ' + percent(values[1]);
      button.setAttribute('aria-label', label);
      button.setAttribute('aria-pressed', String(i === trial));
      button.title = label;
    });
    const scale = (stripCeiling * 100).toFixed(0) + '%';
    byId('trial-caption').textContent = local('Trial ', '试验 ') + tag(trial) + ' · σ = '
      + level.toFixed(2) + '° · ' + local('RMSE scale ', 'RMSE 刻度 ') + '0–' + scale;
  }

  function renderPanel(panel, graph, trial, level) {
    const shifts = trials[graph][trial].map(vector => vector.map(value => value * level));
    const magnitudes = shifts.map(vector => Math.hypot(...vector));
    const index = selected === -1 ? magnitudes.indexOf(Math.max(...magnitudes)) : selected;
    const shift = percent(magnitudes[index]);
    const degreeLabel = degree[graph][index] + local(' incident edges', ' 条关联边');
    panel.metric.textContent = percent(data.rms[graph][trial] * level);
    if (selected === -1 && level === 0) {
      const tie = local('All cameras', '所有相机') + ' · ' + shift;
      panel.detail.textContent = translate('max') + ' · ' + tie;
      panel.selection.textContent = tie;
    } else {
      panel.detail.textContent = translate(selected === -1 ? 'max' : 'selected')
        + ' · ' + cameraName(index) + ' · ' + shift;
      panel.selection.textContent = cameraName(index) + ' · ' + shift + ' · ' + degreeLabel;
    }
    draw(panel, graph, shifts);
  }

  function draw(panel, graph, shifts) {
    const canvas = panel.canvas;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const dpi = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.round(w * dpi);
    const height = Math.round(h * dpi);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpi, 0, 0, dpi, 0, 0);
    ctx.fillStyle = '#f7f5ef';
    ctx.fillRect(0, 0, w, h);
    const span = Math.min(w, h) * 0.45 * Number(zoom.value) / radius;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    function project(point) {
      const [a, b, c] = data.axes.map(axis => axis.reduce((sum, value, k) => sum + value * point[k], 0));
      return [w / 2 + (cy * a + sy * c) * span, h / 2 - (cp * b - sp * (-sy * a + cy * c)) * span];
    }
    const base = data.centers.map(project);
    const fit = data.centers.map((point, i) => project(point.map((x, axis) => x + shifts[i][axis])));
    panel.marks = base.map((reference, i) => [reference, fit[i]]);
    function segment(a, b) {
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
    }
    function mark(p, r, fill, stroke, lineWidth = 1.3) {
      ctx.beginPath();
      ctx.arc(p[0], p[1], r, 0, 2 * Math.PI);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.lineWidth = lineWidth; ctx.strokeStyle = stroke; ctx.stroke(); }
    }
    const mode = edgeMode.value;
    const visibleEdges = data.graphs[graph].filter(edge =>
      mode === 'all' || (mode === 'shared' && sharedEdges.has(edge)) || (mode === 'unique' && !sharedEdges.has(edge))
    );
    // Draw incident edges last so they remain legible at crossings.
    for (const highlight of [false, true]) {
      for (const edge of visibleEdges) {
        const [a, b] = data.edges[edge];
        if ((selected === a || selected === b) !== highlight) continue;
        const shared = sharedEdges.has(edge);
        ctx.beginPath();
        segment(base[a], base[b]);
        ctx.lineWidth = highlight ? 2.4 : shared ? 0.9 : 1.2;
        ctx.strokeStyle = shared ? (highlight ? '#444b49' : '#9ba29a') : '#ad642b';
        ctx.globalAlpha = highlight || selected === -1 ? 1 : 0.35;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    // The selected camera is painted last, including coincident endpoints at zero noise.
    function drawCamera(i) {
      const a = base[i], b = fit[i], focused = i === selected;
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (length > 1) {
        ctx.beginPath();
        segment(a, b);
        if (length > 9) {
          const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
          for (const offset of [-0.55, 0.55]) {
            segment(b, [b[0] - 5 * Math.cos(angle + offset), b[1] - 5 * Math.sin(angle + offset)]);
          }
        }
        ctx.strokeStyle = '#315cff';
        ctx.lineWidth = focused ? 2.2 : 1.5;
        ctx.stroke();
      }
      mark(a, focused ? 5.2 : 3.8, '#f7f5ef', '#20241f');
      mark(b, focused ? 3.6 : 2.3, '#315cff');
      if (focused) {
        mark(a, 9, null, '#315cff', 1.5);
        ctx.font = 'bold 13px monospace';
        const labelX = Math.max(2, Math.min(w - 19, a[0] + 13));
        const labelY = Math.max(14, Math.min(h - 4, a[1] - 11));
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#f7f5ef';
        ctx.strokeText(tag(i), labelX, labelY);
        ctx.fillStyle = '#20241f';
        ctx.fillText(tag(i), labelX, labelY);
      }
    }
    for (let i = 0; i < cameraCount; i++) if (i !== selected) drawCamera(i);
    if (selected !== -1) drawCamera(selected);
    const end = 13 + 0.5 * rmsRadius * span;
    const baseline = h - 13;
    ctx.beginPath();
    segment([13, baseline], [end, baseline]);
    for (const x of [13, end]) segment([x, baseline - 3], [x, baseline + 3]);
    ctx.strokeStyle = '#545c52';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.font = '11px sans-serif';
    const scaleLabel = local('½ RMS radius', '½ 均方根半径');
    ctx.strokeStyle = '#f7f5ef';
    ctx.lineWidth = 3;
    ctx.strokeText(scaleLabel, end + 6, baseline + 3);
    ctx.fillStyle = '#444b43';
    ctx.fillText(scaleLabel, end + 6, baseline + 3);
  }

  function select(index) {
    selected = index;
    camera.value = String(index === -1 ? -1 : index + 1);
    refresh();
  }
  function rotate(dx, dy) {
    yaw += dx;
    pitch = Math.max(-1.38, Math.min(1.38, pitch + dy));
    refresh();
  }
  function resetView() {
    yaw = startingYaw;
    pitch = startingPitch;
    zoom.value = '1';
    select(-1);
  }
  for (const panel of panels) {
    const canvas = panel.canvas;
    let pointer = null;
    canvas.addEventListener('pointerdown', event => {
      if (event.button !== 0 || pointer) return;
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, travel: 0 };
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', event => {
      if (pointer?.id !== event.pointerId) return;
      const dx = event.clientX - pointer.x, dy = event.clientY - pointer.y;
      pointer.travel += Math.hypot(dx, dy);
      if (pointer.travel > 4) rotate(dx * 0.012, dy * 0.012);
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    });
    canvas.addEventListener('pointerup', event => {
      if (pointer?.id !== event.pointerId) return;
      if (pointer.travel <= 4) {
        const bounds = canvas.getBoundingClientRect();
        const x = event.clientX - bounds.left, y = event.clientY - bounds.top;
        let closest = -1, distance = event.pointerType === 'touch' ? 17 : 13;
        panel.marks.forEach((pair, i) => {
          for (const point of pair) {
            const d = Math.hypot(x - point[0], y - point[1]);
            if (d < distance) { closest = i; distance = d; }
          }
        });
        select(closest === selected ? -1 : closest);
      }
      pointer = null;
    });
    function cancelPointer(event) {
      if (pointer?.id === event.pointerId) pointer = null;
    }
    canvas.addEventListener('pointercancel', cancelPointer);
    canvas.addEventListener('lostpointercapture', cancelPointer);
    canvas.addEventListener('keydown', event => {
      const delta = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, -0.15], ArrowDown: [0, 0.15] }[event.key];
      if (delta) { event.preventDefault(); rotate(...delta); }
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        select((selected + 1) % cameraCount);
      }
      if (event.key === 'Escape') select(-1);
    });
  }

  function updatePlay() {
    play.textContent = translate(animation ? 'stop' : 'play');
    play.setAttribute('aria-pressed', String(Boolean(animation)));
  }
  function stop() {
    if (animation) cancelAnimationFrame(animation);
    animation = 0;
    updatePlay();
  }
  play.addEventListener('click', () => {
    if (animation) { stop(); return; }
    const end = Number(noise.value) || 1;
    if (reducedMotion.matches) { noise.value = end; refresh(); return; }
    const start = performance.now();
    function step(now) {
      const fraction = Math.min((now - start) / 1200, 1);
      noise.value = (fraction * end).toFixed(2);
      refresh();
      if (fraction < 1) animation = requestAnimationFrame(step);
      else stop();
    }
    animation = requestAnimationFrame(step);
    updatePlay();
  });
  reducedMotion.addEventListener('change', event => { if (event.matches) stop(); });
  noise.addEventListener('input', () => { stop(); refresh(); });
  sample.addEventListener('change', refresh);
  edgeMode.addEventListener('change', refresh);
  zoom.addEventListener('input', refresh);
  camera.addEventListener('change', () => select(camera.value === '-1' ? -1 : Number(camera.value) - 1));
  byId('reset').addEventListener('click', resetView);

  for (const [name, ...values] of data.benchmark) {
    const row = document.createElement('tr');
    const solver = document.createElement('th');
    solver.scope = 'row';
    solver.textContent = name;
    row.append(solver);
    values.forEach((value, graph) => {
      const cell = document.createElement('td');
      const track = document.createElement('span');
      const fill = document.createElement('span');
      const number = document.createElement('b');
      track.className = 'bar';
      track.setAttribute('aria-hidden', 'true');
      fill.style.width = (100 * value / 0.35) + '%';
      if (graph === 1) fill.className = 'warm';
      track.append(fill);
      number.textContent = percent(value);
      cell.append(track, number);
      row.append(cell);
    });
    byId('results').append(row);
  }
  const csv = 'solver,well_conditioned_rmse_ratio,sensitive_rmse_ratio\n'
    + data.benchmark.map(row => row.join(',')).join('\n') + '\n';
  byId('download').href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
  if (window.ResizeObserver) {
    const observer = new ResizeObserver(refresh);
    panels.forEach(panel => observer.observe(panel.canvas));
  }
  window.addEventListener('resize', refresh);
  window.addEventListener('camera-language', refreshLanguage);
  window.addEventListener('camera-layout', refresh);
  refreshLanguage();
})();
