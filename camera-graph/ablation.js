(() => {
  'use strict';

  const byId = id => document.getElementById('ablation-' + id);
  const panel = document.getElementById('panel-ablation');
  const graphSelect = byId('graph');
  const edgeSelect = byId('edge');
  const retry = byId('retry');
  const status = byId('status');
  const spectrum = byId('spectrum');
  const cameras = byId('cameras');
  const { data, labels } = window.CameraGraphData;
  const chinese = () => document.documentElement.lang.toLowerCase().startsWith('zh');
  const local = (en, zh) => chinese() ? zh : en;
  const percent = value => value.toFixed(2) + '%';
  const cameraTag = index => String(index + 1).padStart(2, '0');
  const edgeName = id => data.edges[id].map(cameraTag).join('–');
  const referenceColor = '#545c52';
  const currentColor = '#315cff';
  const fullRank = 3 * data.centers.length - 4;
  let graphs;
  let requestState = 'idle';
  let graphIndex = 0;
  let edgeId = null;
  let pendingDraw = 0;
  let visitedPreset = '';

  function ranking(graph) {
    return [...graph.removals].sort((a, b) => {
      if (a.rank !== b.rank) return a.rank - b.rank;
      return (b.rmsPercent ?? 0) - (a.rmsPercent ?? 0) || a.removedEdge - b.removedEdge;
    });
  }
  function defaultEdge(graph) {
    return ranking(graph).find(item => item.rank === fullRank)?.removedEdge ?? null;
  }
  function caseLabel(item) {
    return item.rmsPercent === null ? local('Unidentifiable', '不可辨识') : percent(item.rmsPercent);
  }
  function applyPreset() {
    const fragment = location.hash;
    if (visitedPreset === fragment) return false;
    visitedPreset = fragment;
    const match = /^#ablation\/(stable|sensitive)\/(\d+)$/.exec(fragment);
    if (!match) return false;
    const index = match[1] === 'stable' ? 0 : 1;
    const id = Number(match[2]);
    if (!graphs[index].removals.some(item => item.removedEdge === id)) return false;
    graphIndex = index;
    edgeId = id;
    return true;
  }
  function setStatus() {
    graphSelect.disabled = edgeSelect.disabled = requestState !== 'ready';
    retry.hidden = requestState !== 'failed';
    retry.textContent = local('Retry loading', '重新加载');
    if (requestState === 'loading') status.textContent = local('Loading edge-deletion results…', '正在读取删边结果…');
    if (requestState === 'failed') status.textContent = local('The edge-deletion data could not be loaded.', '未能读取删边数据。');
    if (requestState === 'ready') status.textContent = '';
  }
  function validateCase(item) {
    if (!item || !Number.isInteger(item.rank) || item.rank < 0 || item.rank > fullRank) return false;
    if (item.singularValues?.length !== fullRank || !item.singularValues.every(s => Number.isFinite(s) && s >= 0)) return false;
    if (item.rank < fullRank) return item.rmsPercent === null && item.cameraRmsPercent === null;
    return Number.isFinite(item.rmsPercent) && item.rmsPercent >= 0 &&
      item.cameraRmsPercent?.length === data.centers.length && item.cameraRmsPercent.every(x => Number.isFinite(x) && x >= 0);
  }
  async function load() {
    if (panel.hidden || requestState === 'loading' || requestState === 'ready') return;
    requestState = 'loading';
    setStatus();
    try {
      const file = new URL('rigidity.json', document.baseURI);
      const response = await fetch(file);
      if (!response.ok) throw new Error('Missing rigidity data');
      const payload = await response.json();
      if (payload.graphs?.length !== data.graphs.length || !payload.graphs.every((graph, i) =>
        validateCase(graph.baseline) && graph.baseline.rank === fullRank &&
        graph.removals?.length === data.graphs[i].length && graph.removals.every((item, k) =>
          validateCase(item) && item.removedEdge === data.graphs[i][k]
        )
      )) throw new Error('Unexpected rigidity data');
      graphs = payload.graphs;
      edgeId = defaultEdge(graphs[graphIndex]);
      if (!panel.hidden) applyPreset();
      requestState = 'ready';
      rebuildControls();
    } catch {
      requestState = 'failed';
    }
    setStatus();
  }

  function rebuildControls() {
    graphSelect.replaceChildren(...['stable', 'sensitive'].map((key, i) =>
      new Option(labels[key][chinese() ? 1 : 0], String(i))
    ));
    graphSelect.value = String(graphIndex);
    const graph = graphs[graphIndex];
    edgeSelect.replaceChildren(new Option(local('Keep all edges', '保留全部观测边'), 'all'));
    for (const item of graph.removals) {
      edgeSelect.add(new Option(local('Remove ', '移除 ') + edgeName(item.removedEdge), String(item.removedEdge)));
    }
    const list = byId('top');
    list.replaceChildren();
    for (const item of ranking(graph).slice(0, 5)) {
      const entry = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'ablation-choice';
      button.dataset.edge = String(item.removedEdge);
      const name = document.createElement('span');
      name.className = 'edge-name';
      name.textContent = edgeName(item.removedEdge);
      const outcome = document.createElement('span');
      outcome.className = 'edge-outcome';
      outcome.textContent = caseLabel(item);
      button.append(name, outcome);
      button.setAttribute('aria-label', local('Remove edge ', '移除边 ') + name.textContent + ' · ' + outcome.textContent);
      button.addEventListener('click', () => { edgeId = item.removedEdge; render(); });
      entry.append(button);
      list.append(entry);
    }
    render();
  }

  function svgElement(tag, attributes = {}, content) {
    const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
    if (content !== undefined) element.textContent = content;
    return element;
  }
  function line(svg, x1, y1, x2, y2, color, extra = {}) {
    svg.append(svgElement('line', { x1, y1, x2, y2, stroke: color, ...extra }));
  }
  function words(svg, x, y, content, alignment = 'start', size = 11) {
    svg.append(svgElement('text', { x, y, fill: '#343b33', 'font-size': size, 'text-anchor': alignment }, content));
  }
  function summary(name, values) {
    return name + ': ' + values.map(value => Number(value.toPrecision(3))).join(', ');
  }
  function drawChart(svg, graph, item, spectral) {
    const baseline = spectral ? graph.baseline.singularValues : graph.baseline.cameraRmsPercent;
    const comparison = spectral ? item.singularValues : item.cameraRmsPercent;
    const width = Math.max(245, svg.clientWidth || 450);
    const height = 258;
    const left = 53, right = width - 14, top = 62, bottom = height - 45;
    const positiveBottom = spectral ? bottom - 22 : bottom;
    const count = baseline.length;
    const title = spectral ? local('Singular-value spectrum', '奇异值谱') : local('Expected RMS displacement by camera', '各相机预期均方根位移');
    const baseName = local('Intact graph', '完整图');
    const comparisonName = item.removedEdge === null ? local('Intact (selected)', '完整图（所选）') : local('Without ', '移除 ') + edgeName(item.removedEdge);
    const desc = [summary(baseName, baseline), comparison ? summary(comparisonName, comparison) : local('Current result unidentifiable.', '当前布局不可辨识。')].join('. ');
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    svg.setAttribute('width', '100%');
    svg.setAttribute('height', String(height));
    svg.setAttribute('aria-labelledby', svg.id + '-title ' + svg.id + '-desc');
    svg.replaceChildren(svgElement('title', { id: svg.id + '-title' }, title), svgElement('desc', { id: svg.id + '-desc' }, desc));
    const x = i => left + i / (count - 1) * (right - left);
    function yTick(value, screenY) {
      line(svg, left, screenY, right, screenY, '#d8d8ce', { 'stroke-width': 0.7 });
      words(svg, left - 7, screenY + 4, value, 'end');
    }
    const ticks = spectral ? [1, 8, 16, 24, 32, count] : (width < 350 ? [1, 4, 7, 10, count] : [1, 3, 5, 7, 9, 11, count]);
    for (const tick of ticks) {
      line(svg, x(tick - 1), bottom, x(tick - 1), bottom + 4, '#8d948a');
      words(svg, x(tick - 1), bottom + 17, String(tick), 'middle');
    }
    words(svg, (left + right) / 2, height - 5, spectral ? local('Mode index (descending)', '模态序号（降序）') : local('Camera ID', '相机编号'), 'middle');
    let y;
    if (spectral) {
      // The logarithmic range is shared across all deletion cases in this graph.
      // Exact zeros have a separate row below the logarithmic region.
      const values = [graph.baseline, ...graph.removals].flatMap(row => row.singularValues.filter(s => s > 0));
      const min = Math.floor(Math.log10(Math.min(...values)));
      const max = Math.max(min + 1, Math.ceil(Math.log10(Math.max(...values))));
      y = v => v === 0 ? bottom : top + (max - Math.log10(v)) / (max - min) * (positiveBottom - top);
      const interval = Math.max(1, Math.ceil((max - min) / 5));
      for (let exponent = max; exponent >= min; exponent -= interval) {
        const value = 10 ** exponent;
        yTick(Number(value.toPrecision(2)), y(value));
      }
      yTick('0', bottom);
      line(svg, left, positiveBottom + 11, right, positiveBottom + 11, '#92998c', { 'stroke-dasharray': '2 4' });
      words(svg, left, top - 11, local('Singular value · log scale', '奇异值 · 对数刻度'));
    } else {
      const largest = Math.max(...baseline, ...(comparison ?? []));
      const roughStep = largest / 4 || 1;
      const magnitude = 10 ** Math.floor(Math.log10(roughStep));
      const step = ([1, 2, 2.5, 5, 10].find(n => n * magnitude >= roughStep) ?? 10) * magnitude;
      const max = Math.max(step, Math.ceil(largest / step) * step);
      y = v => bottom - v / max * (bottom - top);
      for (let i = 0; i <= Math.round(max / step); i++) yTick(Number((i * step).toPrecision(4)) + '%', y(i * step));
      words(svg, left, top - 11, local('RMS shift (% of RMS radius)', '均方根位移（占均方根半径的百分比）'));
    }
    function series(values, name, color, reference) {
      // Zero markers are categorical. Connecting to them would imply a finite log value.
      const points = values.flatMap((value, i) => !spectral || value > 0 ? [x(i) + ',' + y(value)] : []);
      const appearance = { fill: 'none', stroke: color, 'stroke-width': reference ? 1.6 : 1.5 };
      if (reference) appearance['stroke-dasharray'] = '5 3';
      svg.append(svgElement('polyline', { points: points.join(' '), ...appearance }));
      const outerRadius = Math.min(3.6, Math.max(1.6, (right - left) / (count - 1) * 0.35));
      values.forEach((value, i) => {
        const glyph = svgElement('circle', { cx: x(i), cy: y(value), r: reference ? outerRadius : outerRadius * 0.61, stroke: color, 'stroke-width': 1.15, fill: reference ? '#f7f5ef' : color });
        glyph.append(svgElement('title', {}, name + ' · ' + (i + 1) + ' · ' + (spectral ? Number(value.toPrecision(5)) : percent(value))));
        svg.append(glyph);
      });
    }
    series(baseline, baseName, referenceColor, true);
    if (comparison) series(comparison, comparisonName, currentColor, false);
    function legend(start, label, color, reference) {
      line(svg, start, 17, start + 20, 17, color, { 'stroke-width': 2, 'stroke-dasharray': reference ? '5 3' : 'none' });
      const marker = svgElement('circle', { cx: start + 10, cy: 17, r: 3, stroke: color, fill: reference ? '#f7f5ef' : color });
      svg.append(marker);
      words(svg, start + 25, 21, label);
    }
    legend(9, baseName, referenceColor, true);
    if (comparison) legend(Math.max(105, width * 0.44), comparisonName, currentColor, false);
  }

  function render() {
    const graph = graphs[graphIndex];
    const item = graph.removals.find(row => row.removedEdge === edgeId) ?? graph.baseline;
    edgeSelect.value = edgeId === null ? 'all' : String(edgeId);
    for (const button of byId('top').querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(Number(button.dataset.edge) === edgeId));
    }
    byId('baseline').textContent = percent(graph.baseline.rmsPercent);
    byId('current').textContent = caseLabel(item);
    byId('rank').textContent = item.rank + ' / ' + fullRank;
    const note = byId('camera-note');
    if (item.rank < fullRank) {
      note.textContent = local('One motion remains unconstrained after deletion. The RMS curve shown is for the intact graph.', '删边后仍有一个运动方向不受约束。图中曲线为完整图的均方根位移。');
    } else {
      const largest = Math.max(...item.cameraRmsPercent);
      const id = cameraTag(item.cameraRmsPercent.indexOf(largest));
      note.textContent = local('Camera ' + id + ' has the largest predicted RMS shift (' + percent(largest) + ' of the reference RMS radius).',
        '相机 ' + id + ' 的预测均方根位移最大，为参考均方根半径的 ' + percent(largest) + '。');
    }
    scheduleDraw();
  }
  function scheduleDraw() {
    if (panel.hidden || pendingDraw || !graphs) return;
    pendingDraw = requestAnimationFrame(() => {
      pendingDraw = 0;
      if (panel.hidden) return;
      const graph = graphs[graphIndex];
      const selected = graph.removals.find(row => row.removedEdge === edgeId) ?? graph.baseline;
      drawChart(spectrum, graph, selected, true);
      drawChart(cameras, graph, selected, false);
    });
  }
  function layout() {
    if (panel.hidden) { visitedPreset = ''; return; }
    if (requestState === 'idle') load();
    else if (graphs && applyPreset()) rebuildControls();
    else scheduleDraw();
  }
  graphSelect.addEventListener('change', () => {
    graphIndex = Number(graphSelect.value);
    edgeId = defaultEdge(graphs[graphIndex]);
    rebuildControls();
  });
  edgeSelect.addEventListener('change', () => {
    edgeId = edgeSelect.value === 'all' ? null : Number(edgeSelect.value);
    render();
  });
  retry.addEventListener('click', load);
  window.addEventListener('camera-language', () => {
    setStatus();
    if (graphs) rebuildControls();
  });
  window.addEventListener('camera-layout', layout);
  window.addEventListener('resize', scheduleDraw);
  setStatus();
  layout();
})();
