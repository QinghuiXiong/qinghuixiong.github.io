(() => {
  const root = document.getElementById("site-root");
  const page = root.dataset.page;
  const pages = new Set(["index", "profile", "research", "experience", "education", "about", "now", "contact"]);
  const params = new URLSearchParams(location.search);
  const oldSections = {
    archive: "profile", publications: "research", experience: "experience",
    academic: "education", about: "about", now: "now", contact: "contact"
  };
  const oldSection = location.hash.slice(1).replace(/-title$/, "");
  if (page === "index" && Object.hasOwn(oldSections, oldSection)) {
    location.replace(oldSections[oldSection] + ".html" + location.search + location.hash);
    return;
  }

  document.documentElement.classList.add("js");
  const nav = document.querySelector(".nav");
  const menu = document.querySelector(".nav-toggle");
  function closeMenu() {
    menu.setAttribute("aria-expanded", "false");
    nav.classList.remove("is-open");
  }
  menu.addEventListener("click", () => {
    const open = menu.getAttribute("aria-expanded") !== "true";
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
    if (!event.target.closest(".site-header")) closeMenu();
  });

  const back = document.querySelector(".back-link");
  const previous = params.get("via");
  if (back && pages.has(previous) && previous !== page) {
    back.setAttribute("href", previous + ".html");
  }
  if (back && document.referrer) {
    const refer = new URL(document.referrer);
    const sameFolder = new URL(".", refer).href === new URL(".", location.href).href;
    const priorPage = refer.pathname.split("/").at(-1).replace(/\.html$/, "") || "index";
    if (sameFolder && pages.has(priorPage) && priorPage !== page) {
      back.setAttribute("href", priorPage + ".html");
      back.addEventListener("click", event => {
        if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && history.length > 1) {
          event.preventDefault();
          history.back();
        }
      });
    }
  }
  const internal = [...document.querySelectorAll('a[href]')]
    .map(anchor => {
      const [path, section] = anchor.getAttribute("href").split("#");
      return [anchor, path, section];
    })
    .filter(([anchor, href]) => anchor.hasAttribute("data-site-link") || /^(?:(?:fracture|camera-graph)\/)?[a-z]+\.html$/.test(href));
  function preference() {
    try { return localStorage.getItem("qx-language"); } catch { return null; }
  }
  function writePreference(value) {
    try { localStorage.setItem("qx-language", value); } catch { /* Language also travels in each link. */ }
  }
  function setLanguage(language) {
    const next = language === "zh" ? "zh" : "en";
    const text = siteTranslations[next];
    root.dataset.language = next;
    document.documentElement.dataset.language = next;
    document.documentElement.lang = next === "zh" ? "zh-CN" : "en";
    if (page === "index") document.querySelector(".hero").setAttribute("aria-labelledby", next === "zh" ? "hero-title-zh" : "hero-title");
    const title = page === "index" ? text.title : text[root.dataset.titleKey] + (next === "zh" ? " — 熊清辉" : " — Qinghui Xiong");
    const description = text[root.dataset.descriptionKey];
    document.title = title;
    for (const meta of document.querySelectorAll('meta[property="og:title"],meta[name="twitter:title"]')) meta.content = title;
    for (const meta of document.querySelectorAll('meta[name="description"],meta[property="og:description"],meta[name="twitter:description"]')) meta.content = description;
    document.querySelector(".brand").setAttribute("aria-label", next === "zh" ? "熊清辉首页" : "Qinghui Xiong home");
    nav.setAttribute("aria-label", next === "zh" ? "主导航" : "Primary navigation");
    document.querySelector(".language-switch").setAttribute("aria-label", next === "zh" ? "选择语言" : "Choose language");
    document.querySelectorAll("[data-i18n]").forEach(element => {
      const label = text[element.dataset.i18n];
      if (label !== undefined) element.textContent = label;
    });
    document.querySelectorAll("[data-set-language]").forEach(button => {
      const active = button.dataset.setLanguage === next;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    for (const [anchor, path, section] of internal) {
      const query = new URLSearchParams({lang: next});
      if (anchor !== back && !path.includes("/")) query.set("via", page);
      anchor.setAttribute("href", path + "?" + query + (section ? "#" + section : ""));
    }
    window.dispatchEvent(new Event("site-language"));
  }
  const asked = params.get("lang");
  const initial = asked === "en" || asked === "zh" ? asked : preference() || ((navigator.language || "en").startsWith("zh") ? "zh" : "en");
  setLanguage(initial);
  writePreference(initial);
  document.querySelectorAll("[data-set-language]").forEach(button => button.addEventListener("click", () => {
    const next = button.dataset.setLanguage;
    setLanguage(next);
    writePreference(next);
    const url = new URL(location.href);
    url.searchParams.set("lang", next);
    try { history.replaceState(history.state, "", url); } catch { /* Some browsers restrict file URLs. */ }
  }));
  window.addEventListener("pageshow", event => {
    if (event.persisted) { closeMenu(); setLanguage(preference() || root.dataset.language); }
  });
  window.addEventListener("popstate", () => {
    const language = new URL(location.href).searchParams.get("lang");
    if ((language === "en" || language === "zh") && root.dataset.language !== language) {
      setLanguage(language);
      writePreference(language);
    }
  });
})();
