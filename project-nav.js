(() => {
  const header = document.querySelector(".project-header[data-project]");
  const project = header.dataset.project;
  // Each lab lists its own sections here. The shared Back link leads to the portfolio.
  const { names, sections, defaultView } = {
    camera: {
      names: ["Camera Graph Lab", "相机图实验室"],
      defaultView: "experiment",
      sections: [
        ["demo", "Meadow study", "Meadow 实例"],
        ["experiment", "Paired trials", "配对试验"],
        ["ablation", "Edge removal", "删边分析"],
        ["benchmark", "Solvers", "求解器"],
        ["method", "Method & data", "方法与数据"]
      ]
    },
    fracture: {
      names: ["Fracture Atlas", "断裂图谱"],
      sections: [
        ["index", "Overview", "概览"],
        ["lab", "Simulator", "模拟台"],
        ["experiment", "Experiment", "实验对照"],
        ["validation", "Validation", "实验验证"],
        ["method", "Method", "方法"]
      ]
    }
  }[project];
  const usesFragments = Boolean(defaultView);

  header.innerHTML = `
    <div class="project-bar">
      <a class="project-back" id="back" href="../research.html"><span aria-hidden="true">←</span> <span></span></a>
      <span class="project-name"></span>
      <nav class="project-links" id="project-sections"></nav>
      <div class="project-actions">
        <button class="project-menu" type="button" aria-controls="project-sections" aria-expanded="false"></button>
        <div class="project-languages" role="group">
          <button type="button" data-language="en" lang="en">EN</button>
          <button type="button" data-language="zh" lang="zh-CN">中文</button>
        </div>
      </div>
    </div>`;
  const back = header.querySelector(".project-back");
  const name = header.querySelector(".project-name");
  const menu = header.querySelector(".project-menu");
  const nav = header.querySelector(".project-links");
  const languages = header.querySelector(".project-languages");
  const links = sections.map(([id]) => {
    const link = document.createElement("a");
    link.dataset.section = id;
    if (usesFragments) link.dataset.view = id;
    nav.append(link);
    return link;
  });
  let language;

  function preferredLanguage() {
    const requested = new URL(location.href).searchParams.get("lang");
    if (requested === "en" || requested === "zh") return requested;
    try {
      const saved = localStorage.getItem("qx-language");
      if (saved === "en" || saved === "zh") return saved;
    } catch {}
    return navigator.language.toLowerCase().startsWith("zh") ? "zh" : "en";
  }

  function currentSection() {
    if (!usesFragments) return document.body.dataset.page;
    const id = location.hash.slice(1).split("/")[0];
    return sections.some(([section]) => section === id) ? id : defaultView;
  }

  function updateCurrent() {
    const current = currentSection();
    for (const link of links) {
      if (link.dataset.section === current) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
  }

  function render(next) {
    language = next;
    const zh = next === "zh";
    const html = document.documentElement;
    html.lang = zh ? "zh-CN" : "en";
    html.dataset.language = next;
    try { localStorage.setItem("qx-language", next); } catch {}
    back.href = "../research.html?lang=" + next;
    back.lastElementChild.textContent = zh ? "返回" : "Back";
    back.setAttribute("aria-label", zh ? "返回研究与作品" : "Back to Research / Works");
    name.textContent = names[zh ? 1 : 0];
    nav.setAttribute("aria-label", name.textContent + (zh ? "栏目" : " sections"));
    menu.textContent = zh ? "目录" : "Menu";
    languages.setAttribute("aria-label", zh ? "选择语言" : "Choose language");
    for (const button of languages.children) {
      button.setAttribute("aria-pressed", String(button.dataset.language === next));
    }
    sections.forEach(([id, enLabel, zhLabel], i) => {
      links[i].textContent = zh ? zhLabel : enLabel;
      links[i].href = usesFragments ? "#" + id : id + ".html?lang=" + next + "&from=" + document.body.dataset.page;
    });
    updateCurrent();
    window.dispatchEvent(new Event("project-language"));
  }

  function closeMenu() {
    menu.setAttribute("aria-expanded", "false");
    nav.classList.remove("is-open");
  }
  function restore() {
    closeMenu();
    const next = preferredLanguage();
    if (next !== language) {
      if (usesFragments) render(next);
      else location.reload();
    }
    updateCurrent();
  }
  menu.addEventListener("click", () => {
    const open = menu.getAttribute("aria-expanded") === "false";
    menu.setAttribute("aria-expanded", String(open));
    nav.classList.toggle("is-open", open);
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && nav.classList.contains("is-open")) {
      closeMenu();
      menu.focus();
    }
  });
  document.addEventListener("pointerdown", event => {
    if (!header.contains(event.target)) closeMenu();
  });
  document.querySelector(".project-skip").addEventListener("click", event => {
    // A native #main jump would replace the selected experiment's fragment.
    event.preventDefault();
    closeMenu();
    document.getElementById("main").focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  });
  header.addEventListener("focusout", event => {
    if (event.relatedTarget && !header.contains(event.relatedTarget)) closeMenu();
  });
  nav.addEventListener("click", event => {
    if (!event.target.closest("a") || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (nav.classList.contains("is-open")) { closeMenu(); menu.focus({ preventScroll: true }); }
    if (usesFragments) window.scrollTo({ top: 0, behavior: "instant" });
  });
  languages.addEventListener("click", event => {
    const next = event.target.closest("button")?.dataset.language;
    if (!next || next === language) return;
    const url = new URL(location.href);
    url.searchParams.set("lang", next);
    if (usesFragments) {
      history.replaceState(history.state, "", url);
      render(next);
      closeMenu();
    } else {
      location.replace(url);
    }
  });
  window.addEventListener("pageshow", restore);
  window.addEventListener("popstate", restore);
  window.addEventListener("hashchange", updateCurrent);
  render(preferredLanguage());
})();
