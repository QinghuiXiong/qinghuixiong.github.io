(() => {
  const en = atlasLang === "en";
  if (en) {
    for (const node of document.querySelectorAll("[data-en]")) node.textContent = node.dataset.en;
    for (const node of document.querySelectorAll("[data-en-label]")) node.setAttribute("aria-label", node.dataset.enLabel);
    for (const node of document.querySelectorAll("[data-en-alt]")) node.alt = node.dataset.enAlt;
  }

  const replay = new URL("experiment.html", location.href);
  replay.search = new URLSearchParams({dataset:"cohesive", lang:atlasLang, from:"validation"});
  document.getElementById("cohesive-replay").href = replay;
  const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
  const names = tabs.map(tab => tab.id.slice(4));
  function show(name) {
    for (const tab of tabs) {
      const selected = tab.id === "tab-" + name;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      document.getElementById(tab.getAttribute("aria-controls")).hidden = !selected;
    }
  }
  function fromUrl() {
    const aliases = {onset:"timing",time:"timing",models:"accuracy",model:"accuracy",comparison:"accuracy"};
    const hash = location.hash.slice(1);
    show(names.includes(hash) ? hash : (aliases[hash] || "path"));
  }
  function select(name) {
    show(name);
    if (location.hash !== "#" + name) history.replaceState(null, "", "#" + name);
  }
  for (const [i, tab] of tabs.entries()) {
    tab.addEventListener("click", () => select(names[i]));
    tab.addEventListener("keydown", event => {
      const movement = {ArrowLeft:(i+tabs.length-1)%tabs.length,ArrowRight:(i+1)%tabs.length,Home:0,End:tabs.length-1};
      if (!(event.key in movement)) return;
      event.preventDefault();
      const next = movement[event.key];
      select(names[next]);
      tabs[next].focus();
    });
  }
  window.addEventListener("hashchange", fromUrl);
  fromUrl();

  // Published field is registered using the printed axes; values are record 88 RMSE in micrometres.
  const regionScores = {
    interior:[[3.45,5.74],[4.47,4.84],[4.81,4.87],[11.54,6.66]],
    ligament:[[3.99,12.01],[4.18,8.49],[4.38,8.58],[12.85,8.97]]
  };
  document.getElementById("validation-region").addEventListener("change", event => {
    const scores = regionScores[event.target.value];
    Array.from(document.querySelectorAll("#model-table tr")).forEach((row,i) => {
      row.cells[1].textContent = scores[i][0].toFixed(2);
      row.cells[2].textContent = scores[i][1].toFixed(2);
    });
  });
})();
